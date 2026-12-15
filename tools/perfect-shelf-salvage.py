#!/usr/bin/env python3
"""Operation Perfect Shelf (issue #147): salvage campaign (owner request 2026-12-14, campaign branch only).

The owner reviews artwork quickly and asked for a serious attempt at every outstanding identity: every authentic
package image already found, the image displayed now, and new free sources, each with non-generative corrections
(perspective correction, cropping, border/rim trimming), all shown together so the owner decides. Detector
failures are recorded as notes, never used to discard an attempt. Nothing is promoted, nothing generated.

  python tools/perfect-shelf-salvage.py vgcollect <round> <ids.json>
      New source: VGCollect (public, robots-permitted) PS4 [NA/EU/AU/JP/BR/...] front box art by exact title.
      Polite pace (2 s). Logs to campaign/research-log-<round>.json; nothing else is written.
  python tools/perfect-shelf-salvage.py stores <round> <ids.json>
      New source: retailers with a public Shopify product search (The Game Collection UK, iam8bit, Just For Games FR,
      Video Games Plus CA); same title matching as the campaign 'stores' source. Logs to the same round log.
  python tools/perfect-shelf-salvage.py launchbox2 <round> <ids.json>
      LaunchBox export again with alternate names, spacing-insensitive titles and shorter title forms.
  python tools/perfect-shelf-salvage.py packages <round> <aliases.json>
      Identities with nothing found: search all sources again under the package's own name ({"id": ["name", ...]}).
  python tools/perfect-shelf-salvage.py build <first-batch> <ids.json> [--size 125] [--label TEXT] [--reconsider]
      Pools every image recorded for each identity (all gallery files, every research log, the image shown now,
      VGCollect hits), fetches it once, verifies it, and writes corrected variants to the gitignored
      audit-out/perfect-shelf/work/salvage/. Writes recovery/replace-<n>-candidates.json galleries of --size
      identities. --reconsider marks a reconsideration gallery of owner-deferred identities.

Never re-offered unchanged: an image the owner rejected, deferred or did not choose, the image shown now, and any
image already offered in another gallery (its corrected variants are new images and may be offered). Never offered
at all: images recorded as the wrong game, another platform, key/storefront art or a promotional mock-up.
"""
import hashlib, io, json, os, re, sys, time, glob, collections, urllib.parse, urllib.request, importlib.util
from datetime import datetime, timezone
from concurrent.futures import ThreadPoolExecutor
from PIL import Image

PS = 'audit-out/perfect-shelf'; REC = f'{PS}/recovery'; CAMP = f'{PS}/campaign'; WORK = f'{PS}/work/salvage'
NOW = datetime.now(timezone.utc).isoformat(timespec='seconds')
UA_WEB = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ShelfCheck-ArtAudit/1.8'

def _module(name, path):
    s = importlib.util.spec_from_file_location(name, path); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m

