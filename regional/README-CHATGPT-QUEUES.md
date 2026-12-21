# ShelfCheck regional research queues (current: after pass 007, 2026-12-18; first-pass review complete)

Census build shelfcheck-v248 · branch `census/regional-scope-2026-12-17` · research only, not a census update.

## What is in this package

| Folder / file | What it is | Your task |
|---|---|---|
| `queues/research-queue-unresolved-003.{json,csv}` | 4 INCLUDED identities with **no accepted regional evidence** in any region. Each row carries `priorLeads`: earlier findings that were **deferred or rejected** on independent verification, with the reason. | Find any shipped physical PS4 release in any region. Close the stated gap in each prior lead, or find a different source. |
| `queues/research-queue-us-unverified-529.{json,csv}` | 528 INCLUDED identities **confirmed outside North America** with no US or North American evidence yet. Every row has now been reviewed once (passes 001-007) without a finding carry a `not_found` prior lead with the URLs checked. | Find whether a US-specific or North American physical PS4 release exists. |
| (no unreviewed queue) | **First-pass review complete.** All 528 rows carry at least one `not_found` prior lead; there are no never-reviewed rows. | Await Josh's direction before a second pass. |
| `reference/research-results-*-verified.json` | Decisions on previous handoffs (unresolved 041; pass 001: 29 accepted, 37 not_found, Anima downgraded US→NA; pass 002: 2 accepted, 47 not_found, Contraptions Collection deferred to curator; pass 003: Tokyo Twilight Ghost Hunters accepted US, Now That's What I Call Sing held for curator, 48 not_found; pass 004: Verdun accepted US, UglyDolls, Xeno Crisis and Worms Battlegrounds (package) accepted NA, 46 not_found; curator: Contraptions accepted US via the Contraptions Collection disc, Now That's What I Call Sing kept separate from Let's Sing 2016; pass 005: 50 not_found; pass 006: 5 accepted US (Grendizer, Wonderland TOD-Reloaded as Touhou Genso Wanderer Reloaded, Bratz, Chef Life, House of Ashes), 2 accepted NA (Clash Zeno Edition, Praetorians via the Commandos 2 double pack), 143 not_found; pass 007: 11 accepted US, Commandos 3 accepted NA via the Commandos 2 & 3 double pack, 166 not_found; curator 2026-12-18: Leisure Suit Larry Wet Dreams Dry Twice accepted NA via the Wet Dreams Saga disc, Monopoly Madness not counted via the Monopoly Plus bundle), with URLs and reasons. | **Reference only.** Accepted findings are already evidence. Do not resubmit them. |

The JSON files are authoritative. Each CSV is a flat view of its JSON with blank result columns.

## Rules (unchanged from handoff 1, plus lessons from verification)

- Research only the identities listed. Keep every existing evidence row and prior lead. Add new findings with URLs and product identifiers (PriceCharting id, UPC/EAN/JAN, retailer SKU, Limited Run number).
- **US** means a US-specific edition: a US publisher or Limited Run edition, a US UPC from the publisher's US arm, or a US publisher announcement. **NA** means a North American (NTSC-U/C) listing without that proof, such as a PriceCharting "Playstation 4" market entry, a third-party marketplace seller at a US retailer, or a VGCollect [NA] entry with an ESRB rating. Seller country, storefront localization, ESRB alone and international shipping prove nothing about region.
- **Shipped, not announced.** A pre-order, "sold out" with no release evidence, or a future release date is not enough. Useful proof includes completed sales, "in stock" or "in-hand" stock, a "Manufacturing Complete" status, or a dated release on the publisher page.
- For a package (compilation), cite the existing census package named in the row and show that the game is on that PS4 product. Do not propose new census identities or standalone releases.
- English only as stated for that exact edition; otherwise `unknown`.
- `not_found` is a valid result. It is **never** a finding of "import-only" or "not released".
- Do not change Josh Set inclusion or exclusion, IDs, ownership, prices, HLTB, artwork or dossiers.

## Why the previous findings were deferred (avoid repeating)

- The page was behind Cloudflare/CAPTCHA or rate-limited, and no second source was given. **Always include at least one corroborating URL from a different site.**
- An alias or compilation payload was not shown to match the census identity (for example, Kunio-kun World Classics vs Double Dragon & Kunio-kun Retro Brawler Bundle).
- The page showed a pre-order or "sold out" with no shipping evidence (Vesper, Blast Brigade, YIIK).
- The edition's region was not stated (Underhero).
- A listing claimed as an Asia edition was actually the Japan version (Kamen Rider: Memory of Heroez).

## Result codes

`us_verified`, `na_listing`, `intl_confirmed` (give region EU/JP/ASIA/OTHER), `package_only`, `not_found`. Mark uncertain items with a certainty flag rather than a confident code.

Everything you return will be independently verified again before any of it becomes evidence.
