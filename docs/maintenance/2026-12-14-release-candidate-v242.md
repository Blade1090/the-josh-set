# Release candidate v242 (2026-12-14)

Branch `release/rc-2026-12-14-v242`, based on main c07c369 (v240). **Not merged, not deployed.** It is pushed for final independent review.

## Contents
1. **Update check fix.** CHECK FOR UPDATES compares the published release, this page and the controlling service worker.
   It no longer reports "Up to date" while an older worker controls the page. Each release registers its own worker URL
   (`sw.js?build=<BUILD>`), so the browser installs the matching worker without anyone clearing browser data.
   Details: `2026-12-14-pwa-update-hotfix.md`, section "Follow-up in v242".
2. **PR #155, Velocity 2X ownership** (`fix/velocity-2x-ownership`, 1b67d15; was v241). Legacy ownership of EXCLUDED
   1401 "Velocity 2X: Critical Mass Edition" moves to INCLUDED 1780 "Velocity 2X". The product key is kept and the
   ownership audit is repaired. Its separate v241 build is superseded by v242.
3. **Perfect Shelf batch 020** (`claude/perfect-shelf-quality-003-5299cd`, ee754df). Owner-approved covers are promoted;
   the layer now holds 670 entries. The ledger stands at APPROVE 782 / REPLACE 147 / DEFER 4, history kept.

No census, INCLUDED/EXCLUDED, pricing, HLTB, dossier or personal-data changes. Prior curator decisions are unchanged.

## One build, cache references
- `shelfcheck-v242` appears in the `sw.js` cache name, `version.json` (released 2026-12-14) and `app-update-v001.js` BUILD.
- New `?v=` for every changed runtime file, along each loader chain:

  | File | Version | Loaded from |
  |---|---|---|
  | `app.js` | 144 | `index.html` |
  | `app-update-v001.js` | 3 | `index.html` |
  | `maint-menu-v001.js` | 11 | `index.html` |
  | `cover-art-v080.js` | 154 | `index.html` |
  | `cover-title-overrides.js` | 12 | `cover-art-v080.js` |
  | `cover-quality-v001.js` | 5 | `maint-menu-v001.js`, `cover-title-overrides.js` |
  | `cover-runtime-qa.json` | 2 | `cover-quality-v001.js` |
  | `cover-perfect-shelf.js` | 4 | `maint-menu-v001.js` |
  | `ownership-velocity-2x-v001.js` | 1 | `index.html` |

  Both lists in `sw.js` (precache and INJECTED) match.

## Regression results (on this branch)
- All 20 `tools/*-test.mjs` pass:
  - `velocity-2x-ownership` (12 checks);
  - `pwa-update` (all passed, including the outdated-worker cases);
  - `pwa-precache-consistency`;
  - `census-determinism` (20/20, INCLUDED 2857);
  - `buy-tool-verdict` (pricing);
  - `hltb-rebuild-guard`;
  - `perfect-shelf-recovery` (56);
  - `perfect-shelf-integrity` (31);
  - the GameEye, wishlist, roulette and random tests.
- All 782 approved covers: `perfect-shelf-approved-display-test --fetch` → `APPROVED_DISPLAY_OK 670/670 originals 112/112`,
  with remote bytes re-verified.
- HLTB gate against main's `hltb-runtime-qa.json`: `unexplainedRegressions: 0`.
- Pricing and HLTB data: the release changes no price or HLTB file relative to main.
- Cover source audit: 2,857 rows, 0 differ from the committed audit.
- Cover regression gate, main's committed audit against this branch's: **SUBSET_OK**, GOOD gained 8, lost 0.
- Cover regression gate against a fresh visual audit: **SUBSET_OK**.
  - GOOD 2,690 → 2,690, none gained or lost.
  - Display tiers are unchanged: GOOD 2,690, FALLBACK 4, SYNTHETIC 99, BLANK 64.
  - The gate also reported 3 identities (162, 2103, 3119) as "verification lost with URL unchanged". The bytes are
    identical, and re-measuring each gives FLAT_FRONT, the same as the committed audit. All three URLs are shared by
    several identities in one compilation package. Parallel fetches in `cover-visual-audit.py` race on that shared
    fingerprint entry, so one copy can end up without detector fields. This is a tool bug, not a release change.
    The committed audit files are unchanged.

## Browser verification (Chromium, local test origins, cleared afterwards)
- **v240 installed, then the v242 candidate served.** The page ran v242 under the v240 worker. The v242 worker installed
  and took over, and the v240 cache was removed only afterwards. The check then reported "Up to date … offline copy is v242 too".
- **Same, with one precache file returning 404.** The check reported `Published v242 · this page v242 · offline copy v240`
  and the v240 copy kept working. Once the file was restored, the next check upgraded the device.
- **Velocity 2X, legacy state from a v240 GameEye import** (`excludedOwned [1401]`):
  - after the upgrade: owned `[25, 882, 1780]`, `excludedOwned []`, product key kept;
  - ownership audit: 3 matched, 0 excluded, row accounting OK;
  - every other state field (prices, wishlist, GameEye stats) was byte-identical.
- **Covers.** All 782 approved identities resolve to a visible cover: GOOD 36, UNREVIEWED 744, FALLBACK 2, none hidden.
  All 670 layer entries match the displayed URL.
- **Offline.** With the server stopped, the app started offline as v242.

## Known limitations (documented for future maintenance; not changed in v242)
1. **Artwork audit race on shared image URLs** (`tools/cover-visual-audit.py`).
   - **What happens.** Several identities can share one cover URL; a compilation's package front is shared by every game
     in it. The audit fetches images in parallel and keeps one fingerprint entry per URL in `FINGERPRINTS[url]`. The entry
     is stored before the detector fields (`detector`, `detectorFlags`) are added. If another worker reads it in between,
     that identity's row gets no detector result: `verified` is null and the row counts as "displayedUnverified".
   - **Effect.** Fresh runs can differ from one another, and the regression gate prints
     "verification lost with URL unchanged" for identities whose image did not change. Display tiers and GOOD are not
     affected; the gate still reports SUBSET_OK. In the v242 run this hit 162, 2103 and 3119, and all three measure
     FLAT_FRONT when re-checked alone.
   - **Fix later.** Compute the detector before publishing the entry, or fetch each distinct URL once (for example with a
     per-URL lock or future) and copy the finished result to every identity. Until then, treat that gate line as
     "re-measure before concluding"; if the sha256 is unchanged, it is not a regression.
2. **Update status on a fresh install** (`app-update-v001.js`, `check()`).
   - **What happens.** On a first visit, or right after site data is cleared, no service worker controls the page yet.
     `check()` cannot ask a worker for its build, so it returns `current` with `worker: null`. The menu then says
     "Up to date: vNNN is the published release, and the offline copy is vNNN too". The offline copy may still be
     downloading, or may have failed: install is all-or-nothing, and a page is controlled only from its next load.
   - **Effect.** This is cosmetic for update purposes, since the page already runs the published code, but the
     offline-copy wording is not verified in that state.
   - **Fix later.** When `sw.controller` is null, ask `registration.active` (or `installing`/`waiting`) for its build and
     word the status as "offline copy installing" or "not yet available", instead of falling back to `BUILD`.
   - **Tests.** `tools/pwa-update-test.mjs` covers this state only as "first visit … up to date", so a fix should update
     that test too.

## Before deploying
Follow "Release procedure" in `2026-12-14-pwa-update-hotfix.md`. After deploying, CHECK FOR UPDATES on an installed device
should report v242 for both the page and the offline copy.
