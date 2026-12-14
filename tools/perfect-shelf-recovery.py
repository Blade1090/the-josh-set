#!/usr/bin/env python3
"""Operation Perfect Shelf (issue #147): research and screen replacement cover candidates.

  node tools/perfect-shelf-recovery-targets.mjs <handoff.json> 001
  python tools/perfect-shelf-recovery.py 001 [--refresh]

Sources (no paid services, no bot-challenge bypass):
  supplied      candidate images listed in the campaign handoff (already visually inspected upstream)
  estarland     audit-out/perfect-shelf/recovery/estarland-ps4-sitemap.json (from the public sitemap; product
                pages are Cloudflare-challenged and are never fetched) matched by title, alias or physical
                package; image URLs follow the site's public image pattern and are fetched directly
  limitedrun    Limited Run Games publisher store (public Shopify search, featured product image), PS4 only
  pricecharting images retained in audit-out/pricecharting-cover-recovery.json that the old strict gate
                rejected; re-screened under the updated owner standard (minor case framing acceptable)
  launchbox/gameye/pricecharting no-match outcomes are read from retained data and logged, not repeated

Every fetched candidate is screened with the same banner, framing and fingerprint functions as
tools/cover-visual-audit.py (extracted from that file, not copied). Screening is a filter, never an
approval: the owner approves exact images in tools/cover-candidate-gallery.html#batch=replace-<n>.

Writes:
  audit-out/perfect-shelf/recovery/replace-<n>-candidates.json   REPLACE_SOURCE batch for the candidate gallery
  audit-out/perfect-shelf/recovery/research-log.json             durable per identity/source outcomes;
                                                                 later passes skip completed attempts
"""
import ast, colorsys, hashlib, io, json, os, re, sys, unicodedata, urllib.error, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from PIL import Image, ImageChops

CAMPAIGN = sys.argv[1] if len(sys.argv) > 1 else '001'
REFRESH = '--refresh' in sys.argv
REC = 'audit-out/perfect-shelf/recovery'
TARGETS = f'audit-out/perfect-shelf/work/recovery-targets-{CAMPAIGN}.json'
OUT = f'{REC}/replace-{CAMPAIGN}-candidates.json'
LOG = f'{REC}/research-log.json'
UA = 'ShelfCheck-ArtAudit/1.8'
NOW = datetime.now(timezone.utc).isoformat(timespec='seconds')

# Reuse the audit's own image metrics: compile only these function definitions from cover-visual-audit.py.
_src = open('tools/cover-visual-audit.py', encoding='utf-8').read()
_ns = {'colorsys': colorsys, 'Image': Image, 'ImageChops': ImageChops}
for node in ast.parse(_src).body:
    if isinstance(node, ast.FunctionDef) and node.name in ('ps4_banner_score', 'dhash', 'framing'):
        exec(compile(ast.Module([node], []), 'tools/cover-visual-audit.py', 'exec'), _ns)
ps4_banner_score, dhash, framing = _ns['ps4_banner_score'], _ns['dhash'], _ns['framing']

def norm(s):
    s = unicodedata.normalize('NFKD', str(s or ''))
    s = ''.join(c for c in s if not unicodedata.combining(c)).lower()
    s = s.replace('&', ' and ').replace('’', '').replace("'", '').replace('`', '')
    return ' '.join(re.findall(r'[a-z0-9]+', s))

ROMAN = {'2': 'ii', '3': 'iii', '4': 'iv', '5': 'v', 'ii': '2', 'iii': '3', 'iv': '4', 'v': '5'}
def variants(t):
    n = norm(t); out = {n}
    if n.startswith('the '): out.add(n[4:])
    out.add(re.sub(r'\b(2|3|4|5|ii|iii|iv|v)\b', lambda m: ROMAN[m.group(1)], n))
    out.add(n.replace(' and ', ' '))
    return {v for v in out if v}

EDITION_WORDS = set('limited run edition collectors collector deluxe day one launch complete special signature standard anniversary definitive remastered enhanced goty game of the year ultimate premium gold digital bonus steelbook bundle classic hits greatest playstation ps4 reprint variant'.split())
BASE_TITLE_EXTRA = set('the directors cut classic edition'.split())
SKIP_SLUG = re.compile(r'(strategy|guide|controller|headset|card|charger|cable|stand|skin|case-only|manual-only|amiibo|figure|vr-bundle)', re.I)

