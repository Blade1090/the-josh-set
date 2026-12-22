# Morning report (work of 2026-12-21, evening)

**v253 is ready for your approval. Nothing was merged into main or deployed, and v252 is still live.**

## v253 (`release/v253`, b88fb8d)

- **74 new games** from the Scout batch: the census goes from 2,903 to 2,977.
- **66 existing games gain confirmed English:** 21 you had approved for v253, plus 45 found tonight.
- **Discover fix:** a "Region unknown" card no longer looks like an import.
- **Regional builder fixes:** working files are no longer read as evidence, and an Asian release alone no longer counts as English.
- **Tests on this exact code:** 27 of 27 pass. The v252 to v253 upgrade, offline, rollback and re-upgrade drill passes with personal data unchanged.

## Scout games

| Item | Done | Still missing |
|---|---|---|
| Prices | 53 | 21 pending |
| Covers | 43 shown | 14 hidden by the PS4-banner check, 17 with none |
| Playtimes (HLTB) | 31 | 43 |
| English confirmed | 47 | 27 |
| Dossiers | 74 | 0 |
| Regions | 74 | 0 |

Of the 12 held games, 10 now have enough evidence for you to decide. Fenix Furia and Birdcake are still unresolved.

## English research

All 162 remaining games were searched: 45 confirmed and 117 still unknown. Most confirmations came from one Swiss shop, wog.ch, that had not been tried before.

## Problems found and fixed

- A trial merge falsely confirmed North America for Odallus, Leisure Suit Larry and River City, because the builder was reading working files.
- Seven changed data files still had old cache keys, so phones could have kept old data after the update.
- The first upgrade drill failed. Ownership was unchanged; the drill was also comparing the app's stored price list, which v253 extends. It now checks prices separately and requires every existing price to stay the same.
- Four Scout games had English based on disc databases, which your rule excludes. They are now unknown.

## Census audit (nothing changed)

- No duplicates beyond the four pairs already waiting for you.
- 3 games have no confirmed region: YIIK, Blast Brigade and Vesper.
- 484 games rely on a single PriceCharting listing for their region.
- In the current census, 31 games have no price, 502 have no playtime and 5 have no cover.

## Not finished or not certain

- **Reprint watch:** the shops returned no data in two attempts, so it has not yet shown a real change.
- **Collector features:** one test (`shelf-roulette-pick-test`) failed once in the full run, then passed three times alone. The cause is not known.
- **Backup** does not include saved searches or price targets yet.
- **Usage limits:** the app has no setting to continue automatically after a limit resets. Work stopped at the limit and resumed when you came back.

## Branches (all pushed)

| Branch | State |
|---|---|
| `release/v253` | Ready for approval |
| `census/scout-038-062-2026-12-21` | Included in v253 |
| `research/english-pass3-2026-12-21` | Pass 3 and 4 research, curator review, this report |
| `dev/collector-features-2026-12-20` | Level with v252; proposed as v254 |

## Next steps

1. Approve v253.
2. Answer the curator review: `docs/curator-review-consolidated-2026-12-21.md`, 39 numbered items. Items 1 to 5 change the census.
3. Look through the 14 hidden covers in the gallery.
4. Decide whether the collector features should become v254: `docs/maintenance/2026-12-21-collector-features-review.md` on the dev branch.
