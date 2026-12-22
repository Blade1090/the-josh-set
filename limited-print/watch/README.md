# Reprint / restock watch

Detects new physical printings and restocks from publishers' **own store feeds** (Shopify `products.json`), with no
social media. Run:

    node tools/reprint-watch.mjs            # all feeds; --only lrg,slg  --date YYYY-MM-DD  --delay-ms 6000

- Feeds: Limited Run Games, First Press Games, Premium Edition Games, Super Rare Games, Strictly Limited Games
  (Red Art, eastasiasoft and Play-Asia have no public product feed).
- The run fetches one page at a time with a delay and stops at the first 403/429. An incomplete feed writes no
  snapshot, so a partial fetch is never mistaken for delistings.
- `snapshots/<publisher>/<date>.json`: the PS4 products, with tracked tags (shipping state, pre-order, reprint, vault),
  variant availability and price.
- `changes/<date>.json` and `.md`: the diff against the newest earlier snapshot. Event kinds:

  | Event | Meaning |
  |---|---|
  | `NEW_PRINTING` | A new product for a census identity that already had one: reprint, variant or new edition. |
  | `RESTOCK` | Sold out → available. |
  | `REPRINT_TAG` | A reprint, restock or second-print tag appeared. |
  | `NEW_RELEASE` | A first product for an identity. |
  | `STATUS` | E.g. In Production → Shipping Complete. |
  | `NEW_UNMATCHED` | A possible census omission, for review. |
  | `PRICE` | The lowest variant price changed. |
  | `SOLD_OUT` | Available → sold out. |
  | `REMOVED` | The product left the feed. |

- Baseline: 2026-12-20 (LRG 923, Strictly Limited 232, First Press 21, Premium Edition 19, Super Rare 5 PS4 products).
- Weekly is enough. Scheduling (a local task or a CI job that commits snapshots) is the owner's decision.
- Nothing here changes the census, the limited-print registry or the app. Events are leads: a NEW_UNMATCHED product
  still goes through normal census review.
- Diff rules are unit-tested: `node tools/reprint-watch-test.mjs`.
