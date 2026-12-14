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

## Checkpoint 2 (2026-12-11): round 1, retrying unfinished retained research
**Command:** `python tools/perfect-shelf-campaign.py round 002 pricecharting`. It is resumable: final outcomes are skipped, and persistent HTTP 429s stop the round cleanly.

**PriceCharting retried for 46 titles** (3 s pace; no rate limiting this time):
- 33 candidates for 29 titles.
- 17 with no exact PS4 product (final).

**eStarland:** the 8 "image URL unknown" entries are closed as owner-assisted lookups. Their product pages are bot-challenged and are never fetched.

**Visual review of all 33:**
- **Excluded (12), with reasons in `campaign/research-log-002.json`:**
  - Limited Run logo over the case: Dragon Fantasy, The Coma 2.
  - Photos rather than fronts: Kizuna AI, Beyond Enemy Lines 2, Dogchild, Spacewing War.
  - Partial or angled renders: BROK, Darius Cozmic.
  - Promo mock-up: Chants of Sennaar.
  - Unclear front: Gekido.
  - Correction refused by the engine: Caveman Warriors, Silt.
- **Corrected with the existing engines** and kept only in their corrected form: Manifold Garden and Super Robot Wars X (crop); Sonic Racing: CrossWorlds, Night Book and Twin Breaker (perspective).

**New galleries (new images only; the test checks that no image is offered twice):**

| Gallery | Open with | Contents |
|---|---|---|
| `replace-002` | `tools\open-cover-review.cmd replace 002` | 14 straight fronts for 12 titles. Missing covers: Chaos on Deponia, Monopoly Madness, Super Robot Wars V, Tsukihime. Region notes on cards: PAL, JP, Asian English. |
| `rectify-003` | `tools\open-cover-review.cmd rectify 003` | 5 corrected fronts. Missing covers: Manifold Garden, Sonic Racing: CrossWorlds. The previews are in the gitignored `work/rectify-003/`; regenerate with `python tools/perfect-shelf-tweak.py 003 --rectify 238,2011,1375,3196,3179,3185,2344 --from 002`, then reapply the visual-review pruning recorded in the log. |

**Backlog after round 1** (175): AWAITING_REVIEW 83, NEW_SOURCE_NEEDED 72, OWNER_DEFERRED 13, NEVER_RESEARCHED 7.

## Checkpoint 3 (2026-12-12/13): rounds 2 and 3, and corrections of displayed images
**Round 2: the 7 never-researched titles** (`round 003 pricecharting,limitedrun,estarland --step NEVER_RESEARCHED`, log `campaign/research-log-003.json`).
- Found 6 candidates, including a base-title PriceCharting listing for 8-Bit Adventure Anthology.
- None survived review: Limited Run renders with the store logo over the case (8-Bit Adventure Anthology, Aaero, Fallen Legion; correction refused), and Bleed's render with the disc over the case.
- No replace-003 gallery was opened.

**Corrections of the image displayed now:** new `--from current` mode in `tools/perfect-shelf-tweak.py`, gallery **rectify-004**.
- Sources: angled product shots and case photos on display (Aaero, Bleed, Braveland Trilogy, Scourge Bringer and others).
- 4 clean: Aaero and Bleed (crop); Braveland Trilogy and Scourge Bringer (perspective).
- Refused: ADK Tamashii, Below, N++, Redout (photos or full-bleed images).

**Round 3: new sources for NEW_SOURCE_NEEDED** (`round 004 stores,wikipedia --step NEW_SOURCE_NEEDED`, log `campaign/research-log-004.json`).
- **Publisher stores** (public Shopify search, allowed by robots.txt): Strictly Limited Games, eastasiasoft, Super Rare Games, Premium Edition Games, Funstock.
  - 9 PS4 products found.
  - The four standard-edition Strictly Limited renders were perspective-corrected into gallery **rectify-005**: Blast Brigade, Rolling Gunner, Steel Empire Chronicles and Vesper.
  - The collector's and limited edition bundle photos were excluded.
- **English Wikipedia** infobox images (the infobox `image =` field, because the PageImages API omits non-free files):
  - 22 found, none a PS4 retail front (key art, logos, Mega-CD and PS3 boxes). All excluded.
  - The first pass had used PageImages only; those 25 entries are marked superseded in the log.

