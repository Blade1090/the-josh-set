# Maintenance record: Operation Perfect Shelf, phase 1 baseline (2026-12-11)

Tracking: issue #147. Base: PR #149 head `2daf1e2` (main `41361fd` plus PR #149's three replacement covers). Scope: review tooling and a read-only baseline only. No census, ownership, price, dossier, HLTB or production cover changes. No spending, IGDB rebuild, synthetic artwork or deployment. The workflow is documented in the handbook under *Operation Perfect Shelf*.

## What was built (reusing the existing tools)

| Piece | Change |
| --- | --- |
| `tools/cover-source-audit.mjs` | Optional output path (default unchanged). |
| `tools/cover-visual-audit.py` | Optional scratch input and output folder (`COVER_AUDIT_SRC`, `COVER_AUDIT_OUTDIR`), plus per-image sha256, difference hash, size and framing. `COVER_AUDIT_FINGERPRINT_ALL=1` also fingerprints LaunchBox art without changing its verdict. Default runs write the same production files as before; rows gain the extra fields. |
| `tools/perfect-shelf-baseline.mjs` | New. Joins the scratch audit with the production gate, runtime census packages and the ledger, then writes a deduplicated, prioritized review queue. |
| `tools/cover-approval-ledger.mjs` + `audit-out/cover-approval-ledger.json` | New. Durable owner decisions bound to image sha256; rejects stale decisions; keeps history. |
| `tools/cover-review-gallery.html` | New `#review` mode: Approve, Replace and Defer per unit; bucket filters; persistent progress; export and import. The existing batch and snapshot modes are unchanged. |

## Baseline (finalized runtime census, 2,755 INCLUDED identities)

| Measure | Count |
| --- | ---: |
| App displays real art | 2,451 |
| App displays FALLBACK art (known angled product shots) | 8 |
| App displays a synthetic recreation | 268 |
| App displays COVER NEEDED | 28 |
| Automated GOOD (banner heuristic) | 2,451 |
| **Owner visual approvals bound to an image** | **3** (PR #149) |
| Title-level `fixed` entries in `cover-manual-qa.json` (not image-bound, not counted as approval) | 91 |
| Distinct fingerprinted images | 2,431 |
| Review units after deduplication | 2,711 (2,708 need a decision) |
| Intentional compilation-art units | 29 units covering 73 identities |

Review units by priority (units / identities):

| Bucket | Units | Identities | Notes |
| --- | ---: | ---: | --- |
| missing | 28 | 28 | 27 new identities from Data batches 001/002 with no cover on file, plus Fatal Fury: Battle Archives Volume 2 (GameEye returns HTTP 403). |
| broken | 1 | 1 | Lone Survivor: The Director's Cut: its image host's TLS certificate has expired. |
| not_authentic | 267 | 267 | All currently show a synthetic recreation: 223 IGDB key art, 15 no source, 12 curated GameFAQs images (GameFAQs blocks automated fetches, so the gate hides them), 17 missing the PS4 banner. |
| questionable | 148 | 157 | 68 low resolution, 66 padded or mockup framing, 9 square art, 8 known FALLBACK, 7 odd aspect, 1 mockup URL, plus 6 shared or near-duplicate images. |
| routine | 2,264 | 2,299 | Automated pass only. |
| approved | 3 | 3 | Black Desert (168), DioField Chronicle (1536), We Love Katamari REROLL+ Royal Reverie (3191). |

Examples confirming that automated GOOD is not approval: the questionable bucket includes *Beyond A Steel Sky*, which passes the banner test but displays key art; *Below*, which displays a publisher mockup; and the shared art between *Romance of the Three Kingdoms XIII* and *XIV*, where one of the two must be wrong.

## Accounting and earlier gallery

- Every INCLUDED identity (2,755) is in exactly one of the 2,711 review units, each with a known bucket. All 3 ledger entries match the current artwork (`accounting.ok` in `audit-out/perfect-shelf/baseline-summary.json`).
- The 71 covers shown in the 2026-12-11 Data batch 001/002 owner gallery are recorded as a candidate set (`audit-out/perfect-shelf/candidates/2026-12-11-batches-001-002-gallery.json`). All 71 still display the same image and form 57 review units (shared compilation art), all in `routine`. They can be approved from the gallery's "Earlier gallery" filter without repeating research. They are not yet approved.
- Local gallery: double-click `tools/open-cover-review.cmd`, or serve the repository root on port 8124 and open `http://localhost:8124/tools/cover-review-gallery.html#review`.

## Checks and known discrepancies

- **Regression gate** (`cover-regression-gate.py`, committed audit vs. fresh scratch audit): 68 GOOD gained, 2 lost. EVE: Valkyrie (445) is now EXCLUDED, so that loss is expected. Fatal Fury: Battle Archives Volume 2 (470) is the known HTTP 403. The committed `cover-visual-audit.json` is older than the runtime gate, which PR #149 refreshed.
- **Runtime cross-check:** every identity's own URL in the queue equals the app's runtime `coverFor()` choice (browser check and `tools/perfect-shelf-integrity-test.mjs`), so nothing is quarantined. The 2 apparent mismatches found during phase 1 were a queue defect, now fixed: NINJA GAIDEN Sigma (2091), Sigma 2 (2092) and 3: Razor's Edge (2093) display different LaunchBox URLs that serve identical bytes (the NINJA GAIDEN Master Collection PS4 front, their shared physical package). The review unit therefore groups them; each identity keeps its own URL, and the ledger re-verifies each URL. An earlier note blaming cover-source-audit.mjs precedence was wrong: the audit matches the app.
- **Fetching limits:** 12 GameFAQs images cannot be fetched by the audit (GameFAQs blocks automated requests). The gallery test-loads every image in the browser and records failures in its export.
- **CLAUDE.md** cites 2,068 INCLUDED identities (from the dossier factory run). The current finalized runtime census has 2,755; this baseline uses the runtime census.

## Not done (next phase, pending owner go-ahead)

Owner review of the queue in the gallery; then targeted recovery for the missing, broken, not_authentic and REPLACE units, using the existing engines against scratch target lists. No bulk replacement campaign has started.

## Integrity hardening (PR #150 follow-up, 2026-12-11)

- APPROVE requires a fingerprinted image that loaded in the current gallery session (button, keyboard and import paths). The ledger additionally re-downloads each identity's URL and rejects mismatched or unreachable bytes.
- The queue records `coverInputsHash`; the ledger rejects every decision if cover or census inputs changed after the baseline.
- Accounting is checked against the complete finalized census (2,755), including audit rows that are missing or no longer included.
- A generic quarantine bucket blocks any identity whose audited image differs from the app's runtime choice (0 at this baseline).
- `audit-out/perfect-shelf/READ_ONLY_PHASE` stops the cover audit workflow from publishing runtime gate changes. The bot's timestamp-only refresh (384feaf) was reverted to PR #149's file.
- 28 regression tests: `node tools/perfect-shelf-integrity-test.mjs`.
