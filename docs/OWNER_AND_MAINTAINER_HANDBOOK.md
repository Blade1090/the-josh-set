# ShelfCheck owner and maintainer handbook

**Purpose:** Make it possible for the owner or a future developer to understand, maintain and recover ShelfCheck without relying on the original AI conversation or a particular AI provider.

**Initial documentation review:** 2026-12-10. This guide is grounded in the repository's main-branch files inspected on that date. It describes the intended operating procedure and known implementation; a clean-machine recovery drill and live regression tests have not yet been performed as part of this documentation change. Treat runtime source and verified tests as authoritative, not old census counts or this document's examples.

## 1. What the application does

ShelfCheck is a static, installable browser application (progressive web app, or PWA). It helps the owner decide whether to buy a physical PS4 release, tracks owned games and physical compilations, and presents research and price guidance. The curated Josh Set is not a claim that every PS4 title ever released is included.

There are two different measures: playable identities that count toward the curated set, and physical products/cases that can satisfy one or more identities. A compilation is not an extra playable identity simply because it has a box. Keep collection milestones and catalog completion distinct; a corrected catalog can change the denominator without changing the number of physical cases owned.

## 2. Owner quick-start: protect the irreplaceable parts

There are two separate backups:

| What to preserve | How | Why |
| --- | --- | --- |
| Personal app state | In the phone app, open the hamburger menu → BACKUP. Save the downloaded shelfcheck-backup.json outside the phone, in two private locations. | Ownership, products, personal exclusions, wishlist and other state are not guaranteed to be in GitHub. |
| GAMEYE collection | Export the current collection CSV from GAMEYE and retain the dated original. | Independent evidence of physical ownership; it is not a substitute for all ShelfCheck-specific state. |
| Repository and Git history | Keep an independent local clone or mirror and an offline copy. | Rebuild the application, catalog, tracked covers, dossiers, and history if hosting or the GitHub account is lost. |
| Private reference material | Retain original PriceCharting snapshot/index and research exports privately, subject to source terms. | Reproduce discovery work without a new subscription. Do not publish these in the public repo. |

Back up after meaningful collection updates and before imports, restore attempts, phone replacement, PWA reinstall, site-data clearing or risky maintenance. Keep multiple dated copies. Confirm files open and are nonempty; a filename alone is not proof of a working backup.

### Export and restore on a new device

1. On the original device, open the working app and use **BACKUP**. Retain the file privately and note the displayed owned/needed and physical collection totals.
2. Open the intended ShelfCheck deployment on the replacement device. Let it load while online.
3. Use the hamburger menu → **RESTORE** and choose the saved JSON. The app reports whether the backup was accepted.
4. Compare owned counts, known owned items, compilations, wishlist, excluded-owned and personal rejected items, other-platform indicators and prices where applicable. Keep the original device intact until checks pass.
5. If a GAMEYE import is required, back up first, inspect unresolved matches, and compare counts again. Do not import blindly over the only good copy.

Implementation detail: app.js serializes the whole stateCache on BACKUP and checks that the restored JSON contains an owned array. state-guard-v043.js wraps saveState with merge protections: a populated old ownership/product array may be kept when an incoming one is empty; the richer price table can be retained. Restore is therefore not guaranteed to be an exact replacement or a way to intentionally clear all state. Prefer a clean separate browser profile/origin for recovery validation. Do not edit or clear the only good copy in an attempt to force a restore.

## 3. Repository backup and independent operation

The owner should retain access to the GitHub account and maintain a second copy under their own control. From a directory with sufficient space:

```sh
git clone --mirror https://github.com/Blade1090/the-josh-set.git shelfcheck-mirror.git
git -C shelfcheck-mirror.git fsck --full
git -C shelfcheck-mirror.git bundle create ../shelfcheck-history.bundle --all
git -C shelfcheck-mirror.git bundle verify ../shelfcheck-history.bundle
```

Store the bundle on independent storage. To refresh the mirror later, use `git -C shelfcheck-mirror.git remote update --prune`, then create a new dated bundle; keep previous bundles rather than overwriting the only copy. The bundle preserves Git objects/refs, not GitHub account settings, credentials, Actions logs, external image servers or any LFS payloads that might be referenced. Verify separately if such dependencies exist. Record the known-good commit hash and canonical production URL in private owner notes.

To recover from the bundle into a new working directory:

```sh
git clone shelfcheck-history.bundle shelfcheck-recovered
cd shelfcheck-recovered
git checkout main
python -m http.server 8000
```

Use `py -m http.server 8000` on Windows if needed. Visit http://localhost:8000/. Use a modern browser supporting service workers and DecompressionStream. Restore a copy of the personal backup on this origin, not over the original device. HTTP localhost is suitable for local PWA development; other remote deployments should use HTTPS.

A different static host can serve the repository's runtime assets if GitHub Pages is unavailable. Keep relative paths and the application scope together; ensure the start URL, manifest and service worker are correctly served. Test the exact new URL, because localStorage and service-worker caches are scoped to browser origin (and service workers to scope). Moving hosts does not automatically move the collection. Some cover images and research inputs are external and may not survive a host outage.

## 4. How it is put together

The following is a navigation map, not permission to rewrite everything. The numbered layers are historical patches; a newer-looking filename is not automatically active.

