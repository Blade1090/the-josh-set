# Scout 79-game cleanup: progress after the cover decisions (2026-12-22)

Not deployed. Production is still v253.

## Cover decisions
| | Games |
|---|---|
| Candidates reported | 71 |
| Decisions received | 69: 68 approved, 1 "find another" (3419) |
| No decision | 2: RetroRealms: Ash vs Evil Dead (3369), Shin chan (3423) |

All 68 approvals matched an image that was offered, by address and fingerprint. With the two approved earlier (3365, 3407), 70 covers are locked. Each was checked in the running candidate app: shown, with exactly the approved bytes.

## Counts for the 79
| | Before | Now | Still open |
|---|---|---|---|
| Covers approved by Josh | 2 | 78 | 1 (3419) |
| Covers showing in the app | 56 | 79 (78 approved, plus 3419's current photo) | 0 |
| Dossiers checked | 74 | 79 | 0 |
| Playtime | 38 | 62 (24 labelled secondary) | 17 |
| Price | 55 | 55 | 24 |
| English stated by a readable source | 22 | 24 | 17 only on sites that bar Claude, 14 assumed from North American release, 23 unknown, 1 Japanese only |
| Limited-only print runs | 15 | 17 | 1 small label states no print run (3393) |

## English after the store-code ruling
Josh accepted PlayStation Store pages with the same product code as supporting evidence when platform, region and edition match exactly and nothing contradicts them. They are recorded as `store-code-match`, separate from `edition-source` (a page about the boxed edition) and `disc-record` (a dump of the disc).

**Correction:** the earlier version of this report said all six discs had the same code as the store page. For three of them the code on file had itself come from the store. Each was checked again.

| Games | Result |
|---|---|
| Reverie Knights Tactics (3372), Speed Limit (3406), Police Chase (3416), Star Trail (3420) | Store-code match, supporting evidence |
| Nexomon (3367), Space Blaze (3375), Steredenn (3379), Stardust Galaxy Warriors (3417), The Touryst (3418) | OGDB lists English for the boxed edition itself |
| Sublevel Zero Redux (3376) | Not accepted: the code is documented only on an Australian disc with another barcode |

The 79 now: 29 English stated by a readable source, 4 supported by store code, 17 stated only on sites that bar Claude, 14 assumed from North American release, 14 unknown (3366, 3376, 3378, 3381, 3384, 3388, 3390, 3411, 3427, 3433, 3438, 3439, 3440, 3442), 1 Japanese only.

## Approved covers on outside hosts
The three re-compressed covers (1334, 1935, 3239) now load from the repository with the exact approved bytes. Another 489 approvals still use outside hosts. Exact copies of 439 are in the local folder shelfcheck-cover-archive; 50 are not (mostly LaunchBox, whose site rules bar Claude).

## Other findings
- Mountain Rescue Simulator, The Escapists: The Walking Dead, Transport Giant and Strike Force 2 list English on their store pages, but no readable source gives the disc code of the box.
- Item 24 (Larry Saga) and item 22 (Truth Is Out There pack) still lack a second source for what is on the disc.

## Research package and part 2 page returned by Josh
- **Cover page:** the returned HTML is identical to the one sent and holds no decisions. Nothing was approved from it.
- **Playtime:** 29 of the 41 missing games have figures credited to HowLongToBeat on other sites. All were checked on the live pages; one completionist figure differed by half an hour. 24 include a main-story time. Josh approved the 24 as labelled secondary figures; they are in the v254 candidate. 62 of the 79 now have a main-story time (38 from GameEye, 24 secondary) and 17 do not: 3366, 3371, 3372, 3373, 3375, 3389, 3390, 3391, 3400, 3407, 3410, 3415, 3416, 3425, 3426, 3438, 3442.
- **Prices:** the package marks all 24 as having no verified complete-in-box sale, so all 24 stay missing.

## Part 2 covers applied
Josh approved all eight on 2026-12-22 (batch replace-048). Every approved Scout cover was checked in the running candidate app: 78 of 78 shown with the exact approved bytes. Whole census of 2,982: 2,956 good, 22 recreated, 2 fallback, 2 blank.
