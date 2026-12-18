# 2026-12-19: browser test dependency and the unloaded curation pass v007

## `tools/collection-stats-browser-test.mjs` failed with ERR_MODULE_NOT_FOUND

**Cause.** The test drives the real app in headless Chromium through `playwright`, but the repository never declared
that dependency (no `package.json`). It worked only while an old worktree (`tjs-data-batch-020`) had its own
`node_modules`; once that was cleaned up, every checkout failed identically, main included.

**Fix.** A development-only `package.json` pins `playwright` 1.66.0, the release whose browser build (Chromium 1259)
is already installed in `%LOCALAPPDATA%\ms-playwright` on Josh's machine, so no browser download is needed.
`node_modules/` is git-ignored. The app has no build step and no runtime dependency, and nothing it serves changes.

Setup in any checkout or worktree:

```
npm install
node tools/collection-stats-browser-test.mjs
```

On a machine without that browser build, also run `npx playwright install chromium-headless-shell` once.

Result on `weekend/integration-2026-12-19`: `PASS: actual app mobile viewport, stats-only CSV, annual view, scope,
persistence, personal state isolation, offline stats.`

## Why `curation-josh-set-pass-v007.js` is not loaded

**Finding: intentional; no change needed.** The file is a standalone staging copy of curation pass #15 (2026-09-23:
Catlateral model repair plus five LANGUAGE_BARRIER exclusions). Its history:

- `869932a` "Add final physical-format curation pass", then `645f162` "Remove unused standalone curation pass file".
- `3f3672d` "Stage endgame canonical exclusions", then `5836409` "Remove duplicate staging curation file after folding
  into loaded pass" (the same content was folded into `census-finalize.js`, which is loaded).
- `bf99da6` "Resolve final six pricing-pending identities" re-added the file on some branches as a record.

Every effect it describes is already applied by loaded files, verified on the runtime census:

| Identity | Expected by v007 | Runtime state | Applied by |
|---|---|---|---|
| 237 Catlateral Damage | EXCLUDED (digital-only original) | EXCLUDED, DIGITAL_ONLY_ORIGINAL | `census-finalize.js` |
| 2787 Catlateral Damage: Remeowstered | added, INCLUDED | INCLUDED | `census-finalize.js` |
| 1627 God Eater Resurrection | EXCLUDED, LANGUAGE_BARRIER | EXCLUDED, LANGUAGE_BARRIER | `census-finalize.js` (title list) |
| 2224 / 2225 / 2226 Atelier Dusk DX | EXCLUDED, LANGUAGE_BARRIER | EXCLUDED, LANGUAGE_BARRIER | `census-finalize.js` (title list) |
| 2665 Occultic;Nine | EXCLUDED, LANGUAGE_BARRIER | EXCLUDED, LANGUAGE_BARRIER | `census-finalize.js` (title list) |

Wiring it in would apply the same mutations twice (harmless at best, a duplicate Remeowstered product row at worst).
It stays unwired. Deleting the file is Josh's call (it is a historical record); this is listed in the weekend decision
queue rather than done here.
