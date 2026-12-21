# ShelfCheck weekend report, 2026-12-19 to 2026-12-21 (final)

**Branch:** `weekend/integration-2026-12-19` (pushed). Nothing deployed, nothing merged to `main`, no ownership
record touched. Open a PR: https://github.com/Blade1090/the-josh-set/pull/new/weekend/integration-2026-12-19
(it contains the regional branch, PR #164, plus the duplicate-merge branch).

## Before → after
| Measure | Before | After |
|---|---|---|
| INCLUDED (World) | 2,908 | **2,903** (your five duplicate merges, pass #16) |
| North America scope | 2,371 | 2,371 |
| US-verified | 1,464 | **1,535** (+71 from Limited Run Games' own product feed) |
| Identities with no regional evidence | 4 | **3** (Underhero: EU disc confirmed) |
| Other-region confirmations | 0 | 1 (Saint Seiya: Soldiers' Soul, Latin America) |
| NA listing only | 907 | 836 |
| Regional regions downgraded | – | 0 (every evidence row preserved; merged identities' evidence moved to keepers) |
| Limited-print registry | none | **935 identities**, 14 publishers |
| Limited-only (no other physical release on record) | – | **851** (893 before the L04 retail-alternative pass) |
| Regression suite | 23/24 (stats browser test broken) | **25/25 PASS** (final run after the regional pass) |

## Done
1. **Reconciled branches**: regional + duplicate-merge merged on the integration branch; regional builder now folds a
   merged identity's evidence into its keeper. Fahrenheit's approved cover moved to Indigo Prophecy (`displayAs`, the
   cover ledger and the tests handle it). Ownership, wishlist, aliases, prices, HLTB and dossiers checked for all five
   keepers (Cruel King 3000 has no HLTB, before and after).
2. **pass v007 investigated**: an unloaded staging copy whose six effects are already applied by
   `census-finalize.js`. Left unwired (D-006). **Stats browser test repaired** (Playwright 1.66.0 dev dependency).
3. **Operation Limited Print** (`limited-print/README.md`):

   | Category | Identities |
   |---|---|
   | Every verified physical release is limited-print (not a claim of exclusivity) | 851 |
   | Limited plus a verified standard/retail alternative | 84 (42 added by L04 research) |
   | Multiple boutique publishers | 67 |
   | Physical release in a region the limited editions don't cover | 218 |

   Catalogs come from publisher shops/feeds with a source URL per row. Dossier prose is used only as leads. Store
   seller rows (VGP, Premium Edition partner products) and distributor standard editions (Tesura) are not counted
   as limited prints.
4. **Discover** (new 🧭 button): ownership, genre/mechanic, length, price, regions, "no verified NA physical", English
   import, limited-print, curator picks and similar-to filters, plus deal-3 without repeats. Your example query returns
   15 games (screenshot `discover-example-query.png`). It never writes Josh Set state, and rejections never appear.
5. **Shelf Roulette** avoids games dealt in the last 7 days, across sessions.
6. **Regional R03**: 71 US upgrades, verified deterministically (`R03-lrg-feed-us-pass.md`).
7. **Duplicate audit**: four evidence-backed merge proposals (M1-M4) and two reviews; nothing merged without you.
8. **QC audit** (`QC-audit.md`): 0 page errors, 0 failed requests, 0 alias collisions. Data gaps listed: 5 covers,
   31 prices, 502 HLTB.
9. **F01** plans and a dataset export prototype; **Collection Stats now shows completion by limited-print publisher
   and by confirmed region** (owned / total / %; "no confirmed region yet" is labelled as unknown).
10. **L04 retail alternatives**: 142 limited-only identities researched in two batches; 42 accepted (high certainty,
   two different sites, direct quotes; 8 sources re-fetched and confirmed), 29 held for your calls (D-011), 60
   not_found (never read as exclusivity), 11 not reached.
11. **Regional second pass (R01/R02/R04)**: Underhero accepted EU, Saint Seiya accepted Latin America (OTHER); PlateUp,
   Adam Wolfe and EDF 6 deferred, each one source short (D-012); Oniken/Odallus and Hammerwatch evidence problems
   recorded, nothing removed (D-010). Regional layer v=12, 0 downgrades.

## Bugs fixed
- Stats browser test broken by a missing Playwright install (dae47d1).
- **Regional builder was harvesting PriceCharting URLs from unverified limited-print research intake** and would have
  added five unverified regions (602, 3020, 3111, 3164, 3224). Intake and limited-print verdict files are now
  excluded from the scan; only the two verified findings changed.

## Commits (weekend/integration-2026-12-19)
bd4951d, 17c2d6d, dae47d1, 146c1dd, 8c615c3, c3840d7, 786bab2, 0e16dae, 76e0849, 6dab2c4, c5b9294, 6dadad0, bbd7354,
b1603f4, e89a026, b383282 (stats breakdown), 060ad39 (L04), 4e6a94c (regional pass), plus this report.

## Decisions for you (`DECISIONS.md`)
D-001 strict US scope · D-002 YIIK · D-003 merges M1-M4 · D-004 Sonic Mania · D-005 Wonder Boy Collection ·
D-006 delete pass v007? · **D-007 Budget Cuts may be PSVR-required (currently INCLUDED)** · D-008 Remeowstered dossier
· D-009 Blobolonia evidence row · **D-010 Oniken / Hammerwatch NA rows look wrong** · D-011 L04 review rules (LRG-distributed
retail, Tesura, compilations, retailer exclusives) · D-012 three regional leads one source short.

## Limitations
- L04: 11 identities in batch b were not reached (1557, 1871, 1919, 1920, 1927, 1930, 2275, 2286, 2443, 3308, 3340).
- Research used web pages, which change; several identifiers came only from search snippets and were never accepted.
- Several shops rate-limited or blocked automated reads (VGP 429, Play-Asia 403/429, Strictly Limited pages 2+,
  Signature/Just For Games 429); none were bypassed. Those catalogs are partial and say so.
- Discovery tags are keyword-derived from dossier text, not researched genres (owner overrides supported).
- 2,042 remote cover URLs weren't checked offline.

## Remaining work
- Your decisions D-001..D-012 (nothing in them is applied).
- L04: the 11 unreached identities, and a second source for the 29 review rows after D-011.
- Regional: the 529 international-only identities still lack US/NA evidence; 3 identities have no regional evidence
  (YIIK, Blast Brigade, Vesper: none has shipped on PS4 as far as public pages show).
- Optional F01 items not built: alternative editions in the detail sheet, wishlist price thresholds, saved Discover presets.
