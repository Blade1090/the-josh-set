# Continuation checkpoint (update at every milestone)

**Read this first when resuming.** Then read `WORK_QUEUE.md` (the queue) and `DECISIONS.md`.

- Last updated: 2026-12-18 ~18:30 ET (Friday evening).
- Usage allowance resets Saturday 2026-12-19 14:00 ET. A one-time scheduled task `shelfcheck-weekend-resume` fires
  at 14:10 ET Saturday (Claude desktop app, Auto mode) and points here. Target completion: Monday 2026-12-21 morning.
- Repository: `C:\Users\josh\Documents\the-josh-set` is the main checkout on branch `pricing/chatgpt-endgame-109`,
  holding Josh's own uncommitted work: **never touch it**. Weekend work happens in worktrees:
  - `C:\Users\josh\Documents\tjs-weekend` → `weekend/integration-2026-12-19` (pushed; all weekend work lands here)
  - `C:\Users\josh\Documents\tjs-census` → `census/duplicate-merge-2026-12-18` (pushed; done)
  - `C:\Users\josh\Documents\tjs-regional` → `census/regional-scope-2026-12-17` (draft PR #164; unchanged this weekend)
- `gh` is not installed: Josh opens PRs from compare URLs. Never merge to main, never deploy.
- Tests: `npm install` once per worktree (Playwright 1.66.0), then `node tools/<name>-test.mjs` for every
  `tools/*-test.mjs` (25 now, including `discovery-browser-test.mjs`). `census-determinism` must report INCLUDED=2903.
- Rebuild tools: `node tools/regional-availability-build.mjs` (then bump `regional-scope-data-v001.js?v=N` in
  index.html + sw.js), `node tools/limited-print-build.mjs`, `node tools/discovery-tags-build.mjs`.

## Done (commits on weekend/integration-2026-12-19 unless noted)
- Art move (duplicate-merge branch 377bc8c, 0361d45); merged into integration bd4951d.
- Regional rebuild with merge folding 17c2d6d (World 2,903, NA 2,371, US 1,464, queue 528).
- Playwright dev dependency + pass v007 finding dae47d1. Suite 24/24 green at that point.
- Duplicate audit D01 + decisions 146c1dd.
- Limited Print registry 8c615c3. Discover prototype c3840d7. Roulette 7-day memory 786bab2.

## In flight
- Limited Print catalogs: eastasiasoft/Play-Asia and VGP/Signature/Special Reserve research agents were still running
  at this checkpoint (their files land in `limited-print/intake/catalogs/`). First Press, Premium Edition and Tesura
  catalogs arrived; the builder was updated (distributor catalogue rows become leads, partner products skipped) but
  **that builder change and the regenerated registry are not committed yet**: run the builder, check
  `limited-print/audit-v001.json`, commit.

## Next (see WORK_QUEUE.md)
L03 finish → L04 retail-alternative research pass → R01-R04 regional second pass → Q01-Q05 QC → F01 → M01 report.
