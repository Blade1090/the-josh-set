"""Operation Perfect Shelf (issue #147): weekend campaign bookkeeping. Reads only; writes campaign files.

python tools/perfect-shelf-campaign.py ledger
    Builds audit-out/perfect-shelf/campaign/research-ledger.json, the cumulative record of every source tried for
    every identity (from recovery/research-log.json and every later campaign log), every candidate offered in a
    numbered gallery (with its sha256) and the owner's verdict on it. A (identity, source) pair whose outcome is
    final is never searched again; an image already offered (same sha256) is never offered again.
    Also writes audit-out/perfect-shelf/campaign/backlog.json: every INCLUDED identity still without owner-approved
    art whose display is NONE / SYNTHETIC / FALLBACK or whose automated state is REVIEW / WATCH, with its next step:
      AWAITING_REVIEW       candidates already offered in a gallery and not yet decided by the owner
      OWNER_DEFERRED        the owner deferred or rejected every candidate offered so far
      RETRY_RETAINED        earlier research ended without a final outcome (fetch error, not targeted, image URL unknown)
      NEW_SOURCE_NEEDED     every retained source is exhausted; needs a source not tried yet
      NEVER_RESEARCHED      no research recorded
python tools/perfect-shelf-campaign.py round <n> <source,...> [--step NEXT_STEP,...] [--limit N] [--ids 1,2,3 | --ids ids.json]
    Sources: pricecharting, limitedrun, estarland, stores (Strictly Limited, eastasiasoft, Super Rare, Premium
    Edition, Funstock public Shopify search), pricecharting_variant (shorter title forms), redart (Red Art Games PS4 catalogue, crawled once), wikipedia (infobox image via the MediaWiki API), mobygames (PS4 front-cover scans via the MobyGames API; needs the owner's key in MOBYGAMES_API_KEY or ~/.shelfcheck/mobygames-api-key.txt, never in the repo), launchbox (added on the overnight 2026-12-14 campaign branch: every 'Box - Front' image of the matching PS4 game in the public LaunchBox Games Database export, all regions, never 'Reconstructed' fronts; read-only, runtime files untouched). Default step RETRY_RETAINED; e.g. round 2 used
    `round 003 pricecharting,limitedrun,estarland --step NEVER_RESEARCHED`.
    Research round n for the RETRY_RETAINED identities whose PriceCharting outcome is not final (missing covers
    first): exact-title PS4 product search on PriceCharting (normalized or compact exact match, US then PAL /
    Asian English / JP), box-front image screened with tools/perfect-shelf-recovery.py screen(). Polite pace
    (3 s between requests, 60 s back-off on HTTP 429; persistent 429 stops the round with a resumable log).
    Skips any image already offered in a gallery or displayed now. eStarland "image URL unknown" entries are
    closed as owner-assisted lookups (product pages are bot-challenged and are never fetched).
    Writes recovery/replace-<n>-candidates.json (gallery batch) and campaign/research-log-<n>.json.
Backlog is ordered missing covers first, then broken links, then synthetic/key art, then the rest.
Nothing here changes census identities, ownership, pricing, collection data or production artwork.
"""
import json, os, re, sys, glob, collections
from datetime import datetime, timezone

PS = 'audit-out/perfect-shelf'
REC, OUT = f'{PS}/recovery', f'{PS}/campaign'
NOW = datetime.now(timezone.utc).isoformat(timespec='seconds')
# Research outcomes that settle a (identity, source) pair. Anything else may be retried.
FINAL = {'no_match', 'candidate_pass', 'candidate_flagged', 'matched_no_box_front_retained', 'no_match_retained',
         'same_image_as_supplied', 'consulted_at_runtime'}
RETRYABLE = {'error_retained', 'not_targeted_retained', 'image_url_unknown', 'image_unavailable'}


def load(p):
    return json.load(open(p, encoding='utf-8'))


def entries(p):
    e = load(p)['entries']
    return e if isinstance(e, list) else list(e.values())


def layer_meta():
    m = re.search(r'SHELFCHECK_PERFECT_SHELF_META\s*=\s*(\{.*?\});\s*$', open('cover-perfect-shelf.js', encoding='utf-8').read(), re.S | re.M)
    return {int(k): v for k, v in json.loads(m.group(1)).items()}


def build_ledger():
    research = collections.defaultdict(list)
    logs = [f'{REC}/research-log.json'] + sorted(glob.glob(f'{OUT}/research-log-*.json'))
    for p in logs:
        if not os.path.exists(p): continue
        for x in entries(p):
            research[x['id']].append({'source': x['source'], 'campaign': x.get('campaign'), 'at': x.get('at'), 'result': x['result'],
                                      'detail': x.get('detail'), 'final': bool(x.get('final', x['result'] in FINAL))})
    verdicts = {}
    for p in sorted(glob.glob(f'{REC}/*-owner-decisions.json')):
        batch = os.path.basename(p)[:-len('-owner-decisions.json')]
        for d in entries(p):
            verdicts.setdefault(d['id'], []).append((batch, d))
    offered = collections.defaultdict(list)
    for p in sorted(glob.glob(f'{REC}/*-candidates.json')):
        batch = os.path.basename(p)[:-len('-candidates.json')]
        for u in load(p).get('units', []):
            ds = {b: d for b, d in verdicts.get(u['id'], []) if b == batch}
            d = ds.get(batch) or {}
            for c in u['candidates']:
                if d.get('decision') == 'ACCEPT': v = 'accepted' if d.get('sha256') == c['sha256'] else 'not chosen (another accepted)'
                elif d.get('decision') == 'NONE_SUITABLE': v = 'rejected' if c['sha256'] in (d.get('rejectedSha256') or []) else 'none suitable'
                elif d.get('decision'): v = d['decision'].lower()
                else: v = 'awaiting review'
                offered[u['id']].append({'batch': batch, 'sha256': c['sha256'], 'source': c.get('source'), 'imageUrl': c['imageUrl'],
                                         'derivedFromSha256': (c.get('derivedFrom') or {}).get('sha256'), 'verdict': v})
    ids = sorted(set(research) | set(offered) | set(verdicts))
    ledger = {'about': 'Cumulative Perfect Shelf research ledger. A (identity, source) pair with a final outcome is not searched again; '
                       'an offered sha256 is not offered again. Rebuilt by tools/perfect-shelf-campaign.py ledger.',
              'generatedAt': NOW, 'logs': [p for p in logs if os.path.exists(p)],
              'identities': {str(i): {'research': research.get(i, []), 'offered': offered.get(i, []),
                                      'decisions': [{'batch': b, 'decision': d.get('decision'), 'note': d.get('note')} for b, d in verdicts.get(i, [])]}
                             for i in ids}}
    return ledger


