# ShelfCheck weekend report, 2026-12-19 to 2026-12-21 (DRAFT: updated as work continues)

**Branch:** `weekend/integration-2026-12-19` (pushed). Nothing deployed, nothing merged to `main`, no ownership
record touched. Open a PR: https://github.com/Blade1090/the-josh-set/pull/new/weekend/integration-2026-12-19
(it contains the regional branch, PR #164, plus the duplicate-merge branch).

## Before → after
| Measure | Before | After |
|---|---|---|
| INCLUDED (World) | 2,908 | **2,903** (your five duplicate merges, pass #16) |
| North America scope | 2,371 | 2,371 |
| US-verified | 1,464 | **1,535** (+71 from Limited Run Games' own product feed) |
| NA listing only | 907 | 836 |
| Regional regions downgraded | – | 0 (every evidence row preserved; merged identities' evidence moved to keepers) |
| Limited-print registry | none | **935 identities**, 14 publishers |
| Regression suite | 23/24 (stats browser test broken) | **25/25 PASS** |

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
   | Every verified physical release is limited-print (not a claim of exclusivity) | 893 |
   | Limited plus a verified standard/retail alternative | 42 |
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
9. **F01** plans and a dataset export prototype.

## Decisions for you (`DECISIONS.md`)
D-001 strict US scope · D-002 YIIK · D-003 merges M1-M4 · D-004 Sonic Mania · D-005 Wonder Boy Collection ·
D-006 delete pass v007? · **D-007 Budget Cuts may be PSVR-required (currently INCLUDED)** · D-008 Remeowstered dossier
· D-009 Blobolonia evidence row.

## Limitations
- The usage limit interrupted three research agents (L04 retail alternatives, R01/R02/R04 regional); they resume from
  CHECKPOINT.md.
- Several shops rate-limited or blocked automated reads (VGP 429, Play-Asia 403/429, Strictly Limited pages 2+,
  Signature/Just For Games 429); none were bypassed. Those catalogs are partial and say so.
- Discovery tags are keyword-derived from dossier text, not researched genres (owner overrides supported).
- 2,042 remote cover URLs weren't checked offline.
