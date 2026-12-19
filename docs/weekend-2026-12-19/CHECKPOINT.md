# Continuation checkpoint (update at every milestone)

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

## Session 2 (2026-12-19 ~14:10 ET, scheduled resume)
- Relaunched three background research agents (L04 batch a, L04 batch b, regional R01/R02/R04) with the briefs below.
  If this session ends before they write their outputs, the output files below will be missing: redo from these briefs.

## Interrupted by the usage limit (redo these; the agents wrote nothing)
1. **L04 retail-alternative research**, two batches. Inputs: `limited-print/intake/research/l04-input-a.json` and
   `-b.json` (71 limited-only identities each, prioritised by curator notes mentioning retail/regions). Per game: does a
   STANDARD (non-limited) shipped physical PS4 edition exist in any region? Two URLs from different sites, quotes,
   identifiers; not_found never means absent; no Cloudflare/CAPTCHA/rate-limit bypass. Output
   `limited-print/intake/research/l04-retail-alternatives-{a,b}.json`. Then: verify the "found" rows (spot-check sources),
   write accepted ones to `limited-print/verified-l04.json` ({findings:[{id,kind:'retail-alternative',decision:'accepted',
   text,source}]}), rebuild with `node tools/limited-print-build.mjs`, rerun discovery-browser test, commit.
2. **R01/R02/R04 regional research**: rules in `regional/README-CHATGPT-QUEUES.md`. R01 = the 4 unresolved
   (`regional/research-queue-unresolved-004.json`, read priorLeads); R02 = the 11 deferred leads in WORK_QUEUE.md; R04 =
   Odallus/Oniken and Heroes of Hammerwatch/Hammerwatch evidence rows. Output `regional/intake/weekend-r01-r02-r04.json`;
   verify positives, write `regional/research-results-weekend-r0x-verified.json`, rebuild, bump v=12, tests, commit.

## Then
M01: finish `REPORT.md` (draft exists) with the final numbers; push. Optional if time: completion by publisher/region
in stats (F01 first item).
