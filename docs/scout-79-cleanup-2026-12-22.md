# 79-game cleanup: progress report (2026-12-22)

Scope: the 74 Data Scout games (3364-3437) and the five approved in the curator review (3438-3442).
Work is on the v254 candidate branch `dev/collector-features-2026-12-20`. Nothing is deployed. Production is still v253.

"Missing" means no data. "Unverified" means data with no proof tied to the exact edition. "Automatic" means it passed a
check but the owner has not approved it. "Owner approved" means Josh said yes.

| Area | Done | Unverified or automatic | Missing |
|---|---|---|---|
| Covers | 2 owner approved | 54 showing on automatic approval; 9 held and hidden | 14 |
| Dossiers | 74 fact-checked | 5 new, written from sources but not checked a second time | 0 |
| Playtime (average) | 0 checked by a person | 38 from GameEye's copy of HowLongToBeat | 41 |
| Price | 55 | some rest on only 1-2 sales (marked thin in the price file) | 24 |
| Region | 79 with a confirmed region | 0 | 0 |
| English | 22 stated by a source we may read | 17 stated only by sites that bar Claude; 15 assumed from North American release; 24 unknown | 0 |
| Limited print | 15 limited, no standard edition on record | 64 have no limited edition on record | 0 |

One more game, Wing of Darkness (3434), is confirmed Japanese only, which completes the 79 in the English row.

## Covers
The approval page is `docs/cover-approval-batch-2026-12-22.html`: 71 to decide (17 hidden or missing, 9 better fronts, 45
showing now), 2 already approved, 6 with no usable image: 3428, 3429, 3430, 3431, 3438, 3439. No cover in the app changed.

## Dossiers
- The check found 21 wrong or outdated statements in 15 dossiers: 3366, 3368, 3369, 3385, 3396, 3398, 3399, 3402, 3408,
  3410, 3416, 3420, 3422, 3432, 3434. All are corrected. Language notes were also updated on seven dossiers.
- The check covered game facts. Barcodes and most disc dates were not rechecked, and many facts rest on search summaries.
- Release dates that disagree between sources: 3385, 3414, 3415, 3424. Left as they were.

## Playtime
Missing (41): 3366, 3368, 3369, 3371-3373, 3375, 3377-3379, 3384, 3385, 3387, 3389-3392, 3400, 3401, 3403, 3407, 3408,
3410, 3415, 3416, 3420, 3425-3432, 3435, 3436, 3438-3442. 3373, 3407 and 3415 have a completionist time only.
HowLongToBeat bars automated reading and GameEye's data feed turned out to be off limits too, so a person has to read these.
Checklist: `audit-out/hltb-owner-checklist-2026-12-22.csv` on the v254 branch. Suspicious: Kowloon (3364) at 69.6 hours.

## Prices
Added: Space Blaze, $48.84 (European copy, 7 complete sales; both barcodes carry disc code CUSA-13708).
- Equivalence not proven, so still pending: Farmer's Dynasty (3391), Zenith (3405), Mini Motor Racing X (3414).
- No complete-copy sales: 3378, 3386, 3418, 3423, 3437.
- No page for the right edition: 3365, 3390, 3422, 3428, 3429-3431, 3432, 3433, 3434.
- Listed under the wrong region, one sale: 3427.
- Not looked up, because PriceCharting is refusing requests: 3438-3442.

## Regions and English
- Newly confirmed English on the exact disc: 3364, 3401, 3421, 3429, 3430, 3431.
- Independent sources now back 3365, 3396, 3405, 3414, 3419 and 3424, which had relied on barred sites.
- Still only on barred sites (kept, not revoked): 3374, 3380, 3383, 3385, 3386, 3387, 3391, 3393, 3394, 3395, 3397, 3398,
  3400, 3407, 3408, 3413, 3432.
- Unknown: 3366, 3367, 3371, 3372, 3375, 3376, 3378, 3379, 3381, 3384, 3388, 3390, 3406, 3411, 3416, 3417, 3418, 3420,
  3427, 3433, 3438, 3439, 3440, 3442.

## Limited print and packages
- Limited only: 3379, 3399, 3402, 3406, 3409-3413, 3417, 3418, 3423, 3425, 3426, 3441.
- Small labels not yet classified: 3393, 3403 (Hard Copy Games), 3415 (Limited Legacy Games).
- Item 23 done: the Gamepoch 6-in-1 now also covers Volume (1783) and Super ComboMan (1736). Redump lists both on the disc.
- Item 22 not applied: nothing found proves Joe's Diner and Pineview Drive are on the Truth Is Out There disc.
- Item 24 not applied: one collector database says the Larry Saga holds "2 Games on 1 Disc"; a second source is needed.
- New lead: "World of Simulators: Discover the World" (Germany, 2020, EAN 9120083340204) holds Police Chase and Transport
  Giant. Not added.

## Also changed
- The world census reads 2,982, not 2,977: the five additions are in, the approved exclusion and four merges are not yet.
- The regional builder was reading our own public export and research notes as evidence. That is closed, and it stopped
  about 25 wrong region labels before they were committed.
- Sixteen older games now show a standard edition beside their limited one. That research was already on this branch and
  matches item 37.
- We Love Katamari REROLL gained a North American region from an existing price record.

## The Escapists (2233)
It was excluded because "no physical PS4 release exists". OGDB lists a boxed German PS4 release: 29 May 2015, EAN
5060236961532, sold separately from The Escapists 2. The stated reason is wrong. Recommendation: restore it. Not changed.

## Deferred and paused
- Deferred: the exclusion, four merges, edition corrections and the other approved label and language updates.
- Paused: new features, public export, reprint monitoring, 175 omission leads.
- All 42 decisions stay on record.

## Tests
Candidate f924782: 28 of 28 tests pass. The upgrade drill from v253 to v254, back to v253 and forward again passes, with personal data
unchanged throughout.
