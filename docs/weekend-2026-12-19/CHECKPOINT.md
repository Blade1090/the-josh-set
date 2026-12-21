# Continuation checkpoint (read first)

## Current state: 2026-12-20 (Sunday)
- **v250 is LIVE (hotfix, deployed 2026-12-20/21).** main ca6e9cd = merge of `hotfix/v250-wolfenstein-combo` head c0e7c75.
  - Head c0e7c75 was tested on a clean tree before the merge: 26/26 tests plus the v249 -> v250 PWA drill.
  - The fix: GameEye's exact export title is "Wolfenstein: The New Order / The Old Blood combo", which v249 missed.
    Both spellings now map to Wolfenstein: The Two Pack.
  - Production checks:
    - all 237 precached files are byte-identical;
    - the v250 worker controls the page;
    - a live import of the exact title owns 1442 + 1443, nothing unresolved, and The New Order still counts once.
  - Josh must re-import the GameEye CSV once.
  - The PWA drill is now version-agnostic.
  - Rollback: `git revert -m 1 ca6e9cd` (back to v249).
- Dev branch: main merged in (ff5c231), 27/27 tests.
- **v249 is LIVE (deployed 2026-12-20, Josh approved).**
  - main 4fe22bf is the merge commit of `release/rc-2026-12-21-v249` head 0b38f7e.
  - Head 0b38f7e was tested on a clean tree before the merge: 26/26 tests plus the PWA drill.
  - The RC added the GameEye alias "Wolfenstein: The New Order / The Old Blood" -> Wolfenstein: The Two Pack, with a
    regression test. A GameEye row that an earlier import left unresolved needs a re-import of the CSV.
  - Production checks:
    - all 237 precached files byte-identical to 4fe22bf;
    - the v249 worker controls the page, and offline works;
    - INCLUDED 2,903, merges in place, alias applied.
  - Known, pre-existing since v248: the 8-Bit Adventure Anthology GameFAQs cover is blocked by that site's CORP header.
  - Rollback: revert 4fe22bf with `git revert -m 1`.
- **Development:** `dev/collector-features-2026-12-20` (main merged in at ff5c231, so it includes v250): reprint watch, saved searches,
  price alerts, price batch 019, HLTB checklist, L04 second pass, public data v1, English leads. 26/26 tests.
  Report: `docs/maintenance/2026-12-20-sunday-report.md`.
- Worktree `C:\Users\josh\Documents\tjs-weekend` is on the dev branch.
- **Next, if continuing:**
  - run `node tools/reprint-watch.mjs` weekly (it diffs against the 2026-12-20 baseline);
  - apply Josh's decisions (D-001…D-014) once given;
  - L04: the 13 review rows;
  - regional: the 529 international-only identities (second source needed);
  - F01 leftovers: alternative editions in the detail sheet.
- Blocked: Play-Asia (Cloudflare challenge to plain fetches; the built-in browser was not permitted for it). VGP is
  rate-limited.

## Earlier weekend state (history)

**Read this first when resuming.** Then read `WORK_QUEUE.md` (the queue) and `DECISIONS.md`.

- Last updated: 2026-12-19 ~01:00 ET. Usage limit was hit at this point; all work below is committed and pushed.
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

- Limited Print complete for all 14 publishers (0e16dae, 76e0849, 6dab2c4): 935 identities; LIMITED_ONLY_VERIFIED 893,
  LIMITED_AND_RETAIL 42, MULTIPLE_BOUTIQUE 67, INTERNATIONAL_ALTERNATIVE 218.
- R03 LRG feed US pass c5b9294: US-verified 1,464 → 1,535 (71), no downgrades, regional layer v=11.
- QC audit 6dadad0 (D-007..D-009 queued). F01 plans + dataset export bbd7354.
- **Full suite 25/25 PASS** after bbd7354.

## Session 2 result (2026-12-19 afternoon): queue complete
- L04 done (060ad39), R01/R02/R04 done (regional commit in REPORT.md), stats completion-by-publisher/region (b383282),
  REPORT.md final, DECISIONS D-010..D-012 added. Suite 25/25. Everything committed and pushed.
- Nothing open in WORK_QUEUE.md. Optional follow-ups (only if Josh asks): the 11 unreached L04 ids, review rows after
  D-011, F01 detail-sheet editions. No further scheduled run is needed.
