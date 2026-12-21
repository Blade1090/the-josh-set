# F01: Future collector features (plans; one prototype)

Built this weekend, usable now on the review branch:
- **Discover** (filters incl. "no verified standard retail alternative", numbered, English import, regions, similar).
- **Limited Print registry** (`limited-print/`), the base for most items below.
- **Exportable dataset prototype**: `node tools/export-collector-dataset.mjs [out.csv]` writes one row per INCLUDED
  identity: regional statuses, English, limited-print categories, publishers, numbered and tags. No personal state.
  Defaults to `exports/` (not committed).

| Feature | Plan | Needs |
|---|---|---|
| Reprint tracking | Re-run the LRG/Red Art/eastasiasoft feed fetch weekly; diff product ids and tags ("Shipping Complete", "In Production", new "Reprint"/"Vault" tags) against the previous registry; list changes per identity. | A scheduled fetch with polite rate limits; storing the previous snapshot. |
| Restock discovery | Same diff on availability (`available: true` in Shopify feeds, schema.org availability on Red Art). Only for wishlisted identities, to keep it small. | As above, plus the wishlist (browser-side), so the alert runs in the app against a published snapshot. |
| Wishlist price thresholds | Per-wishlist-item target price in Josh Set state (new key, never in census); highlight when `priceFor(x).m` <= target on load. | UI in the wishlist sheet; price refresh cadence already exists. |
| Import hunting lists | A Discover preset: unowned + no verified NA physical + English stated/likely + sort by price. Export as CSV with region and evidence URLs. | Nothing new: filters exist; add a "save preset" and CSV of results. |
| Alternative editions | The registry already holds per-edition rows (publisher, edition, print run, number, source). Show them in the game detail sheet under the physical-release note. | A small detail-sheet section reading `SHELFCHECK_LIMITED_PRINT`; the compact layer would need edition titles (size check). |
| Completion by publisher / region | Stats view: owned / INCLUDED grouped by limited-print publisher and by confirmed region, reusing collection-stats' scope machinery. | Pure client computation; tests alongside collection-stats. |
| Exportable datasets | Prototype above; add evidence-URL columns and a JSON variant. | None. |

Order recommended: completion by publisher/region (cheap, high value) → alternative editions in detail sheet →
wishlist thresholds → import hunting preset → reprint/restock diffs (need scheduled fetching).