| Component | Actual files / location | Responsibility |
| --- | --- | --- |
| Entry point | index.html, app.css, fun-features-v103.css | UI and authoritative ordered list of loaded scripts. |
| Base app/data | app.js; data0.txt, data1.txt, data2.txt, data3a.txt, data3b.txt | Loads compressed base census, builds identity/alias/product maps, manages local state and rendering. |
| Census pipeline | census-*.js, curation-josh-set-pass-*.js, census-finalize.js | Registered census mutations and finalization; respect actual index.html load order. |
| State and protection | app.js, state-guard-v043.js, model-fix.js, state-reconcile-v044.js (inspect actual wiring) | Browser state and compatibility/merge protections. |
| Ownership / import | gameeye-reconcile-v001.js, gameeye-sync-v001.js, ownership-reconcile-*.js, collection-click-v062.js, collection-totals-v001.js | Ownership reconciliation, import feedback and collection display. |
| Personal curation | josh-reject-v001.js, other-platform-owned-v001.js, wishlist-v001.js | Rejection overlay, other-console ownership, wishlist. |
| Covers | covers-manifest.js, cover-overrides.js, cover-art-v080.js, covers/ | Runtime artwork selection and repository-hosted covers. |
| Dossiers and time | dossiers.js, dossier-overrides*.js, dossier-apply.js, shelfcheck-dossiers.txt, hltb-*.js, hltb-data.txt | Game information and playtime mappings. |
| Prices | price-*.js, public-prices-*.js, product-smart-v036.js, tools/price-*.mjs | Layered pricing and price-related audits. |
| Browse and extras | random-cycle-v001.js, shelf-roulette-v001.js, my-shelf-v001.js, fun-features-v103.js | Random selection, roulette and collection features. |
| Offline / installation | sw.js, manifest.webmanifest, icon.svg | PWA shell, versioned precache, bounded cover cache and install identity. |
| Research and QA | tools/, tools/lib/runtime-census.mjs, audit-out/, docs/ | Repeatable research, checks and evidence. |
| Hosting | .github/workflows/pages.yml | GitHub Pages static deployment from main; workflow handles deployment retries. |

The base data is concatenated base64, decoded and gzip-decompressed by app.js. The DATA structure includes identity rows (i), aliases (a), and physical products with covered IDs (p). Stable IDs are important because local state refers to them. Never reuse or renumber an ID merely to tidy data. The real catalog is the finalized runtime result, not simply the base dataset or any one patch. Use tools/lib/runtime-census.mjs to inspect the same effective census the app sees.

Personal state is stored under the localStorage key joshSetState. The app's Backup/Restore uses that state. A static deployment does not by itself provide cross-device synchronization or server-side backups. Existing historical baseline ownership and imported ownership may interact; test the actual current behavior instead of guessing. The repository is public: never add personal backup files, private credentials, or non-public source exports.

## 5. Normal maintenance workflow

1. Start from current main, record the starting commit and create a focused branch. Read index.html and the actual relevant modules; do not infer active behavior from filenames.
2. Reproduce the problem and define a success case. Testing imports or ownership requires an isolated browser profile and a persistent state backup first; see *Import and ownership testing* below.
3. Make the smallest change that meets the requirement. Preserve IDs, existing verified research and curator decisions.
4. Run applicable regression tests. If adding or changing a runtime asset, ensure index.html and sw.js versioned URLs and precache coverage agree.
5. Review the diff and evidence. Document why the change was made, the test result, known limitations, and how to reverse it.
6. Merge only after approval under the owner's normal workflow; check the Pages deployment and verify the actual production app, including the installed PWA and a cold browser profile as appropriate. A successful deployment alone does not prove the feature works.
7. Update this handbook whenever setup, backup, state, hosting, data format or maintenance procedure changes.

### Regression checks

Run from the repository root with Node.js installed. These scripts are present in tools/; the selected test bodies and existing pipeline guide establish the entry points. This documentation change does not claim they were run.

```sh
node tools/census-determinism-test.mjs
node tools/pwa-precache-consistency-test.mjs
node tools/gameeye-import-test.mjs
node tools/gameeye-sync-test.mjs
node tools/gameeye-reconcile-on-load-test.mjs
node tools/search-initialism-test.mjs
node tools/random-no-repeat-test.mjs
node tools/random-cover-stability-test.mjs
node tools/wishlist-test.mjs
node tools/wishlist-random-test.mjs
node tools/my-shelf-superlatives-test.mjs
node tools/shelf-roulette-pick-test.mjs
node tools/buy-tool-verdict-test.mjs
node tools/gameeye-wishlist-seed-test.mjs
node tools/hltb-rebuild-guard-test.mjs
```

Run affected tests and inspect their exit status and output; do not claim success for a skipped test. Check each script's current header/source for prerequisites and side effects. Research/audit scripts can require network access, Python packages or source data and may write audit files; do not indiscriminately execute every script.

For cover and HLTB quality gates, follow [the pipeline guide](MULTI_SYSTEM_PIPELINE.md) and [the cover standard](COVER_ART_STANDARD.md). Preserve previously verified results by ID, not merely a favorable total count. Keep before/after audit snapshots privately or in the repository only where appropriate.

### Import and ownership testing

Any test that imports a GameEye CSV, restores a backup, or marks games owned, wishlisted or excluded writes to the browser's `joshSetState`. These rules are required, not optional:

1. **Use an isolated browser profile.** Test in a separate profile, a fresh headless profile (`--user-data-dir` pointing at a new temporary folder), or a local origin such as `http://localhost:8123` that holds no real collection. Never test imports in the profile or origin that holds the owner's collection (the production site or installed PWA).
2. **Take a persistent backup before the first write.** Export the profile's state to a file on disk (Menu → Backup, or save `localStorage.joshSetState` to a file) and confirm the file is readable before importing. A copy held only in a page variable is not a backup: a reload discards it. In Data batch 002 testing (2026-12-11) a reload cleared such an in-memory copy and the local test origin's state was reset to the app default.
3. **Restore and verify after the test.** Restore from the file, reload, and confirm the collection count matches the backup.
4. Record in the maintenance record which profile/origin was used and that state was restored.

### HLTB research layer rebuilds

`hltb-v105-research.js` is generated by `tools/hltb-research-build.mjs` from `audit-out/hltb-research-decisions.json`, GameEye candidates (`audit-out/gameye-hltb-candidates.json`) and an HLTB runtime audit (`audit-out/hltb-runtime-qa.pre-v105.json` by default).

**Hazard (found 2026-12-11).** The builder used to regenerate every `ADD_GAMEYE` decision from scratch, but only for identities present in the QA audit. The committed audits date from 2026-09-28 and predate later census additions, so a routine rebuild silently deleted every newer verified timing: rebuilding `main` at 4befe7b dropped all 49 Data batch 001 timings (492 → 443 layer rows) and rewrote the decision log without them. Batch 002 avoided this by appending its two decisions in the builder's format instead of rebuilding.