def build_backlog(ledger):
    q = load(f'{PS}/review-queue.json')
    meta = layer_meta()
    rows = []
    for u in q['units']:
        for x in u['identities']:
            i = x['id']
            if i in meta: continue
            if not (u.get('display') in ('NONE', 'SYNTHETIC', 'FALLBACK') or u.get('auto') in ('REVIEW', 'WATCH')): continue
            L = ledger['identities'].get(str(i), {'research': [], 'offered': [], 'decisions': []})
            awaiting = [o for o in L['offered'] if o['verdict'] == 'awaiting review']
            settled = {r['source'] for r in L['research'] if r['final']}
            retry = sorted({r['source'] for r in L['research'] if not r['final'] and r['source'] not in settled})
            if awaiting: step = 'AWAITING_REVIEW'
            elif L['decisions'] and L['offered']: step = 'OWNER_DEFERRED'
            elif retry: step = 'RETRY_RETAINED'
            elif L['research']: step = 'NEW_SOURCE_NEEDED'
            else: step = 'NEVER_RESEARCHED'
            reason = u.get('autoReason')
            prio = 0 if u.get('display') == 'NONE' or reason == 'missing_cover' else 1 if reason == 'image_fetch_failed' else 2 if u.get('display') == 'SYNTHETIC' else 3
            rows.append({'id': i, 'title': x.get('title'), 'display': u.get('display'), 'auto': u.get('auto'), 'autoReason': reason,
                         'priority': ['missing cover', 'broken link', 'synthetic / key art', 'other'][prio], 'nextStep': step,
                         'retrySources': retry, 'settledSources': sorted(settled),
                         'awaitingIn': sorted({o['batch'] for o in awaiting})})
    rows.sort(key=lambda r: (['missing cover', 'broken link', 'synthetic / key art', 'other'].index(r['priority']), r['title'] or ''))
    return {'about': 'Identities still without owner-approved art, with the next step for each. Rebuilt by tools/perfect-shelf-campaign.py ledger.',
            'generatedAt': NOW, 'coverInputsHash': q['coverInputsHash'], 'total': len(rows),
            'byPriority': dict(collections.Counter(r['priority'] for r in rows)),
            'byNextStep': dict(collections.Counter(r['nextStep'] for r in rows)), 'identities': rows}


STORES = ['strictlylimitedgames.com', 'shop.eastasiasoft.com', 'superraregames.com', 'www.premiumeditiongames.com', 'www.funstock.co.uk']
PS4_TAG = re.compile(r'[\(\[]\s*(PS4|PlayStation\s*4)\s*[\)\]]|\bPS4\b', re.I)
OTHER_TAG = re.compile(r'\b(NSW|Switch|PS5|Xbox|Vita|PC|Genesis|Mega Drive|SNES|NES|Art Card|Soundtrack|Vinyl|Bundle|Steelbook only)\b', re.I)


def store_lookup(R, names, query):
    """Publisher stores (public Shopify product search, allowed by their robots.txt). PS4 game products whose
    title, minus platform and edition words, is the census title. Returns [(host, product, match)]."""
    import urllib.parse
    out = []
    for host in STORES:
        try: d = R.get_json(f'https://{host}/search/suggest.json?' + urllib.parse.urlencode({'q': query, 'resources[type]': 'product', 'resources[limit]': 10}))
        except Exception as e: out.append((host, {'error': str(e)[:120]}, None)); continue
        for prod in d['resources']['results']['products']:
            t = prod['title']
            if not PS4_TAG.search(t) or OTHER_TAG.search(re.sub(r'[\(\[][^\)\]]*(PS4|PlayStation\s*4)[^\)\]]*[\)\]]', '', t, flags=re.I)): continue
            base = re.sub(r'\s*[\(\[][^\)\]]*[\)\]]\s*', ' ', t); base = re.sub(r'\s+-\s+.*$', '', base)
            n = R.norm(base); m = None
            for w in names:
                if n == w or n == 'the ' + w or 'the ' + n == w: m = 'exact'; break
                if n.startswith(w + ' ') and set(n[len(w) + 1:].split()) <= R.EDITION_WORDS: m = m or 'edition_variant'
                if w.startswith(n + ' ') and set(w[len(n) + 1:].split()) <= R.EDITION_WORDS | R.BASE_TITLE_EXTRA: m = m or 'base_title'
            img = prod.get('image') or (prod.get('featured_image') or {}).get('url')
            if m and img: out.append((host, {'handle': prod['handle'], 'title': t, 'image': img.split('?')[0]}, m))
    return out


