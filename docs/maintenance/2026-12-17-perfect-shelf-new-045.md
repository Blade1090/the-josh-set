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

## Round 035: the 15 outstanding games (2026-12-17, candidate-only)
- **Input:** an independent research handoff with 39 source leads (leads only, not approvals). Recorded in `campaign/research-log-035-leads.json` with each lead's page.
  - 31 leads gave an image URL: 30 as given, plus og:image from 7 pages.
  - 8 page-only leads refused automated access, so they have no image: eBay ×2, Suruga-ya, Nojima, AmiAmi, Fnac and Hobby Genki (403), and Super Rare Games (429). Rakuten (3344) and PriceCharting (3356) pages had no og:image.
- **Unavailable images:**
  - 403: GameFAQs (3315), Japanzon (3328), GEO Online (3331);
  - VGCollect 404s for five earlier items.
- **Build:** a fresh baseline for the live cover inputs, then `perfect-shelf-salvage.py build 035` with one fetch at a time. It pools every recorded image for the 15, plus non-generative corrections.
- **Visual QC** (every candidate on contact sheets): 21 excluded, logged in `campaign/research-log-035.json`:
  - raw angled shots;
  - spine strips left by perspective correction (ENCODYA, Front Mission 2);
  - a black-padded raw image (Gnosia);
  - Magicians Dead key art and five back-cover photos;
  - Morbid (Originalky): no PEGI rating on the front, so a pre-rating render;
  - Willy Jetman: all four images show the Sweeper Edition outer box, with a clipped banner.
- **Gallery `replace-035`:** 10 identities, 33 candidates (29 pass the automated screen).
  - All units use the standard bucket "missing artwork", so the importer will accept a first decision on them.
  - `coverInputsHash` equals the live inputs (5113d5c…).
  - Open with `tools\open-cover-review.cmd replace 035`.
- **Review notes:**
  - **Pinstripe:** the candidate is the Neversong & Pinstripe 2-in-1 package front. Approving it changes nothing for existing identity 2330.
  - **Tartarus Key:** fronts with the Armor Games Studios logo and with the Vertical Reach logo were both found.
  - **Magicians Dead:** the fronts are perspective corrections of a shrink-wrapped retail photo.
- **Still without a candidate (5):**
  - **Night Slashers: Remake:** CDJapan is landscape key art, Japanzon 403.
  - **Mushoku Tensei:** GEO 403, no other source.
  - **Tokyo Psychodemic:** HMV is landscape key art.
  - **Morbid:** pre-rating render; eBay, Fnac and PriceCharting are unreachable.
  - **Willy Jetman:** outer collector box only; Play-Asia and Simon Charles show the same box.
- Nothing promoted. All 1,128 approved covers and the approval ledger are unchanged. Checks: recovery 56 passed, integrity 31 passed, approved-display 1,128/1,128 (originals 112/112). All 33 gallery images load.

## Round 035: owner review and promotion (2026-12-17)
- **Export:** Josh ACCEPTed 10 of 10: `decisions/2026-12-17-candidates-replace-035.json`.
- **Revalidated before promotion:**
  - each decision is the offered candidate, with the browser probe ok;
  - the 3 remote images re-fetched with the reviewed sha256;
  - the 7 stored corrections match their sha256;
  - every recipe source still matches, and all 7 recipes reproduce the accepted bytes exactly.
- **Import and promotion:**
  - recovery-accept: 10 applied, 0 rejected;
  - `perfect-shelf-promote.mjs 035`: 10 new, 1,128 carried forward, 0 superseded; layer 1,138 (`cover-perfect-shelf.js?v=7`, `maint-menu-v001.js?v=15`);
  - 7 stored files in `covers/ps4/`, 3 remote;
  - Neversong #2330's cover is unchanged, and Pinstripe has its own entry with the package front.
- **Cross Tails URL scheme:** the approved CDJapan URL came from the page's og:image as `http://`. `perfect-shelf-recovery-test` requires HTTPS for remote approved covers, and the app is served over HTTPS (mixed content).
  - The HTTPS address serves byte-identical content (sha256 f201f3e9…, the reviewed bytes).
  - The layer, the ledger APPROVE, the promotion approvals file and the approved-display pin now use the `https://` URL.
  - The owner export and decision files keep the original URL as the record.