| Gallery | Open with | Contents |
|---|---|---|
| `rectify-004` | `tools\open-cover-review.cmd rectify 004` | 4 corrected versions of displayed images. Regenerate the previews with `python tools/perfect-shelf-tweak.py 004 --rectify 36,25,155,183,201,1676,969,2342 --from current`. |
| `rectify-005` | `tools\open-cover-review.cmd rectify 005` | 4 perspective-corrected Strictly Limited fronts. The source batch, replace-004, was dropped after review. The previews are in the gitignored `work/rectify-005/`, and the candidate file records each source URL and sha256. |

**Backlog after round 3** (175): AWAITING_REVIEW 90, NEW_SOURCE_NEEDED 72, OWNER_DEFERRED 13.

## Checkpoint 4 (2026-12-13): Red Art Games
**Further publisher stores probed:**
- Red Art Games has no Shopify search, but its PS4 category is public and allowed by robots.txt.
- None of the other 16 hosts probed offered a usable public product search. Two are blocked: Play-Asia returns 403, and Special Reserve redirects to Devolver, which returned 429.

**Red Art Games:**
- **Catalogue:** 172 products, crawled once and retained in `campaign/redartgames-ps4-catalog.json`.
- **Product galleries:** 11 identities matched, giving 130 gallery images (log `campaign/research-log-005.json`).
- **Correction:** the rectifier, run on them, produced 19 corrected images.
- **Visual review:** 7 are genuine fronts → gallery **rectify-006**: Gekido, Godstrike, Project Starship, Splasher, Super Zangyura, Fullblast and Lost Ruins. All are about 430×540, PAL.
- **Excluded:**
  - 8 back covers.
  - 2 images of other games from related-product tiles; the scraper now keeps only the product's own image name.
  - A Spacewing War gameplay screenshot that the rectifier wrongly accepted.
  - A lower-resolution Braveland Trilogy front.
- **Known engine weakness (not fixed today):** the rectifier can accept a screenshot whose top strip is blue. Because of it, every gallery stays checked by eye.

| Gallery | Open with | Contents |
|---|---|---|
| `rectify-006` | `tools\open-cover-review.cmd rectify 006` | 7 corrected Red Art fronts. To regenerate: rerun `python tools/perfect-shelf-campaign.py round 005 redart --step NEW_SOURCE_NEEDED,AWAITING_REVIEW` in a fresh checkout without its log, then `python tools/perfect-shelf-tweak.py 006 --rectify <ids> --from 005`, then reapply the logged pruning. |

## Checkpoint 5 (2026-12-13): retained reviewed-alias PriceCharting images
**Source:** `audit-out/pricecharting-alias-cover-recovery.json`.
- It holds images for 8 backlog identities, matched through reviewed aliases.
- The old strict gate rejected them, and none had been offered.
- Screened without new searches (log `campaign/research-log-006.json`).

**Results:**
- **Kept 2 straight fronts → gallery replace-006** (`tools\open-cover-review.cmd replace 006`): The First Tree (410×512) and Shikhondo: Soul Eater (sealed case, straight-on).
- **Excluded 6:**
  - Maldita Castilla: promotional bundle shot.
  - Corpse Killer: low-resolution angled photo.
  - Oddworld New 'n' Tasty, Organ Trail and Stealth Inc: Limited Run store logo over the case; correction refused.
  - Panzer Dragoon: the correction left the spine and part of the logo.

**Backlog now:** AWAITING_REVIEW 93, NEW_SOURCE_NEEDED 69, OWNER_DEFERRED 13.

## Checkpoint 6 (2026-12-13): PriceCharting title variants; free sources exhausted
**Round 007:** PriceCharting searched on shorter title forms (`round 007 pricecharting_variant --step NEW_SOURCE_NEEDED`).
- 28 titles had a usable variant: 22 no exact product, and 6 matches whose images had all been excluded in earlier rounds. No gallery was opened.
- **Fix:** that round showed the duplicate guard ignored excluded images. It now refuses any image excluded after visual review, and a new regression test checks that no gallery ever offers one (recovery tests 51).

**Where research stands:** every free, policy-compliant source has been tried for every backlog identity, and every outcome is logged. Sources tried:
- Retained data: PriceCharting (title, reviewed aliases, title variants), eStarland sitemap, Limited Run, LaunchBox and GameEye.
- Publisher stores: Strictly Limited Games, eastasiasoft, Super Rare Games, Premium Edition Games, Funstock and Red Art Games.
- English Wikipedia.

Sources not used, and why:
- Play-Asia, eStarland product pages, Amazon and GameFAQs: bot-protected.
- MobyGames, IGDB and TheGamesDB: their APIs need an account and key, which is outside this campaign's authorization (no new accounts without the owner).

