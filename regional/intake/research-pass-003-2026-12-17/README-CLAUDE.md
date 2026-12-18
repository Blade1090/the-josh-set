# Shelf Check regional research — pass 003
Date: 2026-12-17 • Census build: shelfcheck-v248 • Branch: census/regional-scope-2026-12-17 • Draft PR #164 • Baseline commit per Claude: 6986aa1

## Read first
Research proposals only. Independently verify each positive finding before integrating evidence. World stays default. Do not merge/deploy or change census membership, ownership, prices, dossiers, HLTB or artwork. US is distinct from NA. A not_found is never evidence of import-only or of no release. Original input rows/evidence/priorLeads remain intact.

## Coverage
Reviewed first 50 rows of Claude's corrected 478-row queue in its exact order (IDs 226 through 1770, non-contiguous). All reviewed rows matched live GitHub queue records exactly. All 478 input rows matched the accompanying full 559 queue exactly and were cross-checked by per-row fingerprints against the live branch (blob SHA 52781bc014d7b4ee328617d3e3002685f0a9d7cf; 0 mismatches). No accepted findings resubmitted, no revisit of fully unresolved titles.

- **1 US-specific candidate:** Tokyo Twilight Ghost Hunters (ID 1764), alias Daybreak Special Gigs. Aksys' PS4 physical release, GameStop US pre-owned listing, North American PriceCharting disc with UPC 853736006200. Distinguish PS3/Vita digital availability. English unknown unless confirmed for the exact edition.
- **49 searched/no qualifying finding:** Includes a curator lead for Now That's What I Call Sing (ID 1682) vs North American Let's Sing 2016. Related versions have different tracklists and the alias is absent; do not automatically remap.
- **428 untouched entries at input time** (not an authoritative post-verification queue). If the Tokyo Twilight candidate is accepted, projected NA 2,346, US 1,446; current counts NA 2,345, US 1,445, World 2,908.

## Files
- results/research-queue-us-unverified-unreviewed-478-pass-003-results.{json,csv}: 50 reviewed rows, original fields preserved and proposed findings appended. JSON authoritative.
- snapshot/remaining-at-input-428-NOT-LIVE.{json,csv}: exact untouched input remainder, solely for provenance/reconciliation.
- manifest.json: hashes, counts and baseline.

## Queue correction safeguards
Claude must regenerate the next authoritative *unreviewed* queue from the LIVE full US-unverified queue and processed decisions after accepting/rejecting pass 003. The snapshot is not the next input if any regional or compilation changes occur. Exclude already accepted NA identities, update rows whose evidence changes, and include new internationally confirmed identities not previously researched for NA. Never carry forward a stale remainder blindly.

## Verification notes
Indexed web research and targeted cross-source checks, pending independent direct-page validation. US-specific evidence includes publisher, exact edition, US retail and shipment/secondary-sales corroboration. Other examples where a superficially promising result is not sufficient: Double Dragon & Kunio-kun LRG #115 is Switch, VGNYsoft Hyper Sentinel NA is Switch, Lethal League LRG #126 is original (not Blaze), and Romancing SaGa 2: Revenge of the Seven is not the 2017 remaster row. Now That's What I Call Sing is a hold for a potential alternate regional title with different tracklists. No assumption of import-only for any title. Prior Contraptions lead is not resubmitted or changed.

No GitHub writes, version bump, deployment or changes to the accepted evidence layer made by ChatGPT.
