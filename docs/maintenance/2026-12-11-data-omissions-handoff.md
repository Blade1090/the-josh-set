# Maintenance record: Data physical-omissions handoff (2026-12-11)

**Change:** add verified missing playable PS4 identities and their physical packages from Data's first research handoff.
**Base:** `origin/main` d02acf8 (Data's stated census commit). **Branch:** `census/data-omissions-2026-12-11`.
**Decision ledger (authoritative, per identity):** [`audit-out/data-handoff-2026-12-11-ledger.json`](../../audit-out/data-handoff-2026-12-11-ledger.json)

## Why
Data proposed 93 playable identities across 75 physical packages that the census did not contain. ChatGPT audited the export and corroborated 37. This change independently re-checks every candidate and adds only those with a confirmed physical PS4 disc and English-language eligibility.

## Result

| | Playable identities | Physical packages |
|---|---:|---:|
| Proposed by Data | 93 | 75 |
| **Added — Batch A** (handoff "corroborated") | **36** | **19** |
| **Added — Batch B** (handoff partial/pending, independently verified) | **45** | **44** |
| **Added — Batch C** (first-pass holds, approved on re-review) | **9** | **9** |
| Already present | 0 | 0 |
| Rejected | 0 | 0 |
| **Held for curator** | **3** | **3** |
| **Total added** | **90** | **72** |

Runtime census: **2,660 → 2,750 INCLUDED** (+90); all census rows 3,037 → 3,127. New stable IDs **3113–3202** (3194–3202 are Batch C). Nothing was excluded, re-included, renumbered or re-curated.

Existing identities linked, not re-added, because they are on the same disc as a new identity: RayStorm 2792 and RayCrisis 2793 (Ray'z Arcade Chronology), Commandos 2 - HD Remaster 2214 (Commandos 2 & 3 HD Remaster Double Pack), Unravel 1385 (Unravel: Yarny Bundle). Exclusions such as Guilty Gear 560, Monster World IV 2213 and the Phoenix Wright trilogy wrapper 906 were not touched.

### Re-review of the 12 first-pass holds (Batch C)
The first pass held 12 identities because no PS4 product page was opened for them, or English was unconfirmed. At curator request they were re-checked against **Data's original evidence URLs** rather than PriceCharting alone. Two first-pass reasons were wrong: Felix the Cat does have a PS4 disc (LRG #526), and Silence's EAN is 4260252080519, not the marketplace EAN cited.

| Identity | ID | Decision | Deciding evidence |
|---|---:|---|---|
| FATAL FRAME: Maiden of Black Water | 3194 | **Added** | Redump 97290 (verified): Asian PS4 disc PLAS-11044, dump languages En/Zh, English voices. English is on the disc; a patch would not make it download-code-only. |
| Felix the Cat | 3195 | **Added** | DoesItPlay PS4 Pro test of the LRG #526 disc: offline yes, no download; NES, Famicom and Game Boy versions on disc, counted as one identity. |
| Manifold Garden | 3196 | **Added** | Redump 123944 (verified) PLJM-16835; Play-Asia lists English for this Japanese SKU. |
| Mantis Burn Racing | 3197 | **Added** | Redump 112672: Japanese disc PLJM-16321, dump languages include En. |
| My Girlfriend is a Mermaid!? Refine | 3198 | **Added** | Redump 131103 PLJM-16915; Play-Asia: the physical release offers English. |
| PowerWash Simulator | 3199 | **Added** | Redump 135072: EU disc CUSA-29984, EAN 5021290096370, 4.1 GB game image on the disc. |
| Quake | 3200 | **Added** | Redump 106550 (verified): LRG #419 disc CUSA-24593 (MRLR-0419-DSC), UPC 819976027160. |
| Silence | 3201 | **Added** | Redump 132120: EU disc CUSA-03174, EAN 4260252080519, 5.6 GB game image. |
| World of Warriors | 3202 | **Added** | Redump 76149: EU disc CUSA-04098; PS Store lists 1–4 player local co-op and 2v2, online optional. |
| Fuga: Melodies of Steel 1, 2, 3 | — | **Still held** | Limited Run shows a page-level "Now Shipping" banner (PS4 sold out), but no independent fulfillment record (Redump, DoesItPlay, PriceCharting PS4 listing, retailer or owner photo) was found. |

Not mapped: PriceCharting lists PAL "Action Pack: Quake + DOOM Slayers Collection" and "Action Pack: Quake + Quake II + Doom". What each disc actually contains (game on disc vs code) is unverified, so no product rows were added; Quake counts only through the LRG disc.

## Method
1. **Census check.** Ran Data's `scout-preflight.mjs` read-only against `tools/lib/runtime-census.mjs`: 0 exact title, alias or product matches. A token-overlap review of every title and package name against every census title (INCLUDED and EXCLUDED), alias and product found no same-identity match.
2. **Physical release.** Every package was re-checked on its PriceCharting PS4 / PAL / JP / Asian-English product page, which records game-disc count, model/CUSA, UPC/EAN and release date. This is the same evidence standard as GameStop Batch 06. Each identity's `auditSource` cites the page.
3. **English.** Accepted for NA, PAL and Asian-English releases, or where the handoff cites the exact Japanese SKU listing English. Japanese-only discs without that evidence were held.
4. **Compilations.** One product row maps to every playable identity on the disc; the wrapper is never an identity. Multi-version games (Battle Network 3–6) count once, as Josh resolved.

## Files
| File | Purpose |
|---|---|
| `census-data-handoff-a-v001.js`, `census-data-handoff-b-v001.js`, `census-data-handoff-c-v001.js` | Guarded `registerCensusMutation('add')` passes (refuse ID collisions, ambiguous titles, and package conflicts). |
| `dossier-overrides-87.js`, `dossier-overrides-88.js`, `dossier-overrides-89.js` | 79 game-specific dossiers (all pass `tools/dossier-generate.mjs` `validate()`). |
| `price-batch-011-v092.js`, `price-batch-012-v093.js`, `price-batch-013-v094.js` | 59 fill-only direct CIB prices from the evidence pages. |
| `price-product-inherited-v086.js` | +12 product-level CIB prices (Model A); compilation prices are never copied per game. |
| `cover-pricecharting-retail.js`, `cover-product-inherit.js` | +49 cover mappings (27 standalone, 22 compilation members). |
| `audit-out/hltb-research-decisions.json` → `hltb-v105-research.js` | +49 `ADD_GAMEYE` HLTB decisions (exact PS4 GameEye matches). |
| `audit-out/gameye-hltb-candidates.json` | GameEye HLTB candidates for the 90 new IDs. |
| `index.html`, `sw.js`, `dossier-apply.js` | Wiring and cache bump (`shelfcheck-v225`). |

## Coverage of the 90 new identities
- **Dossiers:** 79 written (all 9 Batch C identities have one). 11 left for the dossier factory rather than filled with generic text: Calamity Angels: Special Delivery, Kyurinaga's Revenge, Space Elite Force, Space Elite Force II, BQM: BlockQuest Maker – Complete Edition, Death end re;Quest: Code Z, Paperman: Adventure Delivered, Pilot Sports, Space Moth: Lunar Edition, Star Hunter DX, Treasures of the Aegean.
- **Prices:** 89 resolve in the app (59 direct, 30 product-inherited). We Love Katamari REROLL+ Royal Reverie stays PRICE PENDING because the evidence page has no CIB, and loose is never used as CIB. Side effect: three existing identities that were PRICE PENDING now inherit a real product price: Commandos 2 - HD Remaster ($18.56, Double Pack), RayStorm and RayCrisis ($54.95, Ray'z Arcade Chronology JP). Sonic X Shadow Generations uses the PAL standard retail price ($25.47); the NA PriceCharting row ($130.65) tracks the Limited Run edition.
- **Covers:** 49 accepted (4 from Batch C: Fatal Frame, Mermaid Refine, PowerWash Simulator, Silence) after the tool's PS4-front gate **and** manual visual review. 41 remain COVER NEEDED with reason codes in the ledger (`covers.coverNeeded`). 31 failed the automated gate (mostly square Limited Run product renders; Batch C: Felix the Cat, Manifold Garden, Mantis Burn Racing, Quake, World of Warriors); 10 passed the gate but were rejected on review (angled shots, case photos, spine mockup).
- **HLTB:** 49 verified via GameEye. 41 have no GameEye PS4 timing and remain NO_VERIFIED_MATCH.
- **GameEye ownership:** no ownership was written. Owners' saved unresolved GameEye rows (e.g. Kyurinaga's Revenge) reconcile automatically per user on next load through `gameeye-reconcile-v001.js`, using the new titles, aliases and product keys.

## Tests (re-run 2026-12-11 after Batch C)
| Check | Result |
|---|---|
| `census-determinism-test` | PASS, INCLUDED 2750 |
| `pwa-precache-consistency-test` | PASS |
| `gameeye-import-test`, `gameeye-sync-test`, `gameeye-reconcile-on-load-test`, `gameeye-wishlist-seed-test` | PASS |
| `wishlist-test`, `wishlist-random-test`, `my-shelf-superlatives-test`, `shelf-roulette-pick-test`, `buy-tool-verdict-test` | PASS |
| `search-initialism-test`, `random-cover-stability-test` | FAIL, **identically on untouched main**. Root causes below; not caused by this change and not fixed in this PR. |
| `dossier-coverage-audit` | 2,739 good / 11 missing (the 11 above); reconciliation 2739 + 11 = 2750 |
| `hltb-regression-gate` vs main | 49 newly verified, 0 unexplained regressions (EVE: Valkyrie 445 explained: excluded on main) |
| `cover-regression-gate` vs main (first pass) | +45 GOOD. 7 existing GOOD covers report `image_fetch_failed`: their unchanged GameEye/Gamereactor URLs now return HTTP 403 (external breakage). Regenerated cover and HLTB QA files were **not** committed, because committing them would hide those 7 covers in the live app. Batch C's 4 covers passed the same image gate plus manual review. |
| Live app (local static server) | 2,750 INCLUDED; all 9 Batch C adds applied with dossier and price; covers and HLTB as listed; no console errors. |

### Pre-existing test failures (investigated separately)
- **`search-initialism-test`:** the test hard-codes its own census-mutator list (25 scripts; the app now runs 45) and asserts absolute match counts captured in September ("the" 438, "a" 1952, "of" 305, "and" 161). Its replayed census is therefore stale (denominator 2459), and the counts drift whenever census data changes; search behavior is not what changed. Fix: load mutators through `tools/lib/runtime-census.mjs` `censusMutators()` like the other tests, and make the guardrail compare the fixed matcher against a reference matcher on the same census instead of fixed numbers.
- **`random-cover-stability-test`:** its fake `#detail` host turns every `innerHTML` write into a single empty `<h2>`. Since commit c86b462 (2026-11-30), `renderWishlistToggle` only inserts the toggle when the heading text equals the game title and a `.badge` anchor exists, so the toggle is never inserted in the fake DOM. Patching the fake to copy the `<h2>` text and synthesize the badge (tried locally, not committed) makes the test pass for all 2,521 NEEDED identities. The live app renders the toggle (confirmed in the browser).

## Known limitations / follow-ups
- 3 held identities (Fuga 1–3) need independent fulfillment evidence.
- 11 dossiers, 41 covers, 1 price and 41 HLTB timings are open for the new identities.
- 7 existing covers on GameEye/Gamereactor hosts now return 403 and should be re-sourced separately.
- The two pre-existing test failures need their own test-only fixes (root causes above).
- Product cards for new compilations show the member covers, but there is no product-level cover yet.

## Follow-up after #143 (2026-12-11)
Base: `1eb7447` (this branch with main's test-harness repairs from #143 merged). Previously verified identities, prices, covers and dossiers were left unchanged. Only the open items below were worked.

**Dossiers: 11 of 11 done.** `dossier-overrides-90.js` covers every identity listed under *Coverage* above. The dossier factory (`tools/dossier-generate.mjs`) needs an OpenAI key that was not available, so each title was researched individually and written by hand. Every row passes that tool's `validate()`, and every `t` equals the exact census title. `dossier-coverage-audit`: **2,750 good / 0 missing**.

**Covers: 17 of the 41 new identities recovered.** Engine: `tools/launchbox-cover-recovery.py` (exact title match, PS4 Box - Front only), run against a scratch target list so the existing LaunchBox map was not regenerated. All 17 were manually reviewed as flat PS4 retail fronts: Guilty Gear -Strive-, Kyurinaga's Revenge, Song of Horror, Bus Driver Simulator, Damascus Gear: Operation Tokyo HD Edition, Dead or School, Doraemon Story of Seasons, Monster Jam Steel Titans, Super Robot Wars T, The King of Fighters 2002 Unlimited Match, Treasures of the Aegean, Unravel Two, Windjammers 2, Wonder Boy: Asha in Monster World, Mantis Burn Racing, Quake, World of Warriors. These entries were added to `cover-launchbox-retail.js` and `audit-out/launchbox-cover-recovery.json`. The ledger moves them from `covers.coverNeeded` to `covers.recoveredFollowUp20261211`.

**24 still COVER NEEDED.** LaunchBox has the game but no PS4 box front: Chaos on Deponia; Dragon Fantasy: The Volumes of Westeria; Graven; Might & Magic: Clash of Heroes – Definitive Edition; Monochrome Mobius; Shadow Man Remastered; Sonic Racing: CrossWorlds; Super Robot Wars V; Super Robot Wars X; The Legend of Tianding; TSUKIHIME; We Love Katamari REROLL+ Royal Reverie; Felix the Cat. No LaunchBox match: Rocket Knight Adventures, Sparkster, Sparkster: Rocket Knight Adventures 2, Space Elite Force, Space Elite Force II, Far Cry 3: Blood Dragon: Classic Edition, Gunvolt Chronicles: Luminous Avenger iX 2, PONG Quest, Space Moth: Lunar Edition, Star Hunter DX, Manifold Garden. Their earlier PriceCharting reason codes still apply.

**7 broken existing covers: 4 fixed, 3 open.** Root cause: the 6 GameEye URLs in the pinned `cover-gameye-retail.js` and the Gamereactor URL for Black Desert return HTTP 403. A full check of all 979 GameEye URLs found 15 returning 403. Only these 6 were the cover actually shown, because a higher-priority source covers the other 9.

| ID | Identity | Was | Now |
|---:|---|---|---|
| 306 | Darkest Dungeon | GameEye 403 | LaunchBox NA front (Ancestral Edition) |
| 478 | Final Fantasy Type-0 HD | GameEye 403 | LaunchBox NA front (Day One Edition) |
| 786 | Mirror's Edge Catalyst | GameEye 403 | LaunchBox NA front |
| 467 | Fast & Furious Crossroads | GameEye 403 | PriceCharting NA front (`tools/pricecharting-cover-recovery.py` gate + manual review) |
| 1536 | DioField Chronicle | GameEye 403 | **Open**: LaunchBox has no PS4 front; no exact PriceCharting match |
| 470 | Fatal Fury: Battle Archives Volume 2 | GameEye 403 | **Open**: the PriceCharting image failed the retail-front gate |
| 168 | Black Desert | Gamereactor 403 | **Open**: no LaunchBox or PriceCharting match |

Title-keyed LaunchBox/PriceCharting covers take priority over the GameEye ID map in `cover-art-v080.js`, so no change to the pinned GameEye file was needed. The three open covers still render as COVER NEEDED: the image's `onerror` handler swaps in the placeholder.

**Wiring:** `index.html`, `dossier-apply.js` (`?v=129`), `sw.js` (`shelfcheck-v226`), and `maint-menu-v001.js` (`?v=3`), which now loads `cover-launchbox-retail.js?v=2` and `cover-pricecharting-retail.js?v=2`. Regenerated cover and HLTB QA files are still not committed.

**Tests on the combined branch:** all 14 `tools/*-test.mjs` **PASS**, including `search-initialism-test` and `random-cover-stability-test` after #143. `census-determinism-test` reports INCLUDED 2750. Note: `gameeye-wishlist-seed`, `my-shelf-superlatives`, `shelf-roulette-pick`, `wishlist-random` and `wishlist` still replay their own older census (2,459 INCLUDED). They pass, but they do not exercise the 90 new identities.

**Still open:** 24 new-identity covers; 3 existing covers (DioField Chronicle, Fatal Fury BA2, Black Desert); 1 price (We Love Katamari REROLL+ Royal Reverie); 41 HLTB timings; Fuga 1–3 held. 9 more GameEye URLs return 403 but are hidden behind higher-priority covers: no visible effect today.

## Pre-deployment verification (2026-12-11)
**Test harnesses (separate test-only branch `claude/dynamic-census-test-harnesses`, 1dd1c6a, based on main 48dbe0d).** Nine tests hard-coded census-mutator lists of 22–25 scripts, while the app runs 42 on main and 45 on this branch. They therefore replayed a stale census of 2,414–2,459 INCLUDED. These were the five noted above plus `gameeye-import`, `gameeye-reconcile-on-load`, `gameeye-sync` and `buy-tool-verdict`. All nine now use `censusMutators(REPO)`, as #143 did. Their assertions are unchanged, because their census checks compare before and after, not absolute counts. No test still hard-codes a mutator list. Results: all 14 PASS on main (INCLUDED 2,660). All 14 also PASS on a local, unpushed merge of that branch into this one (INCLUDED 2,750 in every census-replaying test).

**Browser test of the integration build** (local static server, service-worker cache `shelfcheck-v226`):

| Area | Result |
|---|---|
| Load | 2,750 INCLUDED; dossier audit 2,750 good / 0 missing; batch 90 applied (11); no JS errors |
| Search | "Treasures of the Aegean", "code z" and "space elite force" (product card plus both identities) found; "GI" still finds G.I. Joe; a nonsense query shows NOT FOUND IN SHELFCHECK |
| Compilation counts-as | Space Elite Force 2 in 1 → 3144, 3145; Star Hunter DX & Space Moth → 3180, 3181; Rocket Knight Adventures: Re-Sparked → 3139, 3146, 3147 |
| Ownership reconciliation | Synthetic GameEye CSV with 5 PS4 packages, including the alias "BlockQuest Maker" and the Kyurinaga Limited Edition package name → 9 identities OWNED. The saved browser state was backed up and restored afterwards. |
| Dossier rendering | New identities 3188, 3157, 3116 and 3195 render dossier, cover or COVER NEEDED placeholder, and wishlist toggle. Replaced covers for 306 and 467 load. 1536 shows the COVER NEEDED placeholder. |
| Wishlist | Toggle on and off for 3188 works; no residue |
| Randomizer | 200 draws: all INCLUDED and NEEDED, no repeats. ANOTHER RANDOM GAME, wishlist toggle and cover shell present. The RANDOM GAME button appears on the NEEDED tab, as designed. |

**Alternative cover sources for the 27 still open (24 new + 3 existing):** no new cover was accepted. LaunchBox and PriceCharting were not searched again, and nothing paid was used.
- *Wikipedia page images:* rate-limited (HTTP 429) after about 10 requests. Its infobox art is mostly original-platform key art (for example the Genesis Rocket Knight Adventures cover), which fails the standard's PS4-front rule (`wrong_platform` / `key_art_only`). Not suitable as a source.
- *GameFAQs box scans:* automated requests return HTTP 403, including the image the app already uses for Persona 5 Strikers. The cover gate already treats this host as intermittently blocked, so new GameFAQs covers could not be verified automatically. None were added.
- *IGDB* (`tools/fetch-covers.mjs`) needs `IGDB_CLIENT_ID` and `IGDB_CLIENT_SECRET`, which are not set here. It is free to run once credentials are provided. The synthetic-cover tier (`tools/synthetic-cover-build.py`) also builds on IGDB key art.
- *Curator option, no new search needed:* `docs/COVER_ART_STANDARD.md` allows FALLBACK art, meaning a clear product shot or mockup of the correct PS4 product, "temporarily" while a clean front is found. Square Limited Run product renders already found for several of the 24 (for example Rocket Knight Adventures: Re-Sparked and Felix the Cat) may qualify. Angled shots and case photos (for example Guilty Gear's earlier rejected image) remain REVIEW, so they stay hidden. This needs Josh's per-title decision and was not applied.

**Prices and HLTB:** unchanged. We Love Katamari REROLL+ Royal Reverie stays PRICE PENDING, and the 41 identities without a verified GameEye timing stay NO_VERIFIED_MATCH. No values were estimated.

**Deployment readiness:** census, dossiers, prices and wiring are complete and verified, and open covers fall back cleanly to COVER NEEDED. Remaining before merge: merge the test-harness PR (or accept PR #142 without it, since all 14 tests pass either way), and Josh's FALLBACK-cover decision (optional). Fuga 1–3 stay held. PR #142 is not merged.

## Rollback
Revert the commit(s) on this branch. The new IDs (3113–3202) are only referenced by the files above. Browser state for users who marked a new identity owned keeps those IDs after a rollback (not tested; check with a copy of a backup first). Do not reuse IDs 3113–3202 for other games.
