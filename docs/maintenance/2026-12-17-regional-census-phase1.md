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
| **North American release evidence (US verified or NA listing)** | **2,371** |
| ↳ US release specifically verified | 1,464 |
| ↳ North American listing only (US not separately verified) | 907 |
| **Confirmed international physical release** (EU/JP/Asia) | **1,817** |
| North American and international | 1,284 |
| North American only (international unknown) | 1,087 |
| International only, **US unverified (not "import-only")**: research queue | 533 |
| No regional evidence yet: research queue | 4 |

By region confirmed: US 1,464 · NA 2,245 · EU/PAL 1,608 · JP 327 · Asia (English) 99 · Canada 0 · Other 0. These figures include both verified research intakes below. Before any intake they were 2,308 / 1,424 / 884 / 1,795 / 559 / 41; after the 041 intake 2,324 / 1,435 / 889 / 1,808 / 569 / 15.

International-only (559) by market: PAL 417 · JP 76 · Asian English 28 · JP+Asia 23 · PAL+JP 10 · PAL+Asia 3 · PAL+JP+Asia 2. English: Asian English 56 (yes), PAL 427 (likely; PAL can be single-language), JP 76 (unknown, verify per game).

Canada is 0 because no existing source separates Canadian SKUs. Neither Canada nor the US is inferred from a North American listing; records with only an NA listing carry a note saying so.

## Research queues (for external research)

- `regional/research-queue-unresolved-004.{csv,json}`: the 4 identities still without regional evidence (YIIK, Blast Brigade, Vesper: Zero Light Edition, Underhero), each with its deferred leads.
- `regional/research-queue-us-unverified-533.{csv,json}`: identities confirmed internationally with no US or NA evidence. Rows reviewed by research passes 001-007 without a qualifying finding carry that review as a `not_found` prior lead; they stay eligible for later research.

## Verified research intake: unresolved 041 (2026-12-17)

The ChatGPT handoff is kept unmodified in `regional/intake/unresolved-041-2026-12-17/`. Every proposed finding was independently checked. Each cited page was fetched; retailer pages that blocked the fetcher (Limited Run, Strictly Limited, Best Buy, Walmart, PLAYISM, First Press) were retried in the built-in browser. Cloudflare and CAPTCHA pages were not bypassed. Decisions are in `regional/research-results-unresolved-041-verified.json`. Accepted, rejected and deferred findings all keep their URLs, identifiers and reasons. `tools/regional-availability-build.mjs` turns only **accepted** findings into evidence (`source: verified-research`) and propagates package findings to every member of the existing census package (`match: verified-package`, English left unknown for siblings).

- 47 findings: **29 accepted**, 1 rejected, 17 deferred. 26 of the 41 identities now have evidence; **15 remain unresolved**.
- **US-verified (9):** DOOM 64, PixelJunk Monsters 2, We Sing, SingStar Celebration, SteamWorld Dig (and SteamWorld Heist via SteamWorld Collection), Gynoug (and Gleylancer via the combo pack), Clea, Clea 2, Front Mission 2: Remake. US means a US-specific edition: a Limited Run Games edition, a US UPC, or a US publisher announcement.
- **North America only (6):** Planescape: Torment EE, Icewind Dale EE, Steven Universe: Save the Light, OK K.O.! Let's Play Heroes (downgraded from the proposed US: a VGCollect [NA] entry plus ESRB is not US-specific), Alwa's Awakening and Alwa's Legacy (PriceCharting NTSC listing), and Shiny (Best Buy third-party marketplace listing).
- **International:** EU for Infinite (Tanya Edition), Skautfold, Beyond the Ice Palace 2, Space Moth (and Star Hunter DX via package), Alwa's Collection, Arcade Spirits: The New Challengers, and Deiland (and Ankora via package). JP for Katana Kami, Front Mission 2: Remake and Ib. Asia for GRIME and Nobunaga's Ambition: Awakening.
- **Rejected (1):** Kamen Rider: Memory of Heroez. It was proposed as an Asia edition, but the cited listing is the Japan version. The JP lead stays unverified.
- **Still unresolved (15):** Capcom Beat 'Em Up Bundle, Double Dragon & Kunio-kun Retro Brawler Bundle (alias payload not proven), Resonance of Fate 4K/HD (Cloudflare), Hidden Through Time, YIIK (PS4 physical not shown as shipped; **flag for curator**), Blast Brigade (release date 2026, sold out), Vesper: Zero Light Edition (sold out ≠ shipped), Underhero (physical, English only, but edition region not stated), Robotics;Notes Elite and DaSH (GameStop PS4 variant unavailable, no US-edition proof), Earth Defense Force 6, Kamen Rider: Memory of Heroez, Vampire: The Masquerade – Shadows of New York (Cloudflare), Kamen Rider: Climax Fighters, and Pinstripe (package not tied to PS4).
- Preservation check: all 3,008 layer records and every earlier evidence row are unchanged; nothing was downgraded. No census, ownership, price, HLTB, artwork or dossier file changed.

