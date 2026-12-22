# v254: final review and release record (2026-12-22)

Branch `dev/collector-features-2026-12-20`, which contains production v253. **Deployed 2026-12-22 on Josh's approval** (`main` 28c0794). This replaces `2026-12-22-v254-review.md`.

## Census: 2,977

2,982 in the earlier candidate, minus 1 exclusion and 4 merges. v253 also counts 2,977, but the list differs: v254 adds five games (3438-3442) and removes five entries.

| Entry | Result |
|---|---|
| Budget Cuts (210) | Excluded, PSVR required |
| Mighty Gunvolt Burst (1670) | Merged into Gal Gunvolt Burst (514) |
| Earthlock (1610) | Merged into Earthlock: Festival of Magic (430) |
| Maldita Castilla EX: Cursed Castilla (1665) | Merged into Cursed Castilla EX (1956) |
| The Swords of Ditto (1761) | Merged into The Swords of Ditto: Mormo's Curse (1299) |

**Personal data.** Owned, wishlist, played and beaten marks and price targets move to the kept entry, on load and when an older backup is restored. The kept entry's own mark or target wins. Rejections stay on the entry they were made on. Each move is recorded in the saved state. `tools/identity-merge-test.mjs` covers this with synthetic profiles, including conflicts. After a rollback to v253 the marks stay on the kept entries.

**Artwork.** No kept game's picture changed. Three approvals belonged to removed entries. Cursed Castilla shows the same approved file. Earthlock and Swords of Ditto keep their existing, sharper pictures of the same box front; the approval records are kept.

## All 42 decisions

| Items | Outcome |
|---|---|
| 1-5 | Applied: exclusion and four merges |
| 6 | Applied: Wonder Boy Collection has its own UPC and EAN; the Anniversary Collection product now maps to 2255 |
| 7 | Kept as it was: Mafia: Trilogy |
| 8, 9 | Applied: Oniken moved to Asia; Hammerwatch's North American confirmation removed |
| 10, 11 | Applied: Matterfall gains Asia; Buried Stars moves from Japan to Korea |
| 12 | Applied: Sonic Mania is tied to UPC 010086632453, and its dossier no longer says that no disc exists |
| 13 | Applied: Prototype is tied to the Biohazard Bundle. One disc, sold tested as "Prototype 1 & 2"; no publisher statement or photo of the disc menu was found |
| 14 | Held: five Outbreak games |
| 15-19 | Applied earlier: 3438-3442 |
| 20 | Held: Fenix Furia and Birdcake. The Escapists (2233) stays excluded, awaiting an answer |
| 21, 42 | Held: Last Labyrinth |
| 22 | Not applied: it depends on confirming that all games in The Truth Is Out There are on the disc |
| 23 | Applied earlier: Gamepoch 6-in-1 |
| 24 | Not applied: only one source says both Larry games are on the disc |
| 25 | Applied: Gundemoniums, Wonder Boy Returns, Coffee Crisis and Ghost of a Tale have English from physical disc records. TheNightfall is still unknown |
| 26-28 | Left unverified, as decided |
| 29 | Applied: Asian editions of Zero and Kamen Rider. The Japanese editions keep their own language |
| 30 | Applied: Tad the Lost Explorer is the international edition of 2729 |
| 31 | Applied: Marchen Forest and Mushoku Tensei. Blade Arcus stays unknown. Replacing the other wog.ch findings is not done |
| 32, 33 | Applied: four limited-print labels and GunLord X |
| 34, 35 | Applied earlier: all covers in both items |
| 36 | Space Blaze priced. Farmer's Dynasty, Zenith and Mini Motor Racing X have no verified complete-in-box price |
| 37 | Applied earlier: retail alternatives |
| 38, 41 | Paused: public export and the 175 leads |
| 39 | Built: saved searches and price targets in Backup and Restore |
| 40 | Held: YIIK, Blast Brigade and Vesper have no confirmed region |

Kamen Rider's Asian edition and Tad rest on pages read on 2026-12-21, before those two sites were found to bar automated reading. They need independent sources.

## Remaining metadata gaps

`v254-metadata-gaps.csv` lists 618 games with at least one gap.

| Gap | All 2,977 | Scout 79 |
|---|---|---|
| No price | 46 | 24 |
| No playtime at all | 428 | 14 |
| Playtime without a main-story figure | 63 | 3 |
| English likely (European copy), not stated | 92 | 12 |
| English unknown | 34 | 3 |
| No confirmed region | 3 | 0 |
| Cover is a recreation | 21 | 0 |
| Cover needs a better source | 2 | 0 |
| No cover | 2 | 0 |

"English likely" and "unknown" count only games with no English-stated edition. A North American release counts as English in the app, which is why the Scout figures are lower than in the cleanup report. The Inner World (3419) shows a cover but still needs a straight photo.

## New in the app since v253

Saved searches and price targets in Discover, both included in backups (`v254-screenshots/`); 78 approved Scout covers; 62 new playtimes, 24 of them labelled secondary; and the corrections above. Reprint monitoring is an experimental tool and is not part of the app.

## Deployment

Merge this branch into `main`; GitHub Pages publishes it. To undo, revert that merge and publish under a new build name.

## Production check

All 40 changed files on the live site were byte-identical to the tested commit. A synthetic profile on the live app showed 2,977 games, merged marks on the kept entries, the rejection left in place, and the v254 worker serving the app offline, with no page errors.
