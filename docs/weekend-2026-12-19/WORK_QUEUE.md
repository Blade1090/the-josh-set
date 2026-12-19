# ShelfCheck autonomous weekend: work queue (2026-12-18 → Monday 2026-12-21)

Authorized by Josh on 2026-12-18 (autonomous weekend brief). This file is the persistent, prioritized queue.
Every session reads it first, works the first open item, updates its status, commits, and moves on.
Companion files in this folder: `DECISIONS.md` (questions for Josh), `CHECKPOINT.md` (exact continuation state),
`REPORT.md` (the Monday report, built up as work lands).

Status keys: `[ ]` open · `[~]` in progress · `[x]` done (with commit) · `[!]` blocked (reason recorded)

## Safeguards (from the brief, non-negotiable)
No production deploy. No merge into `main`. No change to Josh's real ownership records. No removal of accepted
evidence without documented verification. No silent census membership changes (only the five merges Josh approved
on 2026-12-18). No overwriting owner-approved artwork. No invented data; AI guesses are never evidence. No bypassing
CAPTCHAs, Cloudflare, access restrictions, usage limits or approval safeguards. Preserve unrelated work. Reversible,
logically separated commits. Test before pushing. Review branches only.

## Branches
- `census/regional-scope-2026-12-17` (draft PR #164): regional layer, World 2,908, North America 2,371.
- `census/duplicate-merge-2026-12-18`: curation pass #16, five regional-name merges, INCLUDED 2,903; also moves the approved Fahrenheit cover onto Indigo Prophecy.
- `weekend/integration-2026-12-19` (worktree `C:\Users\josh\Documents\tjs-weekend`): regional + duplicate merge reconciled; weekend work lands here or on topic branches cut from it.

## P0: finish and reconcile existing work (brief §2)
- [x] W01 Move approved Fahrenheit art onto Indigo Prophecy (Josh: "Move the art"); promote tool and display test handle merges. Done: 377bc8c, 0361d45 (duplicate-merge branch).
- [x] W02 Merge `census/duplicate-merge-2026-12-18` into the integration branch; rebuild the regional layer (World 2,903). Done: bd4951d merge, 17c2d6d rebuild.
- [x] W03 Verify regional evidence survives the merges (dropped ids' evidence must reach keepers or be accounted for). Done: builder step 8 folds evidence; 0 downgrades (17c2d6d).
- [x] W04 Verify ownership, wishlist, aliases, artwork, pricing and dossiers survive migration (per merged pair). Done: real-app check; all keepers keep price, dossier, HLTB (Cruel King lacks HLTB before and after), aliases search.
- [x] W05 Investigate why `curation-josh-set-pass-v007.js` is not loaded. Finding: it is a staging copy whose six exclusions and the Remeowstered addition are already applied by loaded files (`census-finalize.js`, earlier passes); history 5836409 / bf99da6. Leave unwired; document. (Doc lands with W02.)
- [x] W06 Repair `collection-stats-browser-test.mjs`: needs `playwright` (package removed with an old worktree's node_modules; Chromium 1259 already in %LOCALAPPDATA%\ms-playwright). Add pinned dev dependency + install doc; run it. Done: dae47d1 (playwright 1.66.0).
- [x] W07 Full regression suite on the integration branch; record results in REPORT.md. Done: 24/24 tool tests pass on 17c2d6d+dae47d1 (2026-12-18).

## P1: Operation Limited Print (brief §3)
- [x] L01 Schema + metadata layer design (`limited-print/registry-v001.json`, keyed by census id; edition-level rows).
- [x] L02 Seed from evidence already in the repo (regional layer Limited Run / Strictly Limited / Red Art / VGP / eastasiasoft / Play-Asia evidence, PriceCharting publisher fields).
- [x] L03 Publisher-by-publisher verification (LRG, Super Rare, Red Art, Strictly Limited, eastasiasoft, Play-Asia, PixelHeart, First Press, Premium Edition, Pix'n Love, Tesura, VGP exclusives). Parallel research agents where useful.
- [x] L04 Classification: only-limited-print / limited + retail / multiple boutique / cheaper international. Never infer exclusivity from absence. Done: 060ad39 (142 researched, 42 verified retail alternatives; 29 held, D-011).
- [x] L05 (in Discover) Prototype filters in the app (behind a maintenance/prototype toggle).

## P2: regional second pass + expanded duplicate audit (brief §4, §5)
- [x] R01 Unresolved 4 (YIIK, Blast Brigade, Vesper, Underhero) with new sources. Done: Underhero EU accepted; 3 not_found (unresolved 4 -> 3).
- [x] R02 Strong deferred leads (Procession to Calvary, Escape From Tethys, Mooseman, In Rays of the Light, PlateUp, Animal Hospital, Adam Wolfe, Katamari REROLL+, EDF 6, Saint Seiya, EDF World Brothers 2). Done: Saint Seiya Latin America accepted; PlateUp, Adam Wolfe, EDF 6 deferred (D-012); rest not_found.
- [x] R03 (LRG feed: 71 US upgrades; see R03-lrg-feed-us-pass.md) NA-listing-only identities that may qualify as US (publisher catalogs, LRG, GameFAQs US rows).
- [x] R04 Contradictory classifications (Odallus/Oniken, Heroes of Hammerwatch/Hammerwatch evidence audit). Done: audit recorded, nothing removed (D-010).
- [x] D01 Whole-census duplicate audit (titles, aliases, JP/EU/NA names, collector's editions, compilation-as-identity). Proposals only → DECISIONS.md. Done: duplicate-audit-D01.md, 4 merge proposals + 2 reviews in DECISIONS.md.

## P3: Game Discovery + Quality Control (brief §6, §7)
- [x] G01 Inventory existing data usable for discovery (dossiers, HLTB, prices, regional, genres).
- [x] G02 Discovery filter engine + prototype UI (unowned, genre, length, price, region, English imports, limited-print, similar games).
- [x] G03 Shelf Roulette with filters and repeat reduction.
- [x] Q01 Artwork: broken URLs, missing covers (report; never overwrite approvals).
- [x] Q02 Dossier / HLTB / price / alias / compilation consistency checks.
- [x] Q03 PWA cache/update, mobile usability, performance, regression coverage gaps.
- [x] Q04 (queued D-009) 3280 Trouble on Blobolonia carries a research-ledger evidence row for the 2009 A Boy and His Blob page (status unaffected; document or correct with verification).
- [x] Q05 (reported; HLTB gap) The Cruel King and the Great Hero (3000) has no HLTB data.

## P4: future collector features (brief §8) and report (brief §10)
- [x] F01 Plans/prototypes: reprint tracking, restock discovery, wishlist price thresholds, import hunting lists, alternative editions, completion by publisher/region, exportable datasets.
- [x] F01b Completion by publisher / region in Collection Stats. Done: b383282.
- [x] M01 Monday report (`REPORT.md`), consolidated.
