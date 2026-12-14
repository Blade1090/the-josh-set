# Compilation pricing model — proposal for approval (2026-12-13)

> **Approved and implemented 2026-12-14.** Josh approved Model A, the package-price label and the Buy-tool qualifier.
> - **Detail page:** under CIB MARKET it reads "via BioShock: The Collection (3 games): package price, not a standalone price for this
>   game" (`price-fix.js`).
> - **Buy tool:** shows "$X package price" plus an explanation line. Verdict math is unchanged (`fun-features-v103.js`).
>   `price-product-inherited-v086.js` adds `productGames`.
> - **`tools/price-runtime-audit.mjs`** now matches the app: INCLUDED 2,831, priced 2,821, pending 10, no-reliable-data 0, Model A
>   139 identities via 66 packages. The fixes:
>   - it runs the real `census-finalize.js`;
>   - it loads `model-fix.js`;
>   - it loads the price layers that pages append at runtime (`price-maintenance-v001.js`, `price-nrd-cleanup-v091.js`).


Builds on `audit-out/compilation-pricing-model-design.md` (Models A/B/C). Measured on `release/rc-2026-12-14` in the running app
(the in-page `priceFor()`, INCLUDED 2,831).

## Where it stands
Model A (one verified CIB price **for the physical product**, used as a fallback for components with no price of their own) has
been live in `price-product-inherited-v086.js` since 2026-09-22. It was never formally approved as a model, and its UI labeling was
never built.

| | Identities |
|---|---|
| Priced from their own price record | 2,682 |
| **Priced through a product price (Model A)** | **139**, across 66 physical products |
| PRICE PENDING | 10 |

Model A already accounts for **139 identities (4.9% of the census)** that would otherwise be PRICE PENDING. All 10 still pending are
documented holds: 9 from this intake (no CIB, JP-only or outlier) plus We Love Katamari REROLL+. Only one is a compilation:
Ankora/Deiland, which has no CIB sale yet.

## Examples (live in the RC)
| Product (verified CIB) | Identities it prices |
|---|---|
| Mega Man Battle Network Legacy Collection — $22.74 | 6 |
| Metal Gear Solid: Master Collection Vol. 1 — $38.52 | 5 |
| Five Nights at Freddy's: Core Collection — $18.12 | 5 |
| BioShock: The Collection — $15.00 | BioShock Remastered, BioShock 2 Remastered, BioShock Infinite: Complete Edition |
| Grandia HD Collection — $168.53 (new, batch 012) | Grandia HD Remaster, Grandia II HD Remaster |
| Vampire: The Masquerade – The New York Bundle — $14.51 (new) | Coteries of New York (existing 1778) + Shadows of New York |

Rules already in code: an identity's own price always wins; when an identity is in more than one priced product, the **lowest**
price is used; Model A never fills a product that has no verified price; ownership and coverage logic are untouched.

## What needs your decision
1. **Approve Model A as the standing policy** for multi-identity packages, as it is already used in every Data census batch
   (001–014). Model B (splitting a box price across its games) stays rejected, because it fabricates per-game values.
2. **UI transparency (not built; needs approval).** The BioShock Infinite detail page today shows "CIB MARKET $15.00" with no hint
   that $15 is the price of *BioShock: The Collection*. Proposed minimal change in the price-guide render: when
   `priceFor(x).productInherited`, show `via BioShock: The Collection (3 games)` under the CIB figure. Sorting and Buy-tool math stay
   unchanged. Expected effect: 139 detail pages become accurate about what the number means. No data changes.
3. **Confidence for Buy-tool verdicts:** treat a product-inherited price as fully priced (current behavior), or show the verdict with
   a "package price" qualifier. Recommendation: keep the math and add the qualifier, using the same flag as item 2.

## Expected coverage
- Approving Model A as-is changes nothing at runtime. Its value is already realized (139 identities, 99.6% of INCLUDED priced in-app).
- Remaining compilation gain: 2 identities (Ankora/Deiland), once a CIB sale exists.
- **Tooling gap, found and not fixed:** `tools/price-runtime-audit.mjs` runs without `model-fix.js`'s `ensureMergedProducts()`,
  so it cannot see Model A prices. It reports 138 pending against 10 in-app, and it is also 5 INCLUDED high (2,836; already 2,760
  vs 2,755 on main). The audit therefore understates price coverage. Proposed fix, after approval: load `model-fix.js` in the
  harness and reconcile the denominator with `census-determinism-test`.
