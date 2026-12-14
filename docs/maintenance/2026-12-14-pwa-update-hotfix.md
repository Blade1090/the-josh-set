# PWA update hotfix: v240 (2026-12-14)

## What was reported
- **Before clearing data:** on the Pixel, the installed app and regular Chrome both showed 2,784 games, while Incognito showed 2,857.
- **Clearing data:** after clearing Chrome data and re-importing GameEye, the app showed 2,857 (11:42).
- **Restoring the backup:** after the ShelfCheck backup was restored, it showed 2,784 again (11:49).

## What was found
**The 2,784 was not an older release.** It is the current catalog, 2,857 games, minus **73 personal rejections** stored in the backup.
- "Reject from Josh Set" (`josh-reject-v001.js`) keeps rejected IDs in `joshSetState.rejected`. On every launch and every save it
  moves those games from INCLUDED to EXCLUDED and recomputes the header total.
- Restore brings the list back with everything else, so the total drops by exactly the number of rejections.
- The app never said this anywhere. A personalised total looked exactly like a stale release.

**Reproduced in an upgrade lab.** The setup:
- A local origin serves a production build. "Deploying" a newer build to the same origin keeps the old service worker, caches and
  `localStorage` in place, as GitHub Pages does.

What it showed:
- **Restore alone causes the drop.** v239 (the live release) went from 2,855 to 2,784 the moment a backup holding 73 rejections was
  restored through the real Restore control. The code version, service worker and cache did not change. It stayed at 2,784 across relaunches.
- **Upgrades already reached existing installs.** v228 → v239 with populated data arrived on the first relaunch. Catalog, covers, HLTB
  and dossiers were identical to a fresh install. Prices differed only where the seeded custom price was.

**Real weaknesses in the update path, fixed here:**
1. **Install was all-or-nothing over 220 files.** One failed download, such as a dropped request on mobile data, aborted the
   whole update. The device then stayed on the old service worker until the browser happened to retry.
2. **Failed responses were cached.** Any response was stored as the offline copy, including a 404 or 500 seen during a deploy.
3. **Nothing re-checked for updates while the app stayed open or was resumed from the background.** There was no version display
   and no manual check. The only remedy was clearing all site data, which also wipes the collection.

## What changed (v240)
- **`sw.js`**
  - Install requires only the files the app cannot start without: `./`, `index.html`, `app.js`, `app-update-v001.js` and the manifest.
    Other files are best-effort, and are fetched network-first anyway.
  - Only successful responses are cached.
  - `version.json` and `sw.js` are never cached.
  - Offline navigation falls back to the cached `index.html`.
  - The worker answers `{type:'build'}` with its cache name.
- **`app.js`**: registration uses `updateViaCache:'none'`.
- **`app-update-v001.js` (new)**
  - On launch, and each time the app returns to the foreground (at most every 15 minutes), it asks the browser to re-check `sw.js`.
    It then compares its own build with `version.json`.
  - When a new worker takes over, it asks that worker which build it serves and reloads only if that differs from the running code.
  - It never reloads under an open dialog or file picker; in that case it waits until the app is next shown.
  - **Maintenance menu**, new section:
    - the app version;
    - the catalog total, your Josh Set total, and how many games you rejected;
    - **CHECK FOR UPDATES**;
    - **REFRESH APP FILES**, shown only when a device cannot reach the published release. It deletes only `shelfcheck-*` caches and
      the service worker registration, and never touches personal data.
  - **Restore message:** it now says how many rejected games the backup contains and where they are listed.
- **`josh-reject-v001.js`**: exposes `appliedIds()`, read-only, so the menu can count rejections.
- **`version.json` (new)**: the published release name.

## Personal data
Everything personal is in `localStorage`:
- `joshSetState`: ownership, products, wishlist, rejections, played/beaten, GameEye collection stats, ownership audit and imported prices;
- `shelfcheckPriceProfile`;
- `shelfcheck.randomCycle.v1`.

Neither `sw.js` nor `app-update-v001.js` reads, writes or clears `localStorage` or IndexedDB, and the test enforces this.

In the lab, after each upgrade:
- every personal field was unchanged;
- the only change to `joshSetState` was the price table gaining the release's new built-in prices (2,300 → 2,361 rows);
- the custom price was kept.

