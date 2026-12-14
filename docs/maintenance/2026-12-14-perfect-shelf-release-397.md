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

## Addendum: rectify-019, 50 owner-approved covers (layer 616)
- **What was approved.** The remaining earlier candidates were run through the correction engine before review. The owner accepted
  all 50 rectify-019 identities:
  - 48 corrected images (perspective or flat-front crop), stored under `covers/ps4/`;
  - 2 clean flat fronts used as they are: Super Robot Wars V and TSUKIHIME.
  - 24 of them are Limited Run renders whose printed logo crosses the bottom-right case corner. The owner accepted them with that
    flag shown. No retouching was done.
- **Import and promotion.**
  - 50 applied, 0 rejected, each checked at identity level against a fresh RC baseline.
  - Before promotion, all 48 stored previews were confirmed to match their reviewed sha256.
  - Promotion: 50 new, 566 carried forward, so the layer is now **616**. Ledger: APPROVE 728, history 260, `check` clean.
- **Braveland Trilogy (#201).** The owner's 2026-12-11 DEFER was superseded by explicit owner authorization, recorded in
  `audit-out/perfect-shelf/recovery/owner-reconsiderations.json`.
  - The ledger keeps the DEFER in `history`, with `supersededAt` set to 2026-12-14.
  - The new APPROVE's evidence names the superseded decision.
  - The importer accepts a DEFER supersession only through a matching record: same identity, deferred sha256, batch and exact image.
- **New safeguard.** The gallery builder skips owner-deferred identities unless the owner has asked to reconsider them for that batch.
  A recovery test fails any gallery from rectify-019 onward that re-offers one. A negative check confirmed it.
- **Versions:** `cover-perfect-shelf.js?v=3`, `maint-menu-v001.js?v=10`, sw `shelfcheck-v239`.
- **Manual QA.** Four approved covers were still classified as angled fallbacks: Aaero, Bleed, Braveland Trilogy and Scourge Bringer.
  - The cause: `audit-out/cover-manual-qa.json` had title-keyed `fallback` labels that described the *old* images, and those
    labels outrank an owner approval.
  - Following the existing Art Department convention, the four titles moved from `fallback` to `fixed`, each with a reason naming
    the approved file and its sha256.
  - The other four fallback labels are unchanged: ADK Tamashii, N++, Below and Redout. Audit precedence was not changed.
- **Tests.** The ledger-history test now accepts a DEFER in history only when it matches an owner reconsideration record for that
  batch and image, and the APPROVE evidence names it.
- **Validation (RC):**
  - Artwork regression check vs the pre-promotion visual audit: GOOD +48, lost 0, SUBSET_OK.
  - Ledger `check` clean. Recovery suite 55/55; all 17 test suites pass.
  - Browser, with service worker and caches cleared:
    - all 616 layer entries resolve to their approved URLs;
    - all 616 are displayed by the app's own quality policy, including the 50 new;
    - all 50 new images load;
    - no console errors.