def load(p): return json.load(open(p, encoding='utf-8'))
def dump(o, p): json.dump(o, open(p, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)

# Recorded reasons that mean the image is not this identity's PS4 package at all: never offered, not even corrected.
DENY = re.compile(r'wrong game|not the ps4|playstation 3 box|ps3 box|vita|switch|xbox|different edition|key art|storefront|'
                  r'non-ps4|mock-?up|promotional|bundle (shot|photo)|screenshot|back cover|not hide', re.I)

# ------------------------------------------------------------------------------------------------ VGCollect
VGC = 'https://vgcollect.com'
VGC_PS4 = re.compile(r'browse/(ps4(?:na|eu|au|jp|br|asia|kr|uk)?)"')

def vgc_norm(name, R):
    m = re.match(r'(.*), (the|a|an)\b(.*)$', name, re.I)   # 'Cruel King and the Great Hero, The'
    if m: name = f'{m.group(2)} {m.group(1)}{m.group(3)}'
    return R.norm(name)

def vgc_search(R, title, names, last):
    q = re.sub(r'[^\w\s]', ' ', title).strip()
    wait = 2.0 - (time.time() - last[0])
    if wait > 0: time.sleep(wait)
    last[0] = time.time()
    req = urllib.request.Request(f'{VGC}/search/' + urllib.parse.quote(q), headers={'User-Agent': UA_WEB})
    html = urllib.request.urlopen(req, timeout=30).read().decode('utf-8', 'ignore')
    hits = []
    for blk in re.split(r'<div class="item" id="item_', html)[1:]:
        iid = re.match(r'(\d+)', blk); plat = VGC_PS4.search(blk)
        nm = re.search(r'<div class="item-name">\s*<a href\s*=\s*"[^"]+">([^<]+)</a>', blk)
        if not (iid and plat and nm): continue
        name = nm.group(1).strip(); base = re.sub(r'\s*[\(\[][^\)\]]*[\)\]]\s*$', '', name)
        n = vgc_norm(base, R)
        if n in names or vgc_norm(name, R) in names:
            label = re.search(r'icon-white"></i>\s*([^<]+)</a>', blk)
            hits.append({'item': iid.group(1), 'platform': plat.group(1), 'region': (label.group(1).strip() if label else plat.group(1)),
                         'name': name, 'image': f'{VGC}/images/front-box-art/{iid.group(1)}.jpg', 'page': f'{VGC}/item/{iid.group(1)}'})
    return hits

def cmd_vgcollect(rnd, ids_file):
    R = _module('rec', 'tools/perfect-shelf-recovery.py')
    ids = set(load(ids_file)); titles = {}
    for u in load(f'{PS}/review-queue.json')['units']:
        for x in u['identities']:
            if x['id'] in ids: titles[x['id']] = x['title']
    logp = f'{CAMP}/research-log-{rnd}.json'
    log = load(logp) if os.path.exists(logp) else {'about': f'Perfect Shelf salvage campaign research log, round {rnd}.', 'entries': []}
    done = {e['id'] for e in log['entries'] if e['source'] == 'vgcollect' and e.get('final')}
    last = [0.0]
    for k, i in enumerate(sorted(ids), 1):
        if i in done or i not in titles: continue
        t = titles[i]; names = R.variants(t)
        try: hits = vgc_search(R, t, names, last)
        except Exception as e:
            log['entries'].append({'id': i, 'title': t, 'source': 'vgcollect', 'campaign': rnd, 'at': NOW, 'result': 'error', 'final': False, 'detail': str(e)[:200]})
            if '429' in str(e) or '403' in str(e): print('stopped: VGCollect refused requests'); break
            continue
        if not hits:
            log['entries'].append({'id': i, 'title': t, 'source': 'vgcollect', 'campaign': rnd, 'at': NOW, 'result': 'no_match', 'final': True,
                                   'detail': 'no PS4 item with this exact title in the VGCollect search'})
        for h in hits:
            log['entries'].append({'id': i, 'title': t, 'source': 'vgcollect', 'campaign': rnd, 'at': NOW, 'result': 'found', 'final': True,
                                   'detail': h['image'], 'vgcollect': h})
        if k % 25 == 0:
            dump(log, logp); print(f'{k}/{len(ids)}', flush=True)
    log['updatedAt'] = NOW; dump(log, logp)
    print(collections.Counter(e['result'] for e in log['entries'] if e['source'] == 'vgcollect'))

# ------------------------------------------------------------------------------------------------ more stores
STORES2 = ['www.thegamecollection.net', 'store.iam8bit.com', 'www.shop-justforgames.com', 'www.videogamesplus.ca']

def cmd_stores(rnd, ids_file):
    """Retailers with a public Shopify product search (robots.txt allows it): UK, Canada, France, iam8bit."""
    R = _module('rec', 'tools/perfect-shelf-recovery.py')
    C = _module('camp', 'tools/perfect-shelf-campaign.py'); C.STORES = STORES2
    ids = set(load(ids_file))
    titles = {x['id']: x['title'] for u in load(f'{PS}/review-queue.json')['units'] for x in u['identities'] if x['id'] in ids}
    logp = f'{CAMP}/research-log-{rnd}.json'
    log = load(logp) if os.path.exists(logp) else {'about': f'Perfect Shelf salvage campaign research log, round {rnd}.', 'entries': []}
    done = {e['id'] for e in log['entries'] if e['source'] == 'stores2' and e.get('final')}
    for k, i in enumerate(sorted(titles), 1):
        if i in done: continue
        t = titles[i]; time.sleep(1.0)
        hits = C.store_lookup(R, R.variants(t), re.sub(r'[^\w\s]', ' ', t))
        errs = [h for h, p_, m in hits if m is None]; ok = [(h, p_, m) for h, p_, m in hits if m]
        for h, p_, m in ok:
            log['entries'].append({'id': i, 'title': t, 'source': 'stores2', 'campaign': rnd, 'at': NOW, 'result': 'found', 'final': True, 'detail': p_['image'],
                                   'hit': {'host': h, 'title': p_['title'], 'image': p_['image'], 'match': m, 'page': f"https://{h}/products/{p_['handle']}"}})
        if not ok: log['entries'].append({'id': i, 'title': t, 'source': 'stores2', 'campaign': rnd, 'at': NOW, 'result': 'no_match' if not errs else 'error',
                                          'final': not errs, 'detail': f"no PS4 product in {', '.join(STORES2)}" + (f"; errors: {', '.join(errs)}" if errs else '')})
        if k % 25 == 0: dump(log, logp); print(f'{k}/{len(titles)}', flush=True)
    log['updatedAt'] = NOW; dump(log, logp)
    print(collections.Counter(e['result'] for e in log['entries'] if e['source'] == 'stores2'))

def cmd_launchbox2(rnd, ids_file):
    """LaunchBox again, wider matching: alternate names, punctuation/space-insensitive titles and the campaign's
    shorter title forms (matched on the shorter form: the gallery note asks to confirm the edition). Box - Front only."""
    import zipfile, xml.etree.ElementTree as ET
    R = _module('rec', 'tools/perfect-shelf-recovery.py'); C = _module('camp', 'tools/perfect-shelf-campaign.py')
    ids = set(load(ids_file))
    titles = {x['id']: x['title'] for u in load(f'{PS}/review-queue.json')['units'] for x in u['identities'] if x['id'] in ids}
    games, alts, fronts = {}, collections.defaultdict(list), collections.defaultdict(list)
    with zipfile.ZipFile(f'{PS}/work/launchbox-metadata.zip') as z, z.open('Metadata.xml') as fh:
        for _, el in ET.iterparse(fh):
            tag = el.tag.rsplit('}', 1)[-1]
            if tag == 'Game':
                if (el.findtext('Platform') or '').strip().lower() in ('sony playstation 4', 'playstation 4'): games[el.findtext('DatabaseID')] = el.findtext('Name') or ''
                el.clear()
            elif tag == 'GameAlternateName':
                alts[el.findtext('DatabaseID')].append(el.findtext('AlternateName') or ''); el.clear()
            elif tag == 'GameImage':
                if (el.findtext('Type') or '').strip() == 'Box - Front': fronts[el.findtext('DatabaseID')].append({'file': el.findtext('FileName'), 'region': el.findtext('Region') or ''})
                el.clear()
            elif tag in ('Emulator', 'EmulatorPlatform', 'PlatformAlternateName', 'File'): el.clear()
    compact = lambda x: R.norm(x).replace(' ', '').replace('the', '', 1) if x else ''
    idx = collections.defaultdict(set)
    for gid, n in games.items():
        if not fronts.get(gid): continue
        for nm in [n] + alts.get(gid, []): idx[compact(nm)].add(gid)
    logp = f'{CAMP}/research-log-{rnd}.json'
    log = load(logp) if os.path.exists(logp) else {'about': f'Perfect Shelf salvage campaign research log, round {rnd}.', 'entries': []}
    for i, t in sorted(titles.items()):
        found = {}
        for form, why in [(t, 'alternate name / spacing-insensitive title')] + [(v, f"shorter title '{v}': confirm the edition") for v in C.title_variants(t, R)]:
            for gid in idx.get(compact(form), ()): found.setdefault(gid, why)
        for gid, why in found.items():
            for fr in fronts[gid]:
                log['entries'].append({'id': i, 'title': t, 'source': 'stores2', 'campaign': rnd, 'at': NOW, 'result': 'found', 'final': True, 'detail': C.LB_IMG + fr['file'],
                                       'hit': {'host': 'launchbox', 'title': games[gid] + (f" [{fr['region']}]" if fr['region'] else ''), 'image': C.LB_IMG + fr['file'], 'match': why,
                                               'page': f'https://gamesdb.launchbox-app.com/games/details/{gid}'}})
        if not found: log['entries'].append({'id': i, 'title': t, 'source': 'launchbox2', 'campaign': rnd, 'at': NOW, 'result': 'no_match', 'final': True,
                                             'detail': 'no PS4 game by name, alternate name or shorter title form with a Box - Front image'})
    log['updatedAt'] = NOW; dump(log, logp)
    print(collections.Counter(e['result'] for e in log['entries']))

def cmd_packages(rnd, alias_file):
    """Blockers: search every source again under the physical package's own name (compilations, collector packs,
    alternate titles). alias_file: {"<id>": ["package name", ...]}. A hit is the package that carries the identity;
    the gallery note says so. Sources: PriceCharting (exact PS4 product), LaunchBox, VGCollect, the Shopify stores."""
    import urllib.parse as up
    R = _module('rec', 'tools/perfect-shelf-recovery.py'); sys.argv = [sys.argv[0], rnd]
    PC = _module('pc', 'tools/pricecharting-cover-recovery.py'); C = _module('camp', 'tools/perfect-shelf-campaign.py')
    lb = load(f'{PS}/work/launchbox-ps4-index.json')['games']
    al = {int(k): v for k, v in load(alias_file).items()}
    titles = {x['id']: x['title'] for u in load(f'{PS}/review-queue.json')['units'] for x in u['identities'] if x['id'] in al}
    logp = f'{CAMP}/research-log-{rnd}.json'
    log = load(logp) if os.path.exists(logp) else {'about': f'Perfect Shelf salvage campaign research log, round {rnd} (package names).', 'entries': []}
    last = [0.0]
    def hit(i, host, title, image, page, match):
        log['entries'].append({'id': i, 'title': titles[i], 'source': 'stores2', 'campaign': rnd, 'at': NOW, 'result': 'found', 'final': True, 'detail': image,
                               'hit': {'host': host, 'title': title, 'image': image, 'match': match, 'page': page}})
    for i, names in sorted(al.items()):
        n0 = len(log['entries'])
        for nm in names:
            why = f"package '{nm}': the physical release that carries this game"
            vs = R.variants(nm); compact = {v.replace(' ', '') for v in vs}
            for g in lb:
                if R.norm(g['name']) in vs or R.norm(g['name']).replace(' ', '') in compact:
                    for fr in g['fronts']: hit(i, 'launchbox', g['name'], C.LB_IMG + fr['file'], f"https://gamesdb.launchbox-app.com/games/details/{g['id']}", why)
            try:
                for h in vgc_search(R, nm, vs, last): hit(i, 'vgcollect', f"{h['name']} [{h['region']}]", h['image'], h['page'], why)
            except Exception as e: print('vgc', i, e)
            try:
                time.sleep(3); final, raw = PC.request(PC.SEARCH + up.quote(nm + ' Playstation 4'), retries=1)
                for c in [c for c in PC.parse_candidates(final, raw) if PC.norm(c['title']) in vs][:2]:
                    img = c.get('image')
                    if not img:
                        time.sleep(3); fu, fr_ = PC.request(c['url'], retries=1); pc_ = PC.parse_candidates(fu, fr_); img = pc_[0].get('image') if pc_ else None
                    if img: hit(i, 'pricecharting', f"{c['title']} ({c['region']})", img, c['url'], why)
            except Exception as e: print('pc', i, str(e)[:80])
            for hosts in (C.STORES, STORES2):
                C.STORES = hosts
                for h, p_, m in C.store_lookup(R, vs, re.sub(r'[^\w\s]', ' ', nm)):
                    if m: hit(i, h, p_['title'], p_['image'], f"https://{h}/products/{p_['handle']}", why)
        if len(log['entries']) == n0:
            log['entries'].append({'id': i, 'title': titles[i], 'source': 'packages', 'campaign': rnd, 'at': NOW, 'result': 'no_match', 'final': True,
                                   'detail': 'no PS4 front under: ' + '; '.join(names) + ' (PriceCharting, LaunchBox, VGCollect, 9 stores)'})
        print(i, titles[i][:30], len(log['entries']) - n0, flush=True)
        dump(log, logp)

# ------------------------------------------------------------------------------------------------ pool
def build_pool(targets):
    """Every image recorded for each target identity: {id: {url: meta}}, plus the per-identity never-offer sets."""
    pool = collections.defaultdict(dict)
    def add(i, url, **meta):
        if not url or not re.match(r'https?://', url): return
        cur = pool[i].setdefault(url, {'url': url})
        for k, v in meta.items():
            if v and not cur.get(k): cur[k] = v
    files = glob.glob(f'{REC}/*-candidates.json') + glob.glob(f'{REC}/superseded/*-candidates.json')
    for f in files:
        d = load(f)
        for u in d.get('units', []) + d.get('consolidatedUnits', []):
            if u.get('id') not in targets: continue
            for c in u.get('candidates', []):
                url = c.get('imageUrl') or c.get('url')
                if c.get('derivedFrom'): url = c['derivedFrom'].get('imageUrl')   # a correction: pool its source instead
                add(u['id'], url, source=(c.get('derivedFrom') or {}).get('source') or c.get('source'), sourcePage=c.get('sourcePage'),
                    match=c.get('match'), region=c.get('region'), note=c.get('note'), seenIn=os.path.basename(f).replace('-candidates.json', ''))
    deny, why = collections.defaultdict(set), {}
    for f in sorted(glob.glob(f'{CAMP}/research-log*.json')) + [f'{REC}/research-log.json']:
        if not os.path.exists(f): continue
        for e in load(f).get('entries', []):
            i = e.get('id')
            if i not in targets: continue
            d = e.get('detail') or ''
            if e['source'] == 'vgcollect' and e['result'] == 'found':
                h = e['vgcollect']; add(i, h['image'], source='vgcollect', sourcePage=h['page'], region=h['region'], note=h['name'], match='exact title'); continue
            if e['source'] == 'stores2' and e['result'] == 'found':
                h = e['hit']; add(i, h['image'], source=h['host'], sourcePage=h['page'], note=h['title'], match=h['match']); continue
            if d.startswith('corrected ') or not d.startswith('http'): continue
            url = d.split(' ')[0].split('?')[0] if ' ' in d else d
            if e['result'] in ('excluded_after_visual_review', 'not_offered_raw', 'already_excluded'):
                reason = d.split('): ', 1)[-1]
                if DENY.search(reason): deny[i].add(url); why[(i, url)] = reason; continue
                add(i, d.split(' ')[0], source=e['source'], qcNote=reason)
            elif e['result'].startswith('candidate_') or e['result'] == 'already_offered_or_shown':
                add(i, d.split(' ')[0], source=e['source'])
    for i in targets:
        for u in list(pool[i]):
            if u.split('?')[0] in deny[i]: pool[i].pop(u)
    return pool, why

def never_raw():
    """sha256 values never re-offered unchanged: anything already offered in a gallery, and owner-decided images."""
    L = load(f'{CAMP}/research-ledger.json')
    offered = {o['sha256'] for v in L['identities'].values() for o in v['offered']}
    owner_rej = {o['sha256'] for v in L['identities'].values() for o in v['offered'] if o.get('verdict') in ('rejected', 'defer', 'not chosen (another accepted)')}
    for f in glob.glob(f'{REC}/*-owner-decisions.json'):
        d = load(f)['entries']; d = d if isinstance(d, list) else list(d.values())
        for x in d: owner_rej |= set(x.get('rejectedSha256') or [])
    for e in load('audit-out/cover-approval-ledger.json')['entries']:
        if e.get('sha256') and e['decision'] != 'APPROVE': owner_rej.add(e['sha256'])
    return offered, owner_rej

# ------------------------------------------------------------------------------------------------ variants
MAXC = 14   # options per identity in a gallery
INSET = 0.025   # rim trim: 2.5% per side (thin plastic case rim); a crop, nothing added

def jpeg(im, comment):
    buf = io.BytesIO(); im.save(buf, 'JPEG', quality=92, optimize=True, subsampling=0, comment=comment.encode('utf-8')); return buf.getvalue()

def inset(im, f=INSET, top=None):
    w, h = im.size; t = f if top is None else top
    return im.crop((round(w * f), round(h * t), w - round(w * f), h - round(h * f)))

def variants_for(T, R, raw, url, sha):
    """Non-generative corrections of one source image: [(kind, PIL image, checks, recipe)]."""
    out = []
    src = Image.open(io.BytesIO(raw)); src.load()
    rgba = src.convert('RGBA')
    flat = Image.new('RGBA', rgba.size, (255, 255, 255, 255)); flat.alpha_composite(rgba); flat = flat.convert('RGB')
    try: quad, problems, metrics = T.rectify_front(rgba)
    except Exception as e: quad, problems = None, [f'perspective failed: {str(e)[:80]}']
    if quad:
        try:
            _, rim = T.render_rectified(raw, quad)
            out.append(('perspective', rim, problems, {'method': 'perspective', 'quad': quad}))
            out.append(('perspective_trim', inset(rim), problems, {'method': 'perspective+inset', 'quad': quad, 'inset': INSET}))
        except Exception: pass
    try: box, steps, cproblems = T.derive_crop(flat)
    except Exception as e: box, cproblems = None, [str(e)[:80]]
    crops = []
    if box and (box[2] - box[0]) * (box[3] - box[1]) < 0.995 * flat.size[0] * flat.size[1]:
        c = flat.crop(box)
        crops = [('crop', c, cproblems, {'method': 'crop', 'box': list(box)}),
                 ('crop_trim', inset(c), cproblems, {'method': 'crop+inset', 'box': list(box), 'inset': INSET})]
    elif box:   # flat already: rim trim of the whole image
        crops = [('trim', inset(flat), cproblems, {'method': 'inset', 'inset': INSET})]
    # One correction family per source image: a clean flat crop beats a doubtful perspective; otherwise the
    # perspective correction when a front face was found; otherwise the crop with its detector notes.
    if crops and not cproblems: return crops
    if out: return out
    return crops

# ------------------------------------------------------------------------------------------------ build
def cmd_build(first, ids_file, size=125, label=None, reconsider=False):
    R = _module('rec', 'tools/perfect-shelf-recovery.py')
    sys.argv = [sys.argv[0], 'salvage']
    T = _module('tw', 'tools/perfect-shelf-tweak.py')
    ids = load(ids_file)
    q = load(f'{PS}/review-queue.json')
    live = {x['id']: {'url': x['url'], 'sha256': u['sha256'] if x['url'] else None, 'source': u.get('source'), 'display': u.get('display'),
                      'auto': u.get('auto'), 'autoReason': u.get('autoReason'), 'width': u.get('width'), 'height': u.get('height')}
            for u in q['units'] for x in u['identities']}
    titles = {x['id']: x['title'] for u in q['units'] for x in u['identities']}
    back = {r['id']: r for r in load(f'{PS}/quality-003/unresolved-recovery-backlog.json')['identities']}
    approved = {e['id'] for e in load('audit-out/cover-approval-ledger.json')['entries'] if e['decision'] == 'APPROVE'}
    ids = [i for i in ids if i not in approved]; targets = set(ids)   # the 782 owner approvals are never touched
    pool, why = build_pool(targets)
    offered, owner_rej = never_raw()
    # The image displayed now: corrected variants only (authentic package sources; synthetic title cards and key art are skipped).
    for i in targets:
        c = live.get(i) or {}
        if c.get('url') and c.get('display') not in ('SYNTHETIC', 'NONE', 'BLANK', None) and c.get('source') not in ('CURATED_TITLE', 'LEGACY_IGDB'):
            pool[i].setdefault(c['url'], {'url': c['url'], 'source': 'current', 'match': 'image displayed now', 'isCurrent': True})
    urls = sorted({u for i in targets for u in pool[i]})
    print(f'{len(targets)} identities, {len(urls)} source images to fetch', flush=True)
    def get(u):
        try: return u, R.fetch(u), None
        except Exception as e: return u, None, str(e)[:120]
    with ThreadPoolExecutor(6) as ex: fetched = {u: (raw, err) for u, raw, err in ex.map(get, urls)}
    os.makedirs(WORK, exist_ok=True)
    units, attempts, blockers = [], [], {}
    for i in ids:
        title = titles.get(i, str(i)); cur = live.get(i) or {}; cands = []; seen = set()
        if cur.get('sha256'): seen.add(cur['sha256'])
        srcs = sorted(pool[i].values(), key=lambda m: (m.get('isCurrent', False), m.get('source') != 'vgcollect', m['url']))
        for m in srcs:
            raw, err = fetched.get(m['url'], (None, 'not fetched'))
            rec = {'id': i, 'sourceUrl': m['url'], 'source': m.get('source')}
            if raw is None: attempts.append({**rec, 'result': 'unavailable', 'why': err}); continue
            sha = hashlib.sha256(raw).hexdigest()
            try: im = Image.open(io.BytesIO(raw)).convert('RGB')
            except Exception: attempts.append({**rec, 'result': 'undecodable'}); continue
            seen_before = sha in offered or sha in owner_rej or sha == cur.get('sha256')
            verdict = ('rejected/deferred by owner' if sha in owner_rej else 'already offered in another gallery' if sha in offered
                       else 'image displayed now' if sha == cur.get('sha256') else 'never offered')
            base = {'source': m.get('source'), 'match': m.get('match'), 'sourcePage': m.get('sourcePage'), 'region': m.get('region')}
            notes = ([f"Earlier visual note: {m['qcNote']}."] if m.get('qcNote') else []) + ([f"Region: {m['region']}."] if m.get('region') and m['region'] not in ('North America', 'US/NTSC', 'PS4 [NA]') else [])
            span, ratio = R.ps4_banner_score(im)
            portrait = 0.55 <= im.size[0] / im.size[1] <= 1.0
            if not seen_before and sha not in seen and min(im.size) >= 120 and portrait and (span >= 0.35 or ratio >= 0.03):
                seen.add(sha)
                cands.append({**base, 'imageUrl': m['url'], 'url': m['url'], 'sha256': sha, 'width': im.size[0], 'height': im.size[1],
                              'bannerColumnSpan': round(span, 4), 'bannerPixelRatio': round(ratio, 4),
                              'screen': 'PASS' if span >= 0.72 and ratio >= 0.08 and min(im.size) >= 300 else 'FLAG',
                              'screenFlags': (['weak_ps4_banner'] if not (span >= 0.72 and ratio >= 0.08) else []) + (['low_res'] if min(im.size) < 300 else []),
                              'note': f"Original image from {m.get('source')}" + (f" ({m['note']})" if m.get('note') else '') + '.', 'upgradeNotes': notes, 'kind': 'original'})
            try: vs = variants_for(T, R, raw, m['url'], sha)
            except Exception as e: attempts.append({**rec, 'result': 'correction_error', 'why': str(e)[:120]}); vs = []
            for kind, vim, problems, recipe in vs:
                if min(vim.size) < 150: continue
                vspan, vratio = R.ps4_banner_score(vim)
                if not (vspan >= 0.35 or vratio >= 0.03): attempts.append({**rec, 'result': f'{kind}_no_ps4_banner'}); continue   # screenshot, back or key art
                asp = vim.size[0] / vim.size[1]
                if not 0.55 <= asp <= 1.0: attempts.append({**rec, 'result': f'{kind}_off_shape', 'why': f'aspect {asp:.2f}'}); continue
                attr = f"ShelfCheck {recipe['method']} of {m['url']} (sha256 {sha}); nothing generated"
                data = jpeg(vim, attr); vsha = hashlib.sha256(data).hexdigest()
                if vsha in seen or vsha in owner_rej or vsha in offered: continue
                seen.add(vsha)
                path = f'{WORK}/{i}-{vsha[:12]}-{kind}.jpg'; open(path, 'wb').write(data)   # named by its own hash: never overwritten
                span, ratio = R.ps4_banner_score(vim)
                checks = [str(p) for p in problems][:4]
                cands.append({**base, 'source': f"corrected_{m.get('source')}", 'imageUrl': path, 'sha256': vsha, 'width': vim.size[0], 'height': vim.size[1],
                              'bannerColumnSpan': round(span, 4), 'bannerPixelRatio': round(ratio, 4),
                              'screen': 'PASS' if span >= 0.72 and ratio >= 0.08 and not checks and min(vim.size) >= 300 else 'FLAG',
                              'screenFlags': (['weak_ps4_banner'] if not (span >= 0.72 and ratio >= 0.08) else []) + (['detector_checks_failed'] if checks else []),
                              'note': {'perspective': 'Perspective-corrected front face', 'perspective_trim': 'Perspective-corrected, then 2.5% trimmed per side (case rim)',
                                       'crop': 'Cropped to the front (padding/case edges cut, same pixels)', 'crop_trim': 'Cropped, then 2.5% trimmed per side (case rim)',
                                       'trim': '2.5% trimmed per side (case rim), same pixels'}[kind] + f" of the {verdict} {m.get('source')} image.",
                              'upgradeNotes': notes + ([f"Detector notes (not used to discard): {'; '.join(checks)}"] if checks else []),
                              'derivedFrom': {'imageUrl': m['url'], 'sha256': sha, 'source': m.get('source'), 'ownerVerdict': verdict},
                              'recipe': {**recipe, 'sourceUrl': m['url'], 'sourceSha256': sha, 'encode': 'JPEG q92 optimize subsampling=0'}, 'kind': kind})
            attempts.append({**rec, 'result': 'ok', 'variants': [k for k, *_ in vs]})
        if not cands:
            br = back.get(i, {})
            blockers[i] = {'id': i, 'title': title, 'displayedNow': cur.get('display'), 'currentSource': cur.get('source'),
                           'sourcesInPool': len(pool[i]), 'deniedImages': [{'url': u, 'reason': r} for (j, u), r in why.items() if j == i]}
            continue
        cands.sort(key=lambda c: (c['screen'] != 'PASS', c['kind'] != 'original', -(c['width'] * c['height'])))
        if len(cands) > MAXC:   # keep the gallery reviewable: passing first, then the largest; the rest are recorded
            attempts.append({'id': i, 'result': 'trimmed_from_gallery', 'dropped': [c['sha256'] for c in cands[MAXC:]]}); cands = cands[:MAXC]
        br = back.get(i, {})
        units.append({'unit': f'replace:{i}', 'identities': [{'id': i, 'title': title}], 'id': i, 'title': title,
                      'priority': {'missing artwork': 1, 'REPLACE backlog (owner rejected the image shown)': 2}.get(br.get('group'), 4 if 'visual' in (br.get('group') or '') else 3),
                      'bucket': br.get('group') or 'owner-deferred reconsideration', 'reason': cur.get('autoReason'), 'current': cur, 'packages': [], 'ownerLookup': [],
                      'status': 'candidate_ready' if any(c['screen'] == 'PASS' for c in cands) else 'flagged_only', 'candidates': cands})
    units.sort(key=lambda u: (u['priority'], u['title'].lower()))
    n0 = int(first); batches = []
    for k in range(0, len(units), size):
        chunk = units[k:k + size]; name = f'replace-{n0 + k // size:03d}'
        for s, u in enumerate(chunk, 1): u['seq'] = s
        summary = {'campaign': name, 'generatedAt': NOW, 'round': label or 'salvage: every recorded image + current + VGCollect, with corrections',
                   'reconsideration': reconsider, 'targets': len(chunk), 'units': len(chunk), 'candidates': sum(len(u['candidates']) for u in chunk),
                   'pass': sum(c['screen'] == 'PASS' for u in chunk for c in u['candidates']),
                   'originals': sum(c['kind'] == 'original' for u in chunk for c in u['candidates']),
                   'corrected': sum(c['kind'] != 'original' for u in chunk for c in u['candidates']),
                   'byPriority': dict(collections.Counter(u['bucket'] for u in chunk))}
        dump({'summary': summary, 'coverInputsHash': q['coverInputsHash'],
              'standard': ('Salvage gallery: every authentic package image found for the identity and non-generative corrections of it '
                           '(perspective correction, cropping, rim trimming). Detector checks are shown as notes, not used to discard. '
                           'Nothing generated or reconstructed. Screening is not approval.' + (' Reconsideration of owner-deferred identities: '
                           'only images that changed (corrections or new sources) are offered.' if reconsider else '')),
              'units': chunk}, f'{REC}/{name}-candidates.json')
        batches.append((name, len(chunk), summary['candidates']))
    dump({'generatedAt': NOW, 'ids': ids, 'batches': batches, 'blockers': list(blockers.values()), 'attempts': attempts},
         f'{PS}/work/salvage-build-{first}.json')
    print(json.dumps({'batches': batches, 'noCandidate': len(blockers), 'attempts': collections.Counter(a['result'] for a in attempts)}, indent=1))

if __name__ == '__main__':
    a = sys.argv[1:]
    if a[0] == 'vgcollect': cmd_vgcollect(a[1], a[2])
    elif a[0] == 'stores': cmd_stores(a[1], a[2])
    elif a[0] == 'launchbox2': cmd_launchbox2(a[1], a[2])
    elif a[0] == 'packages': cmd_packages(a[1], a[2])
    elif a[0] == 'build':
        size = int(a[a.index('--size') + 1]) if '--size' in a else 125
        label = a[a.index('--label') + 1] if '--label' in a else None
        cmd_build(a[1], a[2], size, label, '--reconsider' in a)
