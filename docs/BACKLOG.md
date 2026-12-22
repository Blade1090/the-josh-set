# ShelfCheck backlog

Paused by Josh on 2026-12-22. **Production is v254** (`main` 28c0794, 2,977 games). Nothing below may be started, applied or deployed until Josh says so. The next free census ID is 3443.

## Approved for the next release

**Restore The Escapists (2233).** Approved by Josh 2026-12-22, on two conditions that are not yet met:

1. Confirm that a physical PS4 disc exists. The lead is OGDB game 91424: a boxed German PS4 copy dated 29 May 2015, EAN 5060236961532. It was excluded in commit 33855b7 because no physical PS4 release was thought to exist.
2. Confirm English support for that disc.

If both hold, the census becomes 2,978: update the exclusion, the regional evidence and `EXPECTED_INCLUDED` in `tools/collection-scope-test.mjs`. If either fails, it stays excluded; report back to Josh.

## Approved, waiting for proof

| Item | Needs |
|---|---|
| 22: The Truth Is Out There pack satisfies Joe's Diner (641) and Pineview Drive (909) | Confirmation that all the games are on the disc |
| 24: Leisure Suit Larry: Wet Dreams Saga satisfies 3388 and 3166 | A second source; so far only CLZ says "Contains 2 Games on 1 Disc!" (UPC 850024469389) |
| 36: prices for Farmer's Dynasty (3391), Zenith (3405), Mini Motor Racing X (3414) | A verified complete-in-box sale of an equivalent edition |

## Held by Josh

- **14:** Outbreak, Epidemic, Lost Hope, The Nightmare Chronicles and The New Nightmare: are they on the disc?
- **20:** Fenix Furia and Birdcake: disc or code?
- **21, 42:** Last Labyrinth (1651): what the original disc requires, and the later non-VR update.
- **40:** YIIK (1793), Blast Brigade (1964), Vesper (1970): no confirmed region.
- **26-28, 31:** English stays unverified for Yumeutsutsu Re:Master (3427), Atomicrops (2281), Infinity Strash (2613), Labyrinth Life (1650) and Blade Arcus (2524).

## Metadata gaps

`docs/maintenance/v254-metadata-gaps.csv` lists 618 games: 428 with no playtime, 63 without a main-story figure, 46 without a price, 126 without stated English, 25 covers to improve and 3 without a region.

- **Josh's checklists:** `audit-out/hltb-owner-checklist-2026-12-22.csv` and `audit-out/price-owner-checklist-2026-12-22.csv`. Import playtimes with `node tools/hltb-owner-import.mjs <csv>`, then `node tools/hltb-research-build.mjs`. A playtime Josh reads replaces a secondary one.
- **The Inner World (3419):** needs a straight photo of the front of the German box.
- **No cover:** Sparkster (3146) and TramSim: Console Edition (3311).
- **Suspicious:** the Kowloon playtime of 69.6 hours.

## Research queues

| Queue | Where |
|---|---|
| 175 Limited Game News leads (item 41, paused) | `research/omission-leads-2026-12-22/`, branch `data/scout-followup-2026-12-22` |
| 121 regional confirmations with one source; start with 203, 570, 1525, 1691, 3223, 3273 and 3309 | `research/regional-secondary-2026-12-22/`, same branch |
| Open regions and held Scout games | `research/open-items-2026-12-22/`, same branch |
| English pass 5: 14 findings awaiting a re-read, 99 unknown | `research/regional-english-2026-12-21/PASS-5.md`, branch `research/english-pass3-2026-12-21` |
| Independent sources to replace findings from sites that bar automated reading (wog.ch, Tokyo Game Story), including Kamen Rider (3226) and Tad (2729) | `regional/research-results-*-verified.json`, this branch |
| Lead: World of Simulators: Discover the World (EAN 9120083340204) holds Police Chase and Transport Giant | Not started |

## Unfinished features

- **Public census export (item 38, paused):** draft in `public-data/`, built from v252. Needs a rebuild on current data, a licence audit and Josh's final review. Never published.
- **Reprint monitoring (paused, experimental):** `limited-print/watch/`. Run by hand only; nothing is scheduled.

## Where the work is

| Branch | Holds |
|---|---|
| `main` | Production v254 |
| `dev/collector-features-2026-12-20` | Everything in v254, plus the release record and this file |
| `research/english-pass3-2026-12-21` | English research, curator lists and the Scout 79 reports |
| `data/scout-followup-2026-12-22` | Research queues |
| `census/scout-038-062-2026-12-21` | Scout batches 038-062 |

The outcome of all 42 curator decisions is in `docs/maintenance/2026-12-22-v254-final-review.md`.

**Only on Josh's computer, not in GitHub:** uncommitted pricing work in the main `the-josh-set` folder, which has not been touched; `shelfcheck-cover-archive` (exact copies of approved covers); and two old review galleries in `tjs-data-batch-003` and `tjs-data-batch-004`.

## Before resuming

Read this file, check that `main` is still 28c0794, and start the next version from `main`. Do not deploy without Josh's explicit approval.
