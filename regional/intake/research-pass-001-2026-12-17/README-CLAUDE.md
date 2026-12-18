# Shelf Check regional research — handoff 2, pass 001
Date: 2026-12-17 • Census build: shelfcheck-v248 • Branch: census/regional-scope-2026-12-17 • PR #164 (draft)

## Read this first
Research proposals only. Independently verify every positive finding before moving it into the regional evidence layer. Do not merge/deploy or change census membership, ownership, prices, dossiers, HLTB or artwork based on this file. World stays default. Do not treat absence of a match as import-only. US and NA remain distinct. The original input row fields/evidence/priorLeads are preserved unchanged; proposed findings are separate.

## Coverage
| Queue | Reviewed | Identities with proposed evidence | Positive findings | No qualifying finding this pass | Not yet reviewed |
|---|---:|---:|---:|---:|---:|
| Fully unresolved (15) | 15 | 11 | 13 | 4 | 0 |
| Confirmed international, NA unknown (569) | 49 | 16 | 16 | 33 | 520 |
| Total | 64 | 27 | 29 | 37 | 520 |

18 identities have proposed North American evidence (8 US-specific, 10 NA-only), including two members of Robotics;Notes Double Pack; 9 originally unresolved identities have international proposals (11 regional findings across them). If every proposed NA identity passes independent verification, provisional NA scope would increase from 2,324 to 2,342. This is not an applied change. Do not sum multiple regions as distinct games. If all 11 unresolved identities pass, unresolved drops from 15 to 4.

## Files
- results/research-queue-unresolved-015-pass-001-results.{json,csv} — all fifteen rows; original decision history preserved. Four held: YIIK (still in production), Blast Brigade (other-platform shipping only), Vesper (PS4 shipment unproven), Underhero (physical PS4 product shown, exact region still unverified).
- results/research-queue-us-unverified-569-pass-001-results.{json,csv} — original first 49 rows in input order, including 16 potential NA additions. The other 33 are searched, not proven exclusive or absent.
- next/research-queue-us-unverified-unreviewed-520.{json,csv} — untouched rows 50–569; no duplicate reviewed IDs. Use as subsequent-pass input. Not-found rows remain eligible for later reconsideration.
- manifest.json — counts and source ZIP SHA-256.

Each JSON contains a flat findings list (one per positive regional proposal or a not_found row) plus original identity records with the proposed findings appended; the matching CSV is a convenience view with one row per finding. Use JSON as authoritative. No prior accepted evidence from previous handoff has been resubmitted as new evidence.

## Verification notes
- At least two distinct source domains are supplied for each positive finding. Primary and corroborating links may cover different elements (region, payload, actual shipment, language).
- Source material was read via indexed web pages/excerpts; some direct source checks were blocked. Treat all candidates as pending Claude's independent direct-page verification, not final accepted evidence. Explicitly flagged edition/rating or barcode ambiguities remain in notes. Do not use seller geography, digital storefronts or ESRB alone.
- package_only identifies a member of the *existing named census package*, not new standalone releases. Re-check package mapping when applying evidence; no new identities proposed.
- English marked yes only when evidence states support for the exact edition; unknown doesn't mean unplayable.
- Caution: Batman is a season-pass disc with later episodes downloaded. Regional finding only; preserve original curation and disc-completeness rules.
- Journey Collector's Edition PS4 contemporary reporting explicitly distinguishes European physical vs North American digital. Do not mistake a US reseller for a NA edition. JackQuest's generic PriceCharting market grouping conflicts with identified Red Art European edition; hold until actual NA edition evidence is found.
- All not_found URLs are reviewed leads, not accepted evidence. Prior leads intentionally retained separate. Preserve rejected/deferred reasons.
- No version bump, deployment, ownership, count or PR changes made by this pass.
