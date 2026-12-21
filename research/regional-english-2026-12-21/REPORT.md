# Regional + English verification report (2026-12-21)

> **Update after pass 2 and the independent second check:**
> - 275 of the 460 targets now have verified English (238 Europe, 37 Japan); 2 discs are confirmed without English; 183 remain.
> - 280 of 287 English proposals passed the second check.
> - The integration branch is `integration/english-2026-12-21` (see `INTEGRATION.md`).
> - Every curator flag has moved to `docs/curator-review-queue.md`.
>
> The pass-1 text below is kept as written.

- **Branch:** `research/regional-english-2026-12-21` (from `main` a1db2c8, v251).
- **Status:** research only. Nothing has been applied to `regional/availability-v001.json` and nothing has been deployed.
- **Proposed changes:** `proposed-changes.json`. They need Josh's approval before they are applied.

## Headline

- **English confirmed for 204 of the 460 target games.** The targets are games with a physical release outside North America, no verified NA release, and no prior English evidence. The 204 split into 184 in Europe and 20 in Japan.
- **210 identities in total get an English "yes" proposal.** The extra 6 come from the regional queue.
- **One edition is confirmed without English:** Blade Arcus Rebellion from Shining, JP package PLJM-16349.
- **The 98-row regional queue is fully researched.**
  - 26 Japan/Asia confirmations are now independently corroborated.
  - 17 standalone editions were found for games previously confirmed only through a bundle.
  - 14 games exist on disc only inside a collection.
  - None of the queue findings contradicted the existing data.
- **255 targets remain** (194 Europe, 61 Japan). Most were never reached, because the shared web-search budget ran out. They are in `rerun-queue.json`.

## Evidence standard (applied mechanically)

English is accepted only from a page about the physical edition, and the quote must match on the live page.

| Phase | Source | Accepted |
|---|---|---|
| A | Publisher product page, re-fetched by `tools/english-edition-verify.mjs`, with a language list naming English | 143 |
| B | Regional queue: agent research, every quote re-fetched by `tools/research-quote-verify.mjs` | 61 region findings, plus 6 English |
| C | English research on 317 Europe/Japan targets: agents, then re-fetch | 61 English yes, 1 no |

These never count as evidence:
- a PAL or Japanese release on its own;
- Steam or PC language tables;
- PlayStation Store pages, unless they are the same product as the disc;
- eBay seller claims;
- search snippets.

Coolshop stores language flags in image alt/title text, so the verifier also reads that text.

## Sources that worked

- **Publisher pages:** Red Art Games, PixelHeart, Pix'n Love, Tesura, Microids.
- **jimport.ch:** gives Japanese package language lines with PLJM codes.
- **Coolshop:** language flags per PS4 SKU.
- **Xzone, Aerosoft shop, Meridiem, eastasiasoft.

## Leads (claimed English, page not re-fetchable: kept out of the proposals)

| Game | Blocked page |
|---|---|
| Adam Wolfe (2476) | MediaMarkt 403 |
| Bounty Battle (2533) | MediaMarkt 403 |
| Youtubers Life OMG (2774) | MediaMarkt 403 |
| Autobahn Police Simulator 2 (3149) | MediaMarkt 403 |
| Doraemon Story of Seasons (3158) | MediaMarkt 403 |
| Bunny Must Die! (2539) | Strictly Limited 429 |

The same blocks stopped work on these:
- Super Rare Games pages (429);
- Signature Edition pages (429). Flynn: Son of Crimson and The Tartarus Key reportedly list English.

## Curator review: findings that touch eligibility or edition identity (no changes made)

1. **Agatha Christie: Murder on the Orient Express (1563).** Microids' page reportedly says the boxed release is Switch/PS5 only and that PS4 is digital only. Is there a physical PS4 edition?
2. **Downward Spiral: Horus Station (2459).** The MediaMarkt DE title says "PS4 VR only". Is it PSVR-required?
3. **Neversong (2330) / Pinstripe.** The only Japanese physical release is the two-game disc PLJM-16674.
4. **Everyone Spelunker (JP) and Quintessential Quintuplets (JP).** The research assumed which Japanese title these are. Confirm the mapping.
5. **Buried Stars.** Physical PS4 editions were announced for Korea only, and no Japanese package was found.
6. **River City Girls 2 ASIA.** The physical product may be the RCG 1+2 bundle.
7. **Chaos on Deponia (3153), Atelier Yumia (2504), Do Not Open (2458), Unbound: Worlds Apart (2745).** Retailer language lists without English look incomplete, so they were left unknown rather than recorded as "no".
8. **Asterix & Obelix: Slap Them All! 2.** The PS4 disc has French voice and English subtitles. Oninaki has Japanese voice and English subtitles. Both are "English" on text only.

## Next pass (when the search budget refills)

1. Work through `rerun-queue.json` in smaller batches: Coolshop, jimport.ch and publisher pages first.
2. Retry the Strictly Limited, Super Rare and Signature Edition pages slowly, once their 429s clear.
3. Re-check the 6 leads.
