# Shelf Check regional research — pass 006
Date: 2026-12-18 • Census build: shelfcheck-v248 • Branch: census/regional-scope-2026-12-17 • Draft PR #164 • Baseline commit: b77645d

## Read first
Research handoff only; candidates, NOT accepted evidence. Josh asked for bigger batches, so this pass reviewed **150** identities (three times the earlier batch size). Preserve accepted evidence, IDs, membership, ownership, prices, dossiers, HLTB and artwork. World remains default. US is distinct from NA. A not_found never means import-only, unavailable or proven absent.

## Coverage
Reviewed the first 150 rows of Claude's refreshed 328-row unreviewed queue (IDs 1966–2585, non-contiguous), in order. All 328 source records exactly match the live 553-row unverified queue on the scope branch (blob 6376cfdf5764300be6f6a1e5e2a0a6e9f1cf60ee). Each identity has an outcome and reviewed/source URLs; original fields preserved. No previously accepted evidence resubmitted.

**7 proposals, 143 not_found**, comprising five US and two NA candidates:
- NA via existing package: Praetorians - HD Remaster (Commandos 2 / Praetorians HD Remaster Double Pack; UPC 816819018217). Commandos 2 already NA.
- US: UFO Robot Grendizer (810066291553); Wonderland TOD-Reloaded / Touhou Genso Wanderer Reloaded (810023030942), Bratz Rhythm & Style (819338024745), Chef Life: A Restaurant Simulator (814290018672), Dark Pictures Anthology: House of Ashes (722674127288).
- NA: Clash: Artifacts of Chaos Zeno Edition (814290018788).
- Projected only if all accepted: North America 2,351 → 2,358, US 1,448 → 1,453. World 2,908, unresolved 4 unchanged. Actual counts require independent verification and rebuild.

## Important holds
- Possible census duplicates/regional-name curation: Fahrenheit (2308) / Indigo Prophecy (618), Tantei Bokumetsu (2407) / Process of Elimination (3057), Noob: Les Sans-Factions (2429) / Noob The Factionless (3051). The latter identities already have NA evidence. No merge, transfer or removal proposed automatically. Wonderland TOD-Reloaded is an enhanced edition under a translated name; confirm mapping to the exact Reloaded edition, not the base Touhou game 1343.
- Strong but unproven shipped leads: PlateUp (2431), Animal Hospital (2456), Adam Wolfe (2476). Each has product/retailer clues but insufficient explicit shipment evidence under the current rule. EDF World Brothers 2 (2569) is not confirmed shipped. Saint Seiya (2083) has contradictory evidence: publisher announcement says NA digital-only and Latin America physical despite database NA/US entry. Hold.
- Potential existing evidence audits, not downgrades: Odallus (2112) / Oniken (874), Heroes of Hammerwatch (2257) / Hammerwatch (2256). The NA market listings do not establish a distinct NA pressing apart from the known Asian / European limited products. Check prior accepted mappings independently only; don't alter evidence based on these leads.
- 178 untouched input rows, NOT an authoritative next queue. No evidence-layer modifications made. All not_found results are research leads only. Reviewed with indexed web search and targeted cross-source lookups; a missing corroboration is not proof of absence.

## Files
- results/research-queue-us-unverified-unreviewed-328-pass-006-results.{json,csv}: 150 reviewed rows; JSON authoritative; original fields preserved.
- snapshot/remaining-at-input-178-NOT-LIVE.{json,csv}: exact untouched input remainder, only for provenance/reconciliation.
- manifest.json: counts, hashes, baseline and potential curator/audit lead IDs.

## Integration and safeguards
Independently verify the seven candidates and accept, downgrade or defer as appropriate. Check publisher, exact platform, package payload, and shipment. Record other results as reviewed leads, not regional evidence. Preserve census membership and accepted evidence; possible duplicate and older evidence audit flags are advisory only. Regenerate authoritative next unreviewed queue from the live evidence and all review decisions after integration; compare with the supplied 178-row snapshot rather than blindly carrying it forward. No GitHub writes, version bump, merge or deployment by ChatGPT.