def estarland_index():
    d = json.load(open(f'{REC}/estarland-ps4-sitemap.json', encoding='utf-8'))
    idx = []
    for p in d['products']:
        if SKIP_SLUG.search(p['slug']): continue
        n = norm(p['slug'].replace('-', ' '))
        if n.endswith(' the'): n = 'the ' + n[:-4]
        idx.append((n, p))
    return idx

def estarland_matches(names, idx):
    """exact title match, or the title followed only by edition words (flagged as an edition variant)."""
    found = {}
    for want in names:
        for n, p in idx:
            for w in (want, 'the ' + want):
                if n == w: found[p['id']] = (p, 'exact')
                elif n.startswith(w + ' ') and set(n[len(w) + 1:].split()) <= EDITION_WORDS:
                    found.setdefault(p['id'], (p, 'edition_variant'))
    return list(found.values())

def estarland_image_urls(p):
    slug, pid = p['slug'], p['id']
    names = [slug]
    if slug.endswith('-The'): names += [slug[:-4], 'The-' + slug[:-4]]
    base = f'https://now.estarland.com/images/products/{pid % 100}/{pid}/PS4-'
    return [base + urllib.parse.quote(n, safe='-._~') + '-large-image.jpg' for n in names]

LRG = 'https://limitedrungames.com'
_last = [0.0]
def get_json(url, tries=3):
    """Polite sequential client: at least 2.5 s between requests; honours 429 Retry-After."""
    import time
    for i in range(tries):
        time.sleep(max(0, _last[0] + 2.5 - time.time())); _last[0] = time.time()
        req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': 'application/json'})
        try:
            with urllib.request.urlopen(req, timeout=15) as r: return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code != 429 or i == tries - 1: raise
            ra = e.headers.get('Retry-After') or ''
            time.sleep(min(60, int(ra) if ra.isdigit() else 20 * (i + 1)))  # never sleep on an unbounded Retry-After

def lrg_norm(title):
    """'Limited Run #371: Fatal Fury: Battle Archives Volume 2 (PS4)' -> 'fatal fury battle archives volume 2'"""
    t = re.sub(r'^\s*limited run\s*#\s*\d+\s*:\s*', '', title, flags=re.I)
    return norm(re.sub(r'\s*\([^)]*\)\s*$', '', t))

def lrg_lookup(names, query):
    """Publisher store (Shopify public search; robots.txt allows it). PS4 products only."""
    d = get_json(f"{LRG}/search/suggest.json?" + urllib.parse.urlencode({'q': query, 'resources[type]': 'product', 'resources[limit]': 10}))
    out = []
    for p in d['resources']['results']['products']:
        if not re.search(r'\bPS4\b', p['title']) or re.search(r'\b(Switch|PS5|Xbox|Vita)\b', p['title']) and not re.search(r'\(PS4\)', p['title']): continue
        n = lrg_norm(p['title']); m = None
        for w in names:
            if n == w or n == 'the ' + w or 'the ' + n == w: m = 'exact'; break
            if n.startswith(w + ' ') and set(n[len(w) + 1:].split()) <= EDITION_WORDS: m = m or 'edition_variant'
            # Store lists the base title for a census edition name ("Lone Survivor" for "...: The Director's Cut").
            if w.startswith(n + ' ') and set(w[len(n) + 1:].split()) <= EDITION_WORDS | BASE_TITLE_EXTRA: m = m or 'base_title'
        if not m: continue
        # The search result carries the product's featured image (normally its front). The per-product JSON
        # endpoint is rate-limited (429, Retry-After 60), so it is not used.
        img = p.get('image') or (p.get('featured_image') or {}).get('url')
        out.append({'handle': p['handle'], 'title': p['title'], 'match': m, 'images': [img.split('?')[0]] if img else []})
    return out

IMAGE_MAGIC = (b'\xff\xd8\xff', b'\x89PNG\r\n\x1a\n', b'GIF87a', b'GIF89a')

def is_image_bytes(b):
    """JPEG, PNG, GIF or WebP by signature (some hosts, e.g. GameEye's CDN, serve covers as application/octet-stream)."""
    return b.startswith(IMAGE_MAGIC) or (b[:4] == b'RIFF' and b[8:12] == b'WEBP')