**Owner actions that unblock more covers:**
1. **Review the open galleries.** They hold 93 identities in total.
   - Undecided candidates: replace-001 (66 identities), replace-002, replace-006.
   - Corrected fronts: rectify-003, rectify-004, rectify-005, rectify-006.
   - Export decisions as usual; the release branch records and promotes them.
2. **eStarland lookups.** The image name appears only on the bot-challenged product page. Open the page, copy the box-front image URL into a suggested URL, and the engine screens it.

| Identity | eStarland product page |
|---|---|
| Back to the Future: The Game | https://www.estarland.com/product-description/Playstation4/Back-to-the-Future-The-Game/48898 |
| Below | https://www.estarland.com/product-description/Playstation4/Below-Steelbook-Edition/73233 |
| Cabela's African Adventures | https://www.estarland.com/product-description/Playstation4/Cabelas-African-Adventures/53091 |
| Dead Alliance | https://www.estarland.com/product-description/Playstation4/Dead-Alliance/53751 |
| Fight'N Rage | https://www.estarland.com/product-description/Playstation4/FightN-Rage/76371 |
| Minecraft: Story Mode - A Telltale Games Series | https://www.estarland.com/product-description/Playstation4/Minecraft-Story-Mode-The-Complete-Adventure/52420 |
| OlliOlli | https://www.estarland.com/product-description/Playstation4/OlliOlli-Epic-Combo-Edition/51552 |
| Redout | https://www.estarland.com/product-description/Playstation4/Redout/53064 |
| Samurai Shodown VI | https://www.estarland.com/product-description/Playstation4/Samurai-Shodown-VI/62372 |
| Super Robot Wars V | https://www.estarland.com/product-description/Playstation4/Super-Robot-Wars-V/58215 |
| Super Robot Wars X | https://www.estarland.com/product-description/Playstation4/Super-Robot-Wars-X/58217 |
| The Great Ace Attorney 2: Resolve | https://www.estarland.com/product-description/Playstation4/Great-Ace-Attorney-Chronicles/64959 |
| The Great Ace Attorney: Adventures | https://www.estarland.com/product-description/Playstation4/Great-Ace-Attorney-Chronicles/64959 |

3. **Optional:** authorize a free MobyGames or TheGamesDB API key for the 69 NEW_SOURCE_NEEDED identities.

## Checkpoint 7 (2026-12-12): API access checked; MobyGames source ready
The owner authorized free API access to TheGamesDB and MobyGames: no payment details, no auto-renewing trials, credentials kept out of GitHub. Neither key can be obtained without the owner.

- **MobyGames.**
  - Keys come only through https://www.mobygames.com/api/subscribe/, which needs a registered account (Login/Register). The API documentation offers "options for hobbyists" but does not say whether any option is free.
  - The non-commercial limit is 720 requests an hour, at most 1 a second. v1 stays available until at least March 2027. New applications are asked to use v2.
  - The site sits behind a Cloudflare bot check, which we don't bypass.
  - Covers come per country group and are labelled `Front Cover`, so the API can return regional PS4 box scans.
- **TheGamesDB.** `api.thegamesdb.net/key.php` shows a key only to a logged-in forum account, and the forum itself needs a login. No anonymous key or public data dump was found.

**Status, 2026-12-12: MobyGames access is PENDING EXTERNAL APPROVAL.**
- The owner created a MobyGames account and requested complimentary research API access (12 months). MobyGames is reviewing the application.
- No MobyGames API request has been made, and none will be made without the key.
- The owner will supply the key securely if the application is approved.

**When the key arrives:**
1. Save it as `%USERPROFILE%\.shelfcheck\mobygames-api-key.txt`, or in the environment variable `MOBYGAMES_API_KEY`. Never put it in the repository.
2. Run `python tools/perfect-shelf-campaign.py round 008 mobygames --step NEW_SOURCE_NEEDED`.
   - It paces itself to one request every 5.2 s, about 75 requests for 69 titles.
   - v2 returns covers within the game search, so that is roughly 7 minutes.
3. Run the rectifier and check every image by eye as usual.

**TheGamesDB** is not built: its box art is mostly the lead-region front, and getting a key needs a forum account.