def wikipedia_lookup(R, names, title):
    """English Wikipedia (MediaWiki API): the infobox image of the game's article, when the article title is the
    census title (optionally with a '(video game)' qualifier). Infobox covers are often the lead platform's box."""
    import urllib.parse
    api = 'https://en.wikipedia.org/w/api.php?'
    d = R.get_json(api + urllib.parse.urlencode({'action': 'query', 'list': 'search', 'srsearch': f'{title} video game', 'srlimit': 5, 'format': 'json'}))
    for hit in d['query']['search']:
        n = R.norm(re.sub(r'\s*\((?:\d{4} )?video game\)$', '', hit['title']))
        if n not in names and 'the ' + n not in names: continue
        page = 'https://en.wikipedia.org/wiki/' + urllib.parse.quote(hit['title'].replace(' ', '_'))
        # The infobox 'image =' field (PageImages omits non-free files, which most cover art is).
        wt = R.get_json(api + urllib.parse.urlencode({'action': 'parse', 'page': hit['title'], 'prop': 'wikitext', 'section': 0, 'redirects': 1, 'format': 'json'}))
        m = re.search(r'^\s*\|\s*image\s*=\s*(?:\[\[)?(?:File:|Image:)?([^\n|\]]+\.(?:jpe?g|png|gif|webp))', wt['parse']['wikitext']['*'], re.I | re.M)
        if not m: return {'page': page, 'image': None}
        ii = R.get_json(api + urllib.parse.urlencode({'action': 'query', 'titles': 'File:' + m.group(1).strip(), 'prop': 'imageinfo', 'iiprop': 'url', 'format': 'json'}))
        for v in ii['query']['pages'].values():
            if v.get('imageinfo'): return {'page': page, 'image': v['imageinfo'][0]['url'], 'file': m.group(1).strip()}
        return {'page': page, 'image': None}
    return None


