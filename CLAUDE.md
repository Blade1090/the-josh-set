# ShelfCheck / The Josh Set — Working Notes

## PROJECT
- ShelfCheck / The Josh Set is a curated physical PS4 census and companion app.
- Census identities and physical products are separate concepts.
- Completion is based on distinct playable identities.
- Compilations may satisfy multiple identities.

## CORE ELIGIBILITY
- Physical PS4 release required.
- Digital-only does not qualify.
- Download/code entitlements do not independently satisfy an identity.
- PSVR-REQUIRED games are excluded.
- PSVR-supported/optional games are allowed if genuinely playable without PSVR.
- Annual/serialized sports and curated shovelware are excluded.
- Never silently change INCLUDED/EXCLUDED decisions.
- Ambiguous physical editions/products require curator review rather than assumptions.

## DOSSIERS
- Existing dossier overrides are authoritative.
- Never regenerate or overwrite an existing dossier unless explicitly instructed.
- Preserve exact census identity titles.
- Dossiers must be game-specific and useful, not generic filler.
- Factual accuracy matters more than merely passing automated validation.
- Use the existing dossier schema and existing quality/audit rules.
- Batches 1-22 use object-literal format.
- Batch 23 uses array-literal format.
- Factory dedupe must recognize both formats.
- Research only the specific titles being generated; never re-research the whole census unless explicitly requested.
- Final ShelfCheck dossiers should read like useful game-specific curator notes, not research reports. Avoid phrases such as "research found," "research did not turn up," or repeated appeals to "reviewers" when the underlying game fact can be stated directly. Research is evidence used to produce the dossier; it should not normally become the voice of the dossier.

## WORKING STYLE
- Read only files necessary for the current task.
- Reuse knowledge already available in CLAUDE.md and repository files.
- Do not spawn subagents unless explicitly requested or truly necessary.
- Avoid broad repository scans when a targeted read/search will answer the question.
- Avoid temporary helper files when standard commands can do the job.
- If temporary files are necessary, delete them before finishing.
- Do not refactor unrelated code.
- Do not commit or push unless explicitly instructed.
- Before any destructive/shared action, ask.
- Keep reports concise.

## KNOWN CURRENT STATE
- Do not hardcode the INCLUDED census count. Derive it from the finalized runtime census: `(await loadRuntimeCensus()).included.length` from tools/lib/runtime-census.mjs. It was 2,755 on 2026-12-11; the earlier 2,068 figure came from an old dossier-factory run and is stale.
- Fixed factory dedupe detects both old object-format and newer array-format dossier overrides.
- Current corrected factory queue reported 456 identities without dossier coverage.
- tools/dossier-generate.mjs validation has been strengthened to better match the live audit.
- dossier-overrides-24-test.js is a TEST file and is not production/wired into ShelfCheck.
- After The Fall and Project LUX require curator review because they appear PSVR-required.
- Prototype requires curator review because its qualifying physical PS4 path may be through the Biohazard Bundle.
- Operation Perfect Shelf (issue #147) is a long-term cover maintenance project. Workflow: handbook section "Operation Perfect Shelf". Owner visual approvals live in audit-out/cover-approval-ledger.json (bound to image sha256); automated GOOD is not an approval. Owner decisions are APPROVE, TWEAK_CURRENT (crop/clean the correct current front), REPLACE_SOURCE (new art needed) and DEFER; legacy REPLACE entries stay unchanged in the ledger and are resolved conservatively by tools/perfect-shelf-tweak.py. Prefer the tweak batch before source replacement. Do not start bulk cover recovery or change production artwork without explicit instruction.
- Cover review integrity (issue #147): NINJA GAIDEN Sigma (2091), Sigma 2 (2092) and 3: Razor's Edge (2093) display different LaunchBox URLs that serve identical bytes (the NINJA GAIDEN Master Collection PS4 front, their shared physical package). The review unit therefore groups them; each identity keeps its own URL, and the ledger re-verifies each URL. An earlier note blaming cover-source-audit.mjs precedence was wrong: the audit matches the app. Any identity whose audited URL differs from the app's runtime choice is quarantined and cannot be approved. While audit-out/perfect-shelf/READ_ONLY_PHASE exists, the cover audit workflow does not publish runtime quality changes.
- Pressure Overdrive and R-Type Dimensions EX test dossiers contain factual inaccuracies discovered after validation and must not be promoted unchanged.

## IMPORTANT
CLAUDE.md is guidance, not authority over actual repository data. If CLAUDE.md conflicts with explicit instructions from Josh or with verified repository state, stop and report the conflict rather than silently changing data.
