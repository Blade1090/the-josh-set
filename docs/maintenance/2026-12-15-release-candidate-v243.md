# Release candidate v243: Perfect Shelf salvage approvals (2026-12-15)

Branch `release/rc-2026-12-15-v243` was cut from the campaign branch `claude/perfect-shelf-overnight-2026-12-14`, which contains main 9da078d (v242).
- **Not merged, not deployed.** It is pushed for independent review.
- **Artwork only.** It changes no census, INCLUDED/EXCLUDED, ownership, wishlist, personal rejections, pricing, HLTB, dossier or personal data.

## Contents
**Owner decisions.** The owner's six gallery exports are stored byte-identical as `audit-out/perfect-shelf/decisions/2026-12-15-candidates-<batch>.json`. Each was imported exactly once.

| Batch | ACCEPT | NONE_SUITABLE | DEFER |
|---|---|---|---|
| replace-021 | 98 | 0 | 3 |
| rectify-025 | 2 | 0 | 0 |
| replace-030 | 126 | 10 | 4 |
| replace-031 | 128 | 1 | 10 |
| replace-032 | 50 | 0 | 0 |
| replace-033 (deferred reconsideration) | 24 | 1 | 0 |
| **Total** | **428** | **12** | **17** |

That is 457 decisions. Damascus Gear: Operation Osaka #291 has no decision, and its deferral is unchanged.

**The 428 approvals:**
- 231 corrected images stored in `covers/ps4/` and 197 external images, 411 distinct sha256 values. Compilation art is shared only within one physical package.
- Every accepted image was re-verified against its reviewed sha256 at import, again at promotion, and again by `perfect-shelf-approved-display-test --fetch`.

