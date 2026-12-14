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
1. **Install was all-or-nothing over 220 files with no retry.** One dropped request on mobile data aborted the whole update.
   Nothing re-checked until the browser happened to, so the device stayed on the old release. Being all-or-nothing is the
   right design, because it protects the offline copy. The fix keeps it, adds retries and checks again on every launch.
2. **Failed responses were cached.** Any response was stored as the offline copy, including a 404 or 500 seen during a deploy.
3. **Nothing re-checked for updates while the app stayed open or was resumed from the background.** There was no version display
   and no manual check. The only remedy was clearing all site data, which also wipes the collection.

## What changed (v240)
- **`sw.js`**
  - **Install is all-or-nothing, with retries.**
    - Every file must arrive: app code, the five census data files `loadData()` needs, dossiers, HLTB and the cover tables.
    - Each file gets three attempts.
    - Responses are held in memory and written only after the last one succeeds, so a failed or interrupted download never
      leaves a partial release behind.
    - If any file fails, the update does not install. The current release keeps running and keeps its cache, and the update is
      retried at the next check (every launch and every return to the foreground).
    - An earlier revision of this branch (0a49e0b) required only five shell files. Independent review found that a failed census
      download could then activate, delete the previous cache and leave the app with no catalog offline. That was reproduced and
      fixed; see Verification.
  - **Activate deletes older caches only once the new cache is verified complete.**
  - **Ten files the app loads at runtime are now precached** (`INJECTED`): seven scripts that other scripts inject, among them
    `cover-perfect-shelf.js`, which holds the approved covers, plus the two cover-QA tables. Before, offline use silently fell
    back to unapproved art. The test checks this list against every local `.src='…'` and `fetch('…')` in the code.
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
    - **REFRESH APP FILES**, shown only when a device cannot reach the published release. It never deletes a cache or
      unregisters the service worker. First it asks the browser to check for a newer release; if one exists, the normal
      all-or-nothing update installs it. Otherwise the worker downloads a complete fresh copy of its own release, with
      retries, and overwrites its cache only once every file has arrived. A failure or dropped connection at any point
      changes nothing, and the current offline copy keeps working.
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

**Failed and interrupted upgrades.** I used a lab server that can refuse or stall a chosen file, and stopped it to simulate going
offline. Each scenario started from v239 with populated data: 120 owned, 6 wishlist, 73 rejections, a custom price and GameEye stats.

| Scenario | Result |
|---|---|
| Pushed revision 0a49e0b, `data2.txt` refused during update | **Reproduces the review finding.** It activated without `data2.txt` and deleted the v239 cache. Offline relaunch: empty catalog ("Nothing matched."), `loadData` fails. Personal data survived. |
| Fixed v240, `data2.txt` refused (3 attempts logged) | Update not installed; the 220-file v239 cache was untouched. Offline relaunch: full catalog (3,234 records, 2,784 Josh Set), dossiers, HLTB, all personal data. |
| Fixed v240, `data3b.txt` stalled mid-install, then the connection dropped | Install discarded; no partial v240 cache. Offline relaunch works with all personal data intact. |
| Connection restored, no faults | Update completed by itself on the next launch. The v240 cache holds all 231 files and v239 is gone. Offline relaunch: v240 with all eight injected scripts loaded, including the approved covers table. |

**REFRESH APP FILES** (follow-up review: it must not be able to remove the last working offline copy):

| Scenario | Result |
|---|---|
| `data3b.txt` stalled mid-refresh, then the connection dropped | "Could not download a complete copy, so nothing was changed." Cache (233 entries), worker and registration all kept. Offline relaunch: full catalog, 616 approved covers, all personal data. |
| Clean refresh online | Complete copy downloaded and swapped in; one reload; all personal data unchanged. |

Known offline limit, unchanged from v239: the approved cover images themselves (`covers/ps4/`, 196 MB) are fetched when first shown,
not precached. Offline, a cover that was never viewed shows the fallback. Online, every view shows the approved image.

**Search, detail views and Shelf Roulette (12 hands, 36 distinct games):**
- Every image shown equals what the cover policy resolves; 0 mismatches.

