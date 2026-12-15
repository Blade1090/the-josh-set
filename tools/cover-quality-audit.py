#!/usr/bin/env python3
"""Operation Perfect Shelf campaign 003 (issue #147): census-wide cover quality audit with image detectors.

Being found, loading, coming from LaunchBox "Box - Front" or showing a blue band is never proof of quality.
Every image is measured with tools/lib/cover_detectors.py (outline geometry, aspect, padding, spine, banner
position and shape, header colour, resolution) and calibrated against the owner's own decisions.

Inputs (read only): audit-out/perfect-shelf/work/cover-visual-audit.json (the existing audit pointed at the
scratch folder, see the handbook), audit-out/cover-approval-ledger.json, cover-perfect-shelf.js.

  python tools/cover-quality-audit.py features    fetch (cached by sha256 under work/quality-003/img) and measure
                                                  every displayed image plus every image the owner decided on
  python tools/cover-quality-audit.py calibrate   precision / recall on the labelled set ->
                                                  audit-out/perfect-shelf/quality-003/calibration.json
  python tools/cover-quality-audit.py audit       census-wide classification and honest coverage ->
                                                  audit-out/perfect-shelf/quality-003/census-audit.json
  python tools/cover-quality-audit.py backlog     after owner decisions are imported (and promoted): refresh
                                                  quality-003/unresolved-recovery-backlog.json from the census audit
                                                  and every gallery's owner decisions, without rebuilding galleries

Nothing here changes production artwork, the runtime gate or the ledger.
"""
import io, json, os, re, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor, ProcessPoolExecutor, as_completed
from datetime import datetime, timezone

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lib'))
import cover_detectors as D  # noqa: E402

PS = 'audit-out/perfect-shelf'
WORK = f'{PS}/work/quality-003'
IMG = f'{WORK}/img'
OUT = f'{PS}/quality-003'
VIS = os.environ.get('COVER_QUALITY_VISUAL', f'{PS}/work/cover-visual-audit.json')
NOW = datetime.now(timezone.utc).isoformat(timespec='seconds')
# The six covers the owner saw on 2026-12-14 in Shelf Roulette, all auto-passed as GOOD by the old audit.
KNOWN_BAD = {2677: 'Outbreak Contagious Memories', 2519: 'Beyond Good & Evil 20th Anniversary', 1649: 'La-Mulana',
             686: 'La-Mulana 2', 1867: 'Aground', 1713: 'Rogue Aces (square promo)'}


def load(p): return json.load(open(p, encoding='utf-8'))
def save(p, d):
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'w', encoding='utf-8', newline='\n') as f: json.dump(d, f, indent=1, ensure_ascii=False); f.write('\n')


def layer_meta():
    m = re.search(r'SHELFCHECK_PERFECT_SHELF_META\s*=\s*(\{.*?\});\s*$', open('cover-perfect-shelf.js', encoding='utf-8').read(), re.S | re.M)
    return {int(k): v for k, v in json.loads(m.group(1)).items()}


# ---------------------------------------------------------------- fetch cache (url -> sha256 / error)
URLIDX = f'{WORK}/url-index.json'

def fetch_raw(url):
    if not re.match(r'https?://', url):
        with open(url.split('?')[0], 'rb') as f: return f.read(12_000_000)
    req = urllib.request.Request(url, headers={'User-Agent': 'ShelfCheck-ArtAudit/1.8'})
    with urllib.request.urlopen(req, timeout=20) as r: return r.read(12_000_000)


def fetch_all(urls, idx, refetch_errors=False):
    todo = [u for u in urls if u and (u not in idx or (refetch_errors and idx[u].get('error')))]
    def one(u):
        try:
            raw = fetch_raw(u); sha = D.sha256(raw)
            p = f'{IMG}/{sha}.bin'
            if not os.path.exists(p):
                with open(p, 'wb') as f: f.write(raw)
            return u, {'sha256': sha}
        except Exception as e:
            return u, {'error': str(e)[:160]}
    os.makedirs(IMG, exist_ok=True)
    with ThreadPoolExecutor(16) as pool:
        for n, fut in enumerate(as_completed([pool.submit(one, u) for u in todo]), 1):
            u, r = fut.result(); idx[u] = r
            if n % 200 == 0: print(f'fetched {n}/{len(todo)}', flush=True)
    return idx


