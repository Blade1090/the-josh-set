# Regional collection scope: design (Phase 1)

Status: **design only.** Nothing here is wired into the app. The collection denominator is unchanged.

## Two independent axes

ShelfCheck answers two questions that must stay separate:

| Axis | Question | Owner | Source of truth |
|---|---|---|---|
| **Curation profile** | Which playable identities does this collector count? | Curator rules | Census `set` (INCLUDED/EXCLUDED) after `census-finalize.js`, plus the personal rejection overlay (`josh-reject-v001.js`) |
| **Region scope** | Which of those identities had a physical release in the collector's market? | Evidence | Regional availability layer (`regional/availability-v001.json`) |

- The regional layer never reads or writes curation. It records availability for every census identity it can match, including EXCLUDED ones (sports annuals, etc.), so a future public census can apply different curation profiles over the same evidence.
- Curation never reads the regional layer. A game is not excluded from the Josh Set because it lacks a US release, and a US release does not include a game the curation rules exclude.
- Completion stays identity-based. Owning a JP or PAL copy satisfies the identity. Region scope only decides whether the identity is in the denominator.

## Region statuses

Per identity and region (`US` = specifically verified US release, `NA` = North American NTSC-U/C listing, `CA`, `EU`, `JP`, `ASIA`, `OTHER`):

- `confirmed`: matched to a physical product record for that region (PriceCharting product, retailer listing, research ledger), with evidence kept in the layer.
- `unknown`: no matched record yet. This is **not** evidence of non-release, and nothing treats it as "import-only".
- `not_released` (reserved): written only by a curator decision with evidence. Phase 1 writes none.

English availability is recorded per confirmed market with its basis: US and Asian English `yes`; PAL `likely` (some PAL SKUs are single-language); JP `unknown` until verified per game.

## Scope modes

| Mode | In scope | Notes |
|---|---|---|
| `world` (default) | every identity in the curation profile | Same as today's denominator. Shipping the toggle with this default changes no number. |
| `us` | profile identities where `US` or `NA` is `confirmed` | `unknown` identities stay **outside** the US denominator but are counted and listed as "US release unverified". They are never silently dropped. |

`CA` can later join `us` as a `na` mode. Phase 1 has no Canada-specific evidence, and Canada is not assumed from US records.

## Shared mechanism

One module, loaded after `census-finalize.js` and `josh-reject-v001.js`:

```js
// collection-scope-v001.js (proposed)
window.SHELFCHECK_SCOPE = {
  mode,                     // 'world' | 'us', persisted in stateCache.scope (default 'world')
  profile: 'josh',          // future: 'public-all', etc.
  inProfile(x),             // x.set === 'INCLUDED' (today's rule, unchanged)
  inScope(x),               // inProfile(x) && (mode === 'world' || REGION[x.id] & US)
  unverified(x),            // inProfile(x) && mode === 'us' && US status unknown
  pool(),                   // items.filter(inScope)
  denominator(),            // pool().length
  set(mode), onChange(fn),  // re-render every consumer once
};
```

The runtime layer ships as a compact `{id: bitmask}` map (`US=1, CA=2, EU=4, JP=8, ASIA=16, OTHER=32`), about 15 KB. The full evidence stays in `regional/` and is never loaded by the page.

### Consumers to switch from `x.set === 'INCLUDED'` to `SCOPE.inScope(x)`

| Feature | Current location |
|---|---|
| Completion / progress header | `app.js` `progress()` (uses `DATA.n`), `progress-stable-v061.js` (denominator) |
| Status, filters (NEEDED/OWNED/ALL), product coverage | `app.js` `status()`, `collectionInfo()`, `detailProduct()` |
| Statistics | `collection-stats-v001.js` (owned-ids and included sets) |
| My Shelf stats and owned pool | `my-shelf-v001.js` |
| Remaining value, wishlist | `collection-stats-v001.js`, `wishlist-v001.js` |
| Roulette / random | `shelf-roulette-v001.js`, `fun-features-v103.js` (needed/owned pools), `random-cycle-v001.js` |
| Buy tool | `fun-features-v103.js` `buyMatches()`: keeps showing out-of-scope identities, labelled with their regions |

Rules for consumers:
- Census membership (`x.set`) stays frozen after finalize. Scope is a view filter and never mutates `set`, `DATA.n` or ownership.
- `DATA.n` keeps meaning "profile size". The progress header reads `SCOPE.denominator()`.
- Owned identities outside the US scope stay visible as owned, in an "outside scope" group. They are never hidden or reclassified.
- Product/compilation coverage counts only in-scope identities toward completion but still lists all of them.

## Rollout gates

1. Phase 1 (this branch): evidence layer and audit, nothing wired.
2. Close US unknowns with targeted research (600 identities, prioritised by those with international-only evidence) and curator review of the tie-break and ambiguity queues.
3. Ship `collection-scope-v001.js` with `world` as the only mode and verify that every number is identical (determinism and stats tests).
4. Expose the US toggle once US unknowns are small enough that the "unverified" bucket is meaningful rather than dominant.