**`mobygames` source** (`tools/perfect-shelf-campaign.py`):
- **API version.** It uses v2 by default. Set `MOBYGAMES_API_VERSION=v1` for the legacy API.
- **v2 shape.** It follows the official Postman collection:
  - `GET /v2/games?title=&platform=<PS4>&include=game_id,title,moby_url,covers` with `api_key` as a query parameter.
  - Cover groups carry `countries[]`, `platforms[]` and `images[]`, each image with `type`, `image_url`, `width` and `height`.
  - The PS4 platform id is read from `/platforms` on the first call, because the docs don't give it.
- **Matching.** It keeps games whose title is the census title, alone or with edition words.
- **Covers offered.** Up to 3 `Front Cover` images per game: US first, then Canada, UK and Australia, larger first.
  - Cover groups of another platform are skipped.
  - A group with no stated platform is offered with a "confirm it is the PS4 release" note.
- **Uncertain fields.** The docs show `type` and `platforms` both as strings and as objects, so both forms are accepted.
- **Key handling.**
  - The key is never logged, and errors name only the API path.
  - With no key, the tool stops before touching any log.
- **Testing.** Checked against mocked v1 and v2 responses. It has not run live yet.

The 93 gallery candidates are unchanged and kept for the owner's Monday review, along with the eStarland lookups.

## Checkpoint 8 (2026-12-13): census-wide angled-cover audit
The owner asked for every displayed cover to be screened for an angled or slanted case render, including covers already classed GOOD, with Limited Run Games releases first.

**Coverage.**
- All 2,734 displayed covers were split into ten chunks of up to 300.
- Chunk 0 holds the 300 Limited Run-linked identities: a dossier that mentions Limited Run, or a limitedrun URL.
- The rest run REVIEW, WATCH and FALLBACK first, then GameEye-sourced.
- Each chunk went through `python tools/perfect-shelf-tweak.py NNN --rectify auto --from current --perspective-only --only <ids>`.
- Owner-approved identities and ACCEPT decisions are skipped automatically.
- Refinements of approved corrections were turned off for this audit (`--from current`).

**Tool fixes made for the audit** (tested; recovery tests are now at 52):
- `fetch()` now reads the repository's own `covers/` files.
- It accepts `application/octet-stream` image responses, checked by magic bytes. Before this, every GameEye image was refused as "not an image".
- New `review` subcommand: `python tools/perfect-shelf-campaign.py review rectify-NNN <round> id=reason ...`.
  - It drops units excluded after visual review.
  - It logs each exclusion with the corrected image's source and SHA.
  - It drops any candidate already offered in an earlier gallery.

**Results.**

| | Count |
|---|---|
| Attempts | 2,431 |
| Perspective corrections found | 429 |
| Refused by the rectifier's safety checks | 2,002 (mostly "no plain background") |

**Visual review.**
- Every correction was checked on before/after contact sheets.
- Each left edge was checked for spine remnants on zoomed strips.
- The top-left PlayStation logo was measured, to catch clipped fronts.
- 28 were excluded and logged in `research-log-008…017.json`:
  - 17 had a spine strip, with spine logo or text, left of the front. One of these also had a corner notch.
  - 11 had the left edge of the front cut (PlayStation logo clipped or rating box lost).
- 4 were already offered in earlier galleries.

**Galleries for the owner** (`tools\open-cover-review.cmd rectify NNN`): 397 corrections in total.

| Gallery | Corrections | Contents |
|---|---|---|
| rectify-008 | 47 | Limited Run-linked |
| rectify-009 | 27 | GameEye-sourced |
| rectify-010 | 30 | GameEye-sourced |
| rectify-011 | 42 | GameEye-sourced |
| rectify-012 | 56 | Mostly PriceCharting fronts |
| rectify-013 | 55 | Mostly PriceCharting fronts |
| rectify-014 | 64 | Mostly PriceCharting fronts |
| rectify-015 | 44 | Mostly PriceCharting fronts |
| rectify-016 | 30 | Mostly PriceCharting fronts |
| rectify-017 | 2 | Mostly PriceCharting fronts |

**Still owner-only.**
- Nothing is applied to the app.
- Authentic artwork, resolution and branding are kept.
- Watermarks are not removed, and no missing artwork is reconstructed.
- Most corrections are mild (a few degrees of slant). The owner judges each one as better or not.

## Checkpoint 9 (2026-12-14): rectify-008 accepted; galleries consolidated
- **rectify-008:** the owner accepted all 47 Limited Run-linked corrections. Export archived as
  `audit-out/perfect-shelf/decisions/2026-12-14-candidates-rectify-008.json`. Imported with `perfect-shelf-recovery-accept.mjs`
  (47 applied, 0 rejected) into `recovery/rectify-008-owner-decisions.json`. They are staged for promotion on a separate release branch;
  nothing is live.