**Resolution.** The builder now:
- keeps every recorded `ADD_GAMEYE` decision exactly as recorded, even when its identity is missing from the audit or the candidates file; fresh candidates only add identities that have no decision yet;
- before writing anything, checks that every verified row in the current layer (`GAMEYE_HLTB`, `MANUAL_OK`, `INHERITED_OK`, `AUTO_OK`, `WEB_OK`) is still present with identical values, and that every recorded `ADD_GAMEYE` id survives. Any violation exits 1 and writes nothing;
- accepts `--check` to run every check and print the summary without writing.

To drop or change a verified timing deliberately, record an explicit, evidenced decision for that id: `REJECT_VERIFIED` (drop) or `CHANGE_VERIFIED` with `main`/`extras`/`completionist` (replace). These are the same actions `tools/hltb-regression-gate.mjs` accepts. Never delete a decision by hand to remove a timing; the guard will refuse.

Explicit decisions are validated before they can authorize anything. Each needs non-empty `evidence`, an `id` that is a census identity, and a `title` that is that identity's title or one of its aliases. IDs and titles are checked against the finalized runtime census (`tools/lib/runtime-census.mjs`, the same identity map the app builds), not the QA audit or candidates file, which can be stale; an unknown census ID is refused. If the census cannot be loaded, explicit decisions authorize nothing. Run the builder from the repository root, or pass `--census-repo=<dir>`. `CHANGE_VERIFIED` needs at least one positive number among `main`/`extras`/`completionist` (others may be null) and only ever replaces: if the build would leave no row with those hours, it is refused. Two or more `REJECT_VERIFIED`/`CHANGE_VERIFIED` decisions for one id are a conflict. A malformed or conflicting decision does not authorize a deletion or change; the build reports it and writes nothing.

`tools/hltb-rebuild-guard-test.mjs` runs the real builder on copies of the real data and proves: a rebuild with the committed audit, or with an empty audit and no candidates, reproduces the committed layer byte for byte; an unexplained deletion or change is refused with nothing written; an evidenced `REJECT_VERIFIED` removes only that row; a valid `CHANGE_VERIFIED` replaces only that row's hours; and 12 malformed or conflicting decision cases (missing hours, missing or blank evidence, non-numeric or non-positive hours, a title that does not match the id, conflicting decisions for one id) are each refused with nothing written. Decisions naming an unknown census ID are refused even when the audit is empty and candidates are missing, and an unloadable census makes any explicit decision fail.

Run `node tools/hltb-research-build.mjs --check` before any real rebuild. Refreshing the audit itself (`tools/hltb-runtime-audit.mjs`) is still worthwhile so new identities can receive candidates, but the guard no longer depends on it.

### Cover art recovery

#### Routine retail cover recovery
The routine engines look only for real physical PS4 fronts:

| Engine | Workflow | Source |
|---|---|---|
| `tools/launchbox-cover-recovery.py` | `launchbox-cover-recovery.yml` | LaunchBox Games Database, PS4 "Box - Front" only |
| `tools/pricecharting-cover-recovery.py` | `pricecharting-cover-recovery.yml` | PriceCharting PS4/PAL/JP product images, behind the straight-front PS4-banner gate |
| `tools/pricecharting-alias-cover-recovery.py`, `tools/pricecharting-vetted-edition-recovery.py`, `tools/compilation-pricecharting-cover-recovery.py` | matching workflows | PriceCharting aliases, vetted editions, compilations |
| `tools/product-cover-inherit-recovery.py` | `product-cover-inherit-recovery.yml` | Member covers of an already-covered physical product |

Every accepted cover must also pass manual visual review against [the cover standard](COVER_ART_STANDARD.md). Angled shots, case photos, mockups and store or key art are not accepted. An identity with no qualifying front stays **COVER NEEDED** and remains queued for future recovery. Temporary mockups are not used.

To recover a few specific titles, run an engine against a scratch target list rather than regenerating its whole output file, then merge only the reviewed additions. This keeps existing approved artwork untouched.

#### IGDB cover engine (preserved, not routine)
`tools/fetch-covers.mjs`, run by `.github/workflows/fetch-covers.yml`, is kept for possible future use. It is **not** part of routine retail cover recovery: as of 2026-12-11 the workflow runs only on manual dispatch, and its former trigger on pushes to `main` was removed.

**Credentials.** The engine reads `IGDB_CLIENT_ID` and `IGDB_CLIENT_SECRET` (Twitch application credentials; IGDB access is free). They are configured as GitHub Actions repository secrets and passed to the job as environment variables. They are not stored in the repository or set on local machines, so the engine cannot run locally without them. Never print, commit or copy them out of Actions.

**Why IGDB art does not meet the retail cover standard.** IGDB stores one cover per game, usually platform-neutral key art or a digital storefront image, not a straight scan of the physical PS4 case. `tools/cover-visual-audit.py` therefore grades every `LEGACY_IGDB` cover as `REVIEW` / `key_art_only` with physical status `VERIFY`, and REVIEW art is hidden in the app (the identity shows COVER NEEDED). In the 2026-12-11 audit, all 223 identities whose displayed cover came from IGDB were REVIEW and none was GOOD. An IGDB match therefore never yields an approved shelf cover on its own. IGDB art is used only as source material for the separate, clearly marked synthetic ("Recreated cover") tier built by `tools/synthetic-cover-build.py`.

**Why regenerating the whole manifest is undesirable.** The workflow queries IGDB for every INCLUDED identity and every product, then rewrites all of `covers-manifest.js` (plus `cover-audit.json` and `audit-out/cover-curator-queue.json`). It commits the result straight to the dispatching branch after a `git reset --hard` to that branch. It has no option to target specific identities. A full run:
- can replace or drop manifest entries that existing QA, synthetic covers and product-cover inheritance were reviewed against, because IGDB matches change as IGDB data changes;
- triggers `cover-visual-audit.yml` (it watches `covers-manifest.js`) and churns QA output for the whole census;
- produces a large diff whose cover changes cannot be reviewed title by title before they land;
- adds nothing displayable, because the new art is graded REVIEW anyway.

**If the engine is ever needed again**, for example to feed the synthetic tier, first add a targeted mode: a list of identity IDs, add-only writes that never overwrite existing manifest entries, and no `reset --hard`. Then dispatch it manually on a working branch, not `main`, and review the diff before merging.

