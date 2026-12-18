# Regional-name duplicate merge (Josh Set curation pass #16), 2026-12-18

Josh's curator decision, from the regional availability research on `census/regional-scope-2026-12-17` (passes 006 and 007). Five pairs of INCLUDED identities were the same playable game listed under a regional or original-language title, so each game counted twice.

| Folded in (now EXCLUDED, DUPLICATE_IDENTITY) | Keeper (stays INCLUDED) |
|---|---|
| Fahrenheit (2308) | Indigo Prophecy (618) |
| Tantei Bokumetsu (2407) | Process of Elimination (3057) |
| Noob: Les Sans-Factions (2429) | NOOB: The Factionless (3051) |
| Nayuta no Kiseki: Kai (2658) | The Legend of Nayuta: Boundless Trails (2050) |
| Warui Ousama To Rippana Yuusha (2763) | The Cruel King and the Great Hero (3000) |

**INCLUDED 2,908 → 2,903.**

## How

`curation-josh-set-pass-v008.js` (wired after pass v006, before `census-finalize.js`; precached in `sw.js`) follows the pass #8 merge pattern:

- the duplicate's title and aliases become searchable aliases of the keeper;
- every physical product reference is remapped to the keeper (none of the five duplicates had a product row);
- local **owned** and **wishlist** entries migrate to the keeper, so nothing owned disappears;
- personal **rejections are not migrated**: rejecting one regional edition (for example a Japanese-only copy) must not silently reject the English identity;
- the duplicate row is EXCLUDED with a `DUPLICATE_IDENTITY` reason naming the keeper.

Touhou Genso Wanderer (1343) and Wonderland TOD-Reloaded (2410) were reviewed in the same session and kept separate: Reloaded is the expanded re-release, not a regional title.

## Artwork

Two duplicates had owner-approved Operation Perfect Shelf covers: Fahrenheit (2308) and Noob: Les Sans-Factions (2429). The approvals remain in `cover-perfect-shelf.js` unchanged, but those identities are no longer displayed. NOOB: The Factionless already has its own approved cover. **Indigo Prophecy (618) has no approved cover** (it shows an IGDB image); whether to move the approved PAL Fahrenheit art onto it is left to Josh.

`tools/perfect-shelf-approved-display-test.mjs` now reports a pinned cover as *retired by a duplicate merge* (instead of failing) only when its identity is EXCLUDED with a `DUPLICATE_IDENTITY` reason naming an INCLUDED keeper and the layer still records the approval unchanged. Any other loss of INCLUDED status still fails. The pinned baseline file is untouched.

## Checks

- Runtime census: INCLUDED 2,903; census-determinism 20/20 identical (SATISFIED 229).
- All other tool tests pass. `collection-stats-browser-test.mjs` fails identically on unmodified main (missing module), so that failure predates this change.
- In the browser: the pass applies with no console errors; a dropped owned id and a dropped wishlist id migrate to their keepers; a rejection on a dropped id stays put.

## Follow-ups

- When this lands, rebuild the regional availability layer on `census/regional-scope-2026-12-17` so the World denominator reads 2,903 and the duplicate rows drop out of its queues.
- Not deployed; no release/version bump.