**Tests:**
- `node tools/pwa-update-test.mjs`: 30 checks, running the real `sw.js` in a simulated service-worker scope. They cover:
  - each of the five census files failing;
  - dossiers, HLTB or approved covers failing;
  - a transient failure that recovers on retry;
  - a worker killed while writing its cache, then retried;
  - the precache list matching every file the code loads at runtime;
  - REFRESH APP FILES with a failed file, the connection dropping after 0, 1, 40, 150 or every request, a worker killed
    mid-write, and a newer release published (refused), plus a check that the page never deletes caches or unregisters.

  Against revision 0a49e0b, 10 of them fail.
- `tools/pwa-precache-consistency-test.mjs` passes, and all 18 test suites pass.

Not covered: Android Chrome itself (the lab is desktop Chromium), and the 15-minute foreground re-check. The foreground path calls the
same `check()` that was exercised through CHECK FOR UPDATES.

## Follow-up in v242: the worker version is checked too
Independent review of v241 found that CHECK FOR UPDATES could say "Up to date" while an older service worker still
controlled the page. The check compared only this page's `BUILD` with `version.json`, but app code is fetched
network-first, so the page can run the published code while the old worker and its offline copy stay in charge. The
browser's own byte check of `sw.js` did not always install the new worker.

- `check()` now compares three versions: the published release (`version.json`), this page (`BUILD`) and the
  controlling worker (it answers `{type:'build'}`). It reports "current" only when all three agree. Otherwise it reports
  `worker-behind`, and the menu shows `Published vX · this page vY · offline copy vZ`.
- The worker is registered per release as `sw.js?build=<BUILD>` (`app.js` reads `SHELFCHECK_UPDATE.workerUrl`). A new
  release therefore has a new worker URL, and a page running current code always gets the matching worker. Install is
  still all-or-nothing: the old copy stays in use until the new one is complete. Nothing is cleared or unregistered,
  and no browser data needs clearing. `sw.js` with a query string is still never cached (it tests the pathname).
- `tools/pwa-update-test.mjs` runs the real `app-update-v001.js` against a simulated worker container. Cases: outdated
  worker replaced; outdated worker that cannot be replaced yet (offline, or still installing); unresponsive worker; first
  visit; stale page. Any localStorage or IndexedDB access fails the test. The three outdated-worker tests fail on the v241
  logic.
- Verified in Chromium on test origins (v240 installed, then the v242 candidate served):
  - Healthy server: the page ran v242 under the v240 worker, the v242 worker installed in the background and took over,
    the v240 cache was deleted only afterwards, and the check then reported "Up to date … offline copy is v242 too".
  - Server with one precache file returning 404: the check reported `Published v242 · this page v242 · offline copy v240`.
    The v240 copy stayed intact.
  - With the file restored, the next check upgraded the device without clearing data.
  - Personal data was byte-identical throughout, and the app started offline as v242 afterwards.

Known limitation: on a fresh install (no controlling worker yet) the status cannot verify the offline copy. See
"Known limitations" in `2026-12-14-release-candidate-v242.md`.

## Release procedure (every release)
1. Bump the release name in **three places, to the same value**:
   - `const C="shelfcheck-vNNN"` in `sw.js`;
   - `"build"` in `version.json`;
   - `const BUILD='shelfcheck-vNNN'` in `app-update-v001.js`.

   `tools/pwa-update-test.mjs` fails if they differ.
2. Bump `?v=` for every changed script, in both `index.html` and `sw.js`. If `app.js` or `app-update-v001.js` changes, update its
   entry in `CRITICAL` in `sw.js` too; the test checks this. Files loaded by other scripts need the whole chain bumped. For
   example, `cover-runtime-qa.json` is loaded by `cover-quality-v001.js`, which is loaded by `maint-menu-v001.js` and
   `cover-title-overrides.js`, which is loaded by `cover-art-v080.js`.
3. Run `node tools/pwa-update-test.mjs` and `node tools/pwa-precache-consistency-test.mjs`.
4. **After deploying:** on a device that already has the app, open the menu and tap CHECK FOR UPDATES. It should say
   "Up to date: vNNN is the published release, and the offline copy is vNNN too". If it shows the three versions instead,
   the new offline copy is still downloading; check again a minute later.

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
