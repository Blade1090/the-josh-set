# Operation Limited Print (review build)

An evidence-backed registry of physical PS4 releases from limited-print publishers and distributors, keyed by census
identity. Built by `node tools/limited-print-build.mjs`. It never changes census membership, ownership, prices,
dossiers, HLTB or artwork.

## Files

| File | What it is |
|---|---|
| `intake/catalogs/<publisher>.json` | Catalog intake, one file per publisher. Each row cites the page or feed it was read from (`sourceUrl`; `productUrl` where the feed names the product page). Research agents collected these on 2026-12-18 from publisher shops/feeds, with Wikipedia lists only where the shop had no PS4 page. Nothing was filled from memory: absent fields are null/unknown. |
| `registry-v001.json` | One record per census identity with a limited-print edition: editions (publisher, edition, number, numbered, region, print run, identifiers, status, English, source), leads, retail alternatives, international alternatives, categories. |
| `audit-v001.json` | Counts, per-catalog match rates, and every catalog row that did not match a census identity (`unmatched`): possible census omissions or title-form mismatches, for review. Unmatched rows never change the census. |
| `verified-*.json` (optional) | Accepted retail-alternative findings (`kind: "retail-alternative"`, `decision: "accepted"`) from verified research. |
| `../limited-print-data-v001.js` | Compact layer the app's Discover prototype reads. |

## Evidence tiers

1. **publisher-catalog**: the publisher's or distributor's own shop/catalog page or product feed.
2. **reference-list**: a public reference list (e.g. Wikipedia) where the publisher had no PS4 page.
3. **regional-evidence**: a regional-layer evidence URL on the publisher's own domain.
4. **dossier-note**: the dossier's physical-release note. Curator prose, used only as a **lead**. One note calls a
   Red Art Games disc a "retail release", so notes never establish a retail alternative.

## Categories (never "exclusive")

- `LIMITED_ONLY_VERIFIED`: every *verified* physical PS4 release is limited-print. Retail research may still find
  others; this is not a claim of exclusivity.
- `LIMITED_AND_RETAIL`: a standard alternative is verified. Either a catalog page states a PS4 standard/retail edition
  (including a boutique collector box whose page names another publisher's retail disc), or an **unlimited-print**
  standard edition exists (e.g. Red Art "Quantity: Unlimited copies"). Publisher branding is not scarcity.
- `MULTIPLE_BOUTIQUE`: editions from two or more limited-print publishers are on record.
- `INTERNATIONAL_ALTERNATIVE`: the regional layer confirms a physical release in a region no recorded limited-print
  edition covers. Price comparison across regions is not available yet, so "cheaper" is not claimed.

## Coverage (2026-12-18)

| Publisher | Catalog rows | Matched to census | Notes |
|---|---|---|---|
| Limited Run Games | 935 | 710 | LRG product feed (3,181 products) + Wikipedia list; PS4 numbers #002-#603. Identifiers not exposed by the feed. |
| Strictly Limited Games | 106 | 80 | 75 numbered releases from SLG's release articles; shop pages 2+ were rate-limited (HTTP 429). |
| Red Art Games | 172 | 155 | Full PS4 category of the official shop, every product page fetched; 30 EANs. |
| Pix'n Love | 80 | 51 | Whole shop crawled; includes collector boxes around other publishers' retail discs. |
| PixelHeart | 23 | 18 | Shop Store API; PXM #12-#17, collector and standard editions. |
| Special Reserve Games | 33 | 33 | |
| Signature Edition Games | 29 | 27 | |
| Super Rare Games | 5 | 4 | Wikipedia lists exactly five PS4 releases (2023); shop rate-limited. |
| eastasiasoft, Play-Asia, First Press, Premium Edition Games, Tesura, Video Games Plus | pending | | Research in progress at the time of this build; dossier-note leads cover some titles. |

Known limits: LRG rows are agent-collected from the publisher's feed. A spot check confirmed the feed's shape, then
LRG rate-limited further checks; a per-row re-check is pending. Print runs conflict for Super Rare #1-#3 (1,000 vs
2,000) and are left null with both figures recorded.
