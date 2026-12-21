# Regional + English verification campaign (research branch, started 2026-12-21)

- **Branch:** `research/regional-english-2026-12-21`, based on `main` a1db2c8 (production v251).
- **Research only:** nothing here is deployed, and nothing here edits `regional/availability-v001.json`, the census, or any runtime file.
- **Accepted findings** are proposed as a change set for Josh to approve.

## Scope

1. **The 98-row regional queue** from the v251 audit (`audit-out/regional-audit-2026-12-21/curator-review-queue.csv`). It has two kinds of row:
   - **Page-only rows:** Japan/Asia confirmations that rest only on a PriceCharting page with no sales and no ASIN. These need independent evidence of the physical edition.
   - **Bundle-only and edition-only regions:** these ask whether a standalone standard edition exists.
2. **Edition-specific English** for games physically released outside North America with no verified North American release. Priority: Europe and Japan.
   - Targets: `targets.json` (529 identities; 460 still need English evidence).

## Evidence standard

- **Accepted:** English or a release is accepted only from a page about **that physical edition**: a publisher product page with a language list, a retailer product page, a product-code database or a press announcement.
- **Never accepted:**
  - a PAL release by itself;
  - a region by itself;
  - a digital store listing, unless it is the same content as the disc.
- **Agent findings:** every source URL is re-fetched by `tools/research-quote-verify.mjs`, and the quote must appear on the live page.
  - If at least one source passes, the finding is **ACCEPTED**.
  - Otherwise it stays a **LEAD**.
- **Excluded sites:**
  - Play-Asia (Cloudflare challenge);
  - howlongtobeat.com (robots policy);
  - PriceCharting search (403 for automated requests).
  - Nothing here bypasses a block.
- **Gaps:** a "not found" result means not verified, never "not released".

## Phases

| Phase | Method | Output |
|---|---|---|
| A | Re-fetch the publisher product page of every recorded limited-print/publisher edition (Red Art Games, PixelHeart, Pix'n Love, Tesura, Strictly Limited, First Press…); accept a language list that names English | `english-phase-a.json` (`tools/english-edition-verify.mjs`) |
| B | 98-row queue: two research agents → `intake/queue-results-*.json`; quote re-fetch | `queue-verified-*.json` |
| C | English for the remaining Europe/Japan targets (agents in batches) → quote re-fetch | `english-phase-c-*.json` |
| D | Proposed change set for `regional/availability-v001.json` (English `yes` with basis, region corroboration) + report | `proposed-changes.json`, `REPORT.md` |

Progress is tracked in `CHECKPOINT.md`.
