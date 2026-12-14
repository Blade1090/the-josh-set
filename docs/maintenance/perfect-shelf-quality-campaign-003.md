# Operation Perfect Shelf: campaign 003, cover quality system (2026-12-14)

**Context.** Issue #147. Branch `claude/perfect-shelf-quality-003-5299cd`, cut from `main` at 9ea4473 (release #154, the 616-image layer `cover-perfect-shelf.js?v=3`).

**What did not change:**
- production artwork, the runtime gate, the census, INCLUDED/EXCLUDED, pricing, HLTB, dossiers and personal data;
- `audit-out/cover-visual-audit.json` and `cover-runtime-qa.json` (every audit in this campaign ran into the gitignored `audit-out/perfect-shelf/work/`).

Nothing was promoted.

## Why
On 2026-12-14 Shelf Roulette showed seven unacceptable covers. All were auto-classifier passes or unresolved REPLACE decisions. The old audit treated two things as proof of quality:
- a strong blue band at the top (`strong_ps4_header`), which passes angled case photos;
- LaunchBox "Box - Front" art, which was trusted without being fetched (`launchbox_box_front`).

## 1. Detectors that measure the image (`tools/lib/cover_detectors.py`)
Measured on every image:
- **Banner:** the blue PS4 banner's column span, where it starts (top inset, left and right insets) and the slope of its top edge. Perspective tilts that edge.
- **Shape:** content aspect against a PS4 front (0.77–0.835), and padding from a uniform background.
- **Outline:** for padded content only, the row-span fill of the outline.
- **Other:** red or green header (wrong platform) and short side in pixels.

Flags: `angled_case`, `angled_banner`, `spine_visible`, `case_border`, `banner_not_at_top`, `padded`, `aspect_off`, `square_or_promo`, `no_ps4_banner`, `wrong_platform`, `low_resolution`. Verdict FLAT_FRONT means no flag.

**Calibration findings:**
- **Gradient banners.** Some PS4 banners shade from indigo (hue about 236) to cyan (about 200). The first hue window stopped at 228 and misread them as tilted, so it was widened to 245.
- **Dropped measures.** Bottom-edge tilt and band "wedge" were dropped: the artwork under the banner makes them noise. Outline keystone and slant on full-frame fronts were dropped for the same reason: the cover's own artwork touches the "background" colour.

## 2. Calibration (`audit-out/perfect-shelf/quality-003/calibration.json`)
**Labelled set.**
- **Positives:** every image the owner rejected (ledger REPLACE-type decisions, current and history), plus the six known-bad covers.
- **Negatives:** every owner APPROVE in the ledger, which includes all 616 promoted covers.
- **Scoring:** distinct images whose bytes still match the decision. 13 could not be fetched and 1 has changed bytes; both are excluded.

| | Result |
|---|---|
| Defect detector (any flag = bad) | **precision 91.4 %, recall 99.7 %** (tp 329, fp 31, fn 1, tn 666) |
| FLAT_FRONT as a verification | **precision 99.85 %** (666 of 667 FLAT_FRONT verdicts were owner-approved), recall 95.6 % |
| Split half (odd / even ids) | precision 92.5 % / 90.4 %, recall 100 % / 99.4 % |
| Hard subset: rejected images that *do* show a full PS4 banner | 104 of 105 flagged |

**Known-bad covers, all flagged** (before calibration the old audit passed all six as GOOD):
- Outbreak Contagious Memories #2677: angled banner, aspect, padded.
- Beyond Good & Evil 20th #2519: angled banner, banner not at top, aspect, padded.
- La-Mulana #1649 and La-Mulana 2 #686: angled banner, case border, aspect.
- Aground #1867: angled banner, banner not at top, aspect.
- Rogue Aces #1713: no PS4 banner, square/promo.

