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
Ordered missing covers first, then broken links, then synthetic/key art, then the rest.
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


if __name__ == '__main__':
    if sys.argv[1:2] != ['ledger']: sys.exit(__doc__)
    os.makedirs(OUT, exist_ok=True)
    L = build_ledger(); B = build_backlog(L)
    json.dump(L, open(f'{OUT}/research-ledger.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    json.dump(B, open(f'{OUT}/backlog.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    print(json.dumps({'ledgerIdentities': len(L['identities']), 'backlog': B['total'], 'byPriority': B['byPriority'], 'byNextStep': B['byNextStep']}, indent=1))
