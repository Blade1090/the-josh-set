# ShelfCheck regional research handoff — unresolved 041
2026-12-17 | v248 Phase 1 queue | Research only, not a census update

## Instructions for Claude
Extract this archive into its own empty folder. Independently review the original 41 stable IDs and match each against the live regional Phase 1 queue and the current census/version before integration. The JSON retains all original queue rows, current region fields, existing evidence and existing package names; the CSV is a flat primary-result view with Phase 1 column names. Read the JSON as the authoritative proposal because it includes multiple region leads per identity and uncertainty flags. These are candidate findings, not owner approvals or automatically verified records.

- Validate the exact PS4 physical product, title/alias, edition, market, and shipped status. Inspect cited evidence; distinguish imports sold by US retailers, NA/NTSC-U/C listings and specifically verified US editions. Country of seller, storefront localization, ESRB alone, and international delivery availability do not by themselves prove a US release.
- For a package_only row, use the existing runtime compilation/package mapping, check that the member is actually on disc, and apply only the evidence region(s) independently supported. Do not create new census identities or infer standalone releases. The nested results retain the proposed evidence classification.
- Preserve existing evidence. Do not infer English from a different region/version. Leave unknown English unknown. Treat every proposed language claim as subject to exact-edition verification.
- Review check_alias_payload, check_fulfillment, and check_package_region flags before accepting. Vesper's sold-out status alone is not proof of shipping. YIIK (#1793) has a published PS4 preorder but no independently confirmed shipped copy found; retain as unresolved and flag for curator. The currently indexed listing may lag real fulfillment, so recheck before any status change.
- Never mark any identity import-only on the basis of an unsuccessful US search. Do not change the census inclusion/exclusion state, IDs, artwork, HLTB, ownership, prices, or dossiers.
- Update the regional evidence layer and queue only with accepted evidence; preserve rejected/deferred leads with reasons and URLs. Run deterministic rebuild, census integrity, scope and old World regression tests. Check package propagation and report counts for verified US, NA-only, international and unresolved separately.
- No merge or deployment until Josh reviews. Scope UI: World remains the default. A denominator including 884 NA-only cases must not be described as verified US. Label it North America or explicitly say provisional US/NA coverage; discuss a strict US goal versus NA mode before shipping.

## Intake summary
41 existing identities; 40 have at least one regional lead, 1 remains unresolved as to shipped physical release. 16 rows have US-specific leads, 2 have NA listing leads, and 25 have international leads (overlapping categories). 16 use an existing package mapping. These are not accepted or final census counts. Further queues of 559 international-without-NA-evidence and 884 NA-only cases remain outside this handoff.

Source URLs and IDs are in the JSON. Searches were public web research; no files have been edited in the repo and no acceptance decision is implied.