#### Cover-art review gallery

Every batch handoff that adds or replaces covers includes a cover-art review gallery so the owner can approve or reject each image directly. The gallery shows the exact artwork ShelfCheck displays: it asks the app's own cover policy (`SHELFCHECK_COVER_POLICY.displayCoverFor`, i.e. `coverFor` plus the REVIEW/WATCH quality gate) and test-loads every URL, because an image that fails to load renders as COVER NEEDED. Each card shows the title, census ID, source and pixel size; images keep their aspect ratio uncropped and open full size on click; identities showing COVER NEEDED are listed separately with the reason.

With the static server running from the repository root (`python -m http.server 8123`):

```sh
node tools/cover-review-gallery-snapshot.mjs docs/maintenance/cover-review/<date>-<batch>.html "<Batch> cover review" "New identities=3208-3215" "Replaced covers=12,40"
```

This renders `tools/cover-review-gallery.html` in headless Chrome (or Edge) with a throwaway profile and writes a standalone HTML file. The file needs no local server: styles and the click-to-enlarge viewer are inline, and every image is an absolute URL to its original host, so it needs internet access to show the images. Generated galleries are local review artifacts and are not committed (`docs/maintenance/cover-review/` is in `.gitignore`); the tools and this procedure are tracked. The same page can be opened live at `http://localhost:8123/tools/cover-review-gallery.html#New%20identities=3208-3215`. Neither file is loaded or precached by the app.

#### Operation Perfect Shelf: whole-census cover approval (issue #147)

The goal is zero missing covers and a uniform, authentic straight-on PS4 physical front for every INCLUDED identity. Two things must not be confused:

- **Automated quality** is the banner heuristic in `tools/cover-visual-audit.py` (GOOD/FALLBACK/REVIEW/WATCH) plus the runtime gate (`audit-out/cover-runtime-qa.json`, `cover-quality-v001.js`). GOOD only means the image fetched and has a strong blue PS4 header; key art with a blue band can pass.
  **GOOD is a display state, not a quality verdict.** It passes angled case photos (`strong_ps4_header`) and trusts LaunchBox "Box - Front" art unseen (`launchbox_box_front`). Quality is measured by the campaign 003 detectors (`tools/lib/cover_detectors.py`, see *Image detectors* below); report coverage from them, never from GOOD.
- **Visual approval** is an owner decision recorded in `audit-out/cover-approval-ledger.json`, bound to the exact image bytes (sha256). Only an APPROVE whose fingerprint still matches the displayed artwork exempts an identity from review. The title-level `fixed` list in `cover-manual-qa.json` is older evidence; it is not bound to an image and does not count as approval.

**1. Read-only baseline.** From the repository root (Node and Python with Pillow):

```sh
node tools/cover-source-audit.mjs audit-out/perfect-shelf/work/cover-source-audit.json
COVER_AUDIT_SRC=audit-out/perfect-shelf/work/cover-source-audit.json COVER_AUDIT_OUTDIR=audit-out/perfect-shelf/work COVER_AUDIT_FINGERPRINT_ALL=1 python tools/cover-visual-audit.py
node tools/perfect-shelf-baseline.mjs
```

The first two commands are the existing audits pointed at a scratch folder (`audit-out/perfect-shelf/work/`, gitignored). Without the arguments they still write the production files, so they behave as before. The audit now also records each image's sha256, a 64-bit difference hash, its size and its framing (background padding and trimmed aspect ratio). The baseline reads the production gate and the ledger without changing them, and writes `audit-out/perfect-shelf/review-queue.json` and `baseline-summary.json`. To compare against the committed audit, run `python tools/cover-regression-gate.py audit-out/cover-visual-audit.json audit-out/perfect-shelf/work/cover-visual-audit.json`.

**2. Deduplication.** Review is per image, not per identity. Identities that display the same image (same sha256) form one review unit only when they share a physical package, so intentional compilation art is approved once. Unrelated identities sharing an image, or an identical difference hash, are split and flagged (`shared_image_unrelated`, `near_duplicate_art`), because one of them is probably wrong.

**3. Priority buckets** (review in this order):

| Bucket | Meaning |
| --- | --- |
| `quarantined` | The audited image is not the image the app's `coverFor()` returns (emulated from the same files in browser load order). No decision of any kind is accepted until the audit agrees with the runtime. None at the 2026-12-11 baseline. |
| `missing` | The app shows COVER NEEDED: no real or synthetic art. |
| `broken` | The app shows real art but the image fails to fetch (non-bot-blocking host). |
| `not_authentic` | The app shows a synthetic recreation, or there is no qualifying real art (IGDB key art, gate-hidden images). |
| `questionable` | Heuristic suspicion: heavy padding or mockup framing, odd aspect, square art, low resolution, known FALLBACK, shared or near-duplicate art, a bot-blocked host, gate drift, or artwork changed since a decision. |
| `routine` | Automated pass only; still needs one owner look. |
| `deferred` / `replace_pending` / `approved` | Ledger state for the unchanged image. |

Heuristic flags only raise priority; they are never verdicts. `case_shell_framing` (a scan that includes the plastic case) is informational: it affects style uniformity, not authenticity.

**4. Review in the gallery.** Double-click `tools/open-cover-review.cmd` (or run `python -m http.server 8124 --bind 127.0.0.1` from the repository root) and open `http://localhost:8124/tools/cover-review-gallery.html#review`. Always use port 8124: the browser keeps review progress per address, so a different port starts with an empty review. Add `&bucket=questionable` to start on one bucket. Each card shows one review unit with four owner decisions: **Approve**, **Tweak** (`TWEAK_CURRENT`), **Replace source** (`REPLACE_SOURCE`, with reason code, optional replacement URL and note) and **Defer**. Use Tweak when the image already is the correct PS4 retail front with the genuine blue PS4 banner and readable art and only the presentation is messy (excess padding, a white or plastic case border, a loose crop, a slight tilt, or art that needs zooming to sit like the others). Use Replace source when the image is broken, wrong, key art only, a mockup or render, a table or case photo, heavily angled, or otherwise cannot become a clean front. Tweak is cheaper, so prefer it where it honestly applies. Keys: A approve, T tweak, R replace source, D defer; U undoes; J and K move between cards. Progress persists in that browser's localStorage under `shelfcheck-perfect-shelf-review-v1`, separate from the app's state. Use **Export decisions** to download the decisions JSON, and **Import** to resume on another machine. Synthetic recreations and missing covers cannot be approved.

