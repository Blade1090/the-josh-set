# HLTB — alternative legitimate sources for unmatched identities (2026-12-13)

> **2026-12-14: approved by Josh, conditional on verifying the exact game and version before import.**
> - **Constraint found:** howlongtobeat.com's robots.txt (Ziff Davis) prohibits automated retrieval and dataset creation, and names
>   `anthropic-ai`. Claude therefore reads no HLTB pages. A person reads the timings.
> - **Version check (Wikidata, CC0):**
>
>   | Result | Count |
>   |---|---|
>   | Linked item lists PlayStation 4, so game and version are confirmed (`WIKIDATA_PS4_LISTED`) | 119 of 179 |
>   | Not listed, so a curator must set `CURATOR_CONFIRMED` before import | 60 |
>
>   The 60 include real version gaps: Klonoa, Lunar, Grandia, the Metal Gear collection and Mass Effect 2/3 link to the original
>   releases.
> - **Workflow:**
>   1. Fill in `audit-out/hltb-owner-checklist-2026-12-14.csv` (main, optional extras/100%, reviewer).
>   2. Run `node tools/hltb-owner-import.mjs <file>`.
>   3. Run `node tools/hltb-research-build.mjs`.
>
>   The builder's new `ADD_OWNER_HLTB` decision requires: a census id and title, the HLTB URL in the evidence, positive hours, a
>   versionCheck, a human reviewer, and no existing verified timing. Imported rows (q `OWNER_HLTB`) are protected by the rebuild guard
>   like every verified row. Guard tests: 39 of 39.


**State on `release/rc-2026-12-14`:** the Data batch 003–014 identities went through the established GameEye pipeline. 34 of the 76
new identities gained a main time (layer 675 → 711 rows; regression gate: 2,381 kept, 0 regressions). **391** identities now have
no verified HLTB time: the weekend's 351 plus 40 new ones. GameEye is exhausted for these and was not queried again. Nothing below
writes timings.

## Sources assessed
| Source | Access | HLTB-equivalent? | Verdict |
|---|---|---|---|
| **Wikidata P2816 (HowLongToBeat ID)** | Public SPARQL, CC0, no account, no cost | Gives the exact HLTB **game ID**, not times | **Used.** Best legitimate bridge: turns a fuzzy title search into an exact HLTB page. |
| IGDB `game_time_to_beats` (hastily/normally/completely) | Free API, but needs a Twitch developer account with 2FA (Josh's personal info) | Similar, but its own player data, not HLTB | **Needs Josh.** Account creation needs his intervention (per the API brief). Recommend it as a second source, labeled as IGDB and never as HLTB. |
| RAWG `playtime` | Free key, needs an account | No: one "average hours" figure, not main/extra/100% | Not recommended. |
| HowLongToBeat site itself | No public API; automated scraping not permitted | — | Manual curator lookups only, via the links below. |
| GameFAQs "length" polls | No API; scraping not permitted | Different methodology | Not recommended. |
| MobyGames (pending approval) | Key from Josh when approved | No playtime field | Not useful for HLTB. |

## Wikidata result
- **179 of 391** unmatched identities resolve to exactly one HLTB ID, plus **5 ambiguous** (Carnival Games, Circuit Breakers,
  Metal Gear Solid, Sonic Generations, The Good Life).
- List with direct `howlongtobeat.com/game/<id>` links: `audit-out/hltb-wikidata-candidates-2026-12-13.json`.
- **Caveat:** an exact title can point at the original release. Klonoa and Lunar resolve to the PS1/PS2 pages, not the PS4
  remasters. Each candidate needs a curator check (same game and version, plausible length) before anyone reads the time off the page.
- Expected yield: in GameEye's matched set, 614 of 854 exact matches carried a main time (72%). At that rate, and after version
  rejections, expect **about 110–130 verified timings**, raising HLTB coverage from 2,417/2,831 (85.4%) to about 89–90%. This is an
  estimate, not a measurement.

## Proposed next step (needs Josh's approval)
1. Approve a curator-assisted pass: Data or Josh opens each candidate link, confirms version and records main/extra/100%. Claude can
   prepare a checklist sorted by OWNED first. These rows go into the guarded `hltb-v105-research.js` builder through
   `hltb-research-decisions.json` with `source: "HLTB page via Wikidata P2816"`, so the regression gate covers them.
2. Optional: create an IGDB (Twitch) developer account for the remaining ~210. The account must be created by Josh; keep the
   credentials outside the repo, the same as the MobyGames key.
