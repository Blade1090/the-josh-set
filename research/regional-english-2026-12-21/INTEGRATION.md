# Integration of the verified English findings

- **Branch:** `integration/english-2026-12-21`, based on `main` a1db2c8 (production v251).
- **Status:** prepared and tested. **Not merged and not deployed.** Josh must approve (curator queue item F1).

## Independent second check

`tools/english-findings-reverify.mjs` is new code, separate from the first-pass verifiers. It fetched every evidence page again. A proposal passes only if all of these hold:
- HTTP 200;
- the quote is on the page;
- the page identifies a PS4 product;
- for English proposals, the quote itself names English.

| Proposal type | Passed | Failed |
|---|---|---|
| English yes | 201 | 9 |
| Region corroboration | 26 | 0 |
| Standalone edition | 17 | 0 |

The 9 English failures stay leads. They are not integrated (`integration-skipped.json`).
- **Tesura pages with no PS4 named in the page text:** Coffee Crisis, UnMetal, Stonefly, Koa and the Five Pirates of Mara.
- **Tesura fetch failures:** GYLT, Ghost of a Tale, The Last Door.
- **First Press 429:** Mulaka.
- **No English in the quote, or the page doesn't identify the PS4:** F.I.S.T.

## What the integration branch changes

1. **New file `regional/research-results-english-2026-12-21-verified.json`.**
   - 244 accepted findings in the existing `verified-research.v1` schema, built by `tools/english-integration-build.mjs`.
   - Findings are only for regions that are already confirmed. Nothing new is confirmed, and membership is unchanged.
2. **Rebuilt `regional/availability-v001.json` and its queues, `regional-scope-data-v001.js`, `discovery-data-v001.js` and `edition-detail-data-v001.js`.** Semantic diff against main:
   - Membership changes: **0**.
   - Region status changes: **0**.
   - English → yes: **196 identities** (EU likely→yes 178, JP unknown→yes 18). The other 5 accepted English findings were already "yes" for their region.
   - Discover "English confirmed" tier: **196 games gain it, 0 lose it.**
   - Edition detail: 17 regions previously reached only "via" a special edition now have a standalone edition (via list 91 → 74).
3. **Builder fix in `tools/regional-availability-build.mjs`.**
   - The URL scan now skips `audit-out/regional-audit-*` and `research/regional-english-*`.
   - **Why:** a plain rebuild of main was turning the review-queue CSV committed in v251 into evidence. That silently confirmed 6 regions through bundle URLs (Ace Attorney 2203/2204/2206/2207 JP/ASIA and Unravel Two 3190 JP). Audit and queue files cite URLs in order to question them; they are not evidence.
4. **Cache-bust bumps** in `index.html` and `sw.js`: regional-scope-data v13, discovery-data v2, edition-detail-data v2.

## Shipping it

Merging this branch alone does not publish it to installed apps, because the release name is still `shelfcheck-v251`.

At the next release prep:
1. Merge this branch.
2. Bump the release name in `sw.js`, `version.json` and `app-update-v001.js`.
3. Rerun the suite and the upgrade drill.
