# Operation Perfect Shelf: new games from Data batches 020–037 (2026-12-17)

**Branch:** `campaign/perfect-shelf-new-045`, stacked on `census/data-batches-020-037-2026-12-17` (v248). Not merged, not deployed. **Promoted 2026-12-17** after the owner's review (see below); every earlier approval is preserved.

**Targets:** the 45 new identities (3313–3363) the app does not display a cover for today: 32 with no cover and 13 whose PriceCharting front the quality gate holds back.

## Method (existing Perfect Shelf tooling)
1. A fresh baseline (`cover-source-audit` → `cover-visual-audit` with full fingerprinting, into the gitignored work folder → `perfect-shelf-baseline.mjs`) put all 45 into the review queue.
2. **Research round 034.**
   - The campaign round searched Limited Run, the indie stores, Wikipedia and LaunchBox.
   - The salvage passes searched VGCollect, the Shopify stores and LaunchBox with alternate names.
   - The 13 candidate URLs from the intake verification are in `campaign/research-log-034-intake.json`.
   - PriceCharting was not fetched.
3. **Salvage build:** `perfect-shelf-salvage.py build 034`, with fetches run one at a time because Wikimedia throttles parallel requests. It pools every image found plus the image shown today, and adds non-generative corrections: perspective correction, cropping and rim trimming. Nothing was generated.
4. **Visual QC:** every candidate was checked by eye on contact sheets. 37 were excluded and logged in `campaign/research-log-034.json` as `excluded_after_visual_review`:
   - raw angled product shots (the perspective corrections are offered instead);
   - "NOT FINAL COVER" / PEGI PROVISIONAL mock-ups (Fury of Dracula, Morbid);
   - Ninja Five-O's Limited Run Classic Edition big box, which is not the PS4 case front;
   - Willy Jetman's outer-box photos;
   - Phantom Brave key art;
   - corrections that clip the banner, title or edge;
   - one blurry photo.

## Gallery `replace-034`
- 30 identities, 91 candidates, 44 passing the automated screen. Screening is not approval.
- Open with `tools\open-cover-review.cmd replace 034` from this worktree, or http://localhost:8124/tools/cover-candidate-gallery.html#batch=replace-034. Progress saves to `audit-out/perfect-shelf/work/review-progress/replace-034.json`.
- The 58 corrected candidate images were committed in c6acf63 and untracked again at promotion (still on disk under `audit-out/perfect-shelf/work/salvage/`). The established rule, enforced by `perfect-shelf-recovery-test`, is that no images are tracked under `audit-out/perfect-shelf`. The 23 accepted corrections now live in `covers/ps4/`, and every candidate's recipe (method, source URL and sha256, encoding) stays in the gallery file.
- **Edition notes for review:**
  - Koa and Stonefly are Collector's Edition packages: the standard and CE fronts are both offered.
  - Formula Retro Racing has ESRB and PEGI fronts.
  - Phantom Brave's package is the Deluxe Edition.
  - Fury of Dracula has only photos of the final retail case.

## Still pending (15)
Cross Tails, Emergency Call – The Attack Squad, ENCODYA, Front Mission 2: Remake, Gnosia, Ib, Magicians Dead, Mushoku Tensei, Night Slashers: Remake, Pinstripe, Red Wings: Aces of the Sky, The Tartarus Key, Tokyo Psychodemic (nothing found), plus Morbid and Willy Jetman (every image failed visual QC). Most are Japanese or small European releases. They need an owner-supplied image or a new source.

## Owner review and promotion (2026-12-17)
- **Export:** Josh ACCEPTed one candidate for each of the 30 identities: `audit-out/perfect-shelf/decisions/2026-12-17-candidates-replace-034.json`. ChatGPT checked every decision against the committed gallery.
- **Revalidation before promotion:**
  - all 30 match the offered candidate (URL and sha256), with the browser probe ok;
  - the 7 remote images re-fetched with exactly the reviewed sha256;
  - the 23 stored corrections match their sha256;
  - every recipe source re-fetched with the recipe's sourceSha256;
  - re-running each recipe reproduced the accepted bytes exactly (23/23).
- **Bucket relabel:** the gallery units carried a custom bucket label, "new identity (Data batches 020-037)". The importer accepts a first owner decision only for the standard buckets, so the 30 units were relabelled to the standard "missing artwork" (every one displayed NONE). Candidates, URLs and sha256 are unchanged, and the gallery records this in `summary.bucketNote`.
- **Import:** `perfect-shelf-recovery-accept.mjs`: 30 applied, 0 rejected (`recovery/replace-034-owner-decisions.json`).
- **Promotion:** `perfect-shelf-promote.mjs 034`.
  - 30 new; 1,098 carried forward; 0 superseded; layer 1,128 (`cover-perfect-shelf.js?v=6`).
  - 23 stored files in `covers/ps4/` with provenance in `SOURCES.json`; 7 remote sources.
  - Loader bumps: `maint-menu-v001.js?v=14` in `index.html` and `sw.js`. The build name stays shelfcheck-v248, which is unreleased.
- **Rebaseline, then the approval ledger** (`cover-approval-ledger.mjs apply`):
  - 30 APPROVE added, giving 1,240 APPROVE;
  - all 1,234 earlier entries preserved; history 395;
  - `check`: 0 problems, 0 changed since decision.
- **Production cover audit:**
  - only the 30 promoted rows changed in a fresh full audit (all GOOD `owner_approved_front`), and the 36-cover drift did not recur;
  - those rows were merged, and the summaries recomputed with `cover-visual-audit.py`'s own code: good 2,867, review 37, blank 17, owner-approved 1,128;
  - the regression gate reports SUBSET_OK.
- `cover-manual-qa.json`: none of the 30 titles carries a label.
- **Approved-display pin:** the 30 approvals are pinned in `quality-003/approved-display-baseline.json` (1,128 covers).

## Checks (after promotion)
- **Node tests:** all 22 `tools/*-test.mjs` pass, including Playwright `collection-stats-browser-test`, census determinism (INCLUDED 2,908 ×20), PWA update and precache consistency, Perfect Shelf integrity (31) and recovery (56). HLTB gate: 0 unexplained.
- **Approved display:** 1,128/1,128 with originals 112/112, offline and with `--fetch`. One `--fetch` run reported a single transient remote mismatch and passed on rerun; the drift retry fix is PR #161 on main, not in this branch.
- **Real app** (Playwright, throwaway profile, mobile viewport): all 30 identities show their promoted cover URL through the app's cover policy, and every image loads.
