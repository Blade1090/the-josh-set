# Curator review queue: every open decision in one place (consolidated 2026-12-21)

This replaces the scattered lists:
- weekend `DECISIONS.md` (D-001 to D-014);
- the CLAUDE.md known-state notes;
- the v251 report questions;
- the regional/English research report.

Nothing here has been applied. Census membership, ownership data and production stay as they are until you answer.

Each item gives a recommendation and what a "yes" would do. The ID keeps the original reference where there was one.

## A. Census membership and eligibility: these change what counts

| # | Item | Evidence | Recommendation | On yes |
|---|---|---|---|---|
| A1 (D-007) | **Budget Cuts (210)**: PSVR-required? | GameStop "Budget Cuts PSVR". PriceCharting sold listings say "VR Required" / "[PSVR Required]". | Exclude as PSVR_REQUIRED. | Curation pass, INCLUDED → EXCLUDED |
| A2 (new) | **Downward Spiral: Horus Station (2459)**: PSVR-required? | MediaMarkt DE title for EAN 5060522092216 reads "PS4 VR only" (page bot-blocked, so not re-read) | Verify with a second source, then exclude if confirmed | Same as A1 |
| A3 (new) | **Agatha Christie: Murder on the Orient Express – Deluxe (1563)**: does a physical PS4 edition exist? | Microids' page reportedly says boxed on Switch/PS5 only and PS4 digital only | Re-check the Microids page and a PS4 EAN before deciding; exclude if PS4 was digital only | INCLUDED → EXCLUDED (digital only) |
| A4 (D-002) | **YIIK (1793)**: Limited Run PS4 disc still "In Production" | LRG page, 2026-12-18 | Keep INCLUDED and unresolved | None |
| A5 (D-004) | **Sonic Mania (1107)**: is there a base-game disc? | The Collector's Edition used a code | Satisfy through the Sonic Mania Plus disc | Mapping only |
| A6 (CLAUDE.md) | **Prototype (1697)**: is the only physical PS4 path the Biohazard Bundle? | Noted in CLAUDE.md | Confirm the bundle disc counts (compilation rule) | Mapping only |
| A7 (CLAUDE.md) | **After The Fall / Project LUX**: appear PSVR-required | Noted in CLAUDE.md. Neither appears in the INCLUDED regional layer, so they may already be excluded or not yet in the census. | Confirm both stay out | None if already out |
| A8 (D-003) | **Duplicate merges M1–M4** | `duplicate-audit-D01.md` | Merge M1 and M2; merge M3 keeping 1956; check M4's disc first | Curation pass; nothing deleted |
| A9 (pass 2) | **Super Stardust Ultra (3204)**: the physical product is "Super Stardust Ultra (VR)", and the page says PSVR is needed "for VR" | Probably VR-optional: confirm, keep INCLUDED | None if optional |
| A10 (pass 2) | **No physical PS4 edition found:** Big Pharma (161), Gori (1508), BROK (1849), Worlds of Magic (1789), Crash Dummy (1594) in Europe; Aokana (1567), Manifold Garden (3196), Death Come True (3118), Transference (1770) in Japan | Check each identity's existing physical evidence before any change (not found is not proof) | Possible EXCLUDED review |

## B. Edition identity and mapping: which product satisfies which identity

