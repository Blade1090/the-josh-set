# Expanded duplicate audit (D01), 2026-12-18

Read-only scan of all 2,903 INCLUDED identities (integration branch). Nothing in the census was changed. Proposals
go to Josh in `DECISIONS.md`.

## Method

Pairs of INCLUDED identities were flagged on any of these signals:

- a title or alias shared by two identities (0 found; the alias layer is clean);
- equal titles after stripping edition words (Complete, Definitive, Plus, Royal, Remastered, Collection, ...): 5;
- the same GameEye/HLTB id (0);
- byte-identical cover art outside an intentional compilation (0);
- the same PriceCharting product in `auditSource` (6, all inside compilations);
- the same regional evidence URL on a non-package match (84, mostly compilation contents).

Pairs inside one multi-identity physical package (compilation contents) were set aside as legitimate. That left 13
pairs, each reviewed by hand against census records, regional evidence and, where needed, web sources.

## Proposed merges (same playable game; evidence-backed)

| # | Pair | Evidence | Suggested keeper |
|---|---|---|---|
| M1 | 514 Gal Gunvolt Burst / 1670 Mighty Gunvolt Burst | Gal*Gunvolt Burst is the PS4 version of Mighty Gunvolt Burst (Gematsu, 2018-03; LRG #360 product pages). 1670's own price record is already "Gal Gunvolt Burst" and its only regional evidence is the Gal Gunvolt Burst PriceCharting page. | 514 (the PS4 title) |
| M2 | 430 Earthlock: Festival of Magic / 1610 Earthlock | Earthlock (2018) is the revised "Should Have Been Edition" of Festival of Magic, offered as a free upgrade to owners (Worthplaying 2018-05-22, Gaming Nexus). The PS4 disc (SOEDESCO) is Festival of Magic; 1610's price record and regional evidence are the Festival of Magic product. | 430 (the disc title) |
| M3 | 1665 Maldita Castilla EX: Cursed Castilla / 1956 Cursed Castilla EX | One game; PlayStation Store lists "Cursed Castilla (Maldita Castilla EX)". The physical PS4 is the Play-Asia limited edition (3,000 copies; Niche Gamer). Both identities carry evidence for the same PriceCharting pages. | Josh's call (1956 matches the English disc title) |
| M4 | 1761 The Swords of Ditto / 1299 The Swords of Ditto: Mormo's Curse | Mormo's Curse reworks the original release (it is the game's current version). The PS4 physical is LRG's distribution of the Special Reserve Games disc; 1761's only evidence is the Mormo's Curse PriceCharting page. | Josh's call; confirm which version the disc carries first |

## Needs curator review (not a straightforward merge)

- **R1. 1107 Sonic Mania / 1108 Sonic Mania Plus.** Plus is an enhanced edition that includes the base game. The
  Sonic Mania PS4 Collector's Edition shipped with a download code, and code entitlements do not count. Is there a
  base Sonic Mania PS4 disc? If not, 1107 should be satisfied through the Plus disc (like a compilation) or reviewed.
- **R2. 1445 Wonder Boy Collection / 2255 Wonder Boy Anniversary Collection.** These are two different compilations
  (2021 vs 2023), so they are not duplicates. However, the census product named "Wonder Boy Anniversary Collection"
  satisfies 1445 (Wonder Boy Collection), and 1445's EU evidence comes through that product. This looks like a
  product-mapping error. Queued as a QC item.

## Kept separate (correctly distinct)

- 221 Call of Duty: Modern Warfare (2019) / 222 Modern Warfare Remastered (2007 remaster): different games.
- 902 Persona 5 / 903 Persona 5 Royal: distinct enhanced edition (existing curator model).
- 1339 Tomb Raider: Definitive Edition / 2194 Tomb Raider (1996, inside Tomb Raider I-III Remastered): different games.
- 19 A Boy and His Blob (2009 remake) / 3280 Trouble on Blobolonia (1989 original, inside the Retro Collection):
  different games. QC note: 3280 carries a research-ledger evidence row pointing at the 2009 game's PriceCharting
  page. Its North American status still stands through the Retro Collection package evidence.
- 2473-2475 Shadowrun trilogy and 2469-2471 Toaplan titles: compilation contents.

## Limits

The scan finds pairs with shared data or near-identical titles. It cannot find a duplicate whose regional titles
share no words and no data (e.g. a Japanese title with no alias and no shared evidence). The five merges approved on
2026-12-18 were of that kind and were found by regional research. Regional second-pass research (R01-R04) keeps
watching for more.