def _feat(sha):
    try:
        with open(f'{IMG}/{sha}.bin', 'rb') as f: return sha, D.features(f.read())
    except Exception as e:
        return sha, {'sha256': sha, 'error': f'unreadable image: {str(e)[:120]}'}


def labelled_images():
    """(id, title, url, sha, label, why) for every image with an owner verdict."""
    L = load('audit-out/cover-approval-ledger.json')
    out = []
    for e in L['entries']:
        if e['decision'] == 'APPROVE': out.append((e['id'], e['title'], e['url'], e.get('sha256'), 'good', 'owner APPROVE (ledger)'))
        elif e['decision'] in ('REPLACE', 'REPLACE_SOURCE', 'TWEAK_CURRENT') and e.get('url'):
            out.append((e['id'], e['title'], e['url'], e.get('sha256'), 'bad', f"owner {e['decision']} ({e.get('reason') or 'no reason'})"))
    for e in L['history']:
        if e['decision'] in ('REPLACE', 'REPLACE_SOURCE', 'TWEAK_CURRENT') and e.get('url'):
            out.append((e['id'], e['title'], e['url'], e.get('sha256'), 'bad', f"owner {e['decision']} (history, {e.get('reason') or 'no reason'})"))
    return out


def cmd_features():
    vis = load(VIS)['rows']
    urls = {r['url'] for r in vis if r.get('url')} | {r['syntheticCover'] for r in vis if r.get('syntheticCover')}
    urls |= {x[2] for x in labelled_images()}
    idx = load(URLIDX) if os.path.exists(URLIDX) else {}
    idx = fetch_all(sorted(urls), idx, refetch_errors='--retry' in sys.argv)
    save(URLIDX, idx)
    FEAT = f'{WORK}/features.json'
    feats = load(FEAT) if os.path.exists(FEAT) else {}
    shas = sorted({v['sha256'] for v in idx.values() if v.get('sha256')} - set(feats))
    print(f'measuring {len(shas)} images', flush=True)
    with ProcessPoolExecutor(max(2, (os.cpu_count() or 4) - 1)) as pool:
        for n, (sha, f) in enumerate(pool.map(_feat, shas, chunksize=8), 1):
            feats[sha] = f
            if n % 200 == 0: print(f'measured {n}/{len(shas)}', flush=True)
    save(FEAT, feats)
    print(json.dumps({'urls': len(idx), 'fetchErrors': sum(1 for v in idx.values() if v.get('error')), 'images': len(feats)}))


def _feats():
    return load(URLIDX), load(f'{WORK}/features.json')