Each row keeps the existing evidence (region, source, URL, product, PriceCharting id, UPC), plus aliases and the compilations containing the game. The CSV has blank result columns. Result codes: `us_verified`, `na_listing`, `intl_confirmed`, `package_only`, `not_found`. `not_found` is explicitly **not** an import-only finding.

## Verified research intake: handoff 2, pass 001 (2026-12-17)

ChatGPT's pass 001 is kept unmodified in `regional/intake/research-pass-001-2026-12-17/`. It covered all 15 unresolved identities and the first 49 rows of the 569 US-unverified queue; the other 520 rows were not reviewed. Every positive finding was checked against its cited pages in the built-in browser. Pages behind Cloudflare or returning 403 (Suruga-ya, Trader Games, Cultura, eStarland, one eBay item) were not bypassed; those findings rest on the other cited sources. Decisions are in `regional/research-results-pass-001-verified.json`.

- 66 rows: **29 positive findings accepted**, 37 `not_found` rows kept as prior leads (searched, not proven absent, never import-only).
- **US-verified (7, plus 1 via package):** Bayonetta (and Vanquish via the Bayonetta & Vanquish 10th Anniversary Bundle, Sega of America), Lapis x Labyrinth and The 25th Ward: The Silver Case (NIS America), The Bard's Tale: Remastered and Resnarkled (Limited Run), Tony Hawk's Pro Skater 1 + 2 (US model 88473206US), Robotics;Notes Elite and Robotics;Notes DaSH (Spike Chunsoft Double Pack).
- **North America only (11):** Anima: Gate of Memories (**downgraded from the proposed US**: PriceCharting names Sega as publisher, the proposal NIS America; no US-specific marker verified), ArmaGallant, Batman: The Enemy Within (season-pass disc; curation unchanged), Hitman, Skylanders Imaginators, Skylanders SuperChargers, The Binding of Isaac: Afterbirth+, This is the Police 2, Tower of Guns, Toy Soldiers: War Chest (Hall of Fame Edition at retail), White Day.
- **International (11 findings, 9 previously unresolved identities):** JP for Capcom Beat 'Em Up Bundle, Double Dragon & Kunio-kun Retro Brawler Bundle (alias proven: Kunio-kun The World Classics Collection), Earth Defense Force 6, Kamen Rider: Memory of Heroez, Kamen Rider: Climax Fighters and Pinstripe (Neversong & Pinstripe package); Asia for Retro Brawler Bundle, Resonance of Fate 4K/HD (End of Eternity, English stated) and Kamen Rider: Climax Fighters (Asia English version); EU for Hidden Through Time (ININ UK version, English) and Shadows of New York (The New York Bundle, PAL).
- Identifier correction: The 25th Ward uses PriceCharting's UPC 810023030218, not the unverified sales-sheet UPC in the proposal.
- North America scope rises 2,324 → 2,343 (18 direct identities plus Vanquish via package). Unresolved falls 15 → 4.
- Preservation check: all 3,008 layer records kept; 0 evidence rows lost; 0 downgrades. No census, ownership, price, HLTB, artwork or dossier file changed.