- **Accept-tool rule added** (with a test; recovery tests 52 → 53). The tool required a REPLACE-type ledger decision, but the
  census-wide audit corrects covers that have no owner decision yet. A `corrected_current` candidate whose `derivedFrom` sha256
  equals the identity's displayed image may now be accepted:
  - when the identity has no owner decision; or
  - when its approved sha256 is that same image. This was RayForce's case: a refinement of the approved art.

  Any other owner verdict, or a correction of a different image, is still rejected. The browser-load, offered-sha and fresh-download
  checks are unchanged.
- **Consolidated galleries (owner request).** Units are copied unchanged: candidate IDs, sha256, source, derivedFrom and before/after
  images. Each carries a `sourceGallery` field. No image was regenerated, and none was already accepted or approved.

  | Gallery | Units | From |
  |---|---|---|
  | rectify-009-011 | 99 | 009 + 010 + 011 |
  | rectify-012-013 | 111 | 012 + 013 |
  | rectify-014-015 | 108 | 014 + 015 |
  | rectify-016-017 | 32 | 016 + 017 |

  The source files moved to `recovery/superseded/`, so the ledger counts each unit once. Open a gallery with
  `tools\open-cover-review.cmd rectify 009-011`. Export works the same way, and an export imports against the combined batch name
  (dry-run verified).
- **rectify-009-011:** the owner accepted all 99. The export is archived as `decisions/2026-12-14-candidates-rectify-009-011.json` and
  imported with 99 applied and 0 rejected. These are staged and not promoted.
- **rectify-012-013:** the owner accepted all 111. The export is archived and imported with 111 applied and 0 rejected. These are staged
  and not promoted.
- **rectify-014-015:** the owner accepted all 108. The export is archived and imported with 108 applied and 0 rejected. These are staged
  and not promoted.
- **rectify-016-017:** the owner accepted all 32. The export is archived and imported with 32 applied and 0 rejected.
- **All 397 promoted on the release candidate** (2026-12-14, owner approval: "Rectify 008–017 are approved in their entirety").
  - Commit 2ae56f6 on `release/rc-2026-12-14`: layer 169 → 566, ledger APPROVE 680, regression gate 0 lost.
  - Report: `docs/maintenance/2026-12-14-perfect-shelf-release-397.md` on that branch.
  - This campaign branch keeps the decisions; it does not hold the promoted layer.
- **Remaining earlier candidates, consolidated (owner request).**

  | Gallery | Identities | Candidates | Source galleries |
  |---|---|---|---|
  | `replace-018` | 83 | 107 | replace-001, replace-002, replace-006 |
  | `rectify-018` | 19 | 19 | rectify-003 to rectify-006 |

  - There are **95 distinct identities**.
  - Seven identities are offered in both galleries, because their replacement and corrected images are different pictures: Splasher,
    Lost Ruins, Super Zangyura, Godstrike, Project Starship, Fullblast and Scourge Bringer. The promoter refuses an identity accepted in
    two batches, so only one choice can win.
  - Units are copied unchanged, with `sourceGallery`. Nothing already decided or in the approved layer is offered. The rectify-004
    corrections still derive from the covers displayed now, and all 19 local previews are present with matching sha256.
  - Open with `tools\open-cover-review.cmd replace 018` and `tools\open-cover-review.cmd rectify 018`. Promotion: `perfect-shelf-promote.mjs 018`.
- **Test invariant made staging-aware.** "The layer holds exactly the owner ACCEPTs" now applies to promoted batches; a batch whose
  ACCEPTs are only staged (rectify-008) must have none of its images in the layer (tests 54/54). `perfect-shelf-promote.mjs` and the
  test accept combined names (`009-011`). Dry run `node tools/perfect-shelf-promote.mjs 008 --dry-run`: 0 problems. Promotion awaits
  the owner's go-ahead on a release branch.

## Resume here
1. `git checkout campaign/perfect-shelf-weekend-002` in `C:\Users\josh\Documents\tjs-recovery-001`, then rebuild the ledger with `python tools/perfect-shelf-campaign.py ledger`.
2. ~~Round 1: RETRY_RETAINED~~ (done, checkpoint 2).
   - PriceCharting: re-fetch the product-page box-front image for the 46 identities whose PriceCharting outcome is not final. Use a polite rate, no challenge bypass, and the existing screening functions from `tools/perfect-shelf-recovery.py`.
   - eStarland: resolve the 8 "image URL unknown" entries.
   - Log every outcome to `campaign/research-log-002.json` (same entry format, `final` set).
   - Write the batch as `recovery/replace-002-candidates.json`, run the rectifier on it, check by eye, and open the gallery.
