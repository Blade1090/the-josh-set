# Checkpoint: regional + English campaign

- **2026-12-21 setup:** branch created from `main` a1db2c8 (v251 live).
  - 529 targets without North American evidence.
  - 460 of them need English evidence.
- **Phase A: DONE.** 143 English results confirmed from publisher pages (`english-phase-a.json`).
- **Phase B: DONE.** 98-row queue researched and re-fetched (`queue-verified-{1,2}.json`).
- **Phase C: first pass DONE.** Six batches researched and re-fetched (`english-verified-*.json`): 61 English yes, 1 no, 6 leads.
  - The shared web-search budget ran out, so most unknown rows were never researched.
- **Phase D: DONE for this pass.**
  - `proposed-changes.json`: 210 English "yes" identities, 43 region corroborations, 14 bundle-only notes, 1 "no".
  - `REPORT.md` covers the findings and the curator-review list.
- **Next:** `rerun-queue.json` (255 targets).

## Resume

1. Research `rerun-queue.json` in batches into `intake/english-results-r2-*.json`.
2. Run `node tools/research-quote-verify.mjs <in> research/regional-english-2026-12-21/english-verified-r2-*.json` on each.
3. Add the new file names to `tools/research-proposals.mjs` and rerun it.

Nothing here is applied to `regional/availability-v001.json` until Josh approves.
