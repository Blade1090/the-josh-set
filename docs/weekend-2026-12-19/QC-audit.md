# Quality-control audit (Q01-Q05), 2026-12-19

`node tools/qc-audit.mjs` loads the real app headless, read-only, and writes `qc-audit.json` (full lists).
Census 2,903 INCLUDED.

## Health
- App boot to first stats: **5.9 s** headless. **0 page errors, 0 failed or 4xx local requests.**
- Every local cover file the app would display exists (0 missing). 2,042 covers are remote URLs, which this offline
  audit can't check (limitation).
- 0 alias collisions (no alias resolves to two identities), 0 aliases shadowing another identity's title, 0 duplicate
  titles. Every INCLUDED identity resolves a dossier.
- PWA: precache consistency and update tests pass (see the test results in REPORT.md).

## Data gaps (reported, not filled: filling needs research, never guesses)
| Gap | Count | Note |
|---|---|---|
| No cover at all | 5 | 210 Budget Cuts, 484 FFXIV: A Realm Reborn, 1451 World Poker Championship, 3146 Sparkster, 3311 TramSim. Already on `audit-out/cover-missing-list.json`; COVER NEEDED policy (no mockups). |
| No price | 31 | All from recent data batches (ids 3191-3362): new identities that predate a price refresh. |
| No HLTB main-story time | 502 | Includes Q05 The Cruel King and the Great Hero (3000). HLTB robots restriction applies, so no bulk scrape. |
| No regional record | 4 | The four unresolved identities (R01). |
| No discovery tags | 32 | Identities without a dossier note text to derive tags from, or whose text matches no rule. |
| HLTB outlier | 1 | 2069 3D Billiards & Snooker 0.18 h (11 min), plausible for a billiards game; left. |

## For curator review (no change made)
- **QC-1 Budget Cuts (210) is INCLUDED, but may be PSVR-required.** GameStop's catalog lists it as "Budget Cuts PSVR -
  PlayStation 4", and curation pass #6 excluded comparable VR-native games as PSVR_REQUIRED. Inclusion is not changed;
  see DECISIONS D-007.
- **QC-2 Catlateral Damage: Remeowstered (2787)** shows the dossier written for "Catlateral Damage" (found through the
  alias). Dossiers are never regenerated without instruction; see D-008.
- **Q04 Trouble on Blobolonia (3280)**: its NA evidence includes a research-ledger row pointing at PriceCharting's
  *A Boy and His Blob* (2009 game) page, from `audit-out/perfect-shelf/decisions/2026-12-15-candidates-replace-021.json`.
  NA status does not depend on it: the A Boy and His Blob Retro Collection package row also confirms it. Accepted
  evidence is not removed without review; see D-009.
