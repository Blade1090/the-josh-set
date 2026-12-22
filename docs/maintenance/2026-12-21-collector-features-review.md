# Collector features: final review (2026-12-21)

Branch `dev/collector-features-2026-12-20`, level with production v252. Nothing here is deployed, and none of it is in `release/v253`.

## Ready to approve: features inside the app

| Feature | What it does | Checked |
|---|---|---|
| **Saved searches** | Discover gains "Saved searches": three presets plus up to 30 of your own | Save, apply, delete and reload; a long name on a 375px screen; damaged storage; HTML typed as a name is shown as text |
| **Wishlist price alerts** | Set a target price on a wishlisted game. The Discover button and the category show how many are at or under target | Hit, miss and clear; zero, negative and non-numeric targets are refused; games without a price never alert |
| **Price batch 019** | Nine existing games that had no price | Read again on PriceCharting on 2026-12-20 |

Both features store data under their own keys. They do not write to ownership, wishlist or rejections.

**Limits to know about**

1. **Not in Backup.** The Backup button saves the main app state only, so saved searches and price targets stay on the device where you made them. Recommendation: add them to Backup and Restore before release.
2. **Alerts are not push notifications.** The app compares targets with the prices it ships, so an alert appears after a price update, when you open the app.

## Experimental: tools, not part of the app

| Tool | State | Recommendation |
|---|---|---|
| **Reprint and restock watch** (`tools/reprint-watch.mjs`) | The baseline from 2026-12-20 exists. Both runs on 2026-12-21 returned no data: the shops rate-limited the first, and the second, two hours later, was also empty. No change has been detected yet, so detection has only been proven by its test. | Keep separate. Run at most once a day by hand, and decide after a few successful runs. |
| **Public data export** (`public-data/v1`) | Draft: 2,903 games and 1,251 limited editions with source links. Rebuilt on 2026-12-21. A search for ownership, email and local-path text found none. Prices, covers, playtimes and dossiers are left out on purpose. | Do not publish yet. It needs your licence choice (D3 in the curator queue) and a rebuild after v253. |

## Release order

1. Approve and release v253.
2. Merge main into this branch. Price batches 019 (here) and 020 (v253) are separate files and fill different games.
3. Add saved searches and price targets to Backup, if you agree.
4. Run the suite and the upgrade drill, then release the in-app features as v254.

## Tests on this branch (2026-12-21)

27 of 28 passed in the full run. `shelf-roulette-pick-test` failed once while the upgrade drill was running on the same machine, then passed three times in a row alone. The cause was not captured, so treat it as an intermittent failure to watch, not a proven timing issue. The upgrade drill has not been run for this branch; it belongs to the v254 preparation.