**Caveats:**
- The thresholds were chosen on this same set; the split-half figures are the honest check.
- The single miss is a blurry PriceCharting image (Riot: Civil Unrest). There is no sharpness detector.
- False flags on approved images come from:
  - 18 owner-approved images that kept some padding;
  - 10 with a slightly off aspect;
  - 5 whose banner measures slightly tilted.

**Spot checks by eye:**
- 50 random AUTO_VERIFIED covers: all genuine flat fronts.
- 40 `angled_banner` flags: all genuine angled cases or photos.
- `aspect_off` alone is the weakest flag. It is mostly flat fronts at 0.76 or 0.84, with a few that are truly stretched.

## 3. Census re-audit of all 2,857 INCLUDED identities (`quality-003/census-audit.json`)
One state per identity:

| State | Count | Meaning |
|---|---|---|
| **Owner-approved** | **728** | Ledger APPROVE still matching the bytes shown: the 616 layer covers plus 112 approved originals. |
| **Auto-verified** | **1,756** | Every detector measurement fits a flat front. Measured precision 99.85 %. **Not an owner approval.** |
| **Unresolved** | **309** | 164 flagged by detectors; 107 synthetic recreation shown; 36 still visibly showing an owner-rejected image; 2 owner-deferred. |
| **Missing** | **64** | COVER NEEDED. |

**Flags.** 164 covers the old audit called GOOD are now flagged:

| Flag | Count |
|---|---|
| `aspect_off` | 123 |
| `angled_banner` | 78 |
| `banner_not_at_top` | 59 |
| `padded` | 36 |
| `no_ps4_banner` | 19 |
| `spine_visible` | 10 |
| `angled_case` | 6 |
| `case_border` | 4 |
| `square_or_promo` | 1 |
| `wrong_platform` | 1 |

An identity can carry several flags.

**REPLACE backlog: 155 entries.**
- 141 still carry the exact image the owner rejected:
  - 36 visibly, for example Metropolis: Lux Obscura #775;
  - 105 hidden by the gate behind a synthetic recreation.
- 14 are blank, for example Dragon Fantasy #3159.

**Verified in the real app** (local server, `SHELFCHECK_COVER_POLICY` in the page):
- For all 2,857 identities, `displayCoverFor()` returns exactly what the audit's display tier says (0 mismatches).
- All 616 approved covers resolve to their approved URL and load.
- Search cards, the detail view, and 18 Shelf Roulette cards over 6 spins show exactly the policy's cover.

## 4. Approved-cover regression check
`node tools/perfect-shelf-approved-display-test.mjs` checks every one of the 616 covers pinned in `quality-003/approved-display-baseline.json`:
- the identity is still INCLUDED with a unique title;
- it is still in the layer, or superseded there only by a recorded owner supersession;
- `coverFor()` returns it;
- no title label in `cover-manual-qa.json` or `cover-runtime-qa.json` hides or downgrades it;
- its bytes are unchanged. Remote bytes are checked with `--fetch`.

It ends with `APPROVED_DISPLAY_OK 616/616`. A mutation test (adding a `fallback` label for Aaero) made it fail as intended.

## 5. Audit and gate changes
`tools/cover-visual-audit.py` now fetches and measures every image, LaunchBox included. Each row gains `detector`, `detectorFlags` and `verified` (`OWNER_APPROVED`, `FLAT_FRONT` or null). The summary gains `verifiedCoverage`.

**`qualityState` (GOOD/REVIEW/...) is unchanged**, because it is the display gate. Demoting the 164 flagged covers to REVIEW would hide them in the app, showing COVER NEEDED or a synthetic recreation instead. That is a production artwork change, and it is left to the owner.

`tools/cover-regression-gate.py` prints verified coverage next to the GOOD subset rule. Result against the committed audit: SUBSET_OK, no GOOD lost; 2,686 displayed real covers = 616 owner-approved + 1,866 FLAT_FRONT + 204 unverified.

