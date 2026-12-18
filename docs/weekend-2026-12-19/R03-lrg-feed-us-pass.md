# R03: US upgrades from the Limited Run Games product feed (2026-12-19)

**Result:** 71 identities move from "North American listing only" to **US-verified** (1,464 → 1,535). World (2,903) and
North America (2,371) are unchanged. No region was downgraded; every existing evidence row is kept.

**Method** (`tools/regional-lrg-feed-verify.mjs`, deterministic, re-runnable):
- Fetched all 14 pages of LRG's public `products.json` feed (3,181 products, 6-second gaps, no rate-limit errors) and
  Wikipedia's "List of Limited Run Games releases" wikitext once.
- Accepted only when **all** hold: a PS4 product; tagged **"Shipping Complete"** by LRG; a unique exact title/alias
  match to an INCLUDED identity; Wikipedia lists the same LRG number as PS4/PSVR for the same identity.
- US because LRG is a US publisher (the regional rules' definition of a US edition). English left unknown.

**Not accepted (left for research):** 513 PS4 products lack the "Shipping Complete" tag, mostly older "Archive"
products whose tags were never maintained. "Archive" alone is not shipment proof (see YIIK, D-002). There are also
98 products with no unique census match and 61 whose Wikipedia number row does not name the same game.

Findings: `regional/research-results-lrg-feed-2026-12-19-verified.json`. The fetched feed is not committed. The tool
reads a local copy, so anyone re-running it fetches their own.