## Verified research intake: pass 002 (2026-12-17)

Kept unmodified in `regional/intake/research-pass-002-2026-12-17/`; decisions in `regional/research-results-pass-002-verified.json`. ChatGPT reviewed 50 more US-unverified rows (ids 1497-1631).

- **Accepted, US (2):** Dariusburst: Chronicle Saviours (Limited Run #48, in hand; English per Gematsu) and Guitar Hero Live (Activision NA game-only and guitar bundle with sales, GameStop US product). Controller requirements and curation unchanged.
- **Deferred to curator (1):** Contraptions. PriceCharting NA lists a Contraptions Collection (GS2 Games, UPC 850047777300, 2024) said to contain Contraptions 1-3, with no completed sales; the census has no such package. Whether it is a physical path for the Contraptions identity is a curation decision.
- 47 `not_found` rows kept as prior leads.
- ChatGPT's `next/...-470` queue was derived from the pre-pass-001 queue: it still listed Vanquish, had a stale Neversong row, and omitted 9 identities that became international-only after pass 001. The handoff instead uses `research-queue-us-unverified-unreviewed-478` derived from the live queue.
- North America 2,343 → 2,345 (US-verified 1,445). 0 evidence rows lost, 0 downgrades.

## Verified research intake: pass 003 (2026-12-17)

Kept unmodified in `regional/intake/research-pass-003-2026-12-17/`; decisions in `regional/research-results-pass-003-verified.json`. ChatGPT reviewed the first 50 rows of the corrected 478 queue.

- **Accepted, US (1):** Tokyo Twilight Ghost Hunters, via the Aksys Games PS4 retail release of Daybreak: Special Gigs (UPC 853736006200), which the census already merges into this identity.
- **Held for curator (1):** Now That's What I Call Sing vs the North American Let's Sing 2016 (different tracklist, no census alias). Not remapped.
- 48 `not_found` rows kept as prior leads.
- North America 2,345 → 2,346 (US-verified 1,446). 0 evidence rows lost, 0 downgrades. The next unreviewed queue (428) was regenerated from the live queue and matches ChatGPT's snapshot exactly.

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

## Verified research intake: pass 004 and curator decisions (2026-12-18)

- Source: `regional/intake/research-pass-004-2026-12-17/` (ChatGPT, unmodified). 50 rows; all matched the live unreviewed queue in order and field-for-field. Decisions: `regional/research-results-pass-004-verified.json`.
- **Accepted US (1):** Verdun (WWI: Verdun - Western Front, GS2 Games of Portland OR, UPC 850017102644, CUSA-03802; GameFAQs US release row, PriceCharting NA with sales, GameStop US).
- **Accepted NA (3):** UglyDolls: An Imperfect Adventure (UPC 819338020716, Outright Games); Xeno Crisis (Bitmap Bureau/Reef North American edition, 6 Aug 2026, UPC 644197951792; Best Buy Canada, POPnGAMES US); Worms Battlegrounds via the existing census package Worms Battleground / Worms W.M.D (UPC 812303013232).
- **Curator decisions (Josh):** Contraptions is accepted as US through the Contraptions Collection on the condition that the games are on the disc. A US library catalogues the disc (title from disc label, GS2 Games, UPC 850047777300, CUSA-46429, "three games in one": Contraptions 1-3). Regional evidence only; no census package added. Now That's What I Call Sing is kept separate from Let's Sing 2016 (different soundtracks); it stays EU-confirmed with US/NA unverified.
- 46 rows not found, kept as prior leads.
- North America 2,346 → 2,351 (US-verified 1,446 → 1,448). 0 evidence rows lost, 0 downgrades (Worms W.M.D gained package evidence only).

## Verified research intake: pass 005 (2026-12-18)

- Source: `regional/intake/research-pass-005-2026-12-18/` (ChatGPT, unmodified). 50 rows, all matching the live unreviewed queue in order and field-for-field. Decisions: `regional/research-results-pass-005-verified.json`.
- No positive findings proposed: 50 not_found, kept as prior leads (mostly European Red Art editions; US marketplace listings of imports, NA PS5/Vita/Switch listings and ESRB metadata were correctly not treated as NA PS4 evidence). Ambiguous leads noted in the rows (The Procession to Calvary, Escape From Tethys, The Mooseman, In Rays of the Light) stay leads only.
- Evidence layer unchanged: North America 2,351 (US-verified 1,448), World 2,908.

## Verified research intake: pass 006 (2026-12-18)

- Source: `regional/intake/research-pass-006-2026-12-18/` (ChatGPT, unmodified). 150 rows (larger batch), all matching the live unreviewed queue in order and field-for-field. Decisions: `regional/research-results-pass-006-verified.json`.
- **Accepted US (5):** UFO Robot Grendizer (Microids, UPC 810066291553); Wonderland TOD-Reloaded (the Reloaded edition, localized by NIS America as Touhou Genso Wanderer Reloaded, UPC 810023030942; no alias or merge with Touhou Genso Wanderer 1343); Bratz Rhythm & Style (Outright Games, UPC 819338024745); Chef Life: A Restaurant Simulator (Al Forno Edition, Nacon, UPC 814290018672); Dark Pictures Anthology: House of Ashes (Bandai Namco, UPC 722674127288). Each has a GameFAQs US boxed release row or publisher evidence plus PriceCharting NA disc listing.
- **Accepted NA (2):** Clash: Artifacts of Chaos (Zeno Edition, UPC 814290018788); Praetorians - HD Remaster via the existing census package Commandos 2 / Praetorians HD Remaster Double Pack (UPC 816819018217).
- 143 not_found, kept as prior leads. ChatGPT's advisory curator flags (possible regional-name duplicates Fahrenheit 2308 / Indigo Prophecy 618, Tantei Bokumetsu 2407 / Process of Elimination 3057, Noob: Les Sans-Factions 2429 / Noob The Factionless 3051, and Touhou Genso Wanderer 1343 / Wonderland TOD-Reloaded 2410) were not acted on; census membership is unchanged.
- North America 2,351 → 2,358 (US-verified 1,448 → 1,453). 0 evidence rows lost, 0 downgrades (Commandos 2 gained package evidence only).

## Verified research intake: pass 007 (2026-12-18)

- Source: `regional/intake/research-pass-007-2026-12-18/` (ChatGPT, unmodified). The final 178 unreviewed rows, all matching the live queue in order and field-for-field. Decisions: `regional/research-results-pass-007-verified.json`. Every identity in the US-unverified queue has now had a first-pass review.
- **Accepted US (11):** Offroad Racing (Microids, 850340008736); PAW Patrol Rescue Wheels: Championship (Outright, 819338025063); Gabby's Dollhouse: Ready to Party (Outright, 819338024783); Metal Slug Tactics (Limited Run Games standard edition, 810148571634); Song of Horror (Limited Run Games, 819976027511); Dungeons II (Kalypso, 848466000581); Monochrome Mobius (NIS America, 810100862893); The Last Spell (Limited Run Games, 810105676563); Trine 5 (THQ Nordic, 811994023773); Richman 11 (GS2 Games PS4 disc 850047777331; the GameFAQs US row is the PS5 disc and was not used); Formula Retro Racing: World Tour Special Edition (850047163172; GameStop US pre-owned listing; the cited GameFAQs Mac page was not used).
- **Accepted NA (1):** Commandos 3 – HD Remaster via the existing census package Commandos 2 & 3 HD Remaster Double Pack (848466001632).
- 166 not_found, kept as prior leads. Advisory curator items not acted on: Monopoly Madness 3112 (US Monopoly Plus & Monopoly Madness disc, reportedly partial Madness content); Leisure Suit Larry: Wet Dreams Dry Twice 3166 (Wet Dreams Saga two-game NA disc, no census package); possible regional-name duplicates Nayuta no Kiseki: Kai 2658 / The Legend of Nayuta: Boundless Trails 2050 and Warui Ousama To Rippana Yuusha 2763 / The Cruel King and the Great Hero 3000; We Love Katamari REROLL+ 3191 and EDF 6 3224 held for lack of shipment proof.
- North America 2,358 → 2,370 (US-verified 1,453 → 1,464). 0 evidence rows lost, 0 downgrades (Commandos 2 gained package evidence only).

## Curator decisions (Josh, 2026-12-18)

Decisions: `regional/research-results-curator-2026-12-18-verified.json`.

- **Leisure Suit Larry: Wet Dreams Dry Twice: accepted as NA** through the Wet Dreams Saga disc, on the condition that both games are on it. Verified: VideoGamesPlus, the exclusive North American distributor, lists the PS4 disc (Red Art Games, UPC 850024469389) as "2 Games on 1 Disc": Wet Dreams Don't Dry and Wet Dreams Dry Twice. PriceCharting NA has the same UPC with sales. Regional evidence only; no census package added.
- **Monopoly Madness: not counted** through the US Monopoly Plus + Monopoly Madness disc, because only part of Madness is reportedly playable without a download. It stays EU-confirmed, US/NA unverified.
- **Touhou Genso Wanderer (1343) and Wonderland TOD-Reloaded (2410) stay separate identities.** Reloaded is the expanded re-release; no merge.
- **Five regional-name duplicate pairs will be merged** (Fahrenheit into Indigo Prophecy, Tantei Bokumetsu into Process of Elimination, Noob: Les Sans-Factions into NOOB: The Factionless, Nayuta no Kiseki: Kai into The Legend of Nayuta: Boundless Trails, Warui Ousama To Rippana Yuusha into The Cruel King and the Great Hero). That is a census membership change, so it is staged on its own branch rather than here; this regional branch keeps World at 2,908 until that branch lands, after which the regional layer should be rebuilt.
- YIIK stays unresolved: the Limited Run Games PS4 edition is still "In Production" as of 2026-12-18.
- North America 2,370 → 2,371 (US-verified 1,464). 0 evidence rows lost, 0 downgrades.

## Addendum: reconciled with curation pass #16 (2026-12-18, integration branch `weekend/integration-2026-12-19`)

The five regional-name duplicate merges Josh approved (pass #16) are now in the census this layer is built from:
INCLUDED 2,903. The builder gained step 8: an identity EXCLUDED as `DUPLICATE_IDENTITY` keeps its own record, and
each piece of its evidence and each prior lead is also carried to the INCLUDED keeper with `match: 'merged-identity'`
and `mergedFrom: {id, title, match}`. A pricing-refresh-scan row of a merged identity whose title now resolves to the
keeper stays attached to the merged identity (and is carried over) instead of being dropped.

Preservation check against the pre-merge layer: 3,008 records before and after, 0 regions downgraded. One evidence
entry left its old record: Fahrenheit's PAL price record now resolves directly to Indigo Prophecy (exact-included).
Every evidence entry of each merged identity is on its keeper (Fahrenheit→Indigo Prophecy 2, Tantei Bokumetsu→Process
of Elimination 2, Noob: Les Sans-Factions→NOOB: The Factionless 2, Nayuta no Kiseki: Kai→The Legend of Nayuta 2,
Warui Ousama→The Cruel King and the Great Hero 2). The same rule also applies to one earlier curator merge with
evidence: Lapis Re Abyss→Lapis x Labyrinth (1).

| Measure | Before (2,908) | After (2,903) |
|---|---|---|
| North America available | 2,371 | 2,371 |
| US-verified | 1,464 | 1,464 |
| Confirmed international | 1,817 | 1,814 |
| North American and international | 1,284 | 1,286 |
| International only, US unverified (queue) | 533 | 528 |
| North American only | 1,087 | 1,085 |
| Unresolved | 4 | 4 |

Keepers gained regions: Indigo Prophecy EU; Process of Elimination, The Legend of Nayuta, The Cruel King and the Great
Hero, Lapis x Labyrinth JP. `regional-scope-data-v001.js?v=10`. The queue file is now `research-queue-us-unverified-528`.
