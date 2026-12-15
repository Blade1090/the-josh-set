# Operation Perfect Shelf: overnight artwork recovery, 2026-12-14 → 15

Authorized directly by Josh for the night of 2026-12-14. Branch `claude/perfect-shelf-overnight-2026-12-14`, cut from main 9da078d (production v242).
**Nothing was approved, promoted, merged or deployed.** Every candidate below waits for your decision.

## Summary
| | Completed | Notes |
|---|---|---|
| Unique identities inspected or researched | **2,049** | 1,756 visually inspected + 293 outstanding researched (the two sets do not overlap) |
| Outstanding identities researched (phase 1) | 293 / 293 | 26 owner-deferred identities were left alone, as instructed |
| Detector-verified covers visually inspected (phase 2) | 1,756 / 1,756 | each one rendered on a contact sheet and recorded |
| New problems found among the verified covers | **153** | added to the backlog as group 5 and researched |
| Galleries ready for your review | **2** | replace-021 (101 identities, 151 candidates) and rectify-025 (2 identities) |
| Perspective corrections that succeeded | 2 of 111 attempted | 0/65 rim crops, 2/46 angled-photo corrections |
| Unsuitable or recycled candidates stopped before a gallery | **≈410** | 245 failed visual QC + 168 already offered or shown (refused automatically) |
| Identities still without a candidate | 343 | 250 outstanding + 93 newly flagged; plus 26 deferred |

"Candidate" means discovered and QC'd by me. None of them is approved until you accept it in the gallery.

## Phase 2: visual inspection of the 1,756 detector-verified covers
153 covers fall below your standard even though the detectors passed them (`phase2-inspection-verified.json`, `phase2-flagged-ids.json`):