## 6. Candidates, galleries 020
**Sources:**
- PriceCharting round 020 on the 164 newly flagged covers: `perfect-shelf-campaign.py round 020 pricecharting --ids`. The new `--ids` option targets covers the backlog never listed. Results: 136 images, 24 no match, 52 already offered or shown.
- The rectifier on 200 flagged or rejected covers shown today: 80 corrections (37 perspective, 43 crop) and 120 refusals.
- `tools/perfect-shelf-quality-candidates.py 020`. It adds every image already retained in the repository for the identity: all cover layers, plus the PriceCharting, LaunchBox, weekend and synthetic-research files.

**Screen** (`quality-003/candidate-screen-020.json`). A candidate is refused when it:
- is an owner-rejected image, by sha256 or URL;
- is within 6 bits of difference hash of an image rejected for the same identity;
- was excluded after visual review;
- was offered in an earlier gallery;
- is the image shown now;
- is anything but FLAT_FRONT.

16 owner-deferred identities were skipped; no reconsideration covers this batch. Earlier undecided candidates may be carried forward with their `sourceGallery` only while the identity has no owner decision in any gallery. The recovery test's carried-forward rule was ported from the campaign 002 branch.

**Visual review of every offered image:**
- **Excluded from replace-020:**
  - "NOT FINAL ART" (Back to the Future, one copy);
  - a "SAMPLE" watermark (SOL CRESTA);
  - "Art not final" (Atelier Sophie 2, one copy);
  - Rating Pending or PEGI Provisional pre-release art (Barbie, Deer Hunter Reloaded, Trails from Zero, Scott Pilgrim, both Seed of Life);
  - a sticker over the art (Slain, USK).
- **Excluded from rectify-020:**
  - 19 corrections that leave a spine or left-edge strip;
  - 1 Rating Pending source (Trails into Reverie).

All exclusions are logged in `campaign/research-log-020.json`, so those images are never offered again.

| Gallery | Open with | Contents |
|---|---|---|
| **replace-020** | `tools\open-cover-review.cmd replace 020` | 51 identities, 63 images: 13 REPLACE backlog first (4 of them carried forward from replace-001/006), then 38 newly flagged. Numbered cards. |
| **rectify-020** | `tools\open-cover-review.cmd rectify 020` | 20 corrections of flagged covers shown today. The previews are in gitignored `work/rectify-020/`. Regenerate with `python tools/perfect-shelf-tweak.py 020 --rectify auto --from current --only <ids>`, then rerun the review exclusions. |

**Region.** PAL and Asian fronts are acceptable when they are authentic PS4 physical covers of the correct game and edition (owner, 2026-12-14). Many replace-020 images are PAL (PEGI/USK) or Asian; the rating box shows the region.

**Earlier candidates.** Four undecided earlier candidates measure FLAT_FRONT and were checked by eye: Dead Alliance #322, Märchen Forest #2392 (Japanese front), DUSK #2266 (replace-001) and The First Tree #1753 (replace-006). They are carried forward into replace-020 with their `sourceGallery`. 42 other undecided earlier candidates are detector-flagged and stay in their own galleries; see `quality-003/earlier-open-candidates.json`.

**Manual intervention** (`quality-003/manual-intervention-020.json`): 288 identities with no acceptable candidate:
- 130 REPLACE backlog;
- 50 missing;
- 108 flagged.

Free, policy-compliant sources are exhausted for most of them. **MobyGames:** no key was present in `MOBYGAMES_API_KEY` or `%USERPROFILE%\.shelfcheck\mobygames-api-key.txt`, so that source did not run. It is the main remaining lever: `python tools/perfect-shelf-campaign.py round 021 mobygames --step NEW_SOURCE_NEEDED`, then rerun the screen.