- **Ledger:** +10 APPROVE (1,250); all 1,264 earlier entries preserved; check: 0 problems, 0 changed since decision.
- **Production cover audit:**
  - only the 10 promoted rows were merged (then the Cross Tails https row), with summaries recomputed by the tool's code: good 2,877, review 27, blank 7, owner-approved 1,138;
  - one unrelated LaunchBox cover (#779, GOOD) served new bytes in the fresh audit; its committed row was kept, not changed;
  - regression gate: SUBSET_OK.
- **Approved-display pin:** 1,138.
- **Checks:**
  - all 22 `tools/*-test.mjs` pass, including Playwright, census determinism 2,908, PWA update and precache, Perfect Shelf integrity 31 and recovery 56;
  - approved-display 1,138/1,138 with originals 112/112, offline and with `--fetch` (one transient remote mismatch on the first `--fetch` run, clean on rerun);
  - HLTB 0 unexplained; dossiers 2,908 good;
  - real app (mobile): all 10 covers display and load.
- **Remaining without a cover (5):** Night Slashers: Remake, Mushoku Tensei, Tokyo Psychodemic, Morbid, Willy Jetman.

## Round 036: final-five source handoff (2026-12-17, candidate-only, uncommitted until owner review)
- **Input:** `perfect-shelf-final-five-2026-12-17.zip` (ChatGPT research handoff, not owner-approved): 5 locally downloaded originals plus a manifest.
  - Extracted to an empty folder; all 5 SHA-256 values match the manifest. Census IDs and titles match the live branch.
  - Copies kept in the gitignored `work/local-sources-036/` (images are never tracked under `audit-out/perfect-shelf`); the ZIP remains the archival copy.
  - Registered in `campaign/research-log-036-handoff.json`: source page, source image URL, handoff file and SHA, and edition notes.
- **Source of record:**
  - Four CDN URLs serve byte-identical bytes to the handoff files: Mercari ×3 and OLX.
  - Wallapop serves Willy Jetman as a stable JPEG to non-browser clients, the same 640×853 photo as the handoff WebP (mean pixel difference 2.8/255). The URL plus that JPEG's SHA is the recipe source, so promotion can re-verify it.
- **Build:** `perfect-shelf-salvage.py build 036` on the live baseline (962f986…).
  - The automatic corrections failed for 4 of the 5: Tokyo (case is only part of the photo), Mushoku (boundary cut off the PS4 banner), Morbid (glare) and Willy (only a trim).
  - Manual front-face boundaries were recorded by eye (corner zooms) and rendered with the existing `render_rectified` (recipe `boundary: manual`, quad in source pixels).
  - All 8 manual corrections were re-rendered from their recipes byte-identically.
- **Visual QC:** 10 excluded, logged in `campaign/research-log-036.json`:
  - raw angled photos (Willy, Mushoku);
  - the Willy rim trim, which is still angled;
  - the automatic Mushoku perspective (banner lost);
  - the round 035 Morbid render and Willy outer-box images, re-offered by the pool. They're now worded to match the build's deny pattern ("mock-up", "different edition") so future builds drop them.
- **Gallery `replace-036`:** 5 identities, 10 candidates (8 pass the screen), standard "missing artwork" bucket, `coverInputsHash` = live. Open with `tools\open-cover-review.cmd replace 036`.
  - Night Slashers: Remake: flat front, original and rim trim.
  - Mushoku Tensei: manual perspective, with and without trim.
  - Tokyo Psychodemic: manual perspective of the right-hand PS4 case only (soundtrack CD excluded).
  - Willy Jetman: manual perspective of the inner PS4 case, PEGI 7.
  - Morbid: manual perspective of the sealed PEGI 16 retail case. Flagged `weak_ps4_banner` because shrink-wrap haze greys the banner; nothing was retouched, so the owner decides whether the haze is acceptable.
- Checks: recovery 56, integrity 31, approved-display 1,138/1,138 (originals 112/112); all 10 gallery images load. Nothing promoted; approvals, layer and ledger unchanged.

## Round 036: owner review and promotion (2026-12-17)
- **Export:** Josh ACCEPTed 5 of 5: `decisions/2026-12-17-candidates-replace-036.json`. All five chosen candidates are rim-trimmed: 4 manual-boundary perspective corrections, plus the Night Slashers flat-front trim.
- **Revalidated before promotion:**
  - each decision is the offered candidate, with the browser probe ok and the stored sha256 matching;
  - each recipe source re-fetched with its recorded sha256;
  - all 5 recipes reproduce the accepted bytes exactly. The manual quads were re-rendered with `render_rectified`; the trim went through `variants_for`.
- **Import and promotion:**
  - recovery-accept: 5 applied, 0 rejected;
  - promote 036: 5 new, 1,138 carried forward, 0 superseded; layer 1,143 (`cover-perfect-shelf.js?v=8`, `maint-menu-v001.js?v=16`); 5 stored files in `covers/ps4/`.
- **Ledger:** +5 APPROVE (1,255); all 1,274 earlier entries preserved; check: 0 problems.
- **Pin and audit:** approved-display pin 1,143. Only the 5 promoted rows were merged into the production audit (no other row changed); summary good 2,882, review 22, owner-approved 1,143. Regression gate: SUBSET_OK.
- **Checks:**
  - all 22 `tools/*-test.mjs` pass, including Playwright and census determinism (2,908 INCLUDED);
  - approved-display 1,143/1,143, originals 112/112, offline and `--fetch`;
  - HLTB 0 unexplained; dossiers 2,908.
  - Real app (mobile): all 51 Data batch 020-037 games (3313-3363) display loading artwork, and all 1,143 pinned approvals display their pinned image.
- **All 51 new games now have real covers:** 45 owner-approved and 6 with a strong PS4 header.
- **Remaining cover review rows outside this campaign:** Sparkster #3146 (missing cover) and TramSim #3311 (missing PS4 banner).