Progress survives census additions and re-baselining. A stored decision follows its image (sha256): it carries over when a new identity joins the unit, or when a unit is split or merged, but only to units that contain an identity named in the decision. Export always uses the current units, so newly joined identities are included. New identities simply appear as unreviewed.

**Candidate sets.** Covers already researched and shown to the owner in an earlier batch gallery are listed in `audit-out/perfect-shelf/candidates/*.json` (ID, title, URL). The baseline tags matching units while the identity still displays that URL, and the gallery offers an "Earlier gallery" filter so they can be approved without repeating research. Listing is not approval. The 2026-12-11 Data batch 001/002 gallery contributes 71 covers (57 review units).

**Accounting.** `perfect-shelf-baseline.mjs` exits non-zero unless every INCLUDED identity is in exactly one review unit with a known bucket, and every ledger entry either matches its identity's current art or is reported as changed or no longer included (`summary.accounting` in `baseline-summary.json`).

**Approval integrity.** Approve is enabled only for a fingerprinted (sha256), non-quarantined image that has loaded in the current gallery session; the keyboard shortcut and imported decisions follow the same rule. The ledger then requires that (rules in `tools/lib/perfect-shelf.mjs`):
- the review queue is fresh: its `coverInputsHash` matches the repository's current cover layers, quality gate files and census inputs, otherwise every decision is rejected;
- the identity still displays the reviewed fingerprint;
- for APPROVE, a fresh download of each identity's own URL has the reviewed sha256, and a gallery decision recorded a successful browser load.

Images the audit cannot download (for example GameFAQs) therefore cannot be approved until they are fingerprinted. `node tools/cover-approval-ledger.mjs check --fetch` re-verifies every recorded approval. Regression tests: `node tools/perfect-shelf-integrity-test.mjs`.

**Read-only phase.** While `audit-out/perfect-shelf/READ_ONLY_PHASE` exists, `.github/workflows/cover-visual-audit.yml` still runs and uploads the audit but does not commit `audit-out/cover-runtime-qa.json`. Remove the file in a reviewed PR when production cover changes resume.

**5. Record decisions in the ledger.**

```sh
node tools/cover-approval-ledger.mjs apply perfect-shelf-decisions-<date>.json --dry-run
node tools/cover-approval-ledger.mjs apply perfect-shelf-decisions-<date>.json
node tools/cover-approval-ledger.mjs check
node tools/perfect-shelf-baseline.mjs
```

`apply` rejects a decision when the identity no longer displays the reviewed image (stale). Superseded decisions move to `history`. Re-running the baseline moves approved units to `approved`, TWEAK_CURRENT units to `tweak_pending` and REPLACE_SOURCE units to `replace_pending`. `REPLACE` is the value used before 2026-12-11's split. The ledger keeps it exactly as the owner recorded it, and `tools/perfect-shelf-tweak.py` resolves it per identity (see *Recovery campaigns*). If an approved image later changes (new bytes or a new URL), it returns to review as `changed_since_decision`. Keep the exported decisions file as evidence under `audit-out/perfect-shelf/decisions/`.

The ledger and queue are review evidence only. They are not loaded by the app and do not change what it displays. Promoting a decision into production (for example, hiding a rejected image or un-hiding an approved gate false negative) is a separate, reviewed change through the existing cover maps and `cover-manual-qa.json`, verified with the cover regression gate. Bulk recovery of replacements uses the routine recovery engines against scratch target lists, as above.

#### Recovery campaigns (tweak batch and replacement batch)
A recovery campaign works only on the owner's TWEAK/REPLACE decisions in the ledger. Approved and deferred identities are never touched, and nothing here changes production artwork. Each campaign produces two batches for owner approval, in this order (tweaks are cheaper):

1. **Classify and build the tweak batch.** `python tools/perfect-shelf-tweak.py 001` writes `audit-out/perfect-shelf/recovery/replace-classification.json`, which gives every REPLACE-type decision one path. Explicit owner TWEAK_CURRENT or REPLACE_SOURCE decisions are kept as they are. A pre-split REPLACE becomes TWEAK_CURRENT only when all of the following hold:
   - the owner gave no source-type reason (key art, missing, no banner, mockup, case photo, angled, low resolution, fetch failure);
   - the automated banner check is GOOD and the image is not low resolution;
   - a crop of the same pixels gives a flat rectangle, not a perspective render (row-span fill ≥ 0.97, or ≥ 0.94 with edge tilt ≤ 0.01);
   - the crop has a PS4 front aspect (0.72–0.86) and still passes the banner check.

   Everything else stays REPLACE_SOURCE. The crop removes the uniform border or padding, trims plastic case edges to the width of the printed blue banner, and starts at the banner's top edge. It never resamples or adds pixels. Previews go to the gitignored `audit-out/perfect-shelf/work/tweak-001/<id>.jpg`, with a recipe (source URL and sha256, crop box, encoder) in `recovery/tweak-001-candidates.json`. Rerunning the tool regenerates them byte for byte. Straightening is not automated: tilted covers stay REPLACE_SOURCE unless the owner records an explicit Tweak. Crop safeguards:
   - the whole PS4 banner stays inside the crop;
   - beyond the uniform background, at most 6% per side and 5% at the top may be trimmed, never the bottom;
   - the image is never resized;
   - the source is named in the recipe and in the JPEG comment;
   - originals are never written to disk, and the previews are not committed.