3. ~~Round 2: NEVER_RESEARCHED~~ (done, checkpoint 3).
4. **Round 3: NEW_SOURCE_NEEDED.** Publisher stores and Wikipedia are done (checkpoint 3). Publisher stores, Red Art Games, alias images and title variants are done (checkpoints 4–6). Free sources are exhausted; see the owner actions in checkpoint 6. Find a source not yet tried for these titles: a publisher store (other than Limited Run), a retailer listing image or a regional box front. Log every attempt.
5. **MobyGames** (pending external approval): when the owner supplies the key, follow checkpoint 7.
6. After every round: rebuild the ledger, run `node tools/perfect-shelf-recovery-test.mjs` and `node tools/perfect-shelf-integrity-test.mjs`, commit, and push this branch. Owner-accepted images are promoted on a separate release branch, never from here.

## Checkpoint 10 (2026-12-14): remaining earlier candidates corrected before review
The owner asked that the remaining earlier candidates go through the perspective-correction engine before review.
Raw angled, padded or mockup images are no longer offered.
- **Engine run:** `python tools/perfect-shelf-tweak.py 019 --rectify auto --from 018`. Every replace-018 source went through
  perspective correction and then the flat-front crop.
- **Limited Run render templates.** Most refusals were two fixed Limited Run case renders. In both, the case sits in the same pose every time.
  - **1383x1536 template** (Oxenfree, Plague Road and 23 others). It uses the Regions of Ruin recorded boundary already in `MANUAL_FRONT`.
    - It is applied only where a per-image check confirms that the background is just outside the right and top edges and the case is
      just inside on every sampled row.
    - Eight renders in other poses failed that check and are not offered.
    - On this template the Limited Run logo is printed over the bottom-right case corner, roughly 50x40 px. It is never retouched,
      so those candidates are screen-FLAGGED (`promo_logo_in_corner`) and their card note says why.
  - **1306x1450 template** (Toy Soldiers HD, Turok 3, Sam & Max, Nobody Saves the World). The automatic quad was right, but the
    banner check used the 225 hue limit. These now use the engine's own crease refinement as a recorded `creaseShiftPx`. Banner verified
    edge to edge; no logo on the case.
- **Regenerated gallery `rectify-019`:** 50 identities and 54 candidates (29 with a passing candidate, 21 flagged only).
  - It includes the 19 rectify-018 units, carried forward unchanged.
  - It includes two already-clean flat fronts offered as they are: Super Robot Wars V and TSUKIHIME.
  - `replace-018` and `rectify-018` moved to `recovery/superseded/`. Neither was reviewed, and the owner should not review them.
- **Manual intervention:** `recovery/rectify-019-manual-intervention.json` lists 45 identities with the engine's reasons:
  - 31 photos or non-flat renders with no clean case outline;
  - 12 sources too small for a 300 px front;
  - 2 wrong platform or product.
- **Test change:** the gallery test now allows a consolidated gallery to carry forward an image the owner never decided on.
  It checks galleries in numeric order. Owner-decided images are still never re-offered. 54/54 pass.

## Checkpoint 11 (2026-12-14): rectify-019 accepted (50/50)
- **Owner decision:** the owner accepted all 50 rectify-019 identities. The export is archived as
  `decisions/2026-12-14-candidates-rectify-019.json`. Imported into `recovery/rectify-019-owner-decisions.json`: 50 applied,
  0 rejected.
- **Braveland Trilogy (#201):**
  - On 2026-12-11 the owner set DEFER on the uncorrected image, and the importer at first refused the new ACCEPT.
  - The owner then explicitly authorized superseding it. The authorization is recorded in `recovery/owner-reconsiderations.json`,
    tied to the identity, the deferred sha256, the batch and the exact accepted image.
  - The decision entry records `supersedes`. At promotion, the ledger keeps the DEFER in `history`.
- **New safeguard:**
  - `perfect-shelf-tweak.py --rectify auto` skips identities with an owner DEFER, unless that batch has a reconsideration request.
  - The recovery test fails any gallery from rectify-019 on that re-offers a deferred identity without one.
    A negative check confirmed it catches Braveland when the record is removed.
  - The importer accepts a DEFER supersession only through a matching record. Nothing else changed.
