# Perfect Shelf — 397 owner-approved perspective corrections (2026-12-14)

**Branch:** `release/rc-2026-12-14` (draft PR #154). Not merged, not deployed.

**Owner review:** galleries rectify-008, 009–011, 012–013, 014–015 and 016–017 were all accepted: **397 ACCEPT, 0 rejected**. The exports
are archived in `audit-out/perfect-shelf/decisions/2026-12-14-candidates-rectify-*.json`.

**Approved artwork improvements in the layer:**

| Source | Covers |
|---|---|
| Friday's release | 169 |
| This release | 397 |
| **Total** (`cover-perfect-shelf.js`) | **566** |

## How it was implemented
1. **Re-verified on the release candidate.** Each export was recorded with `perfect-shelf-recovery-accept.mjs` against a fresh baseline of
   the release candidate's own cover inputs. Every correction's source image was re-fingerprinted, and its sha256 had to equal the
   displayed cover it was derived from. Result: 397 of 397 ok.
2. **Promoted in sequence.** `perfect-shelf-promote.mjs` ran per batch with a fresh baseline before each. The layer is cumulative: every
   earlier approval is carried forward and re-checked. Each promotion re-read the reviewed preview bytes, checked them against the
   recorded sha256 and wrote only after all checks passed.
3. **Curated originals kept.** Nine corrections derive from curated local files, for example GYLT (2313), MADO MONOGATARI (2651) and The
   Last Door (1259).
   - The promoter used to refuse to overwrite such files.
   - A correction of exactly that original (its sha256 equals the recipe's source) is now stored beside it as
     `covers/ps4/<id>-perfect-shelf.jpg`. The original stays byte-for-byte.
   - `SOURCES.json` records the stored file and the kept original. Any other occupied path is still refused.
4. **Ledger.** 397 APPROVEs of the promoted bytes, 0 rejected; earlier decisions moved to `history`. Before these corrections:

   | Prior ledger decision | Covers |
   |---|---|
   | None | 362 |
   | APPROVE of the exact source image | 24 |
   | REPLACE | 11 |

   The totals are now APPROVE 680, REPLACE 202, DEFER 5. `check` reports no problems and nothing changed since decision.
5. **Compilation relationships.** Package fronts are shared only where the runtime census has one physical package containing every
   member. Eleven new shared groups, in addition to Spyro:
   - Tomb Raider IV–VI
   - Ace Attorney Trilogy
   - Dual Destinies / Spirit of Justice
   - Return to Arkham
   - Hammerwatch
   - RayStorm / RayCrisis
   - Klonoa Phantasy Reverie
   - Mass Effect Legendary
   - Mega Man Battle Network Legacy
   - Sonic × Shadow Generations

## Validation
- **Regression gate** (`cover-regression-gate.py` against the committed visual audit): GOOD +49, **0 lost**, SUBSET_OK.
- **Baseline:** 0 quarantined.
- **Tests:**
  - Perfect Shelf recovery 54 and integrity 31.
  - Three recovery assertions written for Friday's release were generalised to the invariants they stand for:
    - a local source image must be kept unchanged;
    - the prior ledger decision must follow the accept rule;
    - shared art must lie within one verified package.
  - The other 14 suites all pass, including random cover stability, PWA precache and census determinism.
- **Browser** (release candidate served locally, service worker and caches cleared):
  - All 566 approved identities resolve through `coverFor()` to their approved URL.
  - All 397 new images load.
  - No console errors.
  - The GYLT card shows `covers/ps4/2313-perfect-shelf.jpg`.
- **Cache versions:** `cover-perfect-shelf.js?v=2`, `maint-menu-v001.js?v=8`, sw `shelfcheck-v236`.
