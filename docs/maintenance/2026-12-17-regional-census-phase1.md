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
| **North American release evidence (US verified or NA listing)** | **2,324** |
| ↳ US release specifically verified | 1,435 |
| ↳ North American listing only (US not separately verified) | 889 |
| **Confirmed international physical release** (EU/JP/Asia) | **1,808** |
| North American and international | 1,239 |
| North American only (international unknown) | 1,085 |
| International only, **US unverified (not "import-only")**: research queue | 569 |
| No regional evidence yet: research queue | 15 |

By region confirmed: US 1,435 · NA 2,227 · EU/PAL 1,606 · JP 321 · Asia (English) 96 · Canada 0 · Other 0. These figures include the verified research intake below. Before the intake they were 2,308 / 1,424 / 884 / 1,795 / 559 / 41.

International-only (559) by market: PAL 417 · JP 76 · Asian English 28 · JP+Asia 23 · PAL+JP 10 · PAL+Asia 3 · PAL+JP+Asia 2. English: Asian English 56 (yes), PAL 427 (likely; PAL can be single-language), JP 76 (unknown, verify per game).

Canada is 0 because no existing source separates Canadian SKUs. Neither Canada nor the US is inferred from a North American listing; records with only an NA listing carry a note saying so.

## Research queues (for external research)

- `regional/research-queue-unresolved-015.{csv,json}`: the 15 identities still without regional evidence after the verified intake.
- `regional/research-queue-us-unverified-569.{csv,json}`: identities confirmed internationally with no US or NA evidence. This is the original 559 plus 10 that the intake confirmed outside North America only (Infinite: Beyond the Mind, Katana Kami, Skautfold, Beyond the Ice Palace 2, Arcade Spirits: The New Challengers, Deiland, Ankora (via package), GRIME, Nobunaga's Ambition: Awakening, Ib).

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
