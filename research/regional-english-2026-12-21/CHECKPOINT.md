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

## Pass 3 and v252 (2026-12-21)

- **F1 approved and deployed as v252** (main 3932315). The 275 identities from passes 1–2 are live.
- **Pass 3: DONE** on branch `research/english-pass3-2026-12-21`.
  - Three batches (`english-verified-r3-{eu,boutique,jp}.json`): 22 English yes, 21 of them verified. Ninja JaJaMaru stays a lead because its page returned 429.
  - Second check: 299 of 308 English proposals pass. Two of the failures were transient Tesura fetch errors, and both pages were re-read live.
- **Pass-3 integration: prepared, NOT merged.**
  - Branch `integration/english-pass3-2026-12-21`, from main v252.
  - It adds `regional/research-results-english-pass3-2026-12-21-verified.json`: 21 findings, **additive**.
    - The v252 file is untouched.
    - A later fetch failure does not revoke evidence that already verified. A full fresh rebuild would have dropped 2–3 live findings on network errors alone.
  - Semantic diff against main: 21 EU likely→yes, 0 regressions, membership 0, status 0.
- **Still open:** 162 targets (`rerun-queue.json` minus pass 3). These are mostly behind 429 or CAPTCHA (Strictly Limited, Super Rare, LRG, Galaxus), or have shop pages that list only a local language.
- **Curator:** recommendations with live-quote checks are in `docs/curator-recommendations-2026-12-21.md`.
- **Known v252 card bug:** a "Region unknown" card in Discover is styled as an import. It is fixed on the dev branch (7862c4c) and ships with the next release.

## Resume (pass 3, kept for reference)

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