2. **Research the replacement batch.**
   - Run `node tools/perfect-shelf-recovery-targets.mjs <handoff.json> 001`. It lists the REPLACE_SOURCE identities, their census aliases and their physical packages.
   - Then run `python tools/perfect-shelf-recovery.py 001`. It screens candidates from:
     - images supplied in the handoff;
     - eStarland, matched through its public PS4 sitemap; product pages are Cloudflare-challenged and are never fetched;
     - the Limited Run Games publisher store (public search results with their featured image, one request every 2.5 s, cached in `recovery/limitedrun-lookups.json`; the per-product JSON endpoint is rate-limited and not used);
     - PriceCharting images retained from earlier runs.
   - Retained LaunchBox, PriceCharting and GameEye outcomes are logged, not repeated.
   - Every candidate is fingerprinted and screened with the audit's own banner and framing functions. Screening is a filter, never an approval.
   - Output: `recovery/replace-001-candidates.json`. Every attempt, successful or not, goes to `recovery/research-log.json`. Later passes skip final no-match outcomes; failed eStarland image-name guesses stay retryable and are listed as owner lookup links.
3. **Owner approval of exact images.** Run `tools/open-cover-review.cmd tweak` or `tools/open-cover-review.cmd replace`. These open `http://localhost:8124/tools/cover-candidate-gallery.html#batch=tweak-001` or `#batch=replace-001`. Each card shows the art displayed today next to the exact candidate images. Filter by **Status** (Passing candidate, Flagged only, Unresolved) and **Priority**. Filters stay in the URL (`&status=passing&priority=1`), and **Hide flagged images** shows only screen-passing images. The options are:
   - **Accept**: enabled only once that image has loaded in the browser;
   - **None suitable**: a rejected tweak moves the identity to the replacement batch on the next tweak run;
   - **Suggest URL**: screened on the next research pass;
   - **Defer**.

   Export the decisions, then run `node tools/perfect-shelf-recovery-accept.mjs <export.json> --dry-run`, followed by the same command without `--dry-run`. The tool re-downloads every accepted image and rejects it if the bytes changed. For a tweak it also rejects the decision if the source image changed. It writes `recovery/<batch>-owner-decisions.json`.