def fetch(url):
    if not re.match(r'https?://', url):   # a cover shipped in the repository (covers/...): read it from disk
        path = os.path.normpath(url.split('?')[0])
        if os.path.isabs(path) or path.startswith('..') or not os.path.isfile(path): raise ValueError(f'not a repository file: {url}')
        raw = open(path, 'rb').read(8_000_000)
        if not is_image_bytes(raw): raise ValueError('not an image')
        return raw
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=15) as r:
        ctype = r.headers.get('Content-Type') or 'image'
        raw = r.read(8_000_000)
        if 'image' not in ctype and not ('octet-stream' in ctype and is_image_bytes(raw)): raise ValueError('not an image')
        return raw

def screen(url):
    try: raw = fetch(url)
    except Exception as e: return {'url': url, 'error': str(e)[:160]}
    try: im = Image.open(io.BytesIO(raw)).convert('RGB')
    except Exception as e: return {'url': url, 'error': f'undecodable image: {str(e)[:120]}'}
    span, ratio = ps4_banner_score(im)
    fr = framing(im); w, h = im.size
    flags = []
    if not (span >= 0.72 and ratio >= 0.08): flags.append('weak_ps4_banner')
    if min(w, h) < 300: flags.append('low_res')
    if fr['padFrac'] > 0.15: flags.append('padded_or_mockup')
    if fr['contentAspect'] is None or not (0.6 <= fr['contentAspect'] <= 0.92): flags.append('aspect_off')
    return {'url': url, 'sha256': hashlib.sha256(raw).hexdigest(), 'dhash': dhash(im), 'width': w, 'height': h, 'bytes': len(raw),
            'bannerColumnSpan': round(span, 4), 'bannerPixelRatio': round(ratio, 4), **fr,
            'screen': 'PASS' if not flags else 'FLAGGED', 'screenFlags': flags}

