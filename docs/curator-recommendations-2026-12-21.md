# Curator recommendations: open decisions, investigated (2026-12-21)

This answers the open items in [`curator-review-queue.md`](curator-review-queue.md); the labels below are that queue's. Nothing has been applied. No exclusion, merge, remap or row retirement happens without Josh's approval.

**How this was checked.** Two investigation passes wrote their findings to `research/regional-english-2026-12-21/curator/{eligibility,mapping}-findings.json`. Each quote was then fetched again from its live page with `tools/research-quote-verify.mjs`, and the results are in `curator/*-verified.json`. "Quotes live" counts the quotes that were on the page at re-check. Where a recommendation rests on a page that could not be re-read, it says so. Data Scout's `regional-verification.md` (handoff 038–062) was reconciled against every item. Where Data and the investigation disagree, both are shown and the stronger source decides.

## A. Eligibility (census membership)

| Queue | Identity | Finding | Evidence (quotes live) | Recommendation |
|---|---|---|---|---|
| A1 | **Budget Cuts (210)** | The PS4 version needs PS VR, PS Camera and PS Move | PS Store en-GB concept 235100: "PS VR headset required"; "PlayStation VR and PlayStation Camera are required to play the PS4 version" (2/2) | **Exclude: PSVR-required.** High confidence. |
| A2 | **Downward Spiral: Horus Station (2459)** | VR is optional | PS Store "PS VR headset enabled", "Playable in Flat or VR mode" (3/3). Data agrees (EAN 5060522092216, CUSA-11570). The MediaMarkt "VR only" title was the retailer's error | **Keep.** High. |
| A3 | **Agatha Christie: Murder on the Orient Express – Deluxe (1563)** | A PAL PS4 Deluxe disc exists. Data adds the DoesItPlay disc entry CUSA-32938 and EAN 3701529509094 | Retailer listings plus DoesItPlay "Download required: Yes" (a day-one patch, not a code) (3/3) | **Keep.** Medium-high. |
| A4 | **YIIK (1793)** | The LRG PS4 standard edition is still pre-production, with no ship date | LRG page (1/2) | **Keep INCLUDED, unresolved.** Re-check when LRG ships. |
| A5 | **Sonic Mania (1107)** | A separate NA disc titled "Sonic Mania" exists: UPC 010086632453, Best Buy SKU 6235600. It is distinct from the Sonic Mania Plus UPCs 010086632286/…293 | PriceCharting and retailer pages (3/3). Unclear: whether that disc carries Plus content | **Keep.** Map to the 010086632453 disc. The Plus disc stays an alternative. Medium. |
| A6 | **Prototype (1697)** | The only physical path is the GameStop Prototype Biohazard Bundle, UPC 047875880290. Disc-only sales are titled "Prototype 1 & 2" and none mention a code | PriceCharting sold listings (2/2) | **Keep, satisfied by the Biohazard Bundle disc** (compilation rule). Medium. A photo of the disc menu would settle it. |
| A7 | **After the Fall / Project LUX** | Both are PSVR-required on PS4 | PS Store and LRG #253 (2/4, 3/3) | **No action.** Neither is in the census. Keep them out. CLAUDE.md's note can say "confirmed PSVR-required, not in census". |
| A9 | **Super Stardust Ultra (3204)** | **Conflict, resolved.** The investigation said "exclude, medium" because the store entry for Super Stardust Ultra VR says VR is required. Data's source is a disc test: DoesItPlay (PS4 Pro, PEGI Standard) says the disc carries Super Stardust Ultra plus the VR add-on, and "Entire base game can be played with or without VR. Invasion Zone mode can only be played in VR." | Re-read live 2026-12-21 | **Keep: PSVR-optional.** A disc test beats a store-page label. Note that Invasion Zone is VR-only. |
| A10 | **No physical edition found (pass 2)** | Physical editions were found for Big Pharma (PAL Special Edition, EAN 8437020062084), Gori (Wired Productions PS4 disc), BROK (Red Art Games), Worlds of Magic (Maximum Games), Crash Dummy (Funbox, EAN 5055377603366), Manifold Garden (JP PLAYISM disc), Death Come True (JP Izanagi; Data: PLJM-16747, JAN 4573553530011) and Transference (JP Ubisoft PLJS-36083) | 1–2 quotes live each | **Keep all.** These are research-ledger gaps, not eligibility problems. |
| A10 | **Aokana – Four Rhythms Across the Blue (1567)** | The only PS4 disc is the Japanese *Ao no Kanata no Four Rhythm HD Edition*. PQube's English PS4 release was digital-only | (1/2) | **Keep, Japan-only physical.** English on the JP disc is unknown. |
| new | **Last Labyrinth (1651)** | Pass 3 flagged it as possibly VR-only. The official page and DoesItPlay did not settle it | none yet | **Open: verify the PSVR requirement** before any decision. |

## A8 and B. Duplicates and edition mapping