## 7. Import (unchanged tools)
1. Export decisions from the gallery.
2. Run `node tools/perfect-shelf-recovery-accept.mjs <export> --dry-run`, then without `--dry-run`. A dry run on one ACCEPT from each 020 batch was accepted and wrote nothing.
3. **Promotion needs the owner's go-ahead:** `node tools/perfect-shelf-promote.mjs 020`.
4. Run `node tools/cover-approval-ledger.mjs apply <ledger approvals>`.
5. Run the approved-display test and the cover regression gate.

## Owner review of campaign 003 (2026-12-14)
- **Display gate:** kept as it is. Detector-flagged and synthetic art stays displayed, and stays in the unresolved recovery backlog.
- **Unresolved recovery backlog** (`quality-003/unresolved-recovery-backlog.json`): all 373 identities without owner-approved or detector-verified art, each with `complete: false`:
  - 69 in review in the 020 galleries;
  - 288 manual intervention;
  - 16 owner-deferred.

  An identity leaves the backlog only through an owner approval in the ledger, or a FLAT_FRONT verification of the art it displays. Exhausting automated sources never completes it. The script regenerates the backlog every run.
- **Preservation:** `perfect-shelf-approved-display-test.mjs` now also pins the 112 owner-approved originals. It checks that each is still INCLUDED, the ledger still holds that APPROVE, the app still returns that URL, no label hides it, and with `--fetch` that the bytes are unchanged. Redout and N++ keep a visible FALLBACK label, which is allowed. The test now loads the GameEye retail layer, as the app does. Result: `APPROVED_DISPLAY_OK 616/616 originals 112/112` with all remote bytes re-verified.
- **Gallery images:** a "Shown today" image that its host refused to embed (GameFAQs, HTTP 403) showed as a broken image. Now:
  - "Shown today" shows what the app actually displays: the synthetic recreation (labelled as such) when the gate hides the real image, with a link to the hidden original;
  - any image a host refuses gets a labelled placeholder.

  Both 020 galleries load with no broken images.
- **Carry-forward fix:** an undecided earlier candidate was screened under its retained-source copy first and refused as "offered in an earlier gallery". Carried copies now go first.
- **Reconciliation:** main (v240 PWA hotfix, c07c369) is merged into this branch.
  - No file overlaps; the cover source audit is identical for all 2,857 identities before and after; the review baseline was regenerated (`coverInputsHash` 2cc62f9f…).
  - PR #155 (`fix/velocity-2x-ownership`, v241) sits on current main and shares no files with this branch. It adds `ownership-velocity-2x-v001.js`, which maps the excluded Critical Mass Edition wrapper (1401) to the Velocity 2X identity (1780) and migrates saved ownership. It changes no cover, title or INCLUDED identity, so the cover layer, baseline and approved-display pins are unaffected.
  - Whichever merges second needs only the version files resolved. #155 bumps `index.html`, `sw.js`, `app-update-v001.js` and `version.json` to v241; this branch changes none of them. Re-run the approved-display test and the regression gate after both are merged.

## Batch 020 import and promotion (2026-12-14)
**Exports.** The owner's exports are stored byte-identical as `decisions/2026-12-14-candidates-{replace,rectify}-020.json`; each batch was imported once.

| | replace-020 | rectify-020 | Total |
|---|---|---|---|
| ACCEPT | 36 | 19 | 55 (54 identities) |
| NONE_SUITABLE | 5 | 0 | 5 |
| DEFER | 10 | 1 | 11 |

**Overlaps.** Two identities were decided in both galleries. The owner's rulings are recorded in `recovery/owner-precedence.json`:
- **Library of Ruina #3234:** the replace-020 ACCEPT is promoted; the rectify-020 ACCEPT stays in the decision history unpromoted.
- **Paw Patrol Grand Prix #2691:** the replace-020 ACCEPT is promoted over the deferred rectify-020 correction.

`perfect-shelf-promote.mjs` skips only the overruled decision. The recovery test checks that the rulings match the recorded decisions and that the ruled image is the one promoted.

