# Monday release candidate and review report (2026-12-14)

**Release candidate branch:** `release/rc-2026-12-14`, based on `origin/main` 41361fd. Pushed; **not merged, not deployed.**
It merges the three release branches so their conflicts are already resolved and tested together:

| Merged in RC | Head | Content |
|---|---|---|
| `recovery/perfect-shelf-001-rectify-pilot` (PR #153) | 2c61e8e | 169-cover Perfect Shelf release (owner-approved art) |
| `maint/weekend-coverage-2026-12-12` | 2c653e5 | HLTB passes 1–2 (+181 verified) and the weekend report |
| `census/data-batches-004-014-2026-12-13` | a3c458e | Data batches 003–014 (stacked on `census/data-batch-003-2026-12-12` 98287d7) |

Plus RC-only commits: the HLTB run for the new identities, its cache-bust, and these reports.
`campaign/perfect-shelf-weekend-002` is **not** in the RC. It holds owner-review galleries and tools only.

## Conflicts resolved
- `index.html` and `sw.js` (both script lists): took the census list, kept PR #153's `cover-art-v080.js?v=153`, and bumped
  `maint-menu-v001.js` to v7 and the cache to **`shelfcheck-v232`**, above every branch (v228 / v230 / v231). `maint-menu-v001.js`
  auto-merged: PR #153's `cover-perfect-shelf.js` loader plus the census branch's cover-layer bumps.
- `hltb-v105-research.js`: regenerated on the RC by the guarded builder and bumped to `?v=5`. Do not hand-merge it.

## Verification (RC head)
- All **17** `tools/*-test.mjs` pass, including PR #153's Perfect Shelf tests.
- PWA precache consistency: PASS.
- Census determinism: 20/20, **INCLUDED 2,831**, SATISFIED 229.
- Dossier coverage: 2,831 / 2,831 usable, 0 thin, 0 generic.
- HLTB regression gate: 2,381 kept, 0 unexplained regressions, 34 new.
- Browser check (isolated origin, service worker and caches cleared): 2,831 INCLUDED, all 169 Perfect Shelf covers load, the new
  HLTB and price data render, no console errors.

## Census intake (Data batches 003–014)
- **+76 identities / 64 packages** (3211–3216, 3217–3286). This matches Data's Sunday count.
- **Fuga 1–3 (3208–3210): HELD.** Limited Run Games' PS4 page shows sold out and pre-orders closed. No independent evidence of
  PS4 fulfillment was found for any title: no PriceCharting PS4 product, and the only live listings come from one reseller.
  Their IDs are reserved, and their dossiers are kept in the batch 003 ledger.
- **Coverage of the 76 new identities:**

  | | Covered | Missing |
  |---|---|---|
  | Dossiers | 76 | — |
  | Prices | 67 | 9 (documented) |
  | Covers | 50 | 26 COVER NEEDED |
  | HLTB | 34 | 42 (no GameEye data, incl. batch 003's 6) |

  The covers that are missing were angled, padded or low-res, and none were fabricated.
- Original incremental CSVs for 004–013 were not on disk. The intake used the Sunday report's per-batch rows, and this is noted in
  every evidence string.
- Records: `docs/maintenance/2026-12-12-data-batch-003.md` and `2026-12-13-data-batches-004-014.md`, plus both ledgers.
- Cover galleries are saved locally and not committed:
  - `audit-out/cover-review-gallery-data-batch-003.html` (batch 003 worktree);
  - `audit-out/cover-review-gallery-data-batches-004-014.html` (batch 004 worktree).

## Coverage, main vs RC
| | main (41361fd) | RC |
|---|---|---|
| INCLUDED | 2,755 | 2,831 |
| Dossiers | 100% | 100% |
| Prices (in-app `priceFor`) | — | 2,821 / 2,831 (99.6%); 139 via Model A |
| HLTB verified | 2,200 | 2,417 (85.4%) |
| Covers | — | +169 (PR #153), +50 new census covers |

## Owner decisions for Monday
1. **Merge order:** PR #153, then maintenance, then census 003, then census 004–014. Alternatively merge `release/rc-2026-12-14` as
   one, since it is already conflict-resolved. Deployment stays with Josh.
2. **Compilation pricing:** `docs/maintenance/2026-12-13-compilation-pricing-model-proposal.md`. Approve Model A as policy, plus the
   "via <package>" UI label. Correction to the weekend report: compilations are **not** the bulk of pending prices. In-app only 10
   are pending; the harness figure of 109–138 is a tooling gap.
3. **HLTB:** `docs/maintenance/2026-12-13-hltb-alternative-sources.md`. Approve a curator-checked pass over the 179 Wikidata→HLTB
   links, and optionally an IGDB developer account, which only Josh can create.
4. **Fuga 1–3:** release them from HOLD when real PS4 copies show up (retail listing, PriceCharting PS4 page or case scan).
5. **Data follow-ups:**
   - the Demons of Asteborg date (PriceCharting says 2024-01-31; Data says 2025-01-16);
   - whether Bass Pro Shops: Fishing Sim World is the NA edition of Fishing Sim World;
   - prices for EDF6, Ankora/Deiland and Nobunaga (no CIB sale yet).
6. **Unchanged from the weekend:** the 397 rectified covers in `rectify-008` to `rectify-017`, the 94 AWAITING_REVIEW covers, the
   eStarland lookups and the MobyGames key.

## Added later on Monday 2026-12-14
- **HLTB (740ab31).** Adds a guarded `ADD_OWNER_HLTB` decision path and a 179-row owner checklist,
  `audit-out/hltb-owner-checklist-2026-12-14.csv`. howlongtobeat.com's robots.txt forbids automated retrieval, so Claude
  does not read timings from it. New timings come from the GameEye mirror pipeline or from owner-read entries.
- **Artwork (2ae56f6).** Promotes the 397 owner-approved perspective corrections (rectify 008–017), bringing the Perfect Shelf
  layer to 566. See `2026-12-14-perfect-shelf-release-397.md`.
- **Data batches 015–019.** 26 identities added (IDs 3287–3312) and one alias: Neptunia Riders VS Dogoos is the existing #2661.
  INCLUDED goes from 2,831 to **2,857**; the expected 2,858 assumed the alias was new. Details in `2026-12-14-data-batches-015-019.md`.
- **Artwork, rectify-019:** 50 more owner-approved covers, bringing the layer to **616**. This includes the Braveland Trilogy DEFER, superseded by owner authorization. See the addendum in `2026-12-14-perfect-shelf-release-397.md`.
- **Still not merged or deployed.** Fuga (3208–3210) and Dark Ties remain on HOLD.