def main():
    T = json.load(open(TARGETS, encoding='utf-8'))
    targets = T['targets']
    log = json.load(open(LOG, encoding='utf-8')) if os.path.exists(LOG) else {'about': 'Durable cover research outcomes per identity and source. Later passes skip completed attempts unless --refresh.', 'entries': []}
    nomatch = {(e['id'], e['source']) for e in log['entries'] if e.get('final') and e['result'] == 'no_match'}
    pc = json.load(open('audit-out/pricecharting-cover-recovery.json', encoding='utf-8'))
    lb = json.load(open('audit-out/launchbox-cover-recovery.json', encoding='utf-8'))
    pc_rej = {}
    for x in pc['rejected']: pc_rej.setdefault(x['id'], []).append(x)
    pc_nomatch = {x['id'] for x in pc['noMatch']}; pc_err = {x['id'] for x in pc['errors']}
    lb_state = {**{x['id']: 'no_match' for x in lb['unresolved']}, **{x['id']: 'matched_no_box_front' for x in lb['noFront']}}
    idx = estarland_index()
    # Owner feedback from tools/perfect-shelf-recovery-accept.mjs: rejected images are never offered again,
    # suggested URLs are screened as candidates.
    od_path = f'{REC}/replace-{CAMPAIGN}-owner-decisions.json'
    owner = {e['id']: e for e in json.load(open(od_path, encoding='utf-8'))['entries']} if os.path.exists(od_path) else {}

    # Successful store lookups are cached so reruns do not repeat them; only final no-match outcomes are skipped.
    LRG_CACHE = f'{REC}/limitedrun-lookups.json'
    cache = json.load(open(LRG_CACHE, encoding='utf-8')) if os.path.exists(LRG_CACHE) else {}
    def lrg_for(t):
        if not REFRESH and str(t['id']) in cache: return t['id'], cache[str(t['id'])]
        if not REFRESH and (t['id'], 'limitedrun') in nomatch: return t['id'], None
        names = set()
        for n in [t['title'], *t['aliases'], *[p['title'] for p in t['packages']]]: names |= variants(n)
        try: return t['id'], lrg_lookup(names, re.sub(r'[^\w\s]', ' ', t['title']))
        except Exception as e: return t['id'], {'error': str(e)[:160]}
    lrg = {}
    for n, t in enumerate(targets, 1):
        tid, r = lrg_for(t); lrg[tid] = r
        if isinstance(r, list): cache[str(tid)] = r  # [] = searched, no PS4 match
        if n % 25 == 0:
            json.dump(cache, open(LRG_CACHE, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)  # resumable
            print(f'limitedrun {n}/{len(targets)}', file=sys.stderr, flush=True)
    json.dump(cache, open(LRG_CACHE, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)

    plans = []  # (target, source, candidate dict without metrics)
    newlog = []
    for t in targets:
        tid = t['id']
        def logit(source, result, detail=None, final=True):
            newlog.append({'id': tid, 'title': t['title'], 'source': source, 'campaign': CAMPAIGN, 'at': NOW, 'result': result, 'detail': detail, 'final': final})
        if owner.get(tid, {}).get('suggestedUrl'):
            plans.append((t, 'owner_suggested', {'imageUrl': owner[tid]['suggestedUrl'], 'sourcePage': None, 'match': 'owner_suggested'}))
        for c in t['suppliedCandidates']:
            plans.append((t, 'supplied', {'imageUrl': c['image_url'], 'sourcePage': c.get('source_page'), 'match': 'supplied', 'note': c.get('notes'), 'upstreamStatus': c.get('status')}))
        if REFRESH or (tid, 'estarland') not in nomatch:
            names = set()
            for n in [t['title'], *t['aliases']]: names |= variants(n)
            pk = {}
            for p in t['packages']:
                for v in variants(p['title']): pk[v] = p
            hits = [(p, m, None) for p, m in estarland_matches(names, idx)] + [(p, m, pk[v]) for v in pk for p, m in estarland_matches({v}, idx)]
            seen = set()
            for p, m, via in hits:
                if p['id'] in seen: continue
                seen.add(p['id'])
                plans.append((t, 'estarland', {'imageUrls': estarland_image_urls(p), 'sourcePage': f"https://www.estarland.com/product-description/Playstation4/{p['slug']}/{p['id']}",
                                               'match': m + ('_via_package' if via else ''), 'package': via['title'] if via else None, 'estarlandProduct': p['slug']}))
            if not seen: logit('estarland', 'no_match', 'no PS4 sitemap product matches the title, aliases or package')
        r = lrg.get(tid)
        if isinstance(r, dict): logit('limitedrun', 'error', r['error'], final=False)
        elif r == []: logit('limitedrun', 'no_match', 'no PS4 product in the publisher store search')
        elif r:
            for prod in r:
                for img in prod['images']:
                    plans.append((t, 'limitedrun', {'imageUrl': img, 'sourcePage': f"{LRG}/products/{prod['handle']}", 'match': prod['match'], 'note': prod['title']}))
        for x in pc_rej.get(tid, []):
            plans.append((t, 'pricecharting', {'imageUrl': x['image'], 'sourcePage': x['productUrl'], 'match': x.get('matchMethod') or 'retained_exact', 'note': f"retained; previously rejected by the strict gate ({x.get('region')})"}))
        if tid in pc_nomatch: logit('pricecharting', 'no_match_retained', 'audit-out/pricecharting-cover-recovery.json noMatch')
        elif tid in pc_err: logit('pricecharting', 'error_retained', 'audit-out/pricecharting-cover-recovery.json errors', final=False)
        elif tid not in pc_rej: logit('pricecharting', 'not_targeted_retained', 'no retained PriceCharting outcome for this identity', final=False)
        if tid in lb_state: logit('launchbox', lb_state[tid] + '_retained', 'audit-out/launchbox-cover-recovery.json')
        logit('gameye', 'consulted_at_runtime', 'pinned GameEye retail layer already precedes the manifest in coverFor(); no alternate image')

    # Fetch and screen every planned image (eStarland: first URL variant that serves an image).
    def run(plan):
        t, source, c = plan
        if source == 'estarland':
            res = None
            for u in c['imageUrls']:
                res = screen(u)
                if 'error' not in res: break
            return plan, res
        return plan, screen(c['imageUrl'])
    with ThreadPoolExecutor(max_workers=8) as pool: results = list(pool.map(run, plans))

    by_target = {t['id']: {**{k: t[k] for k in ('id', 'title', 'priority', 'reason', 'bucket', 'current', 'packages')}, 'candidates': []} for t in targets}
    for (t, source, c), res in results:
        tid = t['id']
        c = {k: v for k, v in c.items() if k != 'imageUrls'}
        if 'error' in res:
            # eStarland image names are only published on Cloudflare-challenged product pages, so a failed guess
            # stays retryable and the product page is kept for owner-assisted lookup.
            est = source == 'estarland'
            newlog.append({'id': tid, 'title': t['title'], 'source': source, 'campaign': CAMPAIGN, 'at': NOW, 'result': 'image_url_unknown' if est else 'image_unavailable',
                           'detail': f"{res['url']}: {res['error']}", 'sourcePage': c.get('sourcePage'), 'final': not est and source != 'supplied'})
            if est: by_target[tid].setdefault('ownerLookup', []).append({'source': 'estarland', 'sourcePage': c.get('sourcePage'), 'match': c.get('match')})
            continue
        if res['sha256'] in owner.get(tid, {}).get('rejectedSha256', []):
            newlog.append({'id': tid, 'title': t['title'], 'source': source, 'campaign': CAMPAIGN, 'at': NOW, 'result': 'owner_rejected', 'detail': res['url'], 'final': True}); continue
        if res['sha256'] == t['current']['sha256']:
            newlog.append({'id': tid, 'title': t['title'], 'source': source, 'campaign': CAMPAIGN, 'at': NOW, 'result': 'same_as_current', 'detail': res['url'], 'final': True}); continue
        cand = {'source': source, **c, **res, 'imageUrl': res['url']}
        dup = next((x for x in by_target[tid]['candidates'] if x['sha256'] == cand['sha256']), None)
        if dup:
            dup.setdefault('alsoFrom', []).append({'source': source, 'sourcePage': c.get('sourcePage'), 'imageUrl': res['url']})
            newlog.append({'id': tid, 'title': t['title'], 'source': source, 'campaign': CAMPAIGN, 'at': NOW, 'result': 'same_image_as_' + dup['source'], 'detail': res['url'], 'final': True}); continue
        by_target[tid]['candidates'].append(cand)
        newlog.append({'id': tid, 'title': t['title'], 'source': source, 'campaign': CAMPAIGN, 'at': NOW, 'result': 'candidate_' + res['screen'].lower(), 'detail': res['url'], 'final': True})
    for v in by_target.values():
        cur = v['current']
        for c in v['candidates']:
            c['upgradeNotes'] = []
            if cur.get('width') and c['width'] * c['height'] <= cur['width'] * (cur.get('height') or 0): c['upgradeNotes'].append('not larger than current image')
        v['candidates'].sort(key=lambda c: (c['screen'] != 'PASS', ['owner_suggested', 'supplied', 'estarland', 'limitedrun', 'pricecharting'].index(c['source']), -c['width'] * c['height']))
        v.setdefault('ownerLookup', [])
        v['status'] = 'candidate_ready' if any(c['screen'] == 'PASS' for c in v['candidates']) else 'flagged_only' if v['candidates'] else 'no_candidate'

    # Units: package members whose best candidates share one image become one gallery unit.
    units = []
    rows = sorted(by_target.values(), key=lambda v: (v['priority'], v['title'].lower()))
    for v in rows: units.append({'unit': f"target:{v['id']}", 'identities': [{'id': v['id'], 'title': v['title']}], **v})
    summary = {'campaign': CAMPAIGN, 'generatedAt': NOW, 'targets': len(rows),
               'status': {s: sum(v['status'] == s for v in rows) for s in ('candidate_ready', 'flagged_only', 'no_candidate')},
               'statusByPriority': {p: {s: sum(v['status'] == s and v['priority'] == p for v in rows) for s in ('candidate_ready', 'flagged_only', 'no_candidate')} for p in (1, 2, 3)},
               'candidates': sum(len(v['candidates']) for v in rows),
               'candidatesBySource': {s: sum(c['source'] == s for v in rows for c in v['candidates']) for s in ('owner_suggested', 'supplied', 'estarland', 'limitedrun', 'pricecharting')},
               'passBySource': {s: sum(c['source'] == s and c['screen'] == 'PASS' for v in rows for c in v['candidates']) for s in ('owner_suggested', 'supplied', 'estarland', 'limitedrun', 'pricecharting')}}
    os.makedirs(REC, exist_ok=True)
    summary['campaign'] = f'replace-{CAMPAIGN}'
    json.dump({'summary': summary, 'coverInputsHash': T['coverInputsHash'], 'standard': 'Authentic, readable, straight-on PS4 retail front with the genuine blue PS4 banner; minor plastic case framing acceptable. Screening is not approval.', 'units': units},
              open(OUT, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    # Keep the newest outcome per (id, source, detail); earlier campaigns' entries stay.
    keep = {(e['id'], e['source'], e.get('detail')): e for e in log['entries'] + newlog}
    log['entries'] = sorted(keep.values(), key=lambda e: (e['id'], e['source'], e['at']))
    log['updatedAt'] = NOW
    json.dump(log, open(LOG, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    print(json.dumps(summary, indent=2))

if __name__ == '__main__':
    main()