**Accept tool change.** The accept tool required an earlier REPLACE-type ledger decision, so it refused the 38 cards in the "newly flagged by the detectors" bucket: those identities had never been decided. It now also accepts a card from that bucket whose current art carries detector flags and that has no ledger decision. An APPROVE or DEFER in the ledger is still never overridden. Every image check still applies, including a fresh download matching the reviewed sha256; all 55 ACCEPTs matched.

**Promotion.**
- 54 covers promoted; the layer now holds 670 (616 carried forward unchanged).
- 18 corrected images are stored in `covers/ps4/` and 36 stay remote.
- Shared artwork stays within one physical package.
- The layer is bumped to `cover-perfect-shelf.js?v=4` in `maint-menu-v001.js` and the service worker's INJECTED list. The release build name is left to release preparation (see below).

**Audits and ledger.**
- The source and visual audits and the baseline were re-run. As at the last promotion, the committed `cover-runtime-qa.json` is refreshed, so the 8 newly approved covers that were behind REVIEW/WATCH title labels now display. The display-gate rules are unchanged.
- The ledger now holds 782 APPROVE (+54), 147 REPLACE and 4 DEFER.
- The 8 REPLACE decisions these approvals resolve moved to history, unchanged apart from a `supersededAt` stamp; no ledger record was lost.
- The NONE_SUITABLE rejected fingerprints are kept in `replace-020-owner-decisions.json`, and screening never offers them again.

**Checks.**
- `APPROVED_DISPLAY_OK 670/670 originals 112/112`, with all 104 remote images re-downloaded and matched.
- Recovery test 56 passed; integrity test 31 passed; PWA precache and update tests pass.
- Regression gate against the pre-promotion audit: SUBSET_OK, GOOD gained 8, lost 0.

**Verified in the real app** (local server, clean service worker and caches):
- For all 782 owner-approved identities, the app's cover policy returns the approved image.
- All 54 new images load.
- The policy matches the census audit for all 2,857 identities.
- Search cards and detail views show the approved image for Library of Ruina, Paw Patrol Grand Prix, Dead Alliance, Q.U.B.E., Monster Hunter: World, Back to the Future, The First Tree and DUSK.
- 24 Shelf Roulette cards over 8 deals all show exactly the policy's cover.

### Revised coverage (2,857 INCLUDED)
| State | Before 020 | Now |
|---|---|---|
| Owner-approved | 728 | **782** (670 layer + 112 originals) |
| Auto-verified (detector FLAT_FRONT, precision 99.85 %) | 1,756 | **1,756** |
| Unresolved | 309 | **255**: 118 flagged, 99 synthetic, 36 still showing a rejected image, 2 ledger-deferred |
| Missing | 64 | **64** |

**Unresolved recovery backlog.** `quality-003/unresolved-recovery-backlog.json` now holds 319 identities, all `complete: false`:
- 293 manual intervention (the 288 plus the 5 NONE_SUITABLE);
- 26 owner-deferred (16 earlier plus 10 from 020).

The 54 resolved identities are listed under `resolved`. Refresh the backlog after any later import with `python tools/cover-quality-audit.py audit` then `backlog`.

**Release preparation.** PR #155 (Velocity 2X, v241) bumps `index.html`, `sw.js` (main list) and `version.json`; this branch bumps only the layer version, in the INJECTED line of `sw.js` and in `maint-menu-v001.js`. When both are combined, the release needs a new build name, and `maint-menu-v001.js?v=10` should become `?v=11` in `index.html` and `sw.js` so installed apps fetch the new layer. Then re-run the PWA tests, the approved-display test and the regression gate.

**Consolidated (2026-12-14).** This branch, PR #155 and the update-check fix are combined as release candidate **v242** on `release/rc-2026-12-14-v242`. See `docs/maintenance/2026-12-14-release-candidate-v242.md`.

## Still open
1. 293 manual-intervention identities: a MobyGames key, or owner-supplied images.
2. 26 owner-deferred identities, re-offered only with a reconsideration.
