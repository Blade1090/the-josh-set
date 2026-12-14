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
| **replace-020** | `tools\open-cover-review.cmd replace 020` | 48 identities, 59 images: 10 REPLACE backlog first, then 38 newly flagged. Numbered cards. |
| **rectify-020** | `tools\open-cover-review.cmd rectify 020` | 20 corrections of flagged covers shown today. The previews are in gitignored `work/rectify-020/`. Regenerate with `python tools/perfect-shelf-tweak.py 020 --rectify auto --from current --only <ids>`, then rerun the review exclusions. |

**Region.** Many replace-020 images are PAL (PEGI/USK) or Asian fronts, and the rating box shows the region. Whether another region is acceptable is the owner's call.

**Still open in earlier galleries.** 45 candidates the owner never decided are open in replace-001, replace-002 and replace-006. Only 3 measure FLAT_FRONT: Dead Alliance #322, Marchen Forest #2392 and The First Tree #1753. See `quality-003/earlier-open-candidates.json`.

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

## Owner decisions needed
1. Review replace-020 and rectify-020, plus the 3 FLAT_FRONT candidates still open in replace-001 and replace-006.
2. Decide whether detector-flagged covers should leave the display gate. Today they stay visible, as GOOD only for display.
3. Supply a MobyGames key, or images, for the 288 manual-intervention identities.
