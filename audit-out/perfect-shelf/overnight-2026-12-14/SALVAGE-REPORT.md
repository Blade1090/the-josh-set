# Operation Perfect Shelf: salvage campaign (owner request, 2026-12-14)

Request: a serious artwork attempt for every one of the 472 outstanding identities. Includes corrections of authentic packaging; detector failures may not be used to discard images; several options are shown together; the 26 deferred identities go in a separate reconsideration gallery.

Nothing was approved, promoted, merged or deployed. All 782 owner approvals are untouched.

## Outcome

| Status | Identities |
|---|---|
| In a gallery from earlier work (replace-021, rectify-025) | 103 |
| New salvage galleries (replace-030, 031, 032) | 329 |
| Deferred reconsideration gallery (replace-033) | 26 |
| No usable source image (blocker documented) | 14 |
| **Total** | **472** |

## Galleries

Open each one in this worktree, for example with `tools\open-cover-review.cmd replace 030`.

| Gallery | Identities | Options | Originals | Corrections | Images checked |
|---|---|---|---|---|---|
| replace-030 | 140 | 848 | 249 | 599 | 923, all load |
| replace-031 | 139 | 981 | 334 | 647 | 1,122, all load |
| replace-032 | 50 | 315 | 140 | 175 | 318, all load |
| replace-033 (reconsideration) | 26 | 188 | 65 | 123 | 202, all load |

- **replace-030:** missing artwork, then identities whose current image you rejected, then detector-flagged covers.
- **replace-031:** detector-flagged covers, then covers that failed the overnight visual inspection.
- **replace-032:** identities found only under their physical package name. These are mostly compilations: Atari Recharged 1–4, Grandia HD Collection, Lunar Remastered Collection, Shadowrun Trilogy, The Journey Down Trilogy, The Great Ace Attorney Chronicles, ExZeus, Gleylancer & Gynoug, Space Elite Force 2 in 1, Citizens Unite, Prototype Biohazard Bundle and Naruto Storm Trilogy/Legacy. Each card says which package carries the game.
- **replace-033:** the 26 deferred identities. Only changed images are offered: corrections, and new sources not shown before. Your instruction is recorded in `recovery/owner-reconsiderations.json` as a re-offer authorization for this batch only. Accepting an image there still needs its own supersede record.

**What each identity's options contain:**
- Every authentic front found, from any source and any region. An original image already offered or decided is never re-offered unchanged.
- Corrections of each image, including the image displayed now. A correction is one of:
  - perspective correction;
  - a crop to the front;
  - a 2.5%-per-side trim to remove the case rim;
  - for a flat front, the same trim on its own.
- At most 14 options per identity: passing images first, then the largest.
- The gallery notes give the region or edition, any detector check that failed (kept as a note only), and the earlier reason for any image I had excluded overnight.

**Corrected images and other machines.** The corrected images are stored only in the gitignored `audit-out/perfect-shelf/work/salvage/` folder, as with earlier rectify batches. So corrections display only on this machine; original images load from their source sites.

## Sources

| Source | Status | Result |
|---|---|---|
| VGCollect | New, public, allowed by robots.txt | 357 PS4 box scans for 244 identities |
| The Game Collection (UK), iam8bit, Just For Games (FR), Video Games Plus (CA) | New Shopify stores | 67 images |
| LaunchBox, wider matching | Alternate names, spacing-insensitive titles, shorter titles | 66 images |
| Package names | PriceCharting, LaunchBox, VGCollect and 9 stores, searched for the 64 identities with nothing under their own title | 50 resolved |
| Every image recorded in all earlier galleries and logs | Re-used, including images I excluded overnight | 74 such images re-offered with their earlier reason as a note |

**Blocked, and not bypassed:**
- MobyGames: no API key on this machine.
- IGDB: needs Twitch credentials.
- eStarland, The Cover Project and Suruga-ya: bot challenge.
- Play-Asia: search disallowed by robots.txt.

## Visual check

I looked at every row, and 173 images were removed and logged (`campaign/research-log-029.json`):
- back covers, screenshots and multi-item spreads;
- wrong platform: PS Vita and Switch cases;
- wrong game: Smoots on Spacewing War, the original Hello Neighbor on Hide & Seek, and Luminous Avenger iX on Mighty Gunvolt Burst;
- other products: Guacamelee One-Two Punch.

Salvage attempts that merely look rough were kept for you to judge.

## The 14 identities without a usable source

Details are in `salvage-blockers.json`. Each one was searched under its own title in every source, and again under its package names.

- **No image in any free source:** Empire of Angels IV, Fury Unleashed, Rym 9000, Shadow of Loot Box, Smashing the Battle: Ghost Soul, Wife Quest, YIIK.
- **Hamidashi Creative:** Japan-only, and the Japanese retailers are bot-challenged.
- **Habroxia 2:** the only image is a promotional bundle photo.
- **Underhero:** the only image shows the collector box.
- **TramSim: Console Edition:** nothing found, and its recorded front no longer loads.
- **Quintuplets Five Memories and Super Perils of Baking:** the only image was already offered in replace-001.
- **Mighty Gunvolt Burst:** a curator question. Which physical package carries it?

## Questions for you as curator

These are unchanged by this campaign:
- the VR-required packages;
- Lara Croft and the Temple of Osiris (GAME DOWNLOAD CODE);
- #2763 / #3000, which may be duplicates;
- Mighty Gunvolt Burst's package.

## Checks

- Recovery test: 56 passed. One check now accepts an image that my own visual QC excluded earlier, but only when the log records the owner-requested re-offer. Owner decisions are never re-offered.
- `APPROVED_DISPLAY_OK 670/670 originals 112/112`.
- Cover regression gate: SUBSET_OK.
- No file outside `audit-out/perfect-shelf/` and `tools/perfect-shelf-*` differs from main.
- The tool is `tools/perfect-shelf-salvage.py`. Its subcommands are `vgcollect`, `stores`, `launchbox2`, `packages` and `build`.
