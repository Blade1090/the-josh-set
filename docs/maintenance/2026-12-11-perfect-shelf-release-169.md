# Operation Perfect Shelf: production release of 169 owner-approved covers (2026-12-11)

**Release branch:** `recovery/perfect-shelf-001-rectify-pilot` (PR #153). It contains, linearly and with no conflicts against `main` at 41361fd:
1. PR #150 (phase 1);
2. recovery campaign 001;
3. PR #152 (the first 90 approvals and the promotion safeguards);
4. the corrected-cover approvals.

Merging PR #153 merges everything; PR #152 is fully contained in it.

## What ships
- `cover-perfect-shelf.js`: **169 identities** with owner-approved art, loaded last and outranking every automated source.
  - By batch: rectify-001 1, rectify-002 78, replace-001 66, tweak-001 24.
  - The 6 rectify-002 refinements supersede their rectify-001 approvals; `supersedes` is recorded and the earlier ledger APPROVE is in `history`.
- **Derived images** in `covers/ps4/<id>.jpg`: 24 crops and the perspective corrections, with provenance in `covers/ps4/SOURCES.json` (source URL and sha256, crop box or front-face corners, crease shift or manual boundary).
- **Ledger:** APPROVE 307 / REPLACE 213 / DEFER 5; `check` reports no problems.
- **Versions:** `maint-menu-v001.js?v=5` in `index.html` and `sw.js`, cache `shelfcheck-v230`.

## Effect (production audit)
- **Every approval audits correctly:** all 169 are GOOD `owner_approved_front`. No other identity changed in any promotion step; each step was compared before and after.
- **Production display:** REAL 2580, SYNTHETIC 148, FALLBACK 8, NONE 19 (of 2755 INCLUDED identities).
- **Runtime check in the browser** (local server on the release worktree): all 169 layer entries resolve to their approved image and load. The quality gate hides none, and the page loads maint-menu v5 and `cover-perfect-shelf.js`.

## Tests
- Perfect Shelf recovery: 49, including sequential cumulative promotion, the baseline and all-or-nothing refusals, the stale-approval path through the real audit and gate, the rectify batches, and the refinement exception.
- Perfect Shelf integrity: 31.
- Every other `tools/*-test.mjs` passes: precache consistency, census determinism, cover stability, GameEye, wishlist, HLTB guard, and the rest.

## Not in this release
- Owner DEFER and NONE_SUITABLE decisions, and every unreviewed candidate.
- All weekend-campaign research, which goes on a separate branch.
- No census, ownership, pricing or collection data changed. No deployment: that follows ChatGPT's independent review and merge.