def redart_catalog(R):
    """Red Art Games PS4 category listing (public pages, allowed by robots.txt), crawled once and retained in
    campaign/redartgames-ps4-catalog.json so later rounds never refetch it."""
    import html, time, urllib.request
    path = f'{OUT}/redartgames-ps4-catalog.json'
    if os.path.exists(path): return load(path)['products']
    prods, page = {}, 1
    while page <= 30:
        time.sleep(3)
        req = urllib.request.Request(f'https://www.redartgames.com/12-playstation-4?page={page}', headers={'User-Agent': R.UA})
        h = urllib.request.urlopen(req, timeout=25).read().decode('utf-8', 'ignore')
        arts = re.findall(r'<article class="product-miniature.*?</article>', h, re.S)
        if not arts: break
        new = 0
        for a in arts:
            m = re.search(r'product-title"><a href="([^"#]+)[^"]*"[^>]*title="([^"]+)"', a); img = re.search(r'data-full-size-image-url="([^"]+)"', a)
            if m and m.group(1) not in prods:
                prods[m.group(1)] = {'title': html.unescape(m.group(2)), 'page': m.group(1), 'image': img.group(1) if img else None}; new += 1
        if not new: break
        page += 1
    out = sorted(prods.values(), key=lambda x: x['title'])
    json.dump({'about': 'Red Art Games PS4 category (https://www.redartgames.com/12-playstation-4), retained for campaign research.', 'fetchedAt': NOW, 'products': out},
              open(path, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    return out


def redart_lookup(R, names, catalog):
    out = []
    for p_ in catalog:
        t = re.sub(r'\s*\([^)]*\)\s*', ' ', p_['title'].replace('\u2122', ''))
        t = re.sub(r'\s*\b(PS4|PlayStation\s*4)\b\W*', ' ', t, flags=re.I).strip()
        n = R.norm(t); m = None
        for w in names:
            if n == w or n == 'the ' + w or 'the ' + n == w: m = 'exact'; break
            if n.startswith(w + ' ') and set(n[len(w) + 1:].split()) <= R.EDITION_WORDS: m = m or 'edition_variant'
        if m and p_['image']: out.append((p_, m))
    return out


LB_META = 'https://gamesdb.launchbox-app.com/Metadata.zip'   # public LaunchBox Games Database export
LB_IMG = 'https://images.launchbox-app.com/'


def launchbox_index(R):
    """Overnight 2026-12-14 campaign source (read-only): every PS4 game in the public LaunchBox Games Database export
    with its 'Box - Front' images and their regions. 'Box - Front - Reconstructed' and other image types are never
    used. The export is downloaded once into the gitignored work folder and reduced to work/launchbox-ps4-index.json;
    nothing here touches cover-launchbox-retail.js or any runtime file (tools/launchbox-cover-recovery.py does)."""
    import urllib.request, zipfile, xml.etree.ElementTree as ET
    idx_path = f'{PS}/work/launchbox-ps4-index.json'
    if os.path.exists(idx_path): return load(idx_path)['games']
    zpath = f'{PS}/work/launchbox-metadata.zip'
    if not os.path.exists(zpath):
        req = urllib.request.Request(LB_META, headers={'User-Agent': R.UA})
        with urllib.request.urlopen(req, timeout=300) as r, open(zpath + '.part', 'wb') as f:
            while True:
                b = r.read(1 << 20)
                if not b: break
                f.write(b)
        os.replace(zpath + '.part', zpath)
    games, fronts = {}, collections.defaultdict(list)
    with zipfile.ZipFile(zpath) as z, z.open('Metadata.xml') as fh:
        for _, el in ET.iterparse(fh):
            tag = el.tag.rsplit('}', 1)[-1]
            if tag == 'Game':
                if (el.findtext('Platform') or '').strip().lower() in ('sony playstation 4', 'playstation 4'):
                    games[el.findtext('DatabaseID')] = el.findtext('Name') or ''
                el.clear()
            elif tag == 'GameImage':
                if (el.findtext('Type') or '').strip() == 'Box - Front':
                    fronts[el.findtext('DatabaseID')].append({'file': el.findtext('FileName'), 'region': el.findtext('Region') or ''})
                el.clear()
            elif tag in ('GameAlternateName', 'Emulator', 'EmulatorPlatform', 'PlatformAlternateName', 'File'):
                el.clear()
    out = [{'id': i, 'name': n, 'fronts': fronts[i]} for i, n in games.items() if fronts.get(i)]
    json.dump({'about': 'PS4 games with Box - Front images from the LaunchBox Games Database export (derived; gitignored).',
               'source': LB_META, 'builtAt': NOW, 'games': out}, open(idx_path, 'w', encoding='utf-8'), ensure_ascii=False)
    return out


def launchbox_lookup(R, names, index):
    out = []
    for g in index:
        n = R.norm(g['name']); m = None
        for w in names:
            if n == w or n == 'the ' + w or 'the ' + n == w: m = 'exact'; break
            if n.startswith(w + ' ') and set(n[len(w) + 1:].split()) <= R.EDITION_WORDS: m = m or 'edition_variant'
        if m: out.append((g, m))
    return out


def title_variants(title, R):
    """Shorter forms PriceCharting may list a PS4 game under. Only (a) the edition phrase removed, (b) the part before
    ' - ', (c) the part before ':' when it has at least two words and does not end in a number-less series stem.
    Never the full title (already searched). Matches are offered with a 'confirm this edition' note."""
    out = []
    t2 = re.sub(r'[:\s-]*\b(?:(?:Enhanced|Complete|Ultimate|Definitive|Deluxe|Extended|Console|Lunar|Zero Light|Special|Limited|Collector\'?s|\d+(?:st|nd|rd|th) Anniversary) )+Edition\b', '', title, flags=re.I)
    t2 = re.sub(r'\s*-\s*Director\'?s Cut$', '', t2, flags=re.I).strip(' :-')
    for v in [t2, re.split(r'\s+-\s+', title)[0].strip(), title.split(':')[0].strip() if ':' in title else '']:
        if not v or R.norm(v) == R.norm(title) or v in out or len(R.norm(v).split()) < 2: continue
        out.append(v)
    return out


MOBY_BASE = 'https://api.mobygames.com'
MOBY_KEY_FILE = os.path.join(os.path.expanduser('~'), '.shelfcheck', 'mobygames-api-key.txt')
MOBY_COUNTRY_RANK = {'United States': 0, 'Canada': 1, 'United Kingdom': 2, 'Australia': 3, 'Worldwide': 4}
# Status 2026-12-12: the owner's MobyGames account exists and complimentary research API access (12 months) is
# PENDING EXTERNAL APPROVAL. No request is made without a key; the owner supplies it securely if approved.


def moby_key():
    """The owner's MobyGames API key: env MOBYGAMES_API_KEY, else ~/.shelfcheck/mobygames-api-key.txt.
    Kept outside the repository and never logged (request URLs are recorded without it)."""
    k = os.environ.get('MOBYGAMES_API_KEY') or (open(MOBY_KEY_FILE, encoding='utf-8').read().strip() if os.path.exists(MOBY_KEY_FILE) else '')
    return k or None


def _txt(v):
    """A v2 field the documentation shows both as a string and as an object: its name as text."""
    if isinstance(v, dict): return str(v.get('name') or v.get('platform_name') or v.get('type_name') or v.get('title') or '')
    return '' if v is None else str(v)


class Moby:
    """MobyGames API, v2 by default (MOBYGAMES_API_VERSION=v1 for the legacy API, available until at least March 2027).
    Paced at one request every 5.2 s, inside the documented non-commercial limit (720/hour, at most 1/second);
    a 429 waits 60 s. v2 shape per the official Postman collection: GET /v2/games?title&platform&include=...covers
    returns cover groups (countries[], platforms[], images[] with type, image_url, width, height)."""
    def __init__(self, key, version=None):
        import time
        self.key, self.last, self.time = key, 0.0, time
        self.v = version or os.environ.get('MOBYGAMES_API_VERSION') or 'v2'
        plats = self.get('/platforms')['platforms']
        self.ps4 = next(p['platform_id'] for p in plats if _txt(p.get('platform_name') or p.get('name')) == 'PlayStation 4')

    def get(self, path, **params):
        import urllib.parse, urllib.request, urllib.error
        for attempt in range(4):
            wait = 5.2 - (self.time.time() - self.last)
            if wait > 0: self.time.sleep(wait)
            self.last = self.time.time()
            url = f'{MOBY_BASE}/{self.v}{path}?' + urllib.parse.urlencode({**params, 'api_key': self.key})
            try:
                return json.loads(urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'ShelfCheck cover research'}), timeout=30).read())
            except urllib.error.HTTPError as e:
                if e.code == 429 and attempt < 3: self.time.sleep(60); continue
                raise RuntimeError(f'MobyGames {self.v} {e.code} on {path}') from None   # never the URL: it carries the key
            except urllib.error.URLError as e:
                raise RuntimeError(f'MobyGames {self.v} network error on {path}: {e.reason}') from None

    def _match(self, R, names, title):
        n = R.norm(title); m = None
        for w in names:
            if n == w or n == 'the ' + w or 'the ' + n == w: return 'exact'
            if n.startswith(w + ' ') and set(n[len(w) + 1:].split()) <= R.EDITION_WORDS: m = 'edition_variant'
        return m

    def _fronts_v1(self, g):
        out = []
        for grp in self.get(f"/games/{g['game_id']}/platforms/{self.ps4}/covers").get('cover_groups') or []:
            cs = [_txt(c) for c in grp.get('countries') or []]
            for c in grp.get('covers') or []:
                if _txt(c.get('scan_of')).lower() == 'front cover' and c.get('image'):
                    out.append((cs, {'image': c['image'], 'width': c.get('width'), 'height': c.get('height')}, ''))
        return out

    def _fronts_v2(self, g):
        out = []
        for grp in g.get('covers') or []:
            plats = [_txt(p) if not isinstance(p, int) else p for p in grp.get('platforms') or []]
            if plats and not any(p == self.ps4 or (isinstance(p, str) and p.strip() in ('PlayStation 4', str(self.ps4))) for p in plats):
                continue                       # a cover group of another platform
            if not plats and not g.get('_platformFiltered'): continue
            cs = [_txt(c) for c in grp.get('countries') or []]
            for im in grp.get('images') or []:
                url = im.get('image_url') or im.get('original_url')
                if _txt(im.get('type')).lower() == 'front cover' and url:
                    out.append((cs, {'image': url, 'width': im.get('width') or im.get('original_width'), 'height': im.get('height') or im.get('original_height')},
                                '' if plats else 'MobyGames did not state this cover group\'s platform; confirm it is the PS4 release.'))
        return out

    def lookup(self, R, names, title):
        """PS4 games whose title is the census title (or it plus edition words), and each one's front-cover scans,
        best country first, at most 3 per game. Returns [(game, cover, country, match, note)]."""
        if self.v == 'v1': hits = self.get('/games', title=title[:128], platform=self.ps4, format='brief')['games']
        else: hits = self.get('/games', title=title[:128], platform=self.ps4, include='game_id,title,moby_url,covers')['games']
        out = []
        for g in hits:
            m = self._match(R, names, g.get('title') or '')
            if not m: continue
            g = {**g, 'game_id': g.get('game_id', g.get('id')), '_platformFiltered': True}
            fronts = self._fronts_v1(g) if self.v == 'v1' else self._fronts_v2(g)
            ranked = sorted(fronts, key=lambda f: (min((MOBY_COUNTRY_RANK.get(c, 9) for c in f[0]), default=9), -(f[1]['width'] or 0) * (f[1]['height'] or 0)))
            for cs, c, note in ranked[:3]:
                out.append((g, c, ', '.join(cs) or 'unknown country', m, note))
        return out


