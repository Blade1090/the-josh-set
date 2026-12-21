# Checkpoint: regional + English campaign

- **2026-12-21:** branch created from `main` a1db2c8 (v251 live). Targets built: 529 identities without North American evidence; 460 need English evidence; 146 have a publisher edition recorded as English.
- **Phase A:** running (`tools/english-edition-verify.mjs`, resumable).
- **Phase B:** two agent batches running (49 + 49 rows) → `intake/queue-results-{1,2}.json`. Then `tools/research-quote-verify.mjs`.
- **Phase C:** not started. Inputs come from the Phase A results.
- **Phase D:** not started.

**Resume:**
1. Rerun any phase script. Phase A skips identities it already decided.
2. Then rerun `tools/research-quote-verify.mjs` on each intake result file.
