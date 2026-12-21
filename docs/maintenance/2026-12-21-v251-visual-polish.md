# v251: visual polish and Discover corrections (release candidate)

- **Baseline:** production v250 (`main` ca6e9cd).
- **Branch:** `release/v251-visual-polish`.
- **Status:** NOT merged and NOT deployed. Waiting for Josh to approve the visuals.
- `dev/collector-features-2026-12-20` is untouched.
- **Screenshots:** `docs/maintenance/v251-screenshots/`. These are real renders: mobile 390×844 and desktop 1280×900, fresh profile, real cover art.

## 1. Homepage

All six feature buttons now sit in one two-column, three-row grid:

| | |
|---|---|
| Discover | Shelf Roulette |
| My Shelf | Should I Buy This? |
| Wishlist | Collection Stats |

The layout:
- All six buttons have identical width and height, 14px corner radii, the same font size and weight, and even spacing. The test checks this to ±1px on mobile and desktop.
- Every button keeps its own colours. Collection Stats keeps its navy, now as a matching navy gradient.
- New file `home-layout-v001.js`. It moves the Collection Stats button into the grid and fixes the order with CSS `order`, so the order no longer depends on which feature script installs first. Each feature still owns its own button and click handler.

## 2. Discover

**What changed (`discovery-v001.js?v=2`):**
- **Dedicated screen:** a full-screen view with its own scrolling replaces the oversized modal.
  - The sticky header has `‹ Home`, the title and a live result count.
  - Phone or browser Back returns to the homepage at the same scroll position.
  - If a game is open on top, Back closes only that game.
  - Escape closes the screen.
- **Filters:** seven compact, collapsible categories: Collection, Genre, Gameplay, Length & price, Region & language, Limited print, Similar to.
  - On mobile they form one scrollable row of pills. On desktop they wrap, and results show in two columns.
  - Only one category opens at a time. A badge shows how many filters are active in each category.
- **Results:** shown as the existing ShelfCheck game cards and artwork, with an OWNED or NEEDED badge.
  - Each card shows readable facts: main-story length, CIB price, confirmed physical regions, evidence flags, limited-print status and tags.
- **Filter controls:**
  - An active-filter summary of removable chips.
  - A **Clear all** button.
  - A "no filters" message when nothing is set.
- **Defaults:** unrestricted. All games, no Curator Picks, no not-owned filter.
  - Filters are now saved under a new key, `shelfcheck.discover.filters.v2`, so old v250 filter choices (including Curator Picks) do not carry over.
  - The default result count equals the personal World count.
- **Labels:** raw tags are replaced with readable labels:
  - `beat-em-up` → *Beat 'em up*
  - `walking-sim` → *Narrative exploration*
  - `vr-optional` → *PS VR optional (playable without)*
  - The tag keys in the data are unchanged.
- **Every v250 filter is kept** with the same meaning. The test confirms the brief's example query still matches an independent computation.
- **Two changes to filter behaviour:**
  - *No verified North American physical release* no longer includes the 3 games that have no regional record at all. Before, "unknown" was mixed in with "no North American evidence".
  - A new *Regional information unknown* filter lists those games.

## 3. Regional accuracy

**Celeste and Unravel**
- **Celeste:** its Japanese PS4 physical release is genuine.
  - The PriceCharting JP page has an Amazon Japan ASIN (B08346VD7L) and 13 sold listings.
  - The listings say "Japanese import", several "w/Eng / In English".
- **Unravel:** Japan is confirmed **only through the Yarny Bundle** (ASIN B07KGDYMRQ; the sold listings are marked JP or "from Japan").
  - The old card showed plain "JP". It now shows *Japan via Unravel [Yarny Bundle]*.
  - Europe likewise rests on the Yarny Bundle.
  - A standalone Japanese or European Unravel release is not in the evidence. That means unverified, not unreleased.

**Full audit of Japan and Asia confirmations** (`tools/regional-jp-evidence-check.mjs` re-fetched every PriceCharting JP/Asia page it cites):

| Result | Japan | Asia |
|---|---|---|
| Confirmed: ASIN or sold listings on the page | 280 | 59 |
| Page exists, but no sold listings and no ASIN | 34 | 30 |
| No PriceCharting page to fetch (mostly verified research) | 14 | 10 |
| Listings that look like an Asian edition filed as Japanese | 0 | 0 |

**Systematic issues found:**
- **91 identities** have a region confirmed only through a bundle or special edition. Before v251 these looked identical to standalone releases.
  - They are now labelled "via …" in Discover and in the game detail view.
  - This is a display fix only; the data is unchanged.
- **64 Japan/Asia confirmations rest on PriceCharting pages with no sales and no ASIN.** Most look plausible (Ace Combat 7, the LEGO games, The Wonderful 101).
  - They are queued for curator review, not changed: `audit-out/regional-audit-2026-12-21/curator-review-queue.csv` (98 rows, including the bundle-only and edition-only cases).
- **English:**
  - 325 Japan confirmations have English "unknown". They are now shown honestly as *English support unknown*.
  - Every PAL release is only "likely" English, shown as *English likely (PAL release) — check the edition*.
  - *English-playable import confirmed* appears only where English is stated for the edition: the Asian English editions and verified research.
  - The Asian English status comes from PriceCharting's "Asian English" category. 30 of those pages have no sales or ASIN (they are in the queue).