## Verification (upgrade lab, Chromium)
**v239 → v240**, starting with 235 owned, a 4-game wishlist, 73 rejections, a custom price, GameEye stats, played/beaten and price
profile data:
- Took effect on the first relaunch, with no extra reload.
- The old cache was deleted. Every personal `localStorage` key was byte-identical.
- The menu shows "Catalog 2,857 games · your Josh Set 2,784 (73 rejected by you, listed under EXCLUDED)". CHECK FOR UPDATES reports up to date.

**Restore on v240:**
- The message reads: "Backup restored. It includes 73 games you rejected from the Josh Set, so the header counts 2,784 of 2,857…".
- Three further relaunches all stayed on v240 at 2,784.

**v240 page left open while a new release is deployed** (simulated v241):
- CHECK FOR UPDATES installed the new worker. The page saw the worker serves v241 and reloaded itself onto it.
- The wishlist and rejections were unchanged, and the old cache was removed.

**v228 → v240 directly**, with the same kinds of seeded data:
- Took effect on the first launch, and every personal field was unchanged.

**Search, detail views and Shelf Roulette (12 hands, 36 distinct games):**
- Every image shown equals what the cover policy resolves; 0 mismatches.

**Tests:**
- `node tools/pwa-update-test.mjs`: 11 checks, running the real `sw.js` in a simulated service-worker scope. Against the previous
  `sw.js`, 9 of them fail.
- `tools/pwa-precache-consistency-test.mjs` passes, and all 18 test suites pass.

Not covered: Android Chrome itself (the lab is desktop Chromium), and the 15-minute foreground re-check. The foreground path calls the
same `check()` that was exercised through CHECK FOR UPDATES.

## Release procedure (every release)
1. Bump the release name in **three places, to the same value**:
   - `const C="shelfcheck-vNNN"` in `sw.js`;
   - `"build"` in `version.json`;
   - `const BUILD='shelfcheck-vNNN'` in `app-update-v001.js`.

   `tools/pwa-update-test.mjs` fails if they differ.
2. Bump `?v=` for every changed script, in both `index.html` and `sw.js`. If `app.js` or `app-update-v001.js` changes, update its
   entry in `CRITICAL` in `sw.js` too; the test checks this.
3. Run `node tools/pwa-update-test.mjs` and `node tools/pwa-precache-consistency-test.mjs`.
4. **After deploying:** on a device that already has the app, open the menu and tap CHECK FOR UPDATES. It should report the new version.

## Seven Shelf Roulette examples (verified against the v239 release; no artwork changed here)
None of the seven is a stale image or an unpromoted correction. Every view shows what the release resolves.

| Title | Shown | Ledger / galleries | Finding |
|---|---|---|---|
| Outbreak Contagious Memories (#2677) | GameEye front, auto GOOD (`strong_ps4_header`) | none | classifier failure: angled case passed the banner check |
| Rogue Aces (#1713) | LaunchBox "Box - Front", auto GOOD | owner REPLACE (replace-001) | unresolved owner decision; LaunchBox fronts are trusted without image checks |
| Dragon Fantasy: The Volumes of Westeria (#3159) | no cover | owner REPLACE (replace-001) | unresolved: no PS4 source found in four research rounds |
| Beyond Good & Evil: 20th Anniversary (#2519) | PriceCharting front, auto GOOD | none | classifier failure |
| Metropolis: Lux Obscura (#775) | PriceCharting front, auto GOOD | owner REPLACE (replace-001) | unresolved; the one candidate was excluded after visual review |
| La-Mulana (#1649) and La-Mulana 2 (#686) | shared package front, auto GOOD | none | classifier failure: angled collector's box |
| Aground (#1867) | PriceCharting front, auto GOOD | none | classifier failure |

**Broader findings:**
- **Your REPLACE decisions:** 145 of the 155 identities you marked REPLACE-type still display the exact image you rejected, and 14 are blank.
- **Auto-classification:** in the roulette sample, 33 of 36 covers were passed automatically by the PS4-banner check, which cannot
  tell an angled case from a flat front. Only 1 was owner-approved.

Both need a dedicated artwork pass (classifier plus review gallery). That is outside this hotfix.
