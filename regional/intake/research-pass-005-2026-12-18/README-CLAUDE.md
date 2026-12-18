# Shelf Check regional research — pass 005
Date: 2026-12-18 • Census build: shelfcheck-v248 • Branch: census/regional-scope-2026-12-17 • Draft PR #164 • Baseline commit verified on GitHub: 8c3d1e2

## Read first
Research handoff only. No positive regional proposals in this pass. Preserve the accepted evidence, IDs, membership, ownership, prices, dossiers, HLTB and artwork. World remains default. US is distinct from NA. A not_found never means import-only, unavailable or proven absent.

## Coverage
Reviewed the first 50 rows of Claude's refreshed 378-row queue (IDs 1894–1947, non-contiguous), in order. All 378 source records exactly match the live 553-row unverified queue on the scope branch (blob c3b6e5f926067d7b4d7ee3afd9a86f24af0da052). No mismatches; all existing fields and evidence preserved. Every reviewed row has a documented research outcome and reviewed URLs; no previously accepted evidence resubmitted.

- **0 proposed US or NA releases; 50 not_found.** This contiguous part of the queue is dominated by physical European Red Art editions. Target, Walmart, Best Buy and VGNY marketplace listings may sell European imports. Region-free compatibility, generic US store/digital dates, ESRB metadata and seller location do not establish NA physical distribution.
- **False-positive examples:** Mayhem Brawler has a NA PS5 PriceCharting listing but the PS4 box scan is EU; Skautfold: Shrouded in Sanity has NA PS5 and PAL PS4 listings; Monster Prom XXL has NA Switch physical evidence; War Theatre and Super Skull Smash GO! 2 Turbo have NA Vita price listings; none establishes a NA PS4 disc.
- **Ambiguous leads held:** The Procession to Calvary has an NTSC-U/C-labeled seller entry in its PAL PriceCharting sales; Escape From Tethys seller product tags both NTSC-U/C and PEGI 7; The Mooseman and In Rays of the Light have NA database artwork/region metadata without a distinct physical edition identifier. No new compilation remaps or curation decisions.
- **328 untouched input rows**, not an authoritative next queue. Baseline unchanged: World 2,908, North America 2,351, US 1,448, unresolved 4. No evidence-layer modifications made.

## Files
- results/research-queue-us-unverified-unreviewed-378-pass-005-results.{json,csv}: 50 reviewed rows; original fields preserved. JSON authoritative.
- snapshot/remaining-at-input-328-NOT-LIVE.{json,csv}: exact untouched input remainder, ONLY for provenance/reconciliation.
- manifest.json: counts, hashes and baseline.

## Integration and queue safeguards
Record the 50 not_found results as reviewed leads only, not regional evidence. These are indexed web research with targeted cross-source checks, not proof of absence. Regenerate next authoritative unreviewed queue from the live full queue and processed decisions after integration; exclude all accepted NA identities and already reviewed identities, include newly international-only or changed identities that still need NA research. Compare snapshot with regenerated queue; do not blindly carry it forward. Prior Contraptions and Now That's What I Call Sing curation decisions are already resolved in pass 004 and are not resubmitted.

No GitHub writes, version bump, merge or deployment by ChatGPT.
