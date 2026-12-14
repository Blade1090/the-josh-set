#!/usr/bin/env python3
"""Operation Perfect Shelf campaign 003 (issue #147): candidate screening with the image detectors.

python tools/perfect-shelf-quality-candidates.py <n> [--also-ids <ids.json>]

--also-ids (overnight 2026-12-14 campaign branch): also target these detector-verified identities, whose displayed
cover failed the owner standard on visual inspection; they form group 5 and enter the backlog.

Targets: every INCLUDED identity without owner-approved art whose cover is not verified, from the census audit
(audit-out/perfect-shelf/quality-003/census-audit.json), in owner priority order:
  1 REPLACE backlog: ledger REPLACE / REPLACE_SOURCE / TWEAK_CURRENT (the owner already rejected what is shown)
  2 missing artwork (COVER NEEDED)
  3 synthetic recreation or hidden key art
  4 newly flagged by the detectors (the old banner heuristic passed them as GOOD)
Owner-approved identities are never targeted. Owner-deferred identities (ledger DEFER, or DEFER in a gallery) are
skipped unless audit-out/perfect-shelf/recovery/owner-reconsiderations.json lists them for this batch.

Candidates:
  * images already retained in the repository for the identity and never shown: every cover layer (manifest,
    overrides, GameEye retail, LaunchBox by id and title, PriceCharting, product inherit, title map, cover-art-v080)
    and the retained recovery files (PriceCharting exact / alias / vetted edition / compilation, LaunchBox,
    weekend remediation, synthetic-tier research);
  * replace-<n>-candidates.json from `perfect-shelf-campaign.py round <n> ... --ids` (new PriceCharting research);
  * rectify-<n>-candidates.json from `perfect-shelf-tweak.py <n> --rectify auto --from current` (corrections);
  * candidates of earlier galleries the owner never decided on, carried forward with their sourceGallery while the
    identity has no owner decision in any gallery (tools/perfect-shelf-recovery-test.mjs enforces the same rule).
Every candidate must pass, in order:
  - not an image the owner rejected: not the same sha256 or URL as any ledger REPLACE-type decision (current or
    history) or a NONE_SUITABLE gallery decision, and no difference hash within DHASH_NEAR bits of one rejected
    for the same identity (perceptual match);
  - not excluded after visual review in a campaign log, not offered in an earlier gallery, not the image shown now;
  - the detectors (tools/lib/cover_detectors.py): verdict FLAT_FRONT. Anything flagged is refused and logged.
Outputs:
  recovery/replace-<n>-candidates.json, recovery/rectify-<n>-candidates.json  (screened in place; gallery batches)
  quality-003/candidate-screen-<n>.json   every candidate considered, with its outcome
  quality-003/manual-intervention-<n>.json  identities with no acceptable candidate, and what was tried
  quality-003/earlier-open-candidates.json  undecided candidates still open in earlier galleries, screened
Nothing here approves, promotes or changes production artwork.
"""
import glob, json, os, re, subprocess, sys, collections
from datetime import datetime, timezone

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lib'))
import cover_detectors as D  # noqa: E402
_spec = __import__('importlib.util').util.spec_from_file_location('cqa', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cover-quality-audit.py'))
Q = __import__('importlib.util').util.module_from_spec(_spec); _spec.loader.exec_module(Q)

N = sys.argv[1] if len(sys.argv) > 1 else '020'
PS, REC = 'audit-out/perfect-shelf', 'audit-out/perfect-shelf/recovery'
OUT = f'{PS}/quality-003'
NOW = datetime.now(timezone.utc).isoformat(timespec='seconds')
DHASH_NEAR = 6
REJECT_TYPES = ('REPLACE', 'REPLACE_SOURCE', 'TWEAK_CURRENT')
RETAINED = ['pricecharting-cover-recovery', 'pricecharting-alias-cover-recovery', 'pricecharting-vetted-edition-recovery',
            'compilation-pricecharting-cover-recovery', 'launchbox-cover-recovery', 'weekend-cover-remediation', 'synthetic-cover-candidates']
LAYERS_JS = r"""
import fs from 'node:fs'; import vm from 'node:vm';
import { loadRuntimeCensus, norm } from './tools/lib/runtime-census.mjs';
const ev = (f, seed = {}) => { if (!fs.existsSync(f)) return {}; const c = { window: { ...seed }, console: { log() {}, warn() {} } }; vm.createContext(c); vm.runInContext(fs.readFileSync(f, 'utf8'), c); return c.window; };
const man = ev('covers-manifest.js'), ov = ev('cover-overrides.js', { SHELFCHECK_COVERS: { ...(man.SHELFCHECK_COVERS || {}) }, SHELFCHECK_PRODUCT_COVERS: man.SHELFCHECK_PRODUCT_COVERS || {} });
const lb = ev('cover-launchbox-retail.js');
const byId = { manifest: man.SHELFCHECK_COVERS || {}, override: ov.SHELFCHECK_COVERS || {}, gameye: ev('cover-gameye-retail.js').SHELFCHECK_GAMEYE_RETAIL || {}, launchbox: lb.SHELFCHECK_LAUNCHBOX_COVERS || {} };
const src = fs.readFileSync('cover-art-v080.js', 'utf8');
const byTitle = { launchbox_title: lb.SHELFCHECK_LAUNCHBOX_TITLES || {}, pricecharting: ev('cover-pricecharting-retail.js').SHELFCHECK_PRICECHARTING_COVERS || {},
  product_inherit: ev('cover-product-inherit.js').SHELFCHECK_PRODUCT_INHERIT_COVERS || {}, title_map: ev('cover-title-overrides.js').SHELFCHECK_TITLE_COVERS || {},
  cover_art_v080: JSON.parse(`{${(src.match(/const titleCovers=\{([\s\S]*?)\n\s*\};/) || [, ''])[1]}}`) };
const census = await loadRuntimeCensus(); const out = {};
for (const x of census.items.filter((v) => v.set === 'INCLUDED')) {
  const l = [];
  for (const [k, m] of Object.entries(byId)) if (m[x.id]) l.push([k, m[x.id]]);
  for (const [k, m] of Object.entries(byTitle)) if (m[norm(x.title)]) l.push([k, m[norm(x.title)]]);
  out[x.id] = l;
}
process.stdout.write(JSON.stringify(out));
"""


def load(p): return json.load(open(p, encoding='utf-8'))
def save(p, d):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8', newline='\n') as f: json.dump(d, f, indent=1, ensure_ascii=False); f.write('\n')
def entries(p):
    e = load(p)['entries']; return e if isinstance(e, list) else list(e.values())
def ham(a, b): return bin(int(a, 16) ^ int(b, 16)).count('1')


def retained_urls():
    """id -> [(origin, url)] from the cover layers and the retained recovery files."""
    res = subprocess.run(['node', '--input-type=module', '-e', LAYERS_JS], capture_output=True, text=True, encoding='utf-8', check=True)
    out = collections.defaultdict(list)
    for i, l in json.loads(res.stdout).items():
        for k, u in l:
            if isinstance(u, str) and u: out[int(i)].append((f'layer:{k}', u))
    def walk(o, ctx, name, section):
        if isinstance(o, dict):
            i = o['id'] if isinstance(o.get('id'), int) else ctx
            for k, v in o.items():
                if k in ('url', 'image', 'bestLegitimateArt', 'candidate') and isinstance(v, str) and re.match(r'https?://', v) and i is not None:
                    if 'pricecharting.com/game/' in v or 'launchbox-app.com/games/' in v: continue   # product pages, not images
                    out[i].append((f'retained:{name}:{section}', v))
                else: walk(v, i, name, section)
        elif isinstance(o, list):
            for v in o: walk(v, ctx, name, section)
    for name in RETAINED:
        d = load(f'audit-out/{name}.json')
        for section, v in (d.items() if isinstance(d, dict) else [('rows', d)]):
            walk(v, None, name, section)
    return out


def main():
    A = load(f'{OUT}/census-audit.json')
    rows = {r['id']: r for r in A['rows']}
    L = load('audit-out/cover-approval-ledger.json')
    led = {e['id']: e for e in L['entries']}
    meta = Q.layer_meta()
    # ---- owner memory: rejected images (sha / url / dhash per identity) and deferred identities
    rej_sha, rej_url, rej_ids_sha = set(), set(), collections.defaultdict(set)
    for e in L['entries'] + L['history']:
        if e['decision'] in REJECT_TYPES:
            if e.get('sha256'): rej_sha.add(e['sha256']); rej_ids_sha[e['id']].add(e['sha256'])
            if e.get('url'): rej_url.add(e['url'].split('?')[0])
    deferred = {e['id'] for e in L['entries'] + L['history'] if e['decision'] == 'DEFER' and e.get('decidedBy', 'owner') == 'owner'
                and led.get(e['id'], {}).get('decision') != 'APPROVE'}
    cand_files = {os.path.basename(p)[:-len('-candidates.json')]: p for p in glob.glob(f'{REC}/*-candidates.json')}
    for p in glob.glob(f'{REC}/*-owner-decisions.json'):
        b = os.path.basename(p)[:-len('-owner-decisions.json')]
        units = {u['id']: u for u in load(cand_files[b])['units']} if b in cand_files else {}
        for d in entries(p):
            if d['decision'] == 'DEFER': deferred.add(d['id'])
            if d['decision'] == 'NONE_SUITABLE':
                shas = set(d.get('rejectedSha256') or []) or {c['sha256'] for c in units.get(d['id'], {}).get('candidates', [])}
                for s in shas: rej_sha.add(s); rej_ids_sha[d['id']].add(s)
                for c in units.get(d['id'], {}).get('candidates', []):
                    if c['sha256'] in shas and re.match(r'https?://', c.get('imageUrl') or ''): rej_url.add(c['imageUrl'].split('?')[0])
    deferred -= set(meta)
    recon_f = f'{REC}/owner-reconsiderations.json'
    recon = {r['id'] for r in load(recon_f)['entries'] if r.get('batch') in (f'replace-{N}', f'rectify-{N}')} if os.path.exists(recon_f) else set()
    # campaign exclusions and every image offered in an earlier gallery
    excluded = set()
    for p in glob.glob(f'{PS}/campaign/research-log-*.json'):
        for e in entries(p):
            if e.get('result') in ('excluded_after_visual_review', 'superseded_by_correction', 'not_offered_raw'):
                for m in re.findall(r'\(([0-9a-f]{12})\)', e.get('detail') or ''): excluded.add((e['id'], m))
                u = (e.get('detail') or '').split(' ')
                if u: excluded.add((e['id'], (u[1] if u[0] == 'corrected' and len(u) > 1 else u[0]).split('?')[0]))
    earlier = collections.defaultdict(set)
    # An earlier candidate the owner never decided on may be carried forward into this consolidated gallery (it names
    # its sourceGallery), but only while the identity has no owner decision in any gallery (recovery test rule).
    decided_ids = {d['id'] for p in glob.glob(f'{REC}/*-owner-decisions.json') for d in entries(p)}
    carry = {}
    for b, p in sorted(cand_files.items()):
        if b in (f'replace-{N}', f'rectify-{N}'): continue
        for u in load(p)['units']:
            for c in u['candidates']:
                earlier[u['id']].add(c['sha256'])
                if u['id'] not in decided_ids and not b.startswith('tweak') and (re.match(r'https?://', c.get('imageUrl') or '') or os.path.exists(c.get('imageUrl') or '')):
                    carry.setdefault((u['id'], c['sha256']), (b, c))
    # ---- targets in owner priority order
    # --also-ids <file> (overnight 2026-12-14 campaign branch): detector-verified identities whose displayed cover failed
    # the owner standard on visual inspection (overnight-2026-12-14/phase2-inspection-verified.json: provisional art,
    # case borders, shrink-wrap photos, low quality). They join the targets as group 5 and therefore the backlog.
    # Owner-approved, layer and owner-deferred identities are never added.
    also = set(load(sys.argv[sys.argv.index('--also-ids') + 1])) if '--also-ids' in sys.argv else set()
    def group(r):
        if r['ledger'] in REJECT_TYPES: return 1
        if r['state'] == 'MISSING': return 2
        if r['state'] in ('UNRESOLVED_SYNTHETIC', 'UNRESOLVED_UNFETCHABLE', 'UNRESOLVED_UNREADABLE'): return 3
        if r['state'] == 'AUTO_VERIFIED' and r['id'] in also: return 5
        return 4
    GROUPS = {1: 'REPLACE backlog (owner rejected the image shown)', 2: 'missing artwork', 3: 'synthetic recreation / hidden key art', 4: 'newly flagged by the detectors',
              5: 'detector-verified but below the owner standard on visual inspection (overnight 2026-12-14)'}
    targets = {i: r for i, r in rows.items() if (r['state'] not in ('OWNER_APPROVED', 'AUTO_VERIFIED') or (r['state'] == 'AUTO_VERIFIED' and i in also)) and i not in meta}
    skipped_deferred = sorted(i for i in targets if i in deferred and i not in recon)
    for i in skipped_deferred: targets.pop(i)
    # ---- candidate pool
    pool = collections.defaultdict(list)          # id -> [{origin, url, extra}]
    for i, l in retained_urls().items():
        if i in targets:
            for origin, u in l: pool[i].append({'origin': origin, 'url': u})
    for (i, sha), (b, c) in carry.items():
        if i in targets: pool[i].append({'origin': f'carried:{b}', 'url': c['imageUrl'], 'cand': {**c, 'sourceGallery': b}, 'carriedSha': sha})
    # Carried-forward entries go first: the same image also arrives from a retained source file, and whichever copy is
    # screened first claims the sha, so the retained copy must not refuse it as "offered in an earlier gallery".
    for i in pool: pool[i].sort(key=lambda c: not c.get('carriedSha'))
    batch_in = {}
    for kind in ('replace', 'rectify'):
        p = f'{REC}/{kind}-{N}-candidates.json'
        if os.path.exists(p):
            batch_in[kind] = load(p)
            for u in batch_in[kind]['units']:
                for c in u['candidates']: pool[u['id']].append({'origin': f'{kind}-{N}', 'url': c['imageUrl'], 'cand': c, 'unit': u})
    idx, feats = Q._feats()
    urls = sorted({c['url'] for i, l in pool.items() for c in l} | {r['url'] for r in rows.values() if r.get('url')})
    idx = Q.fetch_all(urls, idx); Q.save(Q.URLIDX, idx)
    new = sorted({v['sha256'] for v in idx.values() if v.get('sha256')} - set(feats))
    for s in new: feats[s] = Q._feat(s)[1]
    if new: Q.save(f'{Q.WORK}/features.json', feats)
    rej_dhash = collections.defaultdict(set)
    for i, shas in rej_ids_sha.items():
        for s in shas:
            if feats.get(s, {}).get('dhash'): rej_dhash[i].add(feats[s]['dhash'])
    for e in L['entries'] + L['history']:      # rejected images whose bytes we fetched by URL
        if e['decision'] in REJECT_TYPES and e.get('url') in idx and idx[e['url']].get('sha256'):
            f = feats.get(idx[e['url']]['sha256']) or {}
            if f.get('dhash'): rej_dhash[e['id']].add(f['dhash'])
    # ---- screen
    log, keep = [], collections.defaultdict(list)
    for i in sorted(targets, key=lambda i: (group(targets[i]), targets[i]['title'].lower())):
        r = targets[i]; seen = set()
        for c in pool.get(i, []):
            u = c['url']; got = idx.get(u, {}); sha = got.get('sha256')
            ent = {'id': i, 'title': r['title'], 'origin': c['origin'], 'url': u, 'sha256': sha}
            def out(result, **kw): log.append({**ent, 'result': result, **kw})
            if not sha: out('unfetchable', detail=got.get('error')); continue
            if sha in seen: continue
            seen.add(sha)
            f = feats.get(sha) or {}
            if sha == r.get('sha256'): out('is_the_image_shown_now'); continue
            if sha in rej_sha or u.split('?')[0] in rej_url: out('owner_rejected_image'); continue
            near = [h for h in rej_dhash.get(i, ()) if f.get('dhash') and ham(h, f['dhash']) <= DHASH_NEAR]
            if near: out('perceptual_match_to_owner_rejected', detail=f"dhash {f['dhash']} within {DHASH_NEAR} bits of {near[0]}"); continue
            if (i, sha[:12]) in excluded or (i, u.split('?')[0]) in excluded: out('excluded_after_visual_review'); continue
            if c.get('carriedSha') and c['carriedSha'] != sha: out('carried_image_changed_bytes'); continue
            if sha in earlier.get(i, ()) and not c.get('carriedSha'): out('offered_in_earlier_gallery'); continue
            if f.get('error'): out('unreadable', detail=f['error']); continue
            v = D.classify(f)
            if v['verdict'] != 'FLAT_FRONT': out('detector_refused', flags=[x['code'] for x in v['flags']], detail='; '.join(x['why'] for x in v['flags'])[:300]); continue
            out('offered')
            keep[i].append({**c, 'sha256': sha, 'features': f})
    # ---- write the two gallery batches
    syn = {v['id']: v.get('syntheticCover') for v in load(Q.VIS)['rows']}
    def current(r):
        # url/sha256: the real image behind the identity (what the accept tool checks for staleness).
        # displayedUrl: what the app actually shows today (the synthetic recreation when the gate hides the real
        # image, nothing for COVER NEEDED); the gallery's "Shown today" uses it.
        shown = r.get('url') if r['displayTier'] in ('GOOD', 'FALLBACK') else syn.get(r['id']) if r['displayTier'] == 'SYNTHETIC' else None
        return {'url': r.get('url'), 'sha256': r.get('sha256'), 'displayedUrl': shown, 'source': r['source'], 'display': r['displayTier'], 'auto': r['oldAudit'].split(':')[0],
                'autoReason': r['oldAudit'].split(':', 1)[1], 'detector': r.get('detector'), 'detectorFlags': r.get('flags', []), 'state': r['state']}
    def unit_base(i, r, kind, k):
        return {'unit': f'{kind}:{i}', 'identities': [{'id': i, 'title': r['title']}], 'id': i, 'title': r['title'], 'seq': k,
                'priority': group(r), 'bucket': GROUPS[group(r)], 'reason': (r.get('flags') or [r['state'].lower()])[0],
                'ownerLedger': r['ledger'], 'current': current(r), 'packages': [], 'ownerLookup': []}
    queue = load(f'{PS}/review-queue.json')
    std = {'replace': 'Authentic, flat, front-facing PS4 retail front with the genuine blue PS4 banner. Every image measured FLAT_FRONT by tools/lib/cover_detectors.py (campaign 003) and is not an image the owner rejected. Screening is not approval.',
           'rectify': 'Corrected versions of the image shown now (perspective or crop of real pixels; nothing generated). Every correction measured FLAT_FRONT by tools/lib/cover_detectors.py (campaign 003). Screening is not approval.'}
    summary_all, gallery_ids = {}, {}
    for kind in ('replace', 'rectify'):
        units = []
        for i in sorted(keep, key=lambda i: (group(targets[i]), targets[i]['title'].lower())):
            is_rect = lambda c: c['origin'] == f'rectify-{N}' or (c['origin'].startswith('carried:rectify') )
            cs = [c for c in keep[i] if is_rect(c) == (kind == 'rectify')]
            if not cs: continue
            r = targets[i]
            if kind == 'rectify':
                u0 = cs[0].get('unit') or {}; u = {**u0, **unit_base(i, r, kind, 0)}
                u['candidates'] = [{**c['cand'], 'screen': 'PASS', 'screenFlags': [], 'detector': {'verdict': 'FLAT_FRONT', 'contentAspect': c['features']['contentAspect'], 'bannerTilt': c['features']['bannerTilt']}} for c in cs]
            else:
                u = unit_base(i, r, kind, 0); u['status'] = 'candidate_ready'; u['candidates'] = []
                for c in cs:
                    f = c['features']
                    base = c.get('cand') or {'source': c['origin'].split(':')[1] if c['origin'].startswith('layer') else c['origin'].split(':')[1],
                                             'match': 'retained in the repository for this identity, never shown' if c['origin'].startswith(('layer', 'retained')) else None,
                                             'sourcePage': None, 'url': c['url'], 'imageUrl': c['url'], 'upgradeNotes': []}
                    u['candidates'].append({**base, 'origin': c['origin'], 'sha256': c['sha256'], 'dhash': f['dhash'], 'width': f['width'], 'height': f['height'],
                                            'bytes': f['bytes'], 'contentAspect': f['contentAspect'], 'padFrac': f['padFrac'], 'bannerColumnSpan': f['bannerSpan'],
                                            'screen': 'PASS', 'screenFlags': [], 'detector': {'verdict': 'FLAT_FRONT', 'bannerTilt': f['bannerTilt']}})
                u['candidates'].sort(key=lambda c: -c['width'] * c['height'])
            units.append(u)
        for k, u in enumerate(units, 1): u['seq'] = k
        summ = {'campaign': f'{kind}-{N}', 'generatedAt': NOW, 'targets': len(units), 'units': len(units), 'candidates': sum(len(u['candidates']) for u in units),
                'byPriority': dict(collections.Counter(u['bucket'] for u in units)), 'screenedBy': 'tools/lib/cover_detectors.py FLAT_FRONT (campaign 003)'}
        prev = batch_in.get(kind, {})
        save(f'{REC}/{kind}-{N}-candidates.json', {'summary': {**(prev.get('summary') or {}), **summ}, 'coverInputsHash': queue['coverInputsHash'],
                                                   'standard': std[kind], 'units': units, **({'attempts': prev['attempts']} if 'attempts' in prev else {})})
        summary_all[kind] = summ
        gallery_ids[f'{kind}-{N}'] = [u['id'] for u in units]
    # ---- manual intervention list and the open earlier galleries
    offered_ids = set(keep)
    open_earlier = []
    decided = {(os.path.basename(p)[:-len('-owner-decisions.json')], d['id']) for p in glob.glob(f'{REC}/*-owner-decisions.json') for d in entries(p)}
    for b, p in sorted(cand_files.items()):
        if b in (f'replace-{N}', f'rectify-{N}') or b.startswith('tweak'): continue
        for u in load(p)['units']:
            if u['id'] not in targets or (b, u['id']) in decided or u['id'] in offered_ids: continue
            for c in u['candidates']:
                s = c['sha256']; f = feats.get(s)
                if f is None and re.match(r'https?://', c.get('imageUrl') or ''):
                    g = Q.fetch_all([c['imageUrl']], idx).get(c['imageUrl'], {})
                    if g.get('sha256') == s: feats[s] = f = Q._feat(s)[1]
                v = D.classify(f) if f and not f.get('error') else None
                open_earlier.append({'batch': b, 'id': u['id'], 'title': u['title'], 'imageUrl': c['imageUrl'], 'sha256': s,
                                     'detector': v['verdict'] if v else 'not measured (preview not on this machine)', 'flags': [x['code'] for x in v['flags']] if v else None})
    Q.save(Q.URLIDX, idx)
    pending_earlier = {o['id'] for o in open_earlier if o['detector'] == 'FLAT_FRONT'}
    tried = collections.defaultdict(collections.Counter)
    for e in log: tried[e['id']][e['result']] += 1
    manual = []
    for i in sorted(targets, key=lambda i: (group(targets[i]), targets[i]['title'].lower())):
        if i in offered_ids or i in pending_earlier: continue   # offered now, or still open (FLAT_FRONT) in an earlier gallery
        r = targets[i]
        manual.append({'id': i, 'title': r['title'], 'group': GROUPS[group(r)], 'state': r['state'], 'ownerLedger': r['ledger'],
                       'currentFlags': r.get('flags', []), 'currentSource': r['source'], 'candidatesConsidered': dict(tried[i]),
                       'next': 'no acceptable candidate in any retained or researched source: needs a new source or an owner-supplied image'})
    save(f'{OUT}/candidate-screen-{N}.json', {'generatedAt': NOW, 'dhashNear': DHASH_NEAR, 'outcomes': dict(collections.Counter(e['result'] for e in log)), 'entries': log})
    save(f'{OUT}/earlier-open-candidates.json', {'generatedAt': NOW, 'about': 'Candidates in earlier galleries that the owner has not decided yet, for identities still unresolved, measured with the campaign 003 detectors. They stay in their own galleries (an image is never offered in two galleries).',
                                                 'byDetector': dict(collections.Counter(o['detector'] for o in open_earlier)), 'candidates': open_earlier})
    save(f'{OUT}/manual-intervention-{N}.json', {'generatedAt': NOW, 'about': 'Identities without owner-approved or verified art for which no acceptable candidate exists after campaign 003 screening (owner-deferred identities are listed separately).',
                                                 'total': len(manual), 'byGroup': dict(collections.Counter(m['group'] for m in manual)), 'ownerDeferredSkipped': skipped_deferred, 'identities': manual})
    # ---- the unresolved recovery backlog: every identity without owner-approved or detector-verified art. Owner rule
    # (2026-12-14): flagged and synthetic art stays displayed (the display gate is unchanged) but stays in this backlog,
    # and an identity leaves it only through an owner approval or a FLAT_FRONT verification of the art it shows, never
    # because automated sources are exhausted.
    in_gallery = {u_id: g for g, ids in gallery_ids.items() for u_id in ids}
    open_ids = {o['id'] for o in open_earlier}
    manual_ids = {m['id'] for m in manual}
    backlog = []
    for i in sorted(list(targets) + skipped_deferred, key=lambda i: (group(rows[i]), rows[i]['title'].lower())):
        r = rows[i]
        status = ('OWNER_DEFERRED' if i in skipped_deferred else f'IN_REVIEW:{in_gallery[i]}' if i in in_gallery
                  else 'EARLIER_GALLERY_OPEN' if i in pending_earlier else 'MANUAL_INTERVENTION')
        backlog.append({'id': i, 'title': r['title'], 'group': GROUPS[group(r)], 'state': r['state'], 'displayedNow': r['displayTier'],
                        'ownerLedger': r['ledger'], 'currentSource': r['source'], 'currentFlags': r.get('flags') or [], 'status': status,
                        'alsoOpenInEarlierGallery': i in open_ids, 'complete': False})
    save(f'{OUT}/unresolved-recovery-backlog.json', {'generatedAt': NOW,
        'about': 'Every INCLUDED identity without owner-approved or detector-verified art (issue #147). Detector-flagged and synthetic art stays displayed (owner, 2026-12-14: display gate unchanged) but remains here. An identity leaves this backlog only through an owner approval recorded in the ledger, or a FLAT_FRONT verification of the art it displays; exhausting automated sources never completes it.',
        'total': len(backlog), 'byStatus': dict(collections.Counter(b['status'].split(':')[0] for b in backlog)),
        'byGroup': dict(collections.Counter(b['group'] for b in backlog)), 'byDisplayedNow': dict(collections.Counter(b['displayedNow'] for b in backlog)),
        'identities': backlog})
    print(json.dumps({'targets': len(targets), 'byGroup': dict(collections.Counter(GROUPS[group(r)] for r in targets.values())), 'ownerDeferredSkipped': skipped_deferred,
                      'outcomes': dict(collections.Counter(e['result'] for e in log)), 'galleries': summary_all,
                      'earlierOpen': dict(collections.Counter(o['detector'] for o in open_earlier)), 'manualIntervention': len(manual)}, indent=1))


if __name__ == '__main__':
    main()
