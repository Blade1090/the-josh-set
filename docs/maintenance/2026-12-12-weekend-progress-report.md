# ShelfCheck weekend progress report (2026-12-12/13)

This is the consolidated record of unsupervised weekend work, kept up to date as work lands.

> **Update 2026-12-13:** superseded for Monday by `2026-12-14-monday-release-candidate.md` (release candidate, census batches 003–014,
> the Fuga hold, and corrected price figures). The "109 pending are compilation components" figure below came from a harness that cannot
> see Model A prices. In-app, only 10 identities are pending.
Nothing here is merged or deployed. Every branch below is pushed and awaits ChatGPT review. Artwork waits for the owner.

## Branches to review
| Branch | Head | What | Status |
|---|---|---|---|
| `census/data-batch-003-2026-12-12` | 0e43df0 | Data batch 003: 9 identities (3208–3216), plus the Batch 002 package-row fix | Pushed, no PR yet |
| `maint/weekend-coverage-2026-12-12` | this branch | HLTB coverage pass and this report | Pushed, no PR yet |
| `campaign/perfect-shelf-weekend-002` | c05e997 | Perfect Shelf campaign: tools and galleries for the owner (never released from here) | Pushed |
| `recovery/perfect-shelf-001-rectify-pilot` | 2c61e8e | PR #153, the 169-cover release | Awaiting ChatGPT review, merge and deploy |

The `gh` CLI is not installed here, so PRs are opened by ChatGPT. Every push printed a `pull/new` link.

## Completed, with measurable change

### 1. HLTB coverage (`maint/weekend-coverage-2026-12-12`)
- VERIFIED rose from 2,200 to 2,295 (+95), all GameEye exact PS4 matches. NO_VERIFIED_MATCH fell from 532 to 437.
- Regression gate: 2,200 kept, 95 new, 0 unexplained regressions. All tests pass.
- Spot checks match the source: God of War Ragnarök 26.6 h, Disco Elysium 23.7 h, DREDGE 9.7 h, Diablo IV 25.8 h.
- Second pass: VERIFIED rose again from 2,295 to 2,381 (+86), and NO_VERIFIED_MATCH fell to 351. Gate: 0 regressions. All 437 identities have now been checked.

### 2. Census-wide angled-cover audit (owner request; campaign branch)
- All 2,734 displayed covers were screened, including covers already classed GOOD, with Limited Run Games releases first.
- 2,431 rectifier attempts found 429 perspective corrections. The safety checks refused the rest.
- Visual review excluded 28 (spine remnants, clipped fronts) and dropped 4 already offered.
- **397 before/after corrections** wait in galleries `rectify-008` to `rectify-017`. `rectify-008` holds the 47 Limited Run-linked corrections.
- Open with `tools\open-cover-review.cmd rectify NNN`.
- Details are in checkpoint 8 of `docs/maintenance/perfect-shelf-weekend-campaign-002.md`.
- **Engine fixes found while doing this:**
  - The recovery fetcher refused every GameEye image (served as octet-stream) and every repository cover. Fixed, with a new regression test (recovery tests 51 → 52).
  - New `review` subcommand: logs visual-review exclusions to the research ledger and dedupes candidates across galleries.

### 3. Data batch 003 (`census/data-batch-003-2026-12-12`)
- Census rose from 2,755 to 2,764 INCLUDED. New identities:
  - Fuga: Melodies of Steel 1–3 (Limited Run Games NA standard editions, now shipping);
  - the five games on Metal Gear Solid: Master Collection Vol. 1 (EU);
  - Super Kickers League (Ultimate EU disc).
- Coverage of the 9:

  | | Covered |
  |---|---|
  | Dossiers | 9 of 9 |
  | Prices | 6 of 9 |
  | Covers | 6 of 9 |

  Fuga has no PriceCharting page and only pre-production renders.
- All 15 tests pass. The browser check used an isolated origin. The cover review gallery is saved but not committed.
- **Defect fixed:** Batch 002's Great Ace Attorney games each listed a nonexistent standalone disc at the Chronicles price. Package-only games now get no own-title product row (batches 002 and 003).

### 4. MobyGames and TheGamesDB API access (campaign branch, checkpoint 7)
- The MobyGames API v2 cover source is built and tested against mocked responses. It is **pending external approval** of the owner's application.
- The key will live outside the repo, in `MOBYGAMES_API_KEY` or `%USERPROFILE%\.shelfcheck\mobygames-api-key.txt`.
- No live requests were made.
- TheGamesDB's key request needs a forum login, so it is left to the owner.

## Coverage on main today (before these branches merge)
| Area | Coverage |
|---|---|
| Dossiers | 2,755 of 2,755 good (100%) |
| Prices | 2,619 priced (94.9%), 109 pending, 32 with no reliable data |
| HLTB | 2,200 verified on main; 2,381 once the maintenance branch merges |

Nearly all 109 pending prices are compilation components, which wait on the owner's pricing-model decision (below).

## Decisions and actions for the owner (Monday)
1. **Cover galleries.**
   - The earlier candidates: 94 identities AWAITING_REVIEW in the campaign ledger, including the 93 preserved for Monday.
   - The 397 new perspective corrections in `rectify-008` to `rectify-017`.
   - Accepted images are promoted on a separate release branch.
2. **eStarland lookups** (manual, as agreed).
3. **Compilation pricing model:** see `audit-out/compilation-pricing-model-design.md`. Model A is recommended. This decision unblocks about 109 pending prices.
4. **MobyGames key**, once approved. Then run round 008 with `--step NEW_SOURCE_NEEDED` against the 68 NEW_SOURCE_NEEDED identities.
5. **Fuga 1–3:** confirm whether the Limited Run Games renders may be offered as perspective-corrected covers once batch 003 merges, or wait for real case scans.
6. **PR #153** and the new branches above: ChatGPT review and merge. Deployment stays with the owner.

## Remaining work (not blocked on the owner)
- HLTB: GameEye is exhausted for the 351 identities left. Batch 003 (3208–3216) follows once it merges.
- Cover backlog: 68 NEW_SOURCE_NEEDED. Free sources are exhausted, and MobyGames is pending.

## Reviewed and found not actionable
- **GitHub issues:** #147 (Operation Perfect Shelf) is covered by the campaign. #121 (NES census) is isolated by instruction and was left alone.
- **Open PRs:** 107 and 148–153 wait on review; no independent work is pending on them.
- **Dossiers:** 100% coverage, so there is no work to invent.
