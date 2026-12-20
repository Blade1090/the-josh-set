# Sunday 2026-12-20: release candidate and continued development

**Nothing is merged or deployed.** Two pushed branches wait for you:

| Branch | Purpose | Open a PR |
|---|---|---|
| `release/rc-2026-12-21-v249` (9860bb8) | **Release candidate v249** = PR #165 + one bug fix + release name | https://github.com/Blade1090/the-josh-set/compare/main...release/rc-2026-12-21-v249 |
| `dev/collector-features-2026-12-20` | Continued development, cut from the RC; not for this release | https://github.com/Blade1090/the-josh-set/compare/release/rc-2026-12-21-v249...dev/collector-features-2026-12-20 |

## 1. Release candidate v249 (details: `docs/maintenance/2026-12-21-release-candidate-v249.md`)
- **Reconciled.** Main is still v248. Every pricing, census and artwork branch is already in main, so PR #165 is the
  only approved change and the RC is 0 commits behind main.
- **Independent audit of PR #165** (a separate reviewer, runtime code): no blockers. It found one real bug, which is
  **fixed**: merging duplicates moved owned and wishlist marks to the kept game, but not played/beaten marks. A new
  test fails on the old code and passes now. The release name is bumped to `shelfcheck-v249` in all three places.
- **Verified on the exact RC commit:**
  - 25/25 regression tests pass.
  - 1,143 approved covers: 1,142 display as approved, Fahrenheit's moved to Indigo Prophecy, and 1 was retired
    because its keeper has its own approved cover. None overwritten.
  - World 2,903 is the default; North America 2,371; US-verified 1,535.
  - Discover, Roulette, Collection Stats (publisher/region completion) and the wishlist pass their browser tests.
- **PWA upgrade and rollback drill (new tool):** a real installed app with seeded ownership, wishlist, a rejection and
  a played mark went v248 → v249 → offline → back to v248 → v249. **Personal data was byte-identical at every step,
  with 0 page errors.**
- **Release notes, deployment steps and the rollback plan** are in the RC doc. Deploying = merging to main, which runs
  the Pages workflow. Back up your collection first.
- **Curator decisions:** one table with a recommendation for each (D-001…D-014). None blocks the release, and none is
  applied.

## 2. Development branch (Priority 2)

| # | Item | Result |
|---|---|---|
| 1 | **Reprint/restock tracking** | `tools/reprint-watch.mjs` reads the publishers' own store feeds (no social media): LRG, Strictly Limited, First Press, Premium Edition, Super Rare. The first baseline is 1,200 PS4 products on 2026-12-20. Each later run reports new printings, restocks, reprint tags, shipping-status changes, new releases, possible census omissions, price changes and sell-outs, matched to census identities. The diff rules are unit-tested. How often to run it is your call: weekly suggested, from a scheduled task or CI. |
| 2 | **Alternative editions** | 16 more verified retail alternatives (second source plus a tool re-fetch). Limited-only drops 851 → **835**; retail alternatives rise 84 → **100**. 13 wait on your D-011 policy call or a second readable source. The 6 remaining Red Art titles have no standard edition on record. |
| 3 | **English verification** | 82 Japan-only identities researched: 47 English, 1 not, 34 unknown. **These are held as leads (D-014).** The pages couldn't be re-read independently: Play-Asia blocks plain fetches, and the browser route was not permitted. |
| 4 | **Saved Discover searches** | Done. Three built-in presets (import hunting; short & cheap; limited print with no retail alternative) plus your own named searches. They survive reloads and are stored apart from your collection. |
| 5 | **Wishlist alerts** | Done. Set a target price per wishlisted game in Discover. When the app's price is at or under it, the Discover button shows a 🔔 count and the row is highlighted. Stored apart from your collection. |
| 6 | **Missing metadata** | **Prices 31 → 22:** 9 added in batch 019, each page re-fetched and showing real CIB sales. The other 22 have only PriceCharting estimates or no data, so they stay pending. **Playtimes:** a checklist of all 502, each with its exact HLTB link from Wikidata (140 PS4-confirmed, 66 need a version check), for you to fill in. Claude never reads HLTB. **Covers:** candidate front images found for all 5, for your gallery. None promoted. |
| 7 | **Public collector database** | `public-data/v1/`: 2,903 identities (regional status, English, evidence URLs), 1,251 sourced limited-print editions, source counts by domain, and a README. It contains no personal collection data, prices, covers, playtimes or dossier text. Licence and publishing are your call (D-013). |

Dev-branch tests: 26/26 PASS (section 3).

## 3. Tests
- RC 2cf7e24: 25/25 + the PWA drill.
- Dev branch cb386a0: **26/26 PASS** (adds `reprint-watch-test`; Discover test now covers saved searches and price alerts).

## 4. Decisions waiting for you (see the table in the RC doc and DECISIONS.md)
Most consequential:
- **Approve the v249 release.**
- **D-007:** Budget Cuts looks PSVR-required. PriceCharting listings say "VR Required".
- **D-010:** two North American evidence rows that look misfiled.
- **D-011:** what counts as a retail alternative.
- **D-014:** the English evidence.
- **D-013:** licence and venue for the public data.

## 5. Limitations
- Play-Asia, Video Games Plus and some other shops block or rate-limit automated reads. Nothing was bypassed.
- Restock tracking is not available for Red Art, eastasiasoft or Play-Asia: none has a public product feed.
- Your real installed app and collection can't be tested from here. The drill used a throwaway profile.
