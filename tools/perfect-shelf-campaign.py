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
python tools/perfect-shelf-campaign.py round <n> pricecharting [--limit N]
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


def _module(name, path):
    import importlib.util
    spec = importlib.util.spec_from_file_location(name, path); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m


def research_round(n, limit=None):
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
    logp = f'{OUT}/research-log-{n}.json'
    log = load(logp) if os.path.exists(logp) else {'about': f'Perfect Shelf campaign research log, round {n}.', 'entries': []}
    done = {(e['id'], e['source']) for e in log['entries'] if e.get('final')}
    prio = {'missing cover': 1, 'broken link': 2, 'synthetic / key art': 3, 'other': 3}
    targets = [r for r in B['identities'] if r['nextStep'] == 'RETRY_RETAINED']
    def add(e): log['entries'].append({**e, 'campaign': n, 'at': datetime.now(timezone.utc).isoformat(timespec='seconds')})
    for r in targets:                                 # eStarland: owner-assisted only
        if 'estarland' in r['retrySources'] and (r['id'], 'estarland') not in done:
            add({'id': r['id'], 'title': r['title'], 'source': 'estarland', 'result': 'owner_lookup_needed', 'final': True,
                 'detail': 'image name is published only on the bot-challenged product page; not fetched (owner-assisted lookup)'})
    pcs = [r for r in targets if 'pricecharting' in r['retrySources'] and (r['id'], 'pricecharting') not in done][:limit]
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
        try:
            final, raw = get(PC.SEARCH + urllib.parse.quote(r['title'] + ' Playstation 4'))
            cands = PC.parse_candidates(final, raw)
            exact = [c for c in cands if PC.norm(c['title']) == PC.norm(r['title'])]
            if not exact:
                cm = [c for c in cands if PC.compact(c['title']) == PC.compact(r['title'])]
                exact = cm if len(cm) == 1 else []
            if not exact:
                add({**t, 'source': 'pricecharting', 'result': 'no_match', 'final': True,
                     'detail': f'no exact PS4 product; search showed: {"; ".join(c["title"] for c in cands[:6])}'[:300]}); continue
            exact.sort(key=lambda c: (c['regionRank'], c['url']))
            found = []
            for c in exact[:2]:
                img = c.get('image')
                if not img:
                    try:
                        fu, fr = get(c['url']); img = PC.parse_candidates(fu, fr)[0].get('image') if PC.parse_candidates(fu, fr) else None
                    except Exception: img = None
                if not img:
                    add({**t, 'source': 'pricecharting', 'result': 'no_product_image', 'final': True, 'detail': c['url']}); continue
                last[0] = time.time()
                res = R.screen(img)
                if 'error' in res:
                    add({**t, 'source': 'pricecharting', 'result': 'image_unavailable', 'final': False, 'detail': f"{img}: {res['error']}"}); continue
                if res['sha256'] in offered or res['sha256'] == live.get(r['id'], {}).get('sha256'):
                    add({**t, 'source': 'pricecharting', 'result': 'already_offered_or_shown', 'final': True, 'detail': img}); continue
                offered.add(res['sha256'])
                found.append({'source': 'pricecharting', 'match': f"{c['region']} product page", 'sourcePage': c['url'], 'region': c['region'], **res, 'imageUrl': res['url'],
                              'upgradeNotes': ([] if c['region'] == 'US/NTSC' else [f"Source is the {c['region']} edition."])})
                add({**t, 'source': 'pricecharting', 'result': 'candidate_' + res['screen'].lower(), 'final': True, 'detail': img})
            if found:
                found.sort(key=lambda c: (c['screen'] != 'PASS', -c['width'] * c['height']))
                units.append({'unit': f"target:{r['id']}", 'identities': [t], 'id': r['id'], 'title': r['title'], 'priority': prio[r['priority']],
                              'reason': r['autoReason'], 'bucket': r['priority'], 'current': live.get(r['id']), 'packages': [], 'ownerLookup': [],
                              'status': 'candidate_ready' if any(c['screen'] == 'PASS' for c in found) else 'flagged_only', 'candidates': found})
        except Exception as e:
            add({**t, 'source': 'pricecharting', 'result': 'error', 'final': False, 'detail': str(e)[:200]})
            if '429' in str(e): stopped = f'stopped at {k}/{len(pcs)}: PriceCharting rate limit persists; rerun the same command later to resume'; break
        if k % 10 == 0: print(f'{k}/{len(pcs)} candidates so far: {sum(len(u["candidates"]) for u in units)}', flush=True)
    # merge with an earlier partial run of this round
    outp = f'{REC}/replace-{n}-candidates.json'
    if os.path.exists(outp):
        prev = {u['id']: u for u in load(outp)['units']}
        for u in units: prev[u['id']] = u
        units = list(prev.values())
    units.sort(key=lambda u: (u['priority'], u['title'].lower()))
    summary = {'campaign': f'replace-{n}', 'generatedAt': NOW, 'round': 'RETRY_RETAINED via PriceCharting', 'targets': len(pcs), 'units': len(units),
               'candidates': sum(len(u['candidates']) for u in units), 'pass': sum(c['screen'] == 'PASS' for u in units for c in u['candidates']),
               'byPriority': dict(collections.Counter(u['bucket'] for u in units)), 'stopped': stopped}
    json.dump({'summary': summary, 'coverInputsHash': q['coverInputsHash'],
               'standard': 'Authentic, readable, straight-on PS4 retail front with the genuine blue PS4 banner; minor plastic case framing acceptable. Screening is not approval.',
               'units': units}, open(outp, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    log['updatedAt'] = NOW
    json.dump(log, open(logp, 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    print(json.dumps({**summary, 'logged': collections.Counter(e['result'] for e in log['entries'])}, indent=1))


if __name__ == '__main__':
    if sys.argv[1:2] == ['round'] and len(sys.argv) >= 4 and sys.argv[3] == 'pricecharting':
        lim = int(sys.argv[sys.argv.index('--limit') + 1]) if '--limit' in sys.argv else None
        research_round(sys.argv[2], lim); sys.exit(0)
    if sys.argv[1:2] != ['ledger']: sys.exit(__doc__)
    os.makedirs(OUT, exist_ok=True)
    L = build_ledger(); B = build_backlog(L)
    json.dump(L, open(f'{OUT}/research-ledger.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    json.dump(B, open(f'{OUT}/backlog.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    print(json.dumps({'ledgerIdentities': len(L['identities']), 'backlog': B['total'], 'byPriority': B['byPriority'], 'byNextStep': B['byNextStep']}, indent=1))
