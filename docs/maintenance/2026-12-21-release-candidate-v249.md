# Release candidate v249 (prepared 2026-12-20)

**Branch `release/rc-2026-12-21-v249`.** It contains PR #165 (`weekend/integration-2026-12-19`,
a5b2338) plus the RC commits below. **Not merged, not deployed.** Merging to `main` deploys, because Pages publishes every
push to main, so it waits for Josh's explicit approval.

- Base: production `main` c096381 (v248). The final RC head is 44 commits ahead and 0 behind: 41 at 2cf7e24, then
  this doc (9860bb8), the GameEye Wolfenstein alias (929a329) and this doc update. No pricing, census or artwork
  branch holds approved work beyond main: the pricing branches are all already in main.

## Release notes (what users see)
- **Census 2,908 → 2,903.** Your five regional-name duplicate merges (curation pass #16):
  - Fahrenheit → Indigo Prophecy, plus four more pairs.
  - The old titles stay searchable as aliases.
  - Owned, wishlist, played and beaten marks move to the kept identity. Rejections stay where they are.
  - Fahrenheit's approved cover now shows on Indigo Prophecy.
- **Collection scope.** World stays the default (2,903). North America is optional (2,371). Within it, 1,535 games are
  US-verified and 836 have only a North American listing; the app shows that distinction.
- **🧭 Discover** finds games by:
  - ownership, genre and mechanics, length (HLTB) and price;
  - confirmed regions, "no verified North American physical" and English imports;
  - limited-print status (any, only limited prints, numbered, none) and curator picks;
  - "similar to".

  It deals three at a time without repeats and never changes your collection.
- **Shelf Roulette** avoids games it dealt you in the last 7 days, across sessions.
- **Collection Stats** adds completion by limited-print publisher and by confirmed region.

## What changed in the RC on top of PR #165
| Commit | Change |
|---|---|
| 022378d | **Fix (from the independent audit):** pass #16 moved owned and wishlist marks, but not played/beaten. A duplicate marked played or beaten lost that mark on its keeper. Now all four move. A new browser check fails on the old code and passes on the fix. |
| 4ec8c3c | Stale "not wired" header on the limited-print layer (cosmetic). |
| f437484 | `tools/pwa-upgrade-rollback-drill.mjs`: a real upgrade/rollback drill. |
| 929a329 | **GameEye import alias (Josh, 2026-12-20):** GameEye's "Wolfenstein: The New Order / The Old Blood" now imports as the existing product Wolfenstein: The Two Pack (1442 + 1443) instead of landing in the unresolved list. Lookup alias only; no census change. A separately owned The New Order still counts once. New test `gameeye-wolfenstein-alias-test` uses the original GameEye title and fails without the alias. **An earlier import that left this row unresolved is fixed by re-importing the GameEye CSV.** |
| 2cf7e24 | One release name, `shelfcheck-v249`, in `sw.js`, `version.json` (released 2026-12-21) and app-update BUILD. Cache-bust values: app-update `v=9`, pass v008 `v=2`, limited-print layer `v=3`. |

## Independent audit of PR #165 (separate reviewer, runtime files only)
- **No blockers.** Load order is safe. Every new feature degrades when its data layer is missing. New settings live
  under their own localStorage keys (`shelfcheck.collectionScope.v1`, `shelfcheck.discover.*`,
  `shelfcheck.roulette.recent.v1`). Discover, Stats and Scope only read `joshSetState`. Data strings written into
  innerHTML are escaped. Pass v008 touches exactly the five declared pairs.
- **Should-fix items:**
  - The release name wasn't bumped: done in 2cf7e24.
  - Played/beaten weren't migrated: fixed in 022378d.
- **Nits, accepted for this release:**
  - In North America mode, a script loaded later that redeclares `advice()` would drop the OUTSIDE verdict.
  - Each Discover chip click re-renders a datalist of about 2,900 entries.
  - The progress handler scans products for the 532 identities outside the North America scope.

## Verification on 2cf7e24 (clean tree)
The full suite and the PWA drill were rerun on the final branch head before merging. That head's hash and results
are recorded in the merge commit message.

- **Regression suite: 25/25 PASS.** Includes:
  - census determinism: 20/20 runs, INCLUDED 2903;
  - collection scope: World 2903 default, North America 2371;
  - Discover: your example query gives 15 games, matching an independent computation; no repeats while dealing;
    rejections and EXCLUDED games never shown; merge migration of all four lists;
  - Roulette, Collection Stats (browser, mobile) and wishlist;
  - GameEye import/sync, the ownership velocity checks, and the HLTB rebuild guard.
- **Approved artwork: 1,143 pinned approvals.**
  - 1,142 display as approved.
  - 1 moved with your decision: 2308 → 618.
  - 1 retired because its duplicate merged into a keeper that has its own approved cover: 2429 → 3051.
  - None overwritten. Perfect Shelf integrity 31/31 and recovery 56/56.
- **PWA drill** (`node tools/pwa-upgrade-rollback-drill.mjs <v248 checkout> <RC checkout>`):
  - A persistent Chromium profile with a real service worker installs v248.
  - Ownership, wishlist, a rejection and a played mark are seeded through the app's own APIs.
  - It then upgrades to v249 (the Discover UI goes live) and reloads offline from cache.
  - It rolls back to v248, then upgrades to v249 again.
  - **Personal state stays byte-identical at every step, with 0 page errors.**
- **Weight:** the new precached runtime files add 173 KB (38 KB gzipped). App boot to first stats takes 5.9 s
  headless (QC audit).
- **Not verifiable here:** your real installed PWA and real collection (they live in your browser). The drill uses a
  throwaway profile.

## Deployment plan (only after Josh approves)
1. Open a PR from `release/rc-2026-12-21-v249` into `main`:
   https://github.com/Blade1090/the-josh-set/compare/main...release/rc-2026-12-21-v249. PR #165 can then be closed as
   superseded, since the RC contains it.
2. **Before merging:** in the installed app, create a dated personal backup (Backup/Export) and keep the file.
3. Merge with a merge commit, the same as v248. The "Deploy Josh Set" Pages workflow runs on the push to main.
4. When the workflow is green, check:
   - `https://<site>/version.json` shows `shelfcheck-v249`;
   - the installed PWA offers or applies the update;
   - the header shows 2,903;
   - the 🧭 DISCOVER button appears;
   - your owned count is unchanged, apart from a duplicate whose keeper you also owned;
   - Collection Stats opens.
5. If `version.json` changes date: it says 2026-12-21. A later deploy needs no edit, since the build name is what
   matters.

## Rollback plan
- Revert the merge on a branch (`git revert -m 1 <merge sha>`), open a PR and merge it. Pages redeploys v248 content
  with `version.json` = v248. The drill shows installed apps return to v248 and keep their state.
- **State after a rollback:**
  - v248 has no pass #16, so the five duplicates reappear as separate INCLUDED identities (2,908).
  - Marks that moved to keepers stay on the keepers. Nothing is deleted.
  - The new localStorage keys are ignored by v248.

## Curator decisions (none blocks this release; nothing in them is applied)
| # | Decision | Recommendation |
|---|---|---|
| D-007 | Budget Cuts (210) INCLUDED, but GameStop lists "Budget Cuts PSVR" | Verify; exclude as PSVR_REQUIRED if VR-only (also no cover). |
| D-010 | Oniken (874) and Hammerwatch (2256) North America rows look like PriceCharting misfiles | Re-verify both pages; retire the rows if they're Asian/EU products (North America scope may drop by up to 2). |
| D-003 | Merge proposals M1-M4 | M1 Mighty Gunvolt Burst → 514 and M2 Earthlock → 430: merge. M3 Castilla: merge, keep 1956. M4 Swords of Ditto / Mormo's Curse: check the disc first. |
| D-011 | 29 L04 retail alternatives held | Count LRG-distributed open retail and Tesura standard editions as retail; don't count compilations or retailer exclusives; second source for the rest. |
| D-004 | Sonic Mania (1107): base-game disc? | Satisfy it through the Sonic Mania Plus disc if you agree it contains the game. |
| D-005 | Wonder Boy Collection (1445) mapped to the wrong product | Remap to its own 2021 disc after verification (no membership change). |
| D-012 | PlateUp, Adam Wolfe, EDF 6 US leads one source short | Keep deferred; research continues. |
| D-001 | Strict US scope | Not yet. Keep North America plus the US-verified statistic (1,535 now). |
| D-002 | YIIK (1793): LRG still "In Production" | Keep INCLUDED; wait. |
| D-008 | Remeowstered (2787) shows the original's dossier | New dossier in the next dossier batch. |
| D-009 | Blobolonia (3280) evidence row cites the 2009 game | Remove in the next ledger pass. |
| D-006 | `curation-josh-set-pass-v007.js` staging copy | Keep as a record. |