# ---------------------------------------------------------------- calibration
def cmd_calibrate():
    idx, feats = _feats()
    vis = {r['id']: r for r in load(VIS)['rows']}
    rows, seen = [], set()
    for i, t, u, sha, label, why in labelled_images():
        got = idx.get(u, {}).get('sha256')
        if not got: rows.append({'id': i, 'title': t, 'label': label, 'why': why, 'url': u, 'status': 'unfetchable'}); continue
        if sha and got != sha:
            rows.append({'id': i, 'title': t, 'label': label, 'why': why, 'url': u, 'status': 'bytes_changed_since_decision'}); continue
        if (got, label) in seen: continue
        seen.add((got, label))
        rows.append({'id': i, 'title': t, 'label': label, 'why': why, 'url': u, 'sha256': got, 'status': 'ok'})
    for i, why in KNOWN_BAD.items():
        u = vis[i]['url']; got = idx.get(u, {}).get('sha256')
        rows.append({'id': i, 'title': vis[i]['title'], 'label': 'bad', 'why': f'known bad, auto-passed GOOD by the old audit ({vis[i]["reasonCode"]})',
                     'url': u, 'sha256': got, 'status': 'ok' if got else 'unfetchable', 'knownBad': True})
    # an image both approved and rejected (owner changed their mind) is ambiguous: excluded from scoring
    good = {r['sha256'] for r in rows if r['status'] == 'ok' and r['label'] == 'good'}
    bad = {r['sha256'] for r in rows if r['status'] == 'ok' and r['label'] == 'bad'}
    for r in rows:
        if r['status'] == 'ok' and r['sha256'] in good & bad: r['status'] = 'conflicting_owner_decisions'
    tp = fp = tn = fn = 0; old = {'tp': 0, 'fp': 0, 'tn': 0, 'fn': 0}
    per_reason = {}
    for r in rows:
        if r['status'] != 'ok': continue
        f = feats.get(r['sha256']) or {}
        if f.get('error'): r['status'] = 'unreadable'; continue
        c = D.classify(f); r['verdict'] = c['verdict']; r['flags'] = [x['code'] for x in c['flags']]
        flagged = c['verdict'] == 'FLAGGED'; isbad = r['label'] == 'bad'
        if isbad and flagged: tp += 1
        elif isbad: fn += 1
        elif flagged: fp += 1
        else: tn += 1
        # the old audit's verdict on the same bytes: GOOD when a strong banner was found (or LaunchBox, owner layer)
        if isbad:
            key = r['why'].split('(')[-1].rstrip(')')
            pr = per_reason.setdefault(key, {'n': 0, 'flagged': 0}); pr['n'] += 1; pr['flagged'] += flagged
    P = lambda a, b: round(a / (a + b), 4) if a + b else None
    # Thresholds were chosen on this labelled set, so also report each half (odd / even identity ids) separately:
    # a large gap between halves would mean the thresholds are fitted to individual images.
    folds = {}
    for name, par in (('oddIds', 1), ('evenIds', 0)):
        k = {'tp': 0, 'fp': 0, 'tn': 0, 'fn': 0}
        for r in rows:
            if r['status'] != 'ok' or 'verdict' not in r or r['id'] % 2 != par: continue
            fl = r['verdict'] == 'FLAGGED'
            k['tp' if r['label'] == 'bad' and fl else 'fn' if r['label'] == 'bad' else 'fp' if fl else 'tn'] += 1
        folds[name] = {**k, 'defectPrecision': P(k['tp'], k['fp']), 'defectRecall': P(k['tp'], k['fn']), 'flatFrontPrecision': P(k['tn'], k['fn'])}
    unresolvedBad = [r for r in rows if r['status'] == 'ok' and r['label'] == 'bad' and r.get('verdict') == 'FLAT_FRONT']
    falseFlags = [r for r in rows if r['status'] == 'ok' and r['label'] == 'good' and r.get('verdict') == 'FLAGGED']
    from collections import Counter
    rep = {
        'generatedAt': NOW, 'thresholds': D.THRESHOLDS,
        'definition': 'Positive = owner-rejected image (ledger REPLACE / REPLACE_SOURCE / TWEAK_CURRENT, current or history) or one of the six known-bad covers. '
                      'Negative = owner-approved image (ledger APPROVE, which includes all 616 promoted covers). '
                      'Detector positive = any flag (verdict FLAGGED). Scored on distinct images whose bytes still match the decision.',
        'counts': {'tp': tp, 'fp': fp, 'tn': tn, 'fn': fn, 'labelled': len(rows),
                   'excluded': dict(Counter(r['status'] for r in rows if r['status'] != 'ok'))},
        'defectDetector': {'precision': P(tp, fp), 'recall': P(tp, fn)},
        'flatFrontVerifier': {'precision': P(tn, fn), 'recall': P(tn, fp),
                              'meaning': 'precision = share of FLAT_FRONT verdicts that the owner approved (how far an automatic verification can be trusted)'},
        'splitHalf': folds,
        'knownBad': [{k: r.get(k) for k in ('id', 'title', 'verdict', 'flags')} for r in rows if r.get('knownBad')],
        'recallByOwnerReason': per_reason,
        'falseFlagsOnApproved': {'n': len(falseFlags), 'byFlag': dict(Counter(x for r in falseFlags for x in r['flags']))},
        'missedRejections': [{k: r.get(k) for k in ('id', 'title', 'why', 'url')} for r in unresolvedBad],
        'rows': rows,
    }
    save(f'{OUT}/calibration.json', rep)
    print(json.dumps({k: rep[k] for k in ('counts', 'defectDetector', 'flatFrontVerifier', 'splitHalf', 'knownBad', 'recallByOwnerReason', 'falseFlagsOnApproved')}, indent=1))