**Supersessions.**
- The 24 replace-033 approvals are recorded as owner-authorized supersessions of earlier DEFERs, in `recovery/owner-reconsiderations.json` (authorizes `supersede`, the exact accepted sha256, and the owner's statement of 2026-12-15).
  - 4 DEFERs were in the ledger (#14, #1615, #2422, #2747). They moved to ledger history, and each APPROVE's evidence names its DEFER.
  - 20 DEFERs were recorded in the replace-001 and replace-020 gallery decisions. They stay there, and the replace-033 decisions record `supersedes`.

**Layer.** `cover-perfect-shelf.js` now holds 1,098 entries: 670 carried forward unchanged, plus 428 new.

**Ledger.**
- APPROVE 1,210, which is the 782 earlier approvals (all preserved) plus 428.
- REPLACE 24, DEFER 0.
- 127 resolved decisions (123 REPLACE and 4 DEFER) moved to history unchanged. History holds 395 records; no record was lost.
- All rejected fingerprints (NONE_SUITABLE) are kept in the batch owner-decision files.

**Gate labels.** ADK Tamashii and Below, both newly approved, moved from `cover-manual-qa.json` fallback to `fixed`, following the existing convention. The refreshed `cover-runtime-qa.json` displays every approved cover.

## Coverage (census 2,857 INCLUDED, unchanged)
| State | Before (v242) | v243 |
|---|---|---|
| Owner-approved | 782 | **1,210** |
| Visually verified (detector FLAT_FRONT and not below the owner standard) | — | **1,603** |
| Outstanding | 472 | **44** |
| Artwork quality coverage | | **98.46 %** |

**The 44 outstanding identities** are listed in `quality-003/unresolved-recovery-backlog.json`, each with `complete: false`:
- 17 owner-deferred;
- 12 manual intervention (NONE_SUITABLE);
- 14 with no usable source found (blockers in `overnight-2026-12-14/salvage-blockers.json`);
- 1 owner reconsideration pending: Damascus Gear #291.

9 of them show art the detector verifies, but the overnight visual inspection found it below the owner standard and the owner deferred them, so they still count as outstanding.

## Tool changes (Perfect Shelf tooling only)
- **`perfect-shelf-recovery-accept.mjs`**
  - A first owner decision is accepted on cards offered because the art shown is missing, synthetic, detector-flagged, or failed the overnight visual inspection. Before, only detector-flagged cards qualified. An existing ledger decision is still never overridden.
  - A DEFER recorded in a gallery's owner decisions can be superseded through an owner reconsideration, exactly as a ledger DEFER can.
- **`perfect-shelf-promote.mjs`**
  - Accepts a list of batch numbers (`021,025,030`), so batches reviewed against one cover state are promoted in one verified step.
  - Shared art is also accepted when every identity's census audit source is the same PriceCharting physical product. That covers compilations the product map does not list, such as Shadowrun Trilogy (#2473 and #2475).
  - Never overwrites an unrelated curated cover. The correction goes to `covers/ps4/<id>-perfect-shelf.jpg`, and the original's bytes and provenance are pinned (Urban Trial #1986).
  - Trim-only corrections record their inset.
  - Provenance text no longer calls a new-source crop a "crop of the previous cover".
- **`cover-visual-audit.py`**
  - Retries transient fetch errors with backoff.
  - Re-audits unfetched rows one at a time after the parallel pass. Under parallel load, vgcollect.com stalled TLS handshakes, which put approved covers on WATCH and would have hidden them.
- **`cover-quality-audit.py backlog`**
  - An identity whose art failed the owner standard on visual inspection leaves the backlog only through an owner approval.
  - A NONE_SUITABLE in a reconsideration batch updates that identity's status.
- **Detector flags on gallery units.** `perfect-shelf-salvage.py` had left out the detector flags on 103 "newly flagged" gallery units. They were restored from the 2026-12-15 audit, only where the URL and sha256 match the image the card showed. Nothing else in the batch files changed.
- **Tests**
  - `perfect-shelf-recovery-test` covers the new rules.
  - `perfect-shelf-approved-display-test` checks title uniqueness among INCLUDED identities, the same rule as promotion. EXCLUDED #1269 shares its title with INCLUDED #1268 Trails of Cold Steel IV and shows the same approved front.
  - `pwa-update-test` reads the manual-QA version from `sw.js` instead of hardcoding it.

## One build, cache references
`shelfcheck-v243` appears in the `sw.js` cache name, in `version.json` (released 2026-12-15) and in the `app-update-v001.js` BUILD. Changed `?v=` values along each loader chain:

| File | Version | Loaded from |
|---|---|---|
| `maint-menu-v001.js` | 12 | `index.html` |
| `cover-art-v080.js` | 155 | `index.html` |
| `app-update-v001.js` | 4 | `index.html` |
| `cover-perfect-shelf.js` | 5 | `maint-menu-v001.js` |
| `cover-quality-v001.js` | 6 | `maint-menu-v001.js`, `cover-title-overrides.js` |
| `cover-title-overrides.js` | 13 | `cover-art-v080.js` |
| `audit-out/cover-manual-qa.json` | 6 | `cover-quality-v001.js` |
| `audit-out/cover-runtime-qa.json` | 3 | `cover-quality-v001.js` |

Both lists in `sw.js` (precache and INJECTED) match.

## Regression results
- **All 20 `tools/*-test.mjs` pass**, including:
  - `perfect-shelf-recovery` (56) and `perfect-shelf-integrity` (31);
  - `pwa-update` and `pwa-precache-consistency`;
  - `census-determinism` (20/20, INCLUDED 2857);
  - `buy-tool-verdict` and `hltb-rebuild-guard`;
  - `velocity-2x-ownership` and the GameEye, wishlist, roulette and random tests.
- **Approved covers:** `perfect-shelf-approved-display-test --fetch` → `APPROVED_DISPLAY_OK 1098/1098 originals 112/112`, with all 301 remote images re-downloaded and matched.
- **Cover regression gate** (main's committed audit against this branch's): **SUBSET_OK**.
  - GOOD gained 141, lost 0.
  - Display tiers: GOOD 2,831, FALLBACK 2, SYNTHETIC 22, BLANK 2.
- **Cover source audit:** exactly 428 identities changed source, all of them new approvals. No other identity changed.
- **No data changes.** Nothing changed under the census, pricing, HLTB, ownership, wishlist or dossier files.

## In-app verification (local server, test origin)
- The page and its service worker both run v243.
- For all 1,210 owner-approved identities, `SHELFCHECK_COVER_POLICY.displayCoverFor` returns exactly the approved image, and all 428 new images load in the page.
- The policy matches the visual audit's displayed image for all 2,857 identities.
- Search cards and detail views show the approved fronts for:
  - all three Shadowrun games (Trilogy art);
  - Grandia HD Remaster and Grandia II HD Remaster;
  - Urban Trial Tricky Deluxe Edition (side file).

## Notes for review
- **Prototype #1697.** Its cover was approved, but CLAUDE.md still lists it for curator review of its physical path. The approval changes only its artwork, not its eligibility.
- **Compilation product cards.** These are separate from identity covers. For example, the "Grandia HD Collection" product card still shows COVER NEEDED while both of its identities show the approved front. Product-card art is outside this release.
- **Two curated covers return HTTP 403 to the audit.** #1685 and #2696 are unchanged from before; the audit could not fetch them in either run.

## Before deploying
Follow "Release procedure" in `2026-12-14-pwa-update-hotfix.md`. After deploying, CHECK FOR UPDATES on an installed device should report v243 for both the page and the offline copy.