4. **Promotion** of accepted images is a separate, reviewed change. Run `node tools/perfect-shelf-promote.mjs <n> --dry-run`, then run it again without `--dry-run`. It promotes the ACCEPTs of every batch kind with that number (tweak, replace, rectify).

   **Baseline.** The accept tool refuses an export whose coverInputsHash differs from its batch file. When the repository's cover inputs have moved on since the batch was built (for example, an unrelated promotion), it requires a fresh baseline, and it accepts a decision only if that identity still displays exactly the image (URL and sha256) its batch showed. Each recorded decision carries the live hash it was verified against. Promotion accepts only ACCEPTs verified against the live hash. ACCEPTs already in the layer with the same sha256 are skipped as already promoted.

   **Cumulative.** Every approval already in `cover-perfect-shelf.js` is carried forward. A new ACCEPT for the same identity replaces only that entry and records `supersedes`. Carried-forward approvals are re-checked: the identity is still INCLUDED with a unique title, and any stored file still has its approved bytes.

   **Verify before writing.** Before anything is written, it re-verifies:
   - the identity is INCLUDED with a unique title;
   - a replacement URL still serves the reviewed sha256, and a derived file's bytes equal the reviewed preview;
   - a package match is still in that physical package;
   - shared artwork appears only within one package;
   - no unrelated `covers/ps4` file would be overwritten.

   Any problem aborts with nothing written. It then writes:
   - `cover-perfect-shelf.js` (loaded **last** by `maint-menu-v001.js`);
   - derived files as `covers/ps4/<id>.jpg`, with provenance in `covers/ps4/SOURCES.json` (crop box, or the perspective corners);
   - `audit-out/perfect-shelf/decisions/promote-<batches>-ledger-approvals.json`.

   DEFER and NONE_SUITABLE decisions are never promoted. After writing:
   1. `node tools/cover-source-audit.mjs`, then `python tools/cover-visual-audit.py`. Source `OWNER_APPROVED` is GOOD (`owner_approved_front`) only while the fetched bytes match the approved sha256. Otherwise it is REVIEW (`owner_approval_stale`), and the gate shows the recreated cover or COVER NEEDED. This is detected only when the audit runs, not in the browser; see `docs/COVER_ART_STANDARD.md`.
   2. Rerun the three baseline steps above.
   3. Run `node tools/cover-approval-ledger.mjs apply <ledger-approvals file>`. Each ACCEPT becomes an APPROVE of the promoted bytes, and the earlier decision stays in `history`.
   4. Rerun the baseline.
   5. Compare with an audit of the pre-promotion head: no other identity may change.

   **Versions.** When `maint-menu-v001.js` changes (for example, a layer's `?v=`), bump its `?v=` in `index.html` and in the `sw.js` precache list, and bump the `sw.js` cache name, in the same commit. The pwa-precache consistency test checks that the two agree.

5. **Correction pilot (experimental).** `python tools/perfect-shelf-tweak.py 001 --rectify <ids>` makes corrected versions of images already in the replacement batch:
   - perspective correction of slightly angled case renders (front face only, spine and background removed, PS4 case proportions, real pixels resampled, nothing generated);
   - otherwise, the flat-front crop.

   Outlines that are not a clean case are refused, as are cut banners. Each version names its source image and sha256, and the owner's verdict on that image. Review it with `tools/open-cover-review.cmd rectify`. Nothing is promoted without a separate, reviewed change. See `docs/maintenance/2026-12-11-perfect-shelf-correction-pilot-001.md`.

Tests: `node tools/perfect-shelf-recovery-test.mjs` and `node tools/perfect-shelf-integrity-test.mjs`.

#### Image detectors and verified coverage (campaign 003)
Being found, loading, coming from a reputable source or showing a blue band never makes a cover verified. `tools/lib/cover_detectors.py` measures the image itself:
- the PS4 banner's column span, where it starts (top, left and right insets) and the slope of its top edge (perspective);
- the content aspect against a PS4 front (0.77 to 0.835);
- uniform background padding;
- the outline of padded content;
- a red or green header (wrong platform);
- resolution.

It flags `angled_case`, `angled_banner`, `spine_visible`, `case_border`, `banner_not_at_top`, `padded`, `aspect_off`, `square_or_promo`, `no_ps4_banner`, `wrong_platform` and `low_resolution`. Thresholds are calibrated against the owner's own decisions.

```sh
python tools/cover-quality-audit.py features    # fetch (cached by sha256, gitignored) and measure every image
python tools/cover-quality-audit.py calibrate   # precision / recall on the owner's APPROVE and REPLACE decisions
python tools/cover-quality-audit.py audit       # census-wide states and honest coverage
```

Run the first two baseline commands above first (the audit reads `audit-out/perfect-shelf/work/cover-visual-audit.json`). Each identity gets exactly one state:
- `OWNER_APPROVED`: the ledger APPROVE still matches the bytes shown;
- `AUTO_VERIFIED`: every measurement fits a flat front, quoted with the measured precision, and never an approval;
- `UNRESOLVED_*`: flagged, owner-rejected image still shown, owner-deferred, synthetic recreation, or unfetchable;
- `MISSING`.

Output: `audit-out/perfect-shelf/quality-003/calibration.json` and `census-audit.json`. Re-tune thresholds only by re-running `calibrate` and reporting both halves of the split.

**Candidates.** Order: REPLACE backlog, then missing, then synthetic, then newly flagged.
1. Run `python tools/perfect-shelf-campaign.py round <n> pricecharting --ids <ids.json>`; `--ids` targets covers the backlog never listed.
2. Run `python tools/perfect-shelf-tweak.py <n> --rectify auto --from current --only <ids.txt>`.
3. Run `python tools/perfect-shelf-quality-candidates.py <n>`. It adds images already retained in the repository for the identity, and carries forward undecided earlier candidates with their `sourceGallery`. It then screens `replace-<n>` and `rectify-<n>` in place.

A candidate is offered only if all of these hold:
- the detectors measure it FLAT_FRONT;
- it is not an image the owner rejected: not the same sha256 or URL, and not within 6 bits of difference hash;
- it was not excluded after visual review;
- it is not the image shown now.

Owner-deferred identities are skipped unless `recovery/owner-reconsiderations.json` lists them for the batch. Identities with no acceptable candidate go to `quality-003/manual-intervention-<n>.json`. Every candidate is still checked by eye before the gallery opens, and decisions are imported only through `perfect-shelf-recovery-accept.mjs`, `perfect-shelf-promote.mjs` and `cover-approval-ledger.mjs apply`.

**Approved-cover regression check.** Run `node tools/perfect-shelf-approved-display-test.mjs` (add `--fetch` to re-download remote approvals). It fails unless every cover pinned in `quality-003/approved-display-baseline.json` (the 616 of release 9ea4473):
- is still in the owner layer, or is superseded there by a recorded owner approval;
- is returned by the app's `coverFor()`;
- is not hidden or downgraded by a title label in `cover-manual-qa.json` or `cover-runtime-qa.json`;
- still has its approved bytes.

Run it with the recovery test and the cover regression gate before every commit.

#### Outstanding cover queue
As of Data batch 001 (PR #142, 2026-12-11), 27 covers are queued for future recovery: 24 new identities and 3 existing identities whose GameEye or Gamereactor images now return HTTP 403 (DioField Chronicle, Fatal Fury: Battle Archives Volume 2, Black Desert). These sources were already tried and are exhausted or unsuitable: LaunchBox, PriceCharting, Wikipedia (original-platform key art) and GameFAQs (blocks automated requests). See `docs/maintenance/2026-12-11-data-omissions-handoff.md` and `covers.coverNeeded` in `audit-out/data-handoff-2026-12-11-ledger.json` on that branch.

   **Expanded run:** `python tools/perfect-shelf-tweak.py <n> --rectify auto --from <replace batch> --perspective-only`. This offers perspective corrections for every identity that still lacks approved art, ordered missing artwork first, and refinements of earlier approved corrections. `MANUAL_FRONT` records hand-placed boundaries and `EXCLUDED_SOURCES` records sources refused after visual review, each with its reason. Review every candidate by eye before opening the gallery (`open-cover-review.cmd rectify <n>`).

## 6. Adding a missing physical game

A scout report is a lead, not authority to modify the production catalog. For each candidate:

- Verify the exact shipped physical PS4 edition, playable English support when required, publisher/region, and useful identifiers (EAN/UPC/CUSA where available). Document evidence and retrieval date.
- Search the finalized census for existing identities, aliases, physical product mappings and exclusions. Check compilation contents on disc; do not count download codes as satisfying an identity on their own.
- Apply the established curation rules: physical PS4 release required; no digital-only games, PSVR-required games, annual/serialized sports or curator-rejected shovelware. PSVR-optional games may qualify. Ambiguous cases stay in review rather than being silently included/excluded.
- Preserve existing IDs, assign new IDs according to the current runtime convention, and record explicit product-to-identity relationships. Determine whether a change adds a playable identity, physical package, alias, or merely corrects an existing record.
- Produce the cover-art review gallery for the batch (see *Cover-art review gallery* in section 5) and include it in the handoff for owner approval.
- Add verified physical front cover, game-specific dossier and appropriately sourced pricing/time data using existing engines; label unavailable evidence instead of making it up. Do not overwrite an authoritative dossier or verified cover without justification.
- Validate finalized counts, imports, ownership reconciliation, covers, dossiers and PWA asset loading. Review the total impact separately on identity count and physical-case count.

Useful entry points: tools/lib/runtime-census.mjs, tools/cover-source-audit.mjs, tools/cover-visual-audit.py, tools/perfect-shelf-baseline.mjs, tools/cover-approval-ledger.mjs, tools/dossier-factory.mjs, tools/dossier-coverage-audit.mjs, tools/price-gap-audit.mjs and the documented HLTB audit. Read the current code and workflow inputs before execution. Historical price snapshots are not live CIB sale evidence; preserve missing-price candidates for discovery. Do not buy a subscription or publish proprietary exports simply to run a tool.

## 7. Troubleshooting and rollback

| Symptom | First safe actions |
| --- | --- |
| Blank app or census load failure | Try the exact known production URL online in a separate profile; inspect console/network for missing data files or JS errors. Check app.js data loader and index.html. |
| Old icon, layout or feature after an update | Verify the exact installed PWA origin/scope and production deployment, then compare index.html asset versions and sw.js precache. Do not clear the original site's storage until a backup is verified. |
| Collection appears empty or different | Stop imports and destructive actions. Check URL/origin, backup and state, and distinguish a new browser profile from data loss. Restore in isolation first. |
| Counts differ from GAMEYE | Distinguish physical cases from playable identities, compilations, exclusions and unresolved imports. Use ownership audit and import tests; avoid changing IDs to force a count. |
| Game missing from search | Check finalized runtime membership, aliases, exclusion state and filters before adding a duplicate. |
| Wrong cover/dossier | Check active mapping and overrides in script order, consult evidence and run relevant audit. |
| Bad deployment | Inspect the failed Pages workflow and last known-good commit. If a code change is responsible, revert the responsible commit(s) through a reviewed branch/PR rather than rewriting shared history. Redeploy and verify. |

A rollback of code does not roll back a user's browser state. Be especially careful with older code reading newer state schemas. Keep the latest valid backup and test rollback with a copy.

## 8. Recovery drill and outstanding work

A handbook is not a tested recovery plan until a restore is demonstrated. The owner should perform a non-destructive drill: create a dated personal export, create and verify the independent Git bundle, restore a clean clone on localhost, import a copy of the backup, compare collection totals and selected features, then check offline shell operation and identify covers or other resources that depend on external services.

Record the drill date, source commit, backup file date, expected/observed totals, test results, failed steps and unresolved dependencies. Do not put personal backup contents in the repository.

Open work after this initial guide:

- Execute the clean-machine recovery drill and verify actual backup round-trip behavior, including newer state fields.
- Inventory external runtime dependencies and cover sources that are not repository-hosted; distinguish recoverable app functionality from optional internet-dependent data.
- Record exact supported Node/Python versions and dependencies based on successful clean-environment runs, rather than guessing.
- Consider adding a machine-checked backup/restore regression, a dependency manifest where needed, and a release checklist that requires documentation updates.
- Maintain a private off-device backup routine and a known-good deployment reference.
- Recover the 27 queued covers from Data batch 001 (see *Outstanding cover queue* in section 5) when a new qualifying retail-front source becomes available.
- Review units with identical bytes at several URLs: NINJA GAIDEN Sigma (2091), Sigma 2 (2092) and 3: Razor's Edge (2093) display different LaunchBox URLs that serve identical bytes (the NINJA GAIDEN Master Collection PS4 front, their shared physical package). The review unit therefore groups them; each identity keeps its own URL, and the ledger re-verifies each URL. An earlier note blaming cover-source-audit.mjs precedence was wrong: the audit matches the app.
- Operation Perfect Shelf (issue #147): owner review of the deduplicated whole-census queue, then targeted recovery of the missing, broken and REPLACE units. Baseline: `docs/maintenance/2026-12-11-operation-perfect-shelf-baseline.md`.
- Perfect Shelf recovery campaign 001: the owner reviews the tweak batch (24) and the replacement batch (358) in `tools/cover-candidate-gallery.html`; promotion of accepted art is a separate approved change. Report: `docs/maintenance/2026-12-11-perfect-shelf-recovery-001.md`.

## 9. Decision log

| Date | Decision | Reason / impact |
| --- | --- | --- |
| 2026-12-10 | Establish a human-oriented owner/maintainer handbook alongside the existing pipeline and art guides. | ShelfCheck must remain usable and repairable even if the original AI assistance disappears. |
| 2026-12-10 | Treat code backups and personal-state backups as separate assets. | Browser-local collection state is not guaranteed to be recoverable from Git history. |
| 2026-12-10 | Require evidence, focused changes, regression checks and documented recovery implications. | Reduce AI-generated maintenance debt without destabilizing the existing application. |
| 2026-12-11 | Keep covers with no qualifying retail front as COVER NEEDED; do not use temporary mockups or product renders. | Preserves the retail cover standard. 27 Data batch 001 covers stay queued for future recovery. |
| 2026-12-11 | Guard HLTB research-layer rebuilds: recorded `ADD_GAMEYE` decisions are carried forward, and a build that would drop or change a verified timing without an explicit `REJECT_VERIFIED`/`CHANGE_VERIFIED` decision exits without writing. | A rebuild against the stale committed audit silently dropped 49 verified Batch 001 timings. Verified by `tools/hltb-rebuild-guard-test.mjs`. Rollback: revert `tools/hltb-research-build.mjs`; do not rebuild with the old builder. |
| 2026-12-11 | Require an isolated browser profile and a persistent on-disk state backup for import and ownership testing. | An in-memory backup was lost on reload during Batch 002 testing. |
| 2026-12-11 | Include a cover-art review gallery with every batch handoff. | Lets the owner approve or reject each displayed image directly. Tools: `tools/cover-review-gallery.html`, `tools/cover-review-gallery-snapshot.mjs`. |
| 2026-12-11 | Separate automated cover quality from visual approval; record owner decisions in a fingerprint-bound ledger (`audit-out/cover-approval-ledger.json`) and review per deduplicated image (Operation Perfect Shelf, issue #147). | An automated GOOD can be key art; unchanged approved images never need another review. Ledger and queue are not loaded by the app. Rollback: delete the ledger and `audit-out/perfect-shelf/`; the audit changes are opt-in arguments. |
| 2026-12-11 | Split owner REPLACE into TWEAK_CURRENT (clean up the correct current front) and REPLACE_SOURCE (find new art); recovery produces a tweak batch and a replacement batch. Pre-split REPLACE decisions stay in the ledger unchanged and are read as a tweak only when the owner gave no source-type reason and a flat-front crop of the same pixels passes every check. | Tweaks are cheaper and faster than new sources; conservative reading keeps true replacement needs. Rollback: delete `audit-out/perfect-shelf/recovery/`; the ledger's REPLACE entries are untouched. |
| 2026-12-11 | Preserve the IGDB cover engine but remove it from routine retail cover recovery; `fetch-covers.yml` is manual-dispatch only. | IGDB art is graded REVIEW / key_art_only and the job rewrites the whole cover manifest. Rollback: restore the push trigger in `fetch-covers.yml`. |

Future decisions should record date, reason, alternatives considered, affected files/behavior, verification and rollback implications. Do not mistake this policy for an automated enforcement mechanism; it is the maintenance standard until a gate is implemented.
