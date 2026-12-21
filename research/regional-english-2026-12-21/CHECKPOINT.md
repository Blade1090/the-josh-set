# Checkpoint: regional + English campaign

- **2026-12-21 setup:** branch created from `main` a1db2c8 (v251 live).
  - 529 targets without North American evidence.
  - 460 of them need English evidence.
- **Phase A: DONE.** 143 English results confirmed from publisher pages (`english-phase-a.json`).
- **Phase B: DONE.** 98-row queue researched and re-fetched (`queue-verified-{1,2}.json`).
- **Phase C pass 1: DONE.** Six batches (`english-verified-{eu1..eu4,jp1,jp2}.json`): 61 English yes, 1 no.
- **Phase C pass 2: DONE.** Three batches (`english-verified-r2-{euA,euB,jp}.json`): 77 English yes, 1 no.
  - Pass 2 used direct fetches (Coolshop, Xzone, jimport.ch site search) to save web searches.
- **Independent second check: DONE.** `tools/english-findings-reverify.mjs` → `reverify.json`:
  - 280 of 287 English proposals pass;
  - 43 of 43 region proposals pass.
- **Integration: prepared, NOT merged.**
  - Branch `integration/english-2026-12-21`; see `INTEGRATION.md`.
  - 275 identities gain English; membership and region status are unchanged.
  - The full suite passed on pass-1 data; the rerun with pass-2 data is recorded in INTEGRATION.md.
- **Coverage of the 460 targets:**
  - 275 English yes (238 Europe, 37 Japan) and 2 no.
  - **183 remain** (140 Europe, 43 Japan), in `rerun-queue.json`. 46 of them were never reached, mostly Strictly Limited, Super Rare, Signature Edition and First Press titles behind HTTP 429.
- **Curator decisions:** all consolidated in `docs/curator-review-queue.md`.

## Resume (pass 3)

1. Research `rerun-queue.json` into `intake/english-results-r3-*.json`. Do the `notReached` rows first, and retry the boutique shops slowly.
2. Run `node tools/research-quote-verify.mjs <in> research/regional-english-2026-12-21/english-verified-r3-*.json`.
3. Add `r3-*` to the list in `tools/research-proposals.mjs`, then run:
   - `node tools/research-proposals.mjs`
   - `node tools/english-findings-reverify.mjs`
   - `node tools/english-integration-build.mjs ../tjs-integ`
4. Rebuild in the integration worktree:
   - `node tools/regional-availability-build.mjs`
   - `node tools/discovery-tags-build.mjs`
   - `node tools/edition-detail-build.mjs`
5. Run the semantic diff and the suite.

Nothing is applied to production until Josh approves (curator queue F1).