| # | Item | Recommendation |
|---|---|---|
| B1 (D-005) | **Wonder Boy Collection (1445)** is mapped to the different 2023 Anniversary Collection (2255) | Remap to its own 2021 disc after verification |
| B2 | **Neversong (2330) / Pinstripe JP**: the only Japanese physical release is the two-game disc PLJM-16674 | Treat Japan as compilation-only for both |
| B3 | **Everyone Spelunker (JP)**: the research assumed 元祖みんなでスペランカー; みんなでスペランカーZ had no physical release found | Confirm which game the identity means |
| B4 | **Quintessential Quintuplets (JP)**: mapped to 五等分の花嫁∬ ～夏の思い出も五等分～ | Confirm the mapping |
| B5 | **Buried Stars**: physical PS4 editions were announced for Korea only; no Japanese package was found | Leave JP unconfirmed and record Korea under OTHER after one more source |
| B6 | **River City Girls 2 (ASIA)**: the physical product may be the RCG 1+2 bundle | Re-check the PriceCharting page product before keeping ASIA standalone |
| B7 | **Collection-only regions (14 queue rows)**: S.T.A.L.K.E.R. ×3, Ninja Gaiden ×3, Ace Attorney ×5, RayStorm/RayCrisis/RayForce. Shenmue I/II in Japan likewise exist only on the I&II disc. | Keep the region confirmed through the compilation and label it "in collection" (already how bundle-only regions display) |
| B8 (pass 2) | **Different product names:** Project DIVA Future Tone (1633) → JP package is "Future Tone DX" (PLJM-16007). Quintuplets (2696): confirm PLJM-17023 is the census game. Super Kickers League → "Ultimate", TramSim → "Tram Sim Deluxe" | Confirm each mapping |
| B9 (pass 2) | **Mafia II Definitive (737):** no standalone PS4 disc found. Mafia Trilogy may ship Mafia II as a code | Check the Trilogy disc contents (CLAUDE.md: codes don't satisfy an identity) |

## C. Evidence and research ledger

| # | Item | Recommendation |
|---|---|---|
| C1 (D-010) | **Oniken (874)** and **Hammerwatch (2256)**: NA rows look misfiled (Asian or EU products) | Re-verify both PriceCharting pages; retire the rows if confirmed. North America scope may drop by up to 2. |
| C2 (D-012) | Deferred regional leads: PlateUp US, Adam Wolfe US, EDF 6 US | Each needs one more loadable source |
| C3 (D-009) | Trouble on Blobolonia (3280): ledger row cites the 2009 game | Remove in the next ledger pass |
| C4 (D-014) | 47 Play-Asia-only English leads for Japanese editions | (a) Allow a browser re-check. Partly superseded: this campaign confirms Japanese English from jimport.ch / publisher pages wherever it can. |
| C5 (new) | **Six English leads on bot-blocked pages**: Adam Wolfe, Bounty Battle, Youtubers Life OMG, Autobahn Police Simulator 2, Doraemon Story of Seasons (MediaMarkt 403), Bunny Must Die! (Strictly Limited 429) | Keep as leads; retry or find a second source |
| C6 (new) | **Incomplete language lists**: Chaos on Deponia, Atelier Yumia, Do Not Open, Unbound: Worlds Apart list only the shop's local language | Keep English unknown (not "no") |
| C7 (new) | **English text only**: Asterix & Obelix: Slap Them All! 2 (French voice) and Oninaki (Japanese voice) | Count as English (subtitles), with the basis noting text only |
| C8 (pass 2) | **Possible North American releases:** Matterfall (1668) and the Journey Collector's Edition (645) carry Sony 0711719 (US) barcodes on European listings | Research NA for both before relying on "NA unverified" |
| C9 (pass 2) | **English through a compilation only:** Klonoa ×2 (Phantasy Reverie), Exit the Gungeon (Enter/Exit), Shadows of New York (Coteries + Shadows), Journey Down 1–3 (Trilogy), Anima (Arcane Edition), S.T.A.L.K.E.R. ×3 (JP trilogy PLJM-17362, whose page does not list its contents), Neversong (JP 2-pack) | Accept, since the compilation rule already lets these discs satisfy the identity |
| C10 (pass 2) | **Mantis Burn Racing (3197) JP/Asia:** one article says English text, but cites a blog saying the retail disc lacks it | Keep unknown |

## D. Policy

| # | Item | Recommendation |
|---|---|---|
| D1 (D-011) | What counts as a retail alternative: LRG-distributed open retail, Tesura standard editions (plus Zapling Bygone, Stonefly, Colossus Down), compilations, retailer exclusives | Yes to LRG open retail and Tesura standard. Compilations count for their member games. Retailer exclusives count. |
| D2 (D-001) | Strict US-verified collection scope | Not yet; show it as a statistic |
| D3 (D-013) | Public collector data licence and venue | CC BY 4.0 as a GitHub release asset after a spot check |

## E. Dossiers and housekeeping

| # | Item | Recommendation |
|---|---|---|
| E1 (CLAUDE.md) | Pressure Overdrive (1695) and R-Type Dimensions EX (1698) test dossiers contain factual errors | Do not promote; rewrite in the next dossier batch |
| E2 (D-008) | Catlateral Damage: Remeowstered (2787) shows the original game's dossier | Write a specific dossier in the next batch |
| E3 (D-006) | `curation-josh-set-pass-v007.js` is an unloaded staging copy | Keep as a record |

## F. Integration approvals

| # | Item | Recommendation |
|---|---|---|
| F1 | **Apply the verified English findings.** 280 English findings (275 games gain English; 240 Europe, 35 Japan) plus 43 corroborations passed the independent second check. They are prepared and tested on branch `integration/english-2026-12-21` (see `research/regional-english-2026-12-21/INTEGRATION.md`). The branch also fixes a builder gap that would have confirmed 6 regions from audit files. This changes English labels and the Discover "English confirmed" filter only, not membership or region status. | Approve, then merge with the next release |
| F2 | Release order: the dev branch `dev/collector-features-2026-12-20` must merge main (v251) before its own release | Do it at the start of the next release prep |
