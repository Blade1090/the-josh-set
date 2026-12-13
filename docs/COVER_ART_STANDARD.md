# Shelf Check Cover Art Standard

## Goal
Shelf Check should show the image Josh would expect to see when hunting a real physical PS4 game on a shelf. Having *an* image is not enough; the default should be the cleanest believable representation of the actual physical release.

## Approval order
1. **GOOD — clean shelf cover**
   - Straight-on front of the actual PS4 physical case/cover.
   - Correct PS4 banner/platform presentation.
   - Correct game, region, and edition when known.
   - Readable, uncropped, and free of distracting backgrounds, watermarks, or promo framing.
2. **FALLBACK — usable but not final**
   - Clearly the correct physical PS4 product, but only a product shot/mockup/slightly imperfect image is available.
   - May be used temporarily while a clean front is hunted down.
3. **REVIEW — do not present as approved shelf art**
   - Key art, poster art, digital-store tile, logo-only art, blurry thumbnail, angled glamour shot, photographed case on a table/shelf, wrong platform, wrong edition, severe crop, fan/custom art, or missing cover.
   - In production, known REVIEW art should fall back to `COVER NEEDED` rather than knowingly displaying bad art.

## Physical-release sanity check
Cover QA doubles as a physical-release check. If we cannot find convincing physical-package evidence, the identity must be reviewed rather than silently accepted as physical.

### Strong physical evidence
- Clean front-facing PS4 package art exists.
- Multiple reputable sources show the same physical package.
- Publisher/retailer/collector database explicitly documents the physical release.

### Warning signs
- Only PlayStation Store/key art exists.
- Only generic promotional art exists.
- Only mockups are discoverable.
- No believable PS4 package image can be found.
- Region/edition cannot be reconciled to the identity.

A warning sign does **not** automatically prove a game is digital-only. It means Shelf Check must verify the physical release before treating the identity as settled.

## Machine-readable review reasons
Use these reason codes in audit output where possible:

- `missing_cover`
- `digital_store_art`
- `key_art_only`
- `missing_ps4_banner`
- `angled_product_shot`
- `photo_of_case`
- `blurry_or_low_res`
- `cropped_or_incomplete`
- `wrong_platform`
- `wrong_region_or_edition`
- `mockup_or_promo`
- `physical_release_unverified`
- `image_fetch_failed`
- `manual_review`

## Shelf test
A cover is final when the answer to all of these is yes:

1. Would this look normal in a GameStop bin or collector's shelf?
2. Does it clearly represent a PS4 physical release?
3. Is it front-facing and recognizable at a glance?
4. Does it match the identity/edition being tracked?
5. Would Josh trust this image while hunting?

If not, it remains FALLBACK or REVIEW.

## Automated pass vs visual approval
The automated audit (`tools/cover-visual-audit.py`) only checks that an image loads and has a strong PS4 header band. Its GOOD is a screening result, not an approval. A cover is **approved** only when the owner has applied the shelf test above in the review gallery and the decision is recorded in `audit-out/cover-approval-ledger.json`. The decision is bound to that image's sha256, so it stays valid while the artwork is unchanged and lapses automatically if the image changes. See *Operation Perfect Shelf* in the owner and maintainer handbook.

## Owner decision paths
- **APPROVE**: an authentic, readable, straight-on PS4 retail front with the genuine blue PS4 banner. Minor plastic case framing is acceptable.
- **TWEAK_CURRENT**: the current image is that front, but the presentation is messy (padding, border or case edges, loose crop, slight tilt, art too small in its frame). The fix is a crop of the same pixels, never new or invented content.
- **REPLACE_SOURCE**: the image is broken, wrong (edition, platform or region), key art only, a mockup or 3D render, a table or case photo, heavily angled, low resolution, or otherwise cannot become a clean front. Replace means upgrade: usable current art stays until a better verified front has been approved.
- **DEFER**: decide later.

## Owner-approved layer

Covers that the owner ACCEPTed in a recovery gallery are promoted into `cover-perfect-shelf.js` by `tools/perfect-shelf-promote.mjs`. This layer outranks every automated source, and it is cumulative: each promotion carries every earlier approval forward.

The owner's visual approval outranks the banner heuristic, but only for the exact bytes reviewed.

**When a changed image is detected.** A changed image is detected only when the visual audit runs (`tools/cover-visual-audit.py`, locally or in the "ShelfCheck Cover Visual Audit" workflow), not continuously in the browser. The audit re-downloads each approved image. If its sha256 differs from the approved one, the identity becomes REVIEW (`owner_approval_stale`) in `audit-out/cover-runtime-qa.json`.

**What the app does with it.** The app's quality gate (`cover-quality-v001.js`) reads that published file and never fingerprints images itself. For a REVIEW title it shows the recreated cover if one exists, otherwise COVER NEEDED, and never the stale image.

**When the app changes.** The app's display changes only once the updated runtime file is deployed. While `audit-out/perfect-shelf/READ_ONLY_PHASE` exists, the workflow uploads its results but does not commit them, so that takes a reviewed commit. The workflow runs on pushes that touch the cover layers (including `cover-perfect-shelf.js` and `covers/ps4/`) and on manual dispatch. It has no schedule.

**Images already cached in a browser.** The service worker caches cross-origin cover images cache-first, by URL. A browser that already holds an approved remote image keeps showing the cached bytes, which are the approved ones, until the gate hides that title.

**Stored crops.** These keep their source pixels: no resizing, no generated content, and the whole PS4 banner. Provenance is recorded in `covers/ps4/SOURCES.json`.
