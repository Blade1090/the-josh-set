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
| Already present | 0 | 0 |
| Rejected | 0 | 0 |
| **Held for curator** | **12** | **12** |

Runtime census: **2,660 → 2,741 INCLUDED** (+81); all census rows 3,037 → 3,118. New stable IDs **3113–3193**. Nothing was excluded, re-included, renumbered or re-curated.

Existing identities linked, not re-added, because they are on the same disc as a new identity: RayStorm 2792 and RayCrisis 2793 (Ray'z Arcade Chronology), Commandos 2 - HD Remaster 2214 (Commandos 2 & 3 HD Remaster Double Pack), Unravel 1385 (Unravel: Yarny Bundle). Exclusions such as Guilty Gear 560, Monster World IV 2213 and the Phoenix Wright trilogy wrapper 906 were not touched.

### Held (not added)
| Identity | Reason |
|---|---|
| FATAL FRAME: Maiden of Black Water | Asian-English disc exists; whether English needs a patch is unresolved under the language rule. |
| Felix the Cat | No PS4 disc found (PS5/Switch only); one-identity port rule also needs curator confirmation. |
| Fuga: Melodies of Steel 1, 2, 3 | No PS4 disc found (PS5/Switch only). "Now shipping" is not receipt evidence. |
| Quake | Standalone LRG PS4 disc not shown shipped. A PAL "Action Pack: Quake + DOOM Slayers Collection" exists and needs its own decision. |
| PowerWash Simulator | Kept on hold as handed off: disc vs code-in-box unresolved per SKU. |
| Silence | Only marketplace evidence (EAN 4250181201918). Confirm before adding. |
| My Girlfriend is a Mermaid!? Refine | Japanese disc exists; English on that disc unconfirmed. |
| Mantis Burn Racing | Japanese disc exists; English supported only by one retailer label. |
| Manifold Garden | Japanese disc exists; English on that disc unconfirmed. |
| World of Warriors | PAL disc exists; launched free-to-play online, so offline playability is unverified. |

## Method
1. **Census check.** Ran Data's `scout-preflight.mjs` read-only against `tools/lib/runtime-census.mjs`: 0 exact title, alias or product matches. A token-overlap review of every title and package name against every census title (INCLUDED and EXCLUDED), alias and product found no same-identity match.
2. **Physical release.** Every package was re-checked on its PriceCharting PS4 / PAL / JP / Asian-English product page, which records game-disc count, model/CUSA, UPC/EAN and release date. This is the same evidence standard as GameStop Batch 06. Each identity's `auditSource` cites the page.
3. **English.** Accepted for NA, PAL and Asian-English releases, or where the handoff cites the exact Japanese SKU listing English. Japanese-only discs without that evidence were held.
4. **Compilations.** One product row maps to every playable identity on the disc; the wrapper is never an identity. Multi-version games (Battle Network 3–6) count once, as Josh resolved.

## Files
| File | Purpose |
|---|---|
| `census-data-handoff-a-v001.js`, `census-data-handoff-b-v001.js` | Guarded `registerCensusMutation('add')` passes (refuse ID collisions, ambiguous titles, and package conflicts). |
| `dossier-overrides-87.js`, `dossier-overrides-88.js` | 70 game-specific dossiers (all pass `tools/dossier-generate.mjs` `validate()`). |
| `price-batch-011-v092.js`, `price-batch-012-v093.js` | 50 fill-only direct CIB prices from the evidence pages. |
| `price-product-inherited-v086.js` | +12 product-level CIB prices (Model A); compilation prices are never copied per game. |
| `cover-pricecharting-retail.js`, `cover-product-inherit.js` | +45 cover mappings (23 standalone, 22 compilation members). |
| `audit-out/hltb-research-decisions.json` → `hltb-v105-research.js` | +43 `ADD_GAMEYE` HLTB decisions (exact PS4 GameEye matches). |
| `audit-out/gameye-hltb-candidates.json` | GameEye HLTB candidates for the 81 new IDs. |
| `index.html`, `sw.js`, `dossier-apply.js` | Wiring and cache bump (`shelfcheck-v224`). |

## Coverage of the 81 new identities
- **Dossiers:** 70 written. 11 left for the dossier factory rather than filled with generic text: Calamity Angels: Special Delivery, Kyurinaga's Revenge, Space Elite Force, Space Elite Force II, BQM: BlockQuest Maker – Complete Edition, Death end re;Quest: Code Z, Paperman: Adventure Delivered, Pilot Sports, Space Moth: Lunar Edition, Star Hunter DX, Treasures of the Aegean.
- **Prices:** 80 resolve in the app (50 direct, 30 product-inherited). We Love Katamari REROLL+ Royal Reverie stays PRICE PENDING because the evidence page has no CIB, and loose is never used as CIB. Side effect: three existing identities that were PRICE PENDING now inherit a real product price: Commandos 2 - HD Remaster ($18.56, Double Pack), RayStorm and RayCrisis ($54.95, Ray'z Arcade Chronology JP). Sonic X Shadow Generations uses the PAL standard retail price ($25.47); the NA PriceCharting row ($130.65) tracks the Limited Run edition.
- **Covers:** 45 accepted after the tool's PS4-front gate **and** manual visual review. 36 remain COVER NEEDED with reason codes in the ledger (`covers.coverNeeded`). 26 failed the automated gate (mostly square Limited Run product renders); 10 passed the gate but were rejected on review (angled shots, case photos, spine mockup).
- **HLTB:** 43 verified via GameEye. 38 have no GameEye PS4 timing and remain NO_VERIFIED_MATCH.
- **GameEye ownership:** no ownership was written. Owners' saved unresolved GameEye rows (e.g. Kyurinaga's Revenge) reconcile automatically per user on next load through `gameeye-reconcile-v001.js`, using the new titles, aliases and product keys.

## Tests (run 2026-12-11)
| Check | Result |
|---|---|
| `census-determinism-test` | PASS 20/20, INCLUDED 2741 |
| `pwa-precache-consistency-test` | PASS (191 URLs) |
| `gameeye-import-test`, `gameeye-sync-test`, `gameeye-reconcile-on-load-test`, `gameeye-wishlist-seed-test` | PASS |
| `wishlist-test`, `wishlist-random-test`, `my-shelf-superlatives-test`, `shelf-roulette-pick-test`, `buy-tool-verdict-test` | PASS |
| `search-initialism-test`, `random-cover-stability-test` | FAIL, **identically on untouched main** (stale guardrail counts; Wishlist-toggle check). Not caused by this change. |
| `dossier-coverage-audit` | 2,730 good / 0 thin / 0 generic / 0 bad summary / 11 missing (the 11 above) |
| `hltb-regression-gate` vs main | 43 newly verified, 0 unexplained regressions (EVE: Valkyrie 445 explained: excluded on main) |
| `cover-regression-gate` vs main | +45 GOOD. 7 existing GOOD covers report `image_fetch_failed`: their unchanged GameEye/Gamereactor URLs now return HTTP 403, so this is external breakage, not this change. The regenerated cover and HLTB QA files were **not** committed, because committing them would hide those 7 covers in the live app. |
| Live app (local static server) | 2,741 INCLUDED; all adds and packages applied; prices, dossiers, HLTB and covers resolve; compilation card "Mass Effect Legendary Edition: adds 3 missing games"; no console errors. |

## Known limitations / follow-ups
- 12 held identities need curator decisions (table above).
- 11 dossiers, 36 covers, 1 price and 38 HLTB timings are open for the new identities.
- 7 existing covers on GameEye/Gamereactor hosts now return 403 and should be re-sourced separately.
- Product cards for new compilations show the member covers, but there is no product-level cover yet.

## Rollback
Revert the commit(s) on this branch. The new IDs (3113–3193) are only referenced by the files above. Browser state for users who marked a new identity owned keeps those IDs after a rollback (not tested; check with a copy of a backup first). Do not reuse IDs 3113–3193 for other games.