# ---------------------------------------------------------------- census audit
def cmd_audit():
    idx, feats = _feats()
    vis = load(VIS)['rows']
    L = load('audit-out/cover-approval-ledger.json')
    led = {e['id']: e for e in L['entries']}
    meta = layer_meta()
    cal = load(f'{OUT}/calibration.json')
    rejected_sha = {}
    for e in L['entries'] + L['history']:
        if e['decision'] in ('REPLACE', 'REPLACE_SOURCE', 'TWEAK_CURRENT') and e.get('sha256'): rejected_sha.setdefault(e['sha256'], []).append(e['id'])
    rows = []
    for r in sorted(vis, key=lambda r: r['id']):
        i = r['id']; tier = r.get('displayTier'); real = r.get('url')
        got = idx.get(real, {}).get('sha256') if real else None
        shown = real if tier in ('GOOD', 'FALLBACK') else (r.get('syntheticCover') if tier == 'SYNTHETIC' else None)
        e = led.get(i)
        o = {'id': i, 'title': r['title'], 'source': r['source'], 'displayTier': tier, 'oldAudit': f"{r['qualityState']}:{r['reasonCode']}",
             'url': real, 'sha256': got, 'ledger': e['decision'] if e else None}
        f = feats.get(got) if got else None
        if f and not f.get('error'):
            c = D.classify(f); o['detector'] = c['verdict']; o['flags'] = [x['code'] for x in c['flags']]
        if e and e['decision'] in ('REPLACE', 'REPLACE_SOURCE', 'TWEAK_CURRENT'):
            o['stillShowsRejected'] = bool(got and got == e.get('sha256') and tier in ('GOOD', 'FALLBACK'))
        if got in rejected_sha and tier in ('GOOD', 'FALLBACK'): o['displaysOwnerRejectedImage'] = True
        # one state per identity, most authoritative first
        if i in meta and r['source'] == 'OWNER_APPROVED' and got == meta[i]['sha256'] and tier == 'GOOD': st = 'OWNER_APPROVED'
        elif e and e['decision'] == 'APPROVE' and got and got == e.get('sha256') and tier in ('GOOD', 'FALLBACK'): st = 'OWNER_APPROVED'
        elif tier == 'BLANK' or not shown: st = 'MISSING'
        elif tier == 'SYNTHETIC': st = 'UNRESOLVED_SYNTHETIC'
        elif o.get('displaysOwnerRejectedImage'): st = 'UNRESOLVED_OWNER_REJECTED'
        elif e and e['decision'] == 'DEFER': st = 'UNRESOLVED_OWNER_DEFERRED'
        elif not got: st = 'UNRESOLVED_UNFETCHABLE'
        elif o.get('detector') == 'FLAT_FRONT': st = 'AUTO_VERIFIED'
        elif o.get('detector') == 'FLAGGED': st = 'UNRESOLVED_FLAGGED'
        else: st = 'UNRESOLVED_UNREADABLE'
        o['state'] = st
        rows.append(o)
    from collections import Counter
    states = Counter(r['state'] for r in rows)
    flags = Counter(x for r in rows if r['state'] == 'UNRESOLVED_FLAGGED' for x in r['flags'])
    oldgood_flagged = [r for r in rows if r['oldAudit'].startswith('GOOD') and r['state'] == 'UNRESOLVED_FLAGGED']
    summary = {
        'generatedAt': NOW, 'included': len(rows),
        'ownerApproved': states['OWNER_APPROVED'],
        'autoVerified': {'n': states['AUTO_VERIFIED'], 'flatFrontPrecision': cal['flatFrontVerifier']['precision'],
                         'meaning': 'every detector measurement fits a flat PS4 front; not an owner approval'},
        'unresolved': {k[len('UNRESOLVED_'):].lower(): v for k, v in states.items() if k.startswith('UNRESOLVED_')},
        'unresolvedTotal': sum(v for k, v in states.items() if k.startswith('UNRESOLVED_')),
        'missing': states['MISSING'],
        'flaggedByDefect': dict(flags.most_common()),
        'oldAuditGoodNowFlagged': len(oldgood_flagged),
        'replaceBacklog': {'entries': sum(1 for e in L['entries'] if e['decision'] in ('REPLACE', 'REPLACE_SOURCE', 'TWEAK_CURRENT')),
                           'stillShowRejectedImage': sum(1 for r in rows if r.get('stillShowsRejected')),
                           'blank': sum(1 for r in rows if r['ledger'] in ('REPLACE', 'REPLACE_SOURCE', 'TWEAK_CURRENT') and r['state'] == 'MISSING')},
    }
    assert summary['ownerApproved'] + summary['autoVerified']['n'] + summary['unresolvedTotal'] + summary['missing'] == len(rows)
    save(f'{OUT}/census-audit.json', {'summary': summary, 'thresholds': D.THRESHOLDS, 'rows': rows})
    print(json.dumps(summary, indent=1))