| Problem | Count |
|---|---|
| Provisional art (RP box, PEGI "Provisional", "Art not final") | 79 |
| Case border / plastic rim around the art | 61 |
| Photo of a shrink-wrapped case (glare) | 5 |
| Low quality | 4 |
| Blurry | 2 |
| Possibly not packaging art | 1 |
| Wrong game (#884 Outward shows OlliOlli art) | 1 |

OCR (Windows) cross-checked the visual pass. It caught nothing the visual pass had missed, apart from one false positive (a DLC called "Legal Action Pending"), and it missed several small "Provisional" labels.

## Gallery replace-021: 101 identities, 151 candidates (new source art)
Open it with `tools\open-cover-review.cmd replace 021`.
- Identities: 41 outstanding (10 where you rejected the image shown, 16 missing art, 15 newly flagged) and 60 phase-2 flags.
- Sources: LaunchBox 76, PriceCharting 55, eStarland 19, repository 1.
- All 243 images (151 candidates + 92 current fronts) were verified loading in the gallery page.
- Every candidate passed the `FLAT_FRONT` detector screen, a side-by-side visual check against the current art, and a zoomed check of the rating corner (plus OCR for round 022).
- Edition and region notes appear on the cards. Examples:
  - Horizon Zero Dawn Complete Edition, Kingdom Come Royal, Pillars II Ultimate, Stardew Collector's and Hitman Steelbook: confirm the edition;
  - Saints Row IV Re-Elected & Gat out of Hell is the shared physical package;
  - the Don't Starve Mega Pack;
  - Russian and Japanese releases.
- One record per identity: candidates found in later rounds for the same identity were added to the same card.

## Gallery rectify-025: 2 identities (perspective-corrected)
Open it with `tools\open-cover-review.cmd rectify 025`.
- The candidates are #3282 Pinkman+ and #2243 Irem Collection Volume 1. Each is corrected from an angled source photo, with its lineage recorded in `derivedFrom`.
- The images are local and gitignored (`work/rectify-025/`), like every earlier rectify batch. They can be rebuilt from the candidates file.

## What was stopped before reaching you (prevented)
| Stage | Rejected | Main reasons |
|---|---|---|
| Rim crops of bordered verified covers (rectify-021) | 65 / 65 | the case rim was still visible; in places it is translucent over the art |
| LaunchBox round 022 | 42 / 123 | provisional art (≈25), PS VR banner mockups (4), key or storefront art, duplicates, wrong edition |
| Round 021 non-LaunchBox | 11 / 35 | RP boxes, case rims, wrong game (Saints Row 2022, original Hello Neighbor), no improvement |
| Rounds 023 + 024 | 83 / 135 | case rims (≈30), provisional or RP (≈30), no improvement, duplicates, sample (見本), wrong game (DW9 vs Empires) |
| Angled-photo corrections (rectify-025) | 44 / 46 | the blue case rim or the spine survived the correction |

Each rejection is logged in `campaign/research-log-02x.json` (`excluded_after_visual_review`) and in `phase3-qc.json`, so the same image is never offered again.

## Per-source results (rounds 021–024)
| Source | Passed detector | Flagged | No match | Notes |
|---|---|---|---|---|
| LaunchBox (new; read-only public export) | 110 | 13 | 245 | best source tonight; 42 removed by visual QC |
| PriceCharting (+ variants) | 135 | 78 | 133 | many images are case renders with a rim; 78 removed by visual QC |
| eStarland | 63 | 6 | 211 | **372 lookups blocked** (bot challenge / owner lookup needed) |
| Red Art | 0 | 371 | 305 | almost always angled or case renders |
| Wikipedia | 0 | 139 | 241 | infobox images are mostly not flat PS4 fronts |
| Limited Run | 1 | 68 | 258 | angled product shots |
| Stores | 0 | 22 | 371 | |

**Blockers (not bypassed):**
- MobyGames: no API key on this machine.
- IGDB: needs Twitch credentials.
- eStarland: product pages are bot-challenged.
- GameFAQs: not used.
- HowLongToBeat: never fetched.

## Curator questions raised during the inspection (census not changed)
- **Packaging reads PS VR required or PS VR game:** #24 A-Train Express, #147 Battlezone, #210 Budget Cuts, #1651 Last Labyrinth, #2687 Paranormal Activity, #1333 Tokyo Chronos.
- **#691 Lara Croft and the Temple of Osiris:** the cover reads GAME DOWNLOAD CODE.
- **#2763 Warui Ousama To Rippana Yuusha:** shows the US NIS America package, which is also #3000 The Cruel King and the Great Hero. This is a possible duplicate identity.
- **#1132 Star Wars Episode I: Racer:** shared Racer & Commando Combo art.
- **#1387 Untitled Goose Game:** the edge may be cut.
- **#884 Outward:** shows the wrong game (a candidate in replace-021 fixes it).
- **16 fronts without a rating box:** confirm each is the physical package. They are listed in `phase2-inspection-verified.json` (`curatorNote`).

## Remaining
- **343 identities:** no suitable candidate yet, after the free sources were exhausted. They are listed as `MANUAL_INTERVENTION` in `quality-003/unresolved-recovery-backlog.json`. They are not marked complete.
- **26 owner-deferred:** untouched.
- **104 identities in review:** waiting for your decisions in the two galleries.

## Protection and integrity checks (run at every checkpoint and before handover)
- `tools/perfect-shelf-recovery-test.mjs`: **56 passed**, including "no image offered in two galleries".
- `APPROVED_DISPLAY_OK 670/670 originals 112/112`: all 782 approved covers are still served with unchanged image, hash and mapping.
- Cover regression gate against main's `cover-visual-audit.json`: **SUBSET_OK** (GOOD gained 0, lost 0).
- None of the following was changed:
  - runtime artwork mappings, the service worker, the build number or published audit files;
  - census, ownership, pricing, HLTB, wishlist, GameEye or Shelf Roulette data.
- main and production v242 were not modified. Nothing was merged or deployed.

## Tool changes (campaign branch only)
- `tools/perfect-shelf-campaign.py`: a new read-only `launchbox` source. It uses LaunchBox's public `Metadata.zip`, takes PS4 "Box - Front" images only and never "Reconstructed" ones, and caches its index under the gitignored `work/`.
- `tools/perfect-shelf-quality-candidates.py`: a new `--also-ids` option makes visually flagged verified covers group-5 backlog targets.
- New `tools/perfect-shelf-contact-sheets.py` and `tools/perfect-shelf-ocr.ps1`, used for the phase-2 inspection.
- Gallery consolidation: replace-022, -023 and -024 are kept as records only (`consolidatedUnits`), and their candidates are offered once, in replace-021.

## Resume point
1. Review **replace-021**, then **rectify-025**. Export the decisions and feed them to the existing accept and promote tools, but only on your instruction.
2. Next research ideas for the 343 still without a candidate:
   - a MobyGames key (free tier) in `%USERPROFILE%\.shelfcheck\mobygames-api-key.txt`;
   - IGDB credentials;
   - a manual eStarland lookup for the 372 blocked pages.
3. Rerunning a round with the same command resumes it; settled (identity, source) pairs are skipped.
