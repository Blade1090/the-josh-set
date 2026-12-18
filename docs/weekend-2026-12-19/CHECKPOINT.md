# Continuation checkpoint (update at every milestone)

**Read this first when resuming.** Then read `WORK_QUEUE.md` (the queue) and `DECISIONS.md`.

- Last updated: 2026-12-18 16:40 ET (Friday), session started from the regional-research conversation.
- Usage allowance resets: Saturday 2026-12-19 14:00 ET. Target completion: Monday 2026-12-21 morning.
- Repository: `C:\Users\josh\Documents\the-josh-set` (main checkout, branch `pricing/chatgpt-endgame-109`, has Josh's
  own uncommitted work: never touch it). Weekend work happens in worktrees:
  - `C:\Users\josh\Documents\tjs-weekend` → `weekend/integration-2026-12-19` (this folder's branch)
  - `C:\Users\josh\Documents\tjs-census` → `census/duplicate-merge-2026-12-18`
  - `C:\Users\josh\Documents\tjs-regional` → `census/regional-scope-2026-12-17` (draft PR #164)
- `gh` is not installed: PRs are opened by Josh from the compare URL.
- Tests: `node tools/<name>-test.mjs` for every `tools/*-test.mjs`. `census-determinism` must report the expected
  INCLUDED (2,908 regional branch; 2,903 after the duplicate merge).
- Regional rebuild: `node tools/regional-availability-build.mjs`, then bump `regional-scope-data-v001.js?v=N` in
  `index.html` and `sw.js` together.

## In flight
- W01: Fahrenheit approved art moved to Indigo Prophecy (618) in `cover-perfect-shelf.js` on the duplicate-merge
  branch, with `reassignedFrom`; `tools/perfect-shelf-promote.mjs` and `tools/perfect-shelf-approved-display-test.mjs`
  handle merge-retired/moved approvals. Full suite running; then commit + push that branch.

## Next
W02 → W07 in `WORK_QUEUE.md`, then P1 Limited Print.