def cmd_backlog():
    """Refresh the unresolved recovery backlog after owner decisions. An identity leaves it only when the census
    audit shows owner-approved or detector-verified art (owner-approved only, for art that failed the owner standard
    on visual inspection); every other identity stays, complete=false, whatever the
    gallery outcome (an owner DEFER or NONE_SUITABLE never completes it)."""
    import glob
    path = f'{OUT}/unresolved-recovery-backlog.json'
    prev = load(path)
    rows = {r['id']: r for r in load(f'{OUT}/census-audit.json')['rows']}
    latest = {}   # id -> latest owner gallery decision (batch order: number, replace before rectify)
    order = lambda b: (int(re.search(r'-(\d+)', b).group(1)), b.startswith('rectify'))
    for f in sorted(glob.glob(f'{PS}/recovery/*-owner-decisions.json'), key=lambda f: order(os.path.basename(f))):
        b = os.path.basename(f)[:-len('-owner-decisions.json')]
        e = load(f)['entries']
        for d in (e if isinstance(e, list) else e.values()):
            latest.setdefault(d['id'], []).append({'batch': b, 'decision': d['decision'], 'decidedAt': d.get('decidedAt'), **({'rejectedSha256': d['rejectedSha256']} if d.get('rejectedSha256') else {})})
    kept, resolved = [], []
    for b in prev['identities']:
        r = rows[b['id']]
        # An image that failed the owner standard on visual inspection stays unresolved even when the detectors verify
        # it (the overnight 2026-12-14 group): only an owner approval completes that identity.
        if r['state'] == 'OWNER_APPROVED' or (r['state'] == 'AUTO_VERIFIED' and not b.get('group', '').startswith('detector-verified but below the owner standard')):
            resolved.append({'id': b['id'], 'title': b['title'], 'state': r['state'], 'previousStatus': b['status'],
                             'via': next((d['batch'] for d in reversed(latest.get(b['id'], [])) if d['decision'] == 'ACCEPT'), None)})
            continue
        decs = latest.get(b['id'], [])
        last = decs[-1] if decs else None
        status = b['status']
        if last and (status.startswith('IN_REVIEW') or status == f"OWNER_DEFERRED_RECONSIDER:{last['batch']}"):
            status = {'DEFER': 'OWNER_DEFERRED', 'NONE_SUITABLE': 'MANUAL_INTERVENTION', 'SUGGEST': 'OWNER_SUGGESTED_SOURCE'}.get(last['decision'], status)
        kept.append({**b, 'state': r['state'], 'displayedNow': r['displayTier'], 'ownerLedger': r['ledger'], 'currentSource': r['source'],
                     'currentFlags': r.get('flags') or [], 'status': status, 'galleryDecisions': decs, 'complete': False})
    assert all(not k['complete'] for k in kept)
    import collections
    out = {**{k: v for k, v in prev.items() if k not in ('identities', 'resolved')}, 'generatedAt': NOW, 'total': len(kept),
           'byStatus': dict(collections.Counter(k['status'].split(':')[0] for k in kept)),
           'byGroup': dict(collections.Counter(k['group'] for k in kept)),
           'byDisplayedNow': dict(collections.Counter(k['displayedNow'] for k in kept)),
           'resolved': (prev.get('resolved') or []) + resolved, 'identities': kept}
    save(path, out)
    print(json.dumps({'total': len(kept), 'resolvedNow': len(resolved), 'byStatus': out['byStatus'], 'byGroup': out['byGroup']}, indent=1))


if __name__ == '__main__':
    {'features': cmd_features, 'calibrate': cmd_calibrate, 'audit': cmd_audit, 'backlog': cmd_backlog}[sys.argv[1]]()
