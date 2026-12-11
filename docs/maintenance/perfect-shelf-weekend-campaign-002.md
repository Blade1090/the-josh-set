# Operation Perfect Shelf: weekend campaign 002 (checkpoint log)

**Branch:** `campaign/perfect-shelf-weekend-002`, cut from the release head `2c61e8e` (PR #153). It is kept separate from the production release. Nothing here is promoted, and nothing here changes census identities, ownership, pricing or collection data.

## Rules
- **Order of work:** missing covers first, then broken links, then synthetic or key art. Reuse retained research and existing engines before any new source.
- **Ledger:** `audit-out/perfect-shelf/campaign/research-ledger.json` is cumulative.
  - A final (identity, source) outcome is never searched again.
  - A sha256 already offered in any gallery is never offered again.
- **Galleries:** numbered and incremental (`replace-00N`, `rectify-00N`, `tweak-00N`), holding only new candidates. Every candidate is checked by eye before its gallery opens.
- **Never:** synthetic art, removed watermarks, reconstructed artwork, spending or deployment.

## Checkpoint 1 (2026-12-11): bookkeeping
`python tools/perfect-shelf-campaign.py ledger` builds the ledger and `campaign/backlog.json`.

**Backlog:** 175 INCLUDED identities without owner-approved art.
- By priority: 22 missing cover, 11 broken link, 134 synthetic or key art, 8 other.
- By next step:

| Next step | Count | Meaning |
|---|---|---|
| AWAITING_REVIEW | 66 | Candidates already in the **replace-001** gallery, never decided. Finishing that gallery (`tools\open-cover-review.cmd replace 001`) is the cheapest win; they are not re-offered. |
| RETRY_RETAINED | 50 | Earlier research ended without a final outcome: PriceCharting fetch error or never targeted, or eStarland image URL unknown. Includes 16 missing covers. |
| NEW_SOURCE_NEEDED | 39 | All five retained sources are exhausted. |
| OWNER_DEFERRED | 13 | The owner deferred or rejected everything offered. |
| NEVER_RESEARCHED | 7 | No research recorded. |

## Resume here
1. `git checkout campaign/perfect-shelf-weekend-002` in `C:\Users\josh\Documents\tjs-recovery-001`, then rebuild the ledger with `python tools/perfect-shelf-campaign.py ledger`.
2. **Round 1 (next): RETRY_RETAINED, missing covers first.**
   - PriceCharting: re-fetch the product-page box-front image for the 46 identities whose PriceCharting outcome is not final. Use a polite rate, no challenge bypass, and the existing screening functions from `tools/perfect-shelf-recovery.py`.
   - eStarland: resolve the 8 "image URL unknown" entries.
   - Log every outcome to `campaign/research-log-002.json` (same entry format, `final` set).
   - Write the batch as `recovery/replace-002-candidates.json`, run the rectifier on it, check by eye, and open the gallery.
3. **Round 2: NEVER_RESEARCHED (7)** through the same five sources.
4. **Round 3: NEW_SOURCE_NEEDED (39).** Find a source not yet tried for these titles: a publisher store (other than Limited Run), a retailer listing image or a regional box front. Log every attempt.
5. After every round: rebuild the ledger, run `node tools/perfect-shelf-recovery-test.mjs` and `node tools/perfect-shelf-integrity-test.mjs`, commit, and push this branch. Owner-accepted images are promoted on a separate release branch, never from here.
