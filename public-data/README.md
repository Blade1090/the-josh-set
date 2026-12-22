# ShelfCheck public collector data (v1, draft: not yet published)

Research data from the ShelfCheck census of physical PS4 games, prepared so it can be shared. Rebuild with
`node tools/public-data-build.mjs` (writes `public-data/v1/`).

## Files (`v1/`)
| File | Content |
|---|---|
| `identities.csv` | One row per census identity (2,903): status and English per region (US, NA, CA, EU, JP, ASIA, OTHER), limited-print categories and publishers, derived tags, evidence URLs. |
| `identities.json` | The same, plus aliases and every evidence row (source kind, market, URL, product, identifiers, verification date). |
| `editions.csv` | Limited-print editions (publisher, edition, number, numbered, region, print run, identifiers, status, English) with the publisher or reference page each was read from. |
| `SOURCES.md` | Evidence counts by kind and by source domain. |

## How to read it
- **Identity** = a distinct playable game with a physical PS4 release (compilations can cover several).
- `confirmed` means physical-release evidence was found and checked. **`unknown` means not yet verified, never "not
  released" or "import-only".**
- `US` means a US-specific edition. `NA` means a North American (NTSC-U/C) listing; a US confirmation implies NA.
- Limited-print categories never claim exclusivity: "only limited print" means every *verified* physical release
  is limited-print.
- Tags are derived by keyword rules from curator notes, not researched genres.

## What is deliberately not included
- No personal collection data of any kind: ownership, wishlist, rejections, played/beaten. None of it is stored in the
  repository.
- No prices, cover images, HLTB playtimes or dossier text. These are third-party data or curator writing, not
  research facts we can redistribute.
- No unverified leads, dossier prose or research intake. Only accepted evidence.

## Attribution
Each fact links to the page it came from (publisher stores, PriceCharting, GameStop, Wikipedia and others). Those pages
belong to their owners; this dataset records only factual release information and the URL.

**Before publishing:** the owner chooses the licence and the venue (open question D-013).