| Queue | Item | Finding | Recommendation |
|---|---|---|---|
| A8 M1 | Gal Gunvolt Burst (514) / Mighty Gunvolt Burst (1670) | The same game. On PS4 it shipped only as LRG #360 *Gal\*Gunvolt Burst*. The Mighty Gunvolt Burst physical is a Switch cartridge (1/2) | **Merge, keep 514.** High. |
| A8 M2 | Earthlock: Festival of Magic (430) / Earthlock (1610) | Earthlock is the free revised build. The only PS4 disc carries the Festival of Magic title (2/2) | **Merge, keep 430.** High. |
| A8 M3 | Maldita Castilla EX (1665) / Cursed Castilla EX (1956) | One PS4 physical edition: the eastasiasoft Cursed Castilla EX Limited Edition (2/2) | **Merge, keep 1956.** High. |
| A8 M4 | The Swords of Ditto (1761) / Mormo's Curse (1299) | Mormo's Curse was a free update. The only PS4 disc (SRG/LRG 2020–21) shipped after it, and PriceCharting files that disc as Mormo's Curse (2/3) | **Merge, keep 1299.** Medium. |
| B1 | Wonder Boy Collection (1445) | ININ shipped its own disc in **2022**, not 2021: NA UPC 850010758510, PAL EAN 4260650743757. The Anniversary Collection is a separate product (2/3) | **Retire the row citing the Anniversary Collection. Remap 1445 to its own disc.** High. |
| B3 | Everyone Spelunker (2378) | PLJM16821 = 元祖みんなでスペランカー (2021). The Z version was a free-to-play download (3/3) | **Keep the mapping.** |
| B4/B8 | Quintuplets (2696) | PLJM-17023 = *Five Memories Spent With You* (MAGES., JAN 4562412131070) (1/2) | **Keep PLJM-17023.** The census title is a loose translation. Consider the official English title as an alias. |
| B8 | Project DIVA Future Tone (1633) | Future Tone was download-only. Future Tone DX is the only packaged form and is a superset (2/2) | **Keep, satisfied by Future Tone DX.** |
| B5 | Buried Stars (2541) | Only a Korean physical exists (LINE Games, 2020, English subtitles). The JP release was digital (2/2) | **Remap the JP row to OTHER (Korea).** Medium. |
| B6 | River City Girls 2 (1825) | The PriceCharting page shows Korean EAN 8809560332673 with no sales. The real Asian physical appears to be the RCG 1+2 set (0/1 live) | **Hold ASIA as unconfirmed.** Needs one loadable source. |
| B9 | Mafia II: Definitive (737) | The PAL Mafia: Trilogy is a three-disc set with one disc per game (2/2). Data: EAN 5026555428262, Mafia II on disc as CUSA-17761 | **Keep, satisfied by the Trilogy's Mafia II disc.** High. |

## C. Evidence ledger

| Queue | Item | Finding | Recommendation |
|---|---|---|---|
| C1 | Oniken (874) NA row | The PriceCharting page's sales are the eastasiasoft Asian two-disc set PLAS-10339/10341 (3/3) | **Retire the NA row. Record it under ASIA.** |
| C1 | Hammerwatch (2256) NA row | The sales are the Strictly Limited (German/EU) release (2/2) | **Retire the NA row.** |
| C2 | PlateUp (2431) US | Yogscast says PS4 physical is sold in NA, but every US listing found is the PS5 disc (2/2) | **Keep US unconfirmed.** |
| C2 | Adam Wolfe (2476) US | Target A-90950915 / UPC 850047777362, from the search index only (0/2 live) | **Hold.** It needs one loadable page before evidence is added. |
| C2 | EDF 6 (3224) US | LRG PS4 standard edition still "In Production" (1/1) | **Keep unconfirmed.** Re-check after LRG ships. |
| C8 | Matterfall (1668) | Physical in Europe and Sony Asia. No NA physical found (1/1) | **Add ASIA evidence. Keep NA unknown.** |
| C8 | Journey CE (645) | The PS4 Collector's Edition disc was Europe-only. The 2012 NA retail disc was PS3 (2/2) | **No NA. Keep as is.** |
| C10 | Mantis Burn Racing (3197) | The English claim relies on second-hand checks and a conflicting blog (0/2 live) | **Keep English unknown.** |

## Data's English replacement sources (regional-verification.md)

| Identity | Data's source | Status |
|---|---|---|
| UnMetal (3333), Koa (3343) | WoG (wog.ch) | Pass 3 confirmed both from other edition pages: UnMetal from VGNYsoft's listing of the Tesura PS4 disc ("Languages: English, …"), Koa from Xzone's Collector's Edition page ("Jazyk: Angličtina"). Data's WoG pages can be added as corroboration. Ready for the next integration. |
| Stonefly (3340) | VGNY page | Data's VGNY source stays unused (Data reports the page as mislabelled, and VGNYsoft resells Tesura EU stock, so it is no evidence of an NA edition). Pass 3 confirmed English independently from Coolshop UK's standard and Collector's Edition pages ("Language in-game: English"). That evidence is for Europe only. |
| Mulaka (2095), Coffee Crisis (2415), F.I.S.T. (1502), Ghost of a Tale (2591) | First Press; Lamee EAN 8436016710725; GSE en-HK (to be tied to the exact case); Tesura + Sony CUSA-14370 | Queued for pass-3 verification. Each needs its quote re-read on the live edition page before it counts. |

## What approval would change

- **Census membership:** exclude Budget Cuts (210). That is the only exclusion recommended. Keep Super Stardust Ultra (3204) and Downward Spiral (2459).
- **Merges:** M1 (keep 514), M2 (keep 430), M3 (keep 1956), M4 (keep 1299). Personal marks move to the keeper, as earlier curation passes did.
- **Mapping and ledger:** Wonder Boy remap; Buried Stars JP→OTHER; Oniken NA→ASIA; Hammerwatch NA retired; Matterfall ASIA added; Sonic Mania mapped to UPC 010086632453.
- Each would ship as its own reversible curation-pass or ledger commit on a branch, with the suite and the drill run before any release.
