# Shelf Check regional research — pass 007
Date: 2026-12-18 • Census build: shelfcheck-v248 • Branch: census/regional-scope-2026-12-17 • Draft PR #164 • Baseline commit: 2f9ed44

## Read first
Research proposals only; NOT accepted evidence. All 178 remaining unreviewed NA identities have been searched in this pass, retaining all source fields and recording outcomes in original order. Independent verification required. World remains default. A not_found is not import-only, unavailable, or proof of absence.

## Coverage and proposed results
All 178 source rows match the live 546-row unverified queue at the baseline commit (blob b5e49e2e7bf6a9d31c125a7d5d26d62dcdf2ea4e). Two indexed web-search sweeps by exact title/package with targeted follow-up where needed; indexed source content, not direct browser verification. 12 proposals, 166 not_found (including held curator leads), 0 unreviewed in input snapshot.

US proposals (11):
- Offroad Racing - Buggy x ATV x Moto (850340008736)
- PAW Patrol Rescue Wheels: Championship (819338025063)
- Gabby's Dollhouse: Ready to Party (819338024783)
- Metal Slug Tactics (Limited Run distribution, 810148571634)
- Song of Horror (Limited Run distribution, 819976027511)
- Dungeons II (848466000581)
- Monochrome Mobius: Rights and Wrongs Forgotten (810100862893)
- The Last Spell (Limited Run distribution, 810105676563)
- Trine 5: A Clockwork Conspiracy (811994023773)
- Richman 11 (850047777331)
- Formula Retro Racing: World Tour (850047163172)

NA via existing census package (1): Commandos 3 – HD Remaster via Commandos 2 & 3 HD Remaster Double Pack (848466001632; PC 6782316). Commandos 2 already NA. Conservative NA pending US-specific verification.

Projected if all 12 accepted: World 2,908 unchanged; North America 2,358 → 2,370; US 1,453 → 1,464; international-only/unverified 546 → 534; unresolved 4 unchanged. Actual counts depend on verification/rebuild.

## Curator decisions and unresolved leads (NOT proposals)
- Monopoly Madness (3112): US physical Monopoly Plus & Monopoly Madness UPC 887256112066, DoesItPlay confirms both games but partial Madness content on disc. No package mapping in this identity; Monopoly Plus already NA. Owner to decide if the disc qualifies and authorize a mapping; do not automatically modify census.
- Leisure Suit Larry: Wet Dreams Dry Twice (3166): VGP North American Wet Dreams Saga bundle with both games on one PS4 disc, UPC 850024469389, but missing package association in this row. Owner to decide. No evidence applied.
- Potential duplicate/alias curation: Nayuta no Kiseki: Kai (2658) / The Legend of Nayuta: Boundless Trails (2050, already US/NA); Warui Ousama To Rippana Yuusha (2763) / The Cruel King and the Great Hero (3000, already NA). No automatic merge or transfer.
- We Love Katamari REROLL+ Royal Reverie (3191): GameFAQs US boxed row/UPC but no independently corroborated shipped US pressing; PC sales could be imported. Hold. EDF 6 (3224) NA LRG listing appeared upcoming; no confirmed shipment.
- The 166 not_found rows remain research leads, not proof of import-only. The four unresolved-any-region identities are a separate queue and were not reviewed in this pass.

## Files and integration
- results/research-queue-us-unverified-unreviewed-178-pass-007-results.{json,csv}: all 178 reviewed rows; JSON authoritative; input fields preserved.
- snapshot/remaining-at-input-000-NOT-LIVE.{json,csv}: empty exact input remainder for reconciliation only.
- manifest.json: counts, hashes, baseline and advisory hold IDs.

Independently verify proposed exact editions, identifiers, platform, region, shipment, package payload; accept/downgrade/defer as appropriate. Do not apply not_found outcomes to regional evidence. Preserve all earlier accepted evidence and census membership, ownership, dossiers, price, HLTB and artwork. Regenerate unreviewed queue from live data after integration: it should be empty for the known NA research cycle if all 178 outcomes recorded and no new unreviewed rows appear. Distinguish completed first-pass searches from definitive regional classification. No GitHub writes, version bump, merge or deployment by ChatGPT.