def _module(name, path):
    import importlib.util
    spec = importlib.util.spec_from_file_location(name, path); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m


def research_round(n, limit=None, steps=('RETRY_RETAINED',), sources=('pricecharting',), ids=None):
    import time, urllib.parse, hashlib
    sys.argv = [sys.argv[0], n]                      # the engines read their campaign number from argv
    PC = _module('pc', 'tools/pricecharting-cover-recovery.py')
    R = _module('rec', 'tools/perfect-shelf-recovery.py')
    L = build_ledger(); B = build_backlog(L)
    q = load(f'{PS}/review-queue.json')
    live = {x['id']: {'url': x['url'], 'sha256': u['sha256'] if x['url'] else None, 'source': u.get('source'), 'display': u.get('display'),
                      'auto': u.get('auto'), 'autoReason': u.get('autoReason'), 'width': u.get('width'), 'height': u.get('height')}
            for u in q['units'] for x in u['identities']}
    offered = {o['sha256'] for v in L['identities'].values() for o in v['offered']}
    # Images excluded after visual review (or superseded by a correction) are never offered again either: their log
    # detail starts with the image URL and carries '(<sha256 prefix>)'.
    seen_bad = [r['detail'] for v in L['identities'].values() for r in v['research']
                if r['result'] in ('excluded_after_visual_review', 'superseded_by_correction', 'not_offered_raw') and r.get('detail')]
    bad_urls = {d.split(' ')[1 if d.startswith('corrected ') else 0].split('?')[0] for d in seen_bad}
    bad_sha = {m for d in seen_bad for m in re.findall(r'\(([0-9a-f]{12})\)', d)}
    logp = f'{OUT}/research-log-{n}.json'
    log = load(logp) if os.path.exists(logp) else {'about': f'Perfect Shelf campaign research log, round {n}.', 'entries': []}
    done = {(e['id'], e['source']) for e in log['entries'] if e.get('final')}
    prio = {'missing cover': 1, 'broken link': 2, 'synthetic / key art': 3, 'other': 3}
    targets = [r for r in B['identities'] if r['nextStep'] in steps]
    if ids is not None:
        # --ids: an explicit target list (campaign 003: covers the image detectors flag although the old banner
        # heuristic passed them, so they never entered the backlog). Owner-approved and owner-deferred identities
        # are never targeted.
        meta = layer_meta()
        deferred = {e['id'] for e in load('audit-out/cover-approval-ledger.json')['entries'] if e['decision'] in ('DEFER', 'APPROVE')}
        inb = {r['id']: r for r in B['identities']}
        targets = []
        for i in ids:
            if i in meta or i in deferred or i not in live: continue
            Li = L['identities'].get(str(i), {'research': []})
            settled = sorted({x['source'] for x in Li['research'] if x['final']})
            targets.append(inb.get(i) or {'id': i, 'title': next(x['title'] for u in q['units'] for x in u['identities'] if x['id'] == i),
                                          'autoReason': 'detector_flagged', 'priority': 'other', 'nextStep': 'QUALITY_FLAGGED',
                                          'settledSources': settled, 'retrySources': []})
    if 'RETRY_RETAINED' not in steps or ids is not None:   # fresh research: every requested source not yet settled for the identity
        for r in targets: r['retrySources'] = [x for x in sources if x not in r['settledSources']]
    def add(e): log['entries'].append({**e, 'campaign': n, 'at': datetime.now(timezone.utc).isoformat(timespec='seconds')})
    for r in targets:                                 # eStarland: owner-assisted only
        if 'RETRY_RETAINED' in steps and 'estarland' in r['retrySources'] and (r['id'], 'estarland') not in done:
            add({'id': r['id'], 'title': r['title'], 'source': 'estarland', 'result': 'owner_lookup_needed', 'final': True,
                 'detail': 'image name is published only on the bot-challenged product page; not fetched (owner-assisted lookup)'})
    pcs = [r for r in targets if any(x in r['retrySources'] and (r['id'], x) not in done for x in sources)][:limit]
    est_idx = R.estarland_index() if 'estarland' in sources else None
    ra_cat = redart_catalog(R) if 'redart' in sources else None
    lb_idx = launchbox_index(R) if 'launchbox' in sources else None
    moby = None
    if 'mobygames' in sources:
        if not moby_key(): sys.exit(f'mobygames: no API key. Set MOBYGAMES_API_KEY or put the key in {MOBY_KEY_FILE} (outside the repository).')
        moby = Moby(moby_key())
    last = [0.0]
    def get(url):
        for attempt in range(4):
            wait = 3.0 - (time.time() - last[0])
            if wait > 0: time.sleep(wait)
            last[0] = time.time()
            try: return PC.request(url, retries=1)
            except Exception as e:
                if '429' in str(e) and attempt < 3: time.sleep(60); continue
                raise
    units, stopped = [], None
    for k, r in enumerate(pcs, 1):
        t = {'id': r['id'], 'title': r['title']}
        found = []
        def offer(source, img, extra, notes=()):
            res = R.screen(img)
            if 'error' in res:
                add({**t, 'source': source, 'result': 'image_unavailable', 'final': source != 'estarland', 'detail': f"{img}: {res['error']}"}); return False
            if res['sha256'] in offered or res['sha256'][:12] in bad_sha or img.split('?')[0] in bad_urls or res['sha256'] == live.get(r['id'], {}).get('sha256'):
                add({**t, 'source': source, 'result': 'already_offered_or_shown', 'final': True, 'detail': img}); return True
            offered.add(res['sha256'])
            found.append({'source': source, **extra, **res, 'imageUrl': res['url'], 'upgradeNotes': list(notes)})
            add({**t, 'source': source, 'result': 'candidate_' + res['screen'].lower(), 'final': True, 'detail': img}); return True
        names = R.variants(r['title'])
        if 'limitedrun' in r['retrySources'] and (r['id'], 'limitedrun') not in done:
            try:
                hits = R.lrg_lookup(names, re.sub(r'[^\w\s]', ' ', r['title']))
                if not hits: add({**t, 'source': 'limitedrun', 'result': 'no_match', 'final': True, 'detail': 'no PS4 product in the publisher store search'})
                for h in hits:
                    for img in h['images']: offer('limitedrun', img, {'match': h['match'], 'sourcePage': f"{R.LRG}/products/{h['handle']}", 'note': h['title']})
            except Exception as e: add({**t, 'source': 'limitedrun', 'result': 'error', 'final': False, 'detail': str(e)[:200]})
        if 'stores' in r['retrySources'] and (r['id'], 'stores') not in done:
            hits = store_lookup(R, names, re.sub(r'[^\w\s]', ' ', r['title']))
            errs = [h for h, p_, m in hits if m is None]
            ok = [(h, p_, m) for h, p_, m in hits if m]
            for h, p_, m in ok: offer('stores', p_['image'], {'match': m, 'store': h, 'sourcePage': f"https://{h}/products/{p_['handle']}", 'note': p_['title']})
            if not ok: add({**t, 'source': 'stores', 'result': 'no_match' if not errs else 'error', 'final': not errs,
                            'detail': f"no PS4 product in {', '.join(STORES)}" + (f"; errors: {', '.join(errs)}" if errs else '')})
        if 'redart' in r['retrySources'] and (r['id'], 'redart') not in done:
            hits = redart_lookup(R, names, ra_cat)
            if not hits: add({**t, 'source': 'redart', 'result': 'no_match', 'final': True, 'detail': 'no product in the Red Art Games PS4 catalogue'})
            for p_, m in hits:   # every gallery image of the product page (the listing image is often an angled render)
                imgs = [p_['image']]
                try:
                    import urllib.request, time as _t
                    _t.sleep(3)
                    h = urllib.request.urlopen(urllib.request.Request(p_['page'], headers={'User-Agent': R.UA}), timeout=25).read().decode('utf-8', 'ignore')
                    own = p_['image'].rsplit('/', 1)[1]   # only this product's images, never related-product tiles
                    imgs += sorted({u for u in re.findall(r'https://www\.redartgames\.com/\d+-large_default/[^"\s]+\.(?:jpg|png|webp)', h) if u.rsplit('/', 1)[1] == own} - set(imgs))
                except Exception as e: add({**t, 'source': 'redart', 'result': 'gallery_unavailable', 'final': False, 'detail': f"{p_['page']}: {str(e)[:120]}"})
                for img in imgs:
                    _t.sleep(1.5); offer('redart', img, {'match': m, 'sourcePage': p_['page'], 'note': p_['title']})
        if 'pricecharting_variant' in r['retrySources'] and (r['id'], 'pricecharting_variant') not in done:
            vs = title_variants(r['title'], R)
            if not vs: add({**t, 'source': 'pricecharting_variant', 'result': 'no_variant', 'final': True, 'detail': 'title has no shorter form'})
            hit = False
            for v in vs:
                try: final, raw = get(PC.SEARCH + urllib.parse.quote(v + ' Playstation 4'))
                except Exception as e: add({**t, 'source': 'pricecharting_variant', 'result': 'error', 'final': False, 'detail': f'{v}: {str(e)[:150]}'}); hit = True; break
                ex = sorted((c for c in PC.parse_candidates(final, raw) if PC.norm(c['title']) == PC.norm(v)), key=lambda c: (c['regionRank'], c['url']))
                for c in ex[:1]:
                    img = c.get('image')
                    if not img:
                        try: fu, fr = get(c['url']); pcs_ = PC.parse_candidates(fu, fr); img = pcs_[0].get('image') if pcs_ else None
                        except Exception: img = None
                    if img:
                        hit = True; last[0] = time.time()
                        offer('pricecharting', img, {'match': f"title variant '{v}' (PriceCharting lists '{c['title']}')", 'sourcePage': c['url'], 'region': c['region']},
                              [f"Matched on the shorter title '{c['title']}': confirm it is this edition."] + ([] if c['region'] == 'US/NTSC' else [f"Source is the {c['region']} edition."]))
                if hit: break
            if vs and not hit: add({**t, 'source': 'pricecharting_variant', 'result': 'no_match', 'final': True, 'detail': 'no exact PS4 product for: ' + '; '.join(vs)})
        if 'wikipedia' in r['retrySources'] and (r['id'], 'wikipedia') not in done:
            try:
                w = wikipedia_lookup(R, names, r['title'])
                if not w: add({**t, 'source': 'wikipedia', 'result': 'no_match', 'final': True, 'detail': 'no English Wikipedia article with this title'})
                elif not w['image']: add({**t, 'source': 'wikipedia', 'result': 'no_infobox_image', 'final': True, 'detail': w['page']})
                else: offer('wikipedia', w['image'], {'match': 'infobox image', 'sourcePage': w['page']})
            except Exception as e: add({**t, 'source': 'wikipedia', 'result': 'error', 'final': False, 'detail': str(e)[:200]})
        if moby and 'mobygames' in r['retrySources'] and (r['id'], 'mobygames') not in done:
            try:
                hits = moby.lookup(R, names, r['title'])
                if not hits: add({**t, 'source': 'mobygames', 'result': 'no_match', 'final': True, 'detail': 'no PS4 game with this title, or no front-cover scan'})
                for g, c, country, m, note in hits:
                    img = c['image'].replace('http://', 'https://', 1)
                    offer('mobygames', img, {'match': m, 'sourcePage': (g.get('moby_url') or '').replace('http://', 'https://', 1).rstrip('/') + '/covers/', 'region': country, 'note': g['title']},
                          ([] if country.startswith('United States') or country.startswith('Canada') else [f'Scan of the {country} release.']) + ([note] if note else []))
            except Exception as e: add({**t, 'source': 'mobygames', 'result': 'error', 'final': False, 'detail': str(e)[:200]})
        if lb_idx is not None and 'launchbox' in r['retrySources'] and (r['id'], 'launchbox') not in done:
            hits = launchbox_lookup(R, names, lb_idx)
            if not hits: add({**t, 'source': 'launchbox', 'result': 'no_match', 'final': True, 'detail': 'no PS4 game with this title and a Box - Front image in the LaunchBox export'})
            for g, m in hits:
                for fr in sorted(g['fronts'], key=lambda x: (x['region'] not in ('North America', ''), x['region'], x['file'])):
                    time.sleep(1.0)
                    offer('launchbox', LB_IMG + fr['file'], {'match': m, 'sourcePage': f"https://gamesdb.launchbox-app.com/games/details/{g['id']}", 'region': fr['region'] or 'unspecified', 'note': g['name']},
                          [] if fr['region'] in ('North America', '') else [f"LaunchBox lists this front for region: {fr['region']}."])
        if est_idx is not None and 'estarland' in r['retrySources'] and (r['id'], 'estarland') not in done:
            hits = R.estarland_matches(names, est_idx)
            if not hits: add({**t, 'source': 'estarland', 'result': 'no_match', 'final': True, 'detail': 'no PS4 sitemap product matches the title'})
            for prod, m in hits:
                page = f"https://www.estarland.com/product-description/Playstation4/{prod['slug']}/{prod['id']}"
                if not any(offer('estarland', u, {'match': m, 'sourcePage': page, 'estarlandProduct': prod['slug']}) for u in R.estarland_image_urls(prod)):
                    add({**t, 'source': 'estarland', 'result': 'owner_lookup_needed', 'final': True, 'detail': f'{page}: image name not guessable; product page is bot-challenged'})
        try:
            if 'pricecharting' not in r['retrySources'] or (r['id'], 'pricecharting') in done: raise StopIteration
            final, raw = get(PC.SEARCH + urllib.parse.quote(r['title'] + ' Playstation 4'))
            cands = PC.parse_candidates(final, raw)
            exact = [c for c in cands if PC.norm(c['title']) == PC.norm(r['title'])]
            if not exact:
                cm = [c for c in cands if PC.compact(c['title']) == PC.compact(r['title'])]
                exact = cm if len(cm) == 1 else []
            if not exact:
                add({**t, 'source': 'pricecharting', 'result': 'no_match', 'final': True,
                     'detail': f'no exact PS4 product; search showed: {"; ".join(c["title"] for c in cands[:6])}'[:300]}); raise StopIteration
            exact.sort(key=lambda c: (c['regionRank'], c['url']))
            for c in exact[:2]:
                img = c.get('image')
                if not img:
                    try:
                        fu, fr = get(c['url']); img = PC.parse_candidates(fu, fr)[0].get('image') if PC.parse_candidates(fu, fr) else None
                    except Exception: img = None
                if not img:
                    add({**t, 'source': 'pricecharting', 'result': 'no_product_image', 'final': True, 'detail': c['url']}); continue
                last[0] = time.time()
                offer('pricecharting', img, {'match': f"{c['region']} product page", 'sourcePage': c['url'], 'region': c['region']},
                      [] if c['region'] == 'US/NTSC' else [f"Source is the {c['region']} edition."])
            raise StopIteration
        except StopIteration: pass
        except Exception as e:
            add({**t, 'source': 'pricecharting', 'result': 'error', 'final': False, 'detail': str(e)[:200]})
            if '429' in str(e): stopped = f'stopped at {k}/{len(pcs)}: PriceCharting rate limit persists; rerun the same command later to resume'
        if found:   # candidates from every source of this identity, kept even if a later source failed
            found.sort(key=lambda c: (c['screen'] != 'PASS', -c['width'] * c['height']))
            units.append({'unit': f"target:{r['id']}", 'identities': [t], 'id': r['id'], 'title': r['title'], 'priority': prio[r['priority']],
                          'reason': r['autoReason'], 'bucket': r['priority'], 'current': live.get(r['id']), 'packages': [], 'ownerLookup': [],
                          'status': 'candidate_ready' if any(c['screen'] == 'PASS' for c in found) else 'flagged_only', 'candidates': found})
        if stopped: break
        if k % 10 == 0: print(f'{k}/{len(pcs)} candidates so far: {sum(len(u["candidates"]) for u in units)}', flush=True)
    # merge with an earlier partial run of this round
    outp = f'{REC}/replace-{n}-candidates.json'
    if os.path.exists(outp):
        prev = {u['id']: u for u in load(outp)['units']}
        for u in units: prev[u['id']] = u
        units = list(prev.values())
    units.sort(key=lambda u: (u['priority'], u['title'].lower()))
    summary = {'campaign': f'replace-{n}', 'generatedAt': NOW, 'round': f"{'+'.join(steps)} via {'+'.join(sources)}", 'targets': len(pcs), 'units': len(units),
               'candidates': sum(len(u['candidates']) for u in units), 'pass': sum(c['screen'] == 'PASS' for u in units for c in u['candidates']),
               'byPriority': dict(collections.Counter(u['bucket'] for u in units)), 'stopped': stopped}
    json.dump({'summary': summary, 'coverInputsHash': q['coverInputsHash'],
               'standard': 'Authentic, readable, straight-on PS4 retail front with the genuine blue PS4 banner; minor plastic case framing acceptable. Screening is not approval.',
               'units': units}, open(outp, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    log['updatedAt'] = NOW
    json.dump(log, open(logp, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    print(json.dumps({**summary, 'logged': collections.Counter(e['result'] for e in log['entries'])}, indent=1))


def review_batch(batch, exclusions, round_n):
    """Apply the visual review of a numbered gallery (e.g. rectify-008): drop excluded units, log each exclusion to
    campaign/research-log-<round>.json as excluded_after_visual_review (so the ledger never offers that source or
    output again), and drop any candidate whose image was already offered in an earlier gallery. An empty gallery
    file is removed. exclusions: {id: reason}."""
    path = f'{REC}/{batch}-candidates.json'
    d = load(path); L = build_ledger()
    offered = {o['sha256'] for k, v in L['identities'].items() for o in v['offered'] if o.get('batch') != batch}
    logp = f'{OUT}/research-log-{round_n}.json'
    log = load(logp) if os.path.exists(logp) else {'about': f'Perfect Shelf campaign research log, round {round_n}.', 'entries': []}
    logged = {(e['id'], e['detail']) for e in log['entries']}
    at = datetime.now(timezone.utc).isoformat(timespec='seconds')
    kept, dropped, dupes = [], [], []
    for u in d['units']:
        if u['id'] in exclusions:
            for c in u['candidates']:
                df = c.get('derivedFrom') or {}
                det = f"corrected {df.get('imageUrl')} ({(df.get('sha256') or '')[:12]}): {exclusions[u['id']]}"
                if (u['id'], det) not in logged:
                    log['entries'].append({'id': u['id'], 'title': u['title'], 'source': c.get('source', 'corrected'), 'campaign': round_n, 'at': at,
                                           'result': 'excluded_after_visual_review', 'final': True, 'detail': det, 'gallery': batch})
            dropped.append(u['id']); continue
        before = len(u['candidates'])
        u['candidates'] = [c for c in u['candidates'] if c['sha256'] not in offered]
        if len(u['candidates']) < before: dupes.append(u['id'])
        if u['candidates']: kept.append(u)
    d['units'] = kept
    d['summary'].update(targets=len(kept), candidates=sum(len(u['candidates']) for u in kept),
                        visualReview={'at': at, 'excluded': sorted(dropped), 'alreadyOffered': sorted(dupes), 'kept': len(kept)})
    if kept: json.dump(d, open(path, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    elif os.path.exists(path): os.remove(path)
    log['updatedAt'] = at
    json.dump(log, open(logp, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    print(json.dumps({'gallery': batch, 'kept': len(kept), 'excluded': sorted(dropped), 'alreadyOffered': sorted(dupes)}))


if __name__ == '__main__':
    if sys.argv[1:2] == ['review'] and len(sys.argv) >= 4:
        # review <gallery, e.g. rectify-008> <round> [id=reason ...]
        ex = {int(a.split('=', 1)[0]): a.split('=', 1)[1] for a in sys.argv[4:]}
        review_batch(sys.argv[2], ex, sys.argv[3]); sys.exit(0)
    if sys.argv[1:2] == ['round'] and len(sys.argv) >= 4:
        opt = lambda k: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else None
        idarg = opt('--ids')
        ids = None if idarg is None else [int(x) for x in (json.load(open(idarg, encoding='utf-8')) if os.path.exists(idarg) else idarg.split(','))]
        research_round(sys.argv[2], int(opt('--limit')) if opt('--limit') else None,
                       tuple((opt('--step') or 'RETRY_RETAINED').split(',')), tuple(sys.argv[3].split(',')), ids); sys.exit(0)
    if sys.argv[1:2] != ['ledger']: sys.exit(__doc__)
    os.makedirs(OUT, exist_ok=True)
    L = build_ledger(); B = build_backlog(L)
    json.dump(L, open(f'{OUT}/research-ledger.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    json.dump(B, open(f'{OUT}/backlog.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    print(json.dumps({'ledgerIdentities': len(L['identities']), 'backlog': B['total'], 'byPriority': B['byPriority'], 'byNextStep': B['byNextStep']}, indent=1))
