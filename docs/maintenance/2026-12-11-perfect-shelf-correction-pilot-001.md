# Operation Perfect Shelf — correction pilot 001 (issue #147)

Branch `recovery/perfect-shelf-001-rectify-pilot`, stacked on `recovery/perfect-shelf-001-promote`. **Experimental and for owner review only:** nothing here changes app artwork, the ledger or the promoted layer.

## Scope

- **The six None suitable decisions with a "tweak" note:** Regions Of Ruin (970), Sword of the Vagrant (1873), Turok (2001), Zapling Bygone (2443), The Rumble Fish 2 (2808), Uncharted 2: Among Thieves Remastered (2109). For these, the sources are exactly the candidate images the owner rejected.
- **PONG Quest (3175) and Shadow Man Remastered (3177), both deferred.** For these, the sources are all their screened candidates.

No new research was done: every source image was already in `recovery/replace-001-candidates.json`, and each is re-checked against its sha256 before use.

## Method (`python tools/perfect-shelf-tweak.py 001 --rectify <ids>`)

- **Perspective correction** is for case renders whose front face is seen at a slight angle, with the spine on the left.
  - The case silhouette comes from the transparency of a transparent render, or from the difference to a plain background colour taken from the four corners. Photos and full-bleed images are refused.
  - Straight lines are fitted to the front face's top, bottom and right edges. The spine/front crease is found where the top and bottom outlines change slope.
  - The four front corners are mapped onto a rectangle with PS4 case proportions (0.794). The rectangle's height is the face's own, so the image is not upscaled.
  - Real pixels are resampled (bicubic), with a 0.4% inset so the silhouette's anti-aliased edge is not sampled. Nothing is generated or filled in.
- **Refusals.** An output is refused if:
  - any outline edge deviates from a straight line, as with collector boxes, publisher watermarks over the case or overlapping objects;
  - a corner would fall outside the image;
  - the banner fails the audit's PS4 banner check;
  - the banner does not run edge to edge (spine left in, or banner cut);
  - the result is below 300 px.
- **Fallback:** the existing flat-front tweak crop (same pixels, no resampling).
- **Attribution:** every output records its source URL and sha256, the four corners and the transform. The same text is embedded as the JPEG comment. Previews regenerate byte for byte (tested) and live in the gitignored `audit-out/perfect-shelf/work/rectify-001/`. Only the recipe file is committed.
- **Rejected originals are kept distinct from corrected versions.**
  - Each corrected version is a new image with its own sha256.
  - Its `derivedFrom` names the original image, its sha256 and the owner's verdict on it ("rejected by owner" or "deferred by owner"). The gallery shows this with a link to the original.
  - The owner's NONE_SUITABLE and DEFER decisions are unchanged.

## Results

The method produced 11 corrected versions for 7 of the 8 identities, all by perspective correction.

| Identity | Result |
|---|---|
| PONG Quest | Limited Run render corrected |
| Shadow Man Remastered | Standard Limited Run render corrected; collector's box render refused |
| Sword of the Vagrant | All three rejected sources corrected (eStarland, Limited Run, PriceCharting) |
| Turok | eStarland corrected; Limited Run collector's box and PriceCharting (outline gaps) refused |
| Zapling Bygone | Corrected, but **the source is PAL art with a PEGI "PROVISIONAL" mark** (pre-release); noted on the card |
| The Rumble Fish 2 | eStarland and standard Limited Run corrected; collector's box refused |
| Uncharted 2: Among Thieves Remastered | Both rejected eStarland sources corrected. One is the PAL edition; **the other is a different product (The Nathan Drake Collection)**. Both are noted on the cards. |
| Regions Of Ruin | **None:** the publisher watermark overlaps the case outline on two sources, and the eStarland render's banner would not run edge to edge |

Every output was checked visually against its source with the fitted corners overlaid, and every edge was inspected close up. No spine or background is left in, no banner is cut, and the thin plastic case rim remains, which the standard allows.

An earlier test on 14 priority-1 Limited Run renders corrected 8 standard case renders and refused every collector's box and big-box render. Only the eight pilot identities above are in this batch.

## Review

Run `tools/open-cover-review.cmd rectify`, which opens `http://localhost:8124/tools/cover-candidate-gallery.html#batch=rectify-001`. Accept, None suitable and Defer work as in the other batches. `node tools/perfect-shelf-recovery-accept.mjs <export.json>` takes rectify exports (dry-run tested).

Promoting an accepted corrected version would be a separate change after owner approval: store it under `covers/ps4/<id>.jpg` with provenance, in the same way as tweaks. The rest of the Limited Run renders will only be processed if the owner approves this pilot.

Tests: the 6 pilot tests in `tools/perfect-shelf-recovery-test.mjs` cover:
- the scope;
- the source and verdict of each version, with no new research;
- shape and banner;
- that nothing is promoted;
- geometry recovery on synthetic tilted cases with transparent and white backgrounds;
- byte-for-byte reproducibility.
