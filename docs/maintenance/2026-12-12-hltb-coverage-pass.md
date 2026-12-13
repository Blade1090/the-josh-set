# HLTB coverage pass (2026-12-12)

Branch `maint/weekend-coverage-2026-12-12`, from main `41361fd`. Data only; no app code changes. Not merged or deployed. ChatGPT reviews and merges.

## What ran
This is the existing, guarded pipeline. No new research method was used.

1. `node tools/hltb-runtime-audit.mjs`
   - Refreshed `audit-out/hltb-runtime-qa.json`.
   - Built the pre-layer baseline `audit-out/hltb-runtime-qa.pre-v105.json` with `--exclude hltb-v105-research.js`.
2. `node tools/gameye-hltb-title-fetch.mjs audit-out/hltb-runtime-qa.json`.
   - It is resumable, and the 697 identities checked earlier were skipped.
   - It checked the identities that had never been run against GameEye.
   - It stopped cleanly at GameEye's hourly quota.
3. `node tools/hltb-research-build.mjs` (with the rebuild guard from #146).
   - It adds ADD_GAMEYE timings only when every exact PS4 match that carries HLTB data agrees within 10%.
   - Every recorded decision is preserved.

## Result

| | Before | After |
|---|---|---|
| INCLUDED identities | 2,755 | 2,755 |
| With verified HLTB timing (VERIFIED + VERIFIED_INHERITED) | 2,200 | 2,295 |
| NO_VERIFIED_MATCH | 532 | 437 |

- **Added:** 95 new ADD_GAMEYE timings, mostly newer census identities (IDs 2790–3112).
- **Gate:** `node tools/hltb-regression-gate.mjs <before> audit-out/hltb-runtime-qa.json` gives 2,200 previously verified, 2,200 kept unchanged, 0 unexplained regressions.
- **Spot check:** known titles match their HLTB entries, e.g. God of War Ragnarök 26.6 h, Disco Elysium: The Final Cut 23.7 h, DREDGE 9.7 h, Diablo IV 25.8 h.

## Still open
- **141 identities not yet checked against GameEye:** the hourly quota stopped the fetch. Rerun steps 2–3; the fetch resumes where it stopped.
- **Remaining NO_VERIFIED_MATCH:** these have no exact PS4 GameEye match, or a match with no HLTB timing. Conservative matching only: similar-named titles are never assumed to share a runtime.

## Second pass (2026-12-13): the remaining identities
GameEye's quota reset, so the fetch resumed and finished. All 437 NO_VERIFIED_MATCH identities are now checked, and there is no quota backlog.

| | Before | After |
|---|---|---|
| VERIFIED | 2,295 | 2,381 (VERIFIED 2,341 plus 40 inherited) |
| NO_VERIFIED_MATCH | 437 | 351 |

- **Gate:** run against the first-pass audit. 2,295 kept, 86 newly verified, 0 unexplained regressions. All 15 tests pass.
- **What the 351 left mean:**
  - 207 have a GameEye PS4 item with no HLTB timing.
  - 144 have no exact PS4 title or alias match.
  - Neither group can be resolved with this source. Fuzzy matches are not accepted.
