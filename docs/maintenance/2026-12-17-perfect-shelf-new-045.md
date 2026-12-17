# Operation Perfect Shelf: new games from Data batches 020–037 (2026-12-17)

**Branch:** `campaign/perfect-shelf-new-045`, stacked on `census/data-batches-020-037-2026-12-17` (v248). Committed and pushed for review; not merged, nothing promoted or deployed. No approved artwork, ledger entry or production cover file changed.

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
- The 58 corrected candidate images the gallery uses are committed (force-added) under `audit-out/perfect-shelf/work/salvage/`, named by their own sha256. Their correction recipes (method, source URL and sha256, encoding) are in each candidate's `recipe` field. Other variants and the review progress stay untracked.
- **Edition notes for review:**
  - Koa and Stonefly are Collector's Edition packages: the standard and CE fronts are both offered.
  - Formula Retro Racing has ESRB and PEGI fronts.
  - Phantom Brave's package is the Deluxe Edition.
  - Fury of Dracula has only photos of the final retail case.

## No usable source (15)
Cross Tails, Emergency Call – The Attack Squad, ENCODYA, Front Mission 2: Remake, Gnosia, Ib, Magicians Dead, Mushoku Tensei, Night Slashers: Remake, Pinstripe, Red Wings: Aces of the Sky, The Tartarus Key, Tokyo Psychodemic (nothing found), plus Morbid and Willy Jetman (every image failed visual QC). Most are Japanese or small European releases. They need an owner-supplied image or a new source.

## After the owner's decisions
Import the decisions (`perfect-shelf-recovery-accept.mjs`) and promote (`perfect-shelf-promote.mjs 034`) in a separate, approved change. Then check `audit-out/cover-manual-qa.json` for title-keyed fallback labels.

## Checks
Perfect Shelf recovery test 56 passed, integrity test 31 passed, approved-display 1,098/1,098 (originals 112/112). No production audit file changed.
