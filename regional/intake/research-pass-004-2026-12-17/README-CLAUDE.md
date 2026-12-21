# Shelf Check regional research — pass 004
Date: 2026-12-17 • Census build: shelfcheck-v248 • Branch: census/regional-scope-2026-12-17 • Draft PR #164 • Baseline commit per Claude: 36db130

## Read first
Research proposals only. Independently verify each positive finding before integrating evidence. World stays default. Do not merge/deploy or change census membership, ownership, prices, dossiers, HLTB or artwork. US is distinct from NA. A not_found is never evidence of import-only or of no release. Original input rows/evidence/priorLeads remain intact.

## Coverage
Reviewed first 50 rows of Claude's corrected 428-row queue in its exact order (IDs 1772 through 1893, non-contiguous). All reviewed rows matched live GitHub queue records exactly. All 428 input rows matched the accompanying full 558 queue exactly and were cross-checked by per-row fingerprints against the live branch (blob SHA 11858644bec2183ec2dbd526af00ea4a86dd0eb1; 0 mismatches). No accepted findings resubmitted, no revisit of fully unresolved titles.

- **1 US-specific candidate:** Verdun (ID 1781): GS2 Games boxed WWI: Verdun - Western Front, exact US release row and UPC 850017102644; US retail listings and completed sale history.
- **2 North American candidates:** UglyDolls (1772): NTSC-U/C UPC 819338020716; exact underlying publisher differs from GameStop metadata, so classify conservatively NA. Xeno Crisis (1791): Reef/Bitmap Bureau retail reissue from August 6 2026, PS4 UPC 644197951792; publisher explicitly describes NA, not an independently verified US-specific variant. Sealed NTSC-U/C and retail stock corroborate the reissue.
- **1 NA package-only candidate:** Worms Battlegrounds (1790), existing census package Worms Battleground / Worms W.M.D: UPC 812303013232, one PS4 disc, sales, pre-owned listing. Do not infer standalone physical release. Check package payload and existing mapping; report any affected co-members.
- **46 searched/no qualifying finding.** US marketplaces carry imported Red Art and Strictly Limited editions; a local seller, a localized listing and ESRB labels do not establish a regional pressing. Especially check regional/platform limits for MACROSS, Romancing SaGa, Broken Sword, Lost Ruins and the Skautfold games. Worlds of Magic has a US retailer lead but no confirmed NA-specific pressing/barcode.
- **378 untouched entries at input time** (not an authoritative post-verification queue). If all four are accepted as proposed, projected NA 2,350 and US 1,447 (before any co-member effects or classification changes); baseline NA 2,346, US 1,446, World 2,908.

## Files
- results/research-queue-us-unverified-unreviewed-428-pass-004-results.{json,csv}: 50 reviewed rows, original fields preserved and proposed findings appended. JSON authoritative.
- snapshot/remaining-at-input-378-NOT-LIVE.{json,csv}: exact untouched input remainder, solely for provenance/reconciliation.
- manifest.json: hashes, counts and baseline.

## Queue correction safeguards
Claude must regenerate the next authoritative unreviewed queue from the LIVE full US-unverified queue and processed decisions after accepting/rejecting pass 004. The snapshot is not the next input if any regional or compilation changes occur. Exclude already accepted NA identities, update rows whose evidence changes, and include new internationally confirmed identities not previously researched for NA. Never carry forward a stale remainder blindly.

## Verification notes
Indexed web research and targeted cross-source checks, pending independent direct-page validation. US-specific evidence must prove this edition, not simply game availability. Exact-edition English remains unknown for all four candidates. Prior curator calls Contraptions and Now That's What I Call Sing are not resubmitted or changed. Do not remap without owner decision. No GitHub writes, version bump, deployment or changes to the accepted evidence layer made by ChatGPT.