- **Labels:**
  - The UI never says "exclusive".
  - *No verified North American physical release* is worded as a statement about evidence.
  - Every regional panel says that a missing region means not yet verified.

**Labels used:**
- Physical in Japan
- Physical in Europe
- No verified North American physical release
- English-playable import confirmed
- English likely (PAL)
- English support unknown
- Regional information unknown

## 4. Limited Print

- **New "Physical editions" panel** in every game's detail view (`edition-clarity-v001.js`). It shows:
  - the confirmed physical regions, including "via bundle" where that applies, and the evidence flags;
  - the limited-print editions: publisher, number, edition and stated region;
  - the **standard retail alternative**, with the publisher and the region where the source states one, marked *verified* or *publisher statement* (example: Blasphemous → "EU standard retail Deluxe Edition distributed by Sold Out (Team17)");
  - where no standard retail edition is verified: "a gap in evidence, not proof that none exists".
- **Price note** under the Store Mode price:
  - It names the listing the price belongs to, e.g. *Price is for the North American listing "Blasphemous". Limited-print and standard retail copies sell at different prices, so it does not apply to every edition.*
  - It also catches non-limited cases. Unravel's $50 is the **Collector's Edition** listing.
- **Discover cards** say either "standard retail edition also verified", "no standard retail edition verified" or "other physical releases confirmed in Europe, Japan".
- **Data:** generated by `tools/edition-detail-build.mjs` → `edition-detail-data-v001.js` (935 limited-print identities, 84 with a retail alternative). EAN/UPC/PriceCharting ID lists are trimmed from the display only.
- The 16 extra retail alternatives from the L04 second pass are on the dev branch. They will arrive with that release.

## 5. Collection integrity: 2,903 vs 2,811

- The World count is the census minus personal rejections, and nothing else:
  - `josh-reject-v001.js` flips a rejected INCLUDED identity to EXCLUDED at runtime.
  - That is the only runtime overlay that changes the denominator.
  - Owned, wishlist, played and beaten records never change it.
- 2,903 − 2,811 = **92 rejections** that apply to INCLUDED games.
  - For comparison: on 2026-12-14 it was 2,857 − 73.
- Your rejection list exists only on your device, so it can't be read from the repository. To confirm it:
  - Collection Stats now has a **World Count Check** (`count-check-v001.js`).
  - It compares the census size recorded before rejections are applied with your live count.
  - It shows *Fully explained* or *Not fully explained*, and lists any stale rejection records, i.e. records for games the census already excludes or has merged away. Those change nothing.
  - The test reproduces this: 92 rejections plus 2 stale records gives 2,811, explained.
- **Preserved:** ownership, products, wishlists, rejections, played/beaten statuses and cover/artwork approvals are byte-identical before and after using the homepage, Discover and the detail panels (tested). The Wolfenstein GameEye alias is still applied (tested).

## 6. Tests

- New: `tools/v251-visual-polish-test.mjs`, run on mobile and desktop.
- Updated: `tools/discovery-browser-test.mjs`, adapted to the new screen. Same assertions; it now opens the filter categories first.
- Full suite and PWA upgrade/rollback drill (v250 → v251): see the results in the hand-off message.
- **Release:** `shelfcheck-v251`. Bumped in `sw.js`, `version.json` and `app-update-v001.js` (`?v=11`). New scripts are precached.

## Questions for Josh

1. **Approve the visuals?** Merge and deploy only on your yes.
2. **Discover default:** "All games" now, per the brief. Should it instead open on *Not owned* (the v250 default), still without Curator Picks?
3. **The 98-row regional queue:** confirm or reject the PriceCharting-page-only Japan/Asia releases and the bundle-only regions.

## Revision 2 (after Josh's review, 2026-12-21)

- **Approved as built:** the homepage grid and the Physical Editions panel. Both are unchanged.
- **Discover cards simplified:**
  - Each card shows artwork, title, OWNED/NEEDED, price, playtime and one short region line (e.g. `US · Europe`, or `Japan · NA unverified` in amber when there's no North American evidence, so the line never implies exclusivity).
  - Evidence flags, limited-print status, tags and bundle notes moved to the game detail panel.
- **Filter categories** wrap onto three rows on mobile, with no horizontal scrolling (the test checks this). "Region & language" is now "Region & English".
- **Defaults:**
  - Discover opens on **Not owned**, with **Curator Picks off**. Filters are saved under a new key, `filters.v3`, so earlier choices don't carry over.
  - The active-filter summary lists only changes from the default, and Clear all returns to it.
- **English:**
  - A PAL release no longer counts as English. Without edition-specific evidence, games show **English unverified**.
  - The Discover English filter now offers only "English confirmed for the edition". The old "likely" value behaves the same as "confirmed".
  - Effect: the brief's example query (unowned English-playable European platformers, no North American release) now returns 0 games, where PAL inference returned 15.
  - The data file is unchanged. Its PAL "likely" value (1) is simply no longer read as English.
- **Price note:** no longer calls a listing "North American" just because PriceCharting's console name is "Playstation 4". It now says, e.g., *Price is for the listing "Endocrisis"*.
- **Regional research queue (98 rows):** deferred to a separate task.
