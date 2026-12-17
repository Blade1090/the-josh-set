# Regional census, Phase 1: availability layer and audit (2026-12-17)

Branch `census/regional-phase1-2026-12-17`, cut from `origin/main` at `c096381` (shelfcheck-v248). **Staged only:** not wired into the app and not deployed. The collection denominator is unchanged.

## What was built

- `tools/regional-availability-build.mjs` is a deterministic, offline builder. It loads the finalized runtime census (`tools/lib/runtime-census.mjs`) and bulk-matches evidence already in the repository. It made no new web requests.
- `regional/availability-v001.json` has one record per census identity. It covers all 2,908 INCLUDED identities plus 100 EXCLUDED identities that matched evidence. Each record keeps a `josh` field (INCLUDED/EXCLUDED) for reference only. Each region (`US`, `CA`, `EU`, `JP`, `ASIA`, `OTHER`) is `confirmed`, with evidence (source, market, URL, PriceCharting product id, UPC or GameStop id where known, match type and source file), or `unknown`.
- `regional/phase1-audit.json` holds the counts, curator queues, unmatched evidence and the full unresolved lists.
- `docs/REGIONAL_COLLECTION_SCOPE.md` is the shared US/World scope design.

No census, ownership, dossier, price, HLTB or artwork file was modified. The finalized census still reports 2,908 INCLUDED.

## Results (2,908 INCLUDED identities)

North American listings are kept separate from releases verified specifically in the US. PriceCharting's `Playstation 4` market is NTSC-U/C, which is a **North American listing** (`NA`). `US` is set only from a US-specific source (here, the GameStop US catalog).

| Measure | Count |
|---|---:|
| **North American physical release (US verified or NA listing)** | **2,308** |
| ↳ US release specifically verified | 1,424 |
| ↳ North American listing only (US not separately verified) | 884 |
| **Confirmed international physical release** (EU/JP/Asia) | **1,795** |
| North American and international | 1,236 |
| North American only (international unknown) | 1,072 |
| International only, **US unverified (not "import-only")**: research queue | 559 |
| No regional evidence yet: research queue | 41 |

By region confirmed: US 1,424 · NA 2,220 · EU/PAL 1,598 · JP 318 · Asia (English) 94 · Canada 0 · Other 0.

International-only (559) by market: PAL 417 · JP 76 · Asian English 28 · JP+Asia 23 · PAL+JP 10 · PAL+Asia 3 · PAL+JP+Asia 2. English: Asian English 56 (yes), PAL 427 (likely; PAL can be single-language), JP 76 (unknown, verify per game).

Canada is 0 because no existing source separates Canadian SKUs. Neither Canada nor the US is inferred from a North American listing; records with only an NA listing carry a note saying so.

## Research queues (for external research)

- `regional/research-queue-unresolved-041.{csv,json}`: the 41 identities with no regional evidence.
- `regional/research-queue-us-unverified-559.{csv,json}`: the 559 identities confirmed internationally with no US or NA evidence.

Each row keeps the existing evidence (region, source, URL, product, PriceCharting id, UPC), plus aliases and the compilations containing the game. The CSV has blank result columns. Result codes: `us_verified`, `na_listing`, `intl_confirmed`, `package_only`, `not_found`. `not_found` is explicitly **not** an import-only finding.

## Evidence reused

| Source | Evidence rows | Notes |
|---|---:|---|
| PriceCharting refresh scan (pricing campaign, 2026-09-23, untracked in the main checkout) | 4,077 | Verified selections bound only when the product title agrees with the identity. Other listed results only when the title resolves back to the same identity. |
| GameStop US PS4 pre-owned catalog | 1,493 | The only US-specific source (sets `US`). 467 listings matched no census identity (sports, excluded titles, unrelated names). |
| PriceCharting price records (`price-*.js`) | 644 | Census title → product and console it was priced from. |
| Research ledgers (data batches, handoffs, Batch 06, completed batches) | 638 | Census id and PriceCharting URL in one record, with a title sanity check. |
| PriceCharting census sweeps v052–v059 | 437 | Explicit `[id, title, pcid, console, product]`. |
| Other PriceCharting product URLs (scripts, research logs, cover recovery) | 92 | Matched by product slug. 29 URLs unmatched, mostly truncated slugs or titles outside the census. |

Match types: bound 3,779 · exact title or alias 2,570 · edition variant 770 · compilation/package 249 · included-only tie-break 13.

Inspected but not used: `price-online-v041.js` (labels every snapshot entry `Playstation 4` by default, so it is not regional evidence); GameEye repo files (titles and HLTB only, no region); the GameEye ownership export's Country column (lives in browser storage, a candidate Phase 2 source). **Redump:** no Redump records exist in the repository or working folders.

## Curator queues

- **Included-only tie-breaks (13 rows, 9 identities).** One product name matched both an INCLUDED identity and an EXCLUDED edition duplicate, and the evidence went to the INCLUDED one: Attack on Titan 2: Final Battle, Dying Light, Killzone: Shadow Fall, The Crew, Ys: Memories of Celceta, Dark Pictures Anthology: Man of Medan, River City Melee: Battle Royal Special, Velocity 2X, Another World. All follow existing census dedupe folds. Listed for confirmation.
- **Ambiguous matches:** 0 remaining after the tie-break rule.
- **Unresolved, no evidence (41):** Capcom Beat 'Em Up Bundle; DOOM 64; Double Dragon & Kunio-kun Retro Brawler Bundle; PixelJunk Monsters 2; Resonance of Fate 4K / HD Edition; We Sing; Hidden Through Time; Infinite: Beyond the Mind; Katana Kami; SingStar Celebration; YIIK; Skautfold: Into The Fray; Blast Brigade vs. the Evil Legion of Dr. Cread; Vesper: Zero Light Edition; Beyond the Ice Palace 2; Underhero; Robotics;Notes Elite; Robotics;Notes DaSH; SteamWorld Dig; Planescape: Torment: EE; Icewind Dale: EE; Steven Universe: Save the Light; OK K.O.! Let's Play Heroes; Space Moth: Lunar Edition; Earth Defense Force 6; Kamen Rider: Memory of Heroez; Alwa's Awakening; Alwa's Legacy; Arcade Spirits: The New Challengers; Vampire: The Masquerade – Shadows of New York; Deiland: Pocket Planet; Shiny; GRIME; Kamen Rider: Climax Fighters; Nobunaga's Ambition: Awakening; Gynoug; Clea; Clea 2; Front Mission 2: Remake; Ib; Pinstripe. Several are compilation or physical-only-in-bundle paths (Robotics;Notes, Planescape/Icewind Dale, SteamWorld Dig) that need package records rather than new title research.

## Next (Phase 2)

1. External research on the two queues (41 unresolved, 559 US-unverified). No whole-census re-research.
2. Curator pass over the tie-break queue.
3. Add Canada and other-territory sources if the public census needs them.
4. Build the compact runtime bitmask and `collection-scope-v001.js` with `world` as the default, and prove every number is unchanged before exposing the US toggle.

Rebuild: `node tools/regional-availability-build.mjs` (set `REGIONAL_PRICE_REFRESH` to point at a different refresh scan).
