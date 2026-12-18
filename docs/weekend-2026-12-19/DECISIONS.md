# Decisions for Josh (weekend 2026-12-19)

Questions that need Josh's judgment. Work continues on unrelated items; nothing here is applied until Josh decides.
Each entry: id, question, evidence, recommendation, what happens on each answer.

## Open

- **D-001 Strict US mode.** Offer a strict "US-verified" collection scope alongside North America? Today North
  America = 2,371 (US-verified 1,464). Recommendation: keep North America as the only alternative scope until US
  verification coverage is much higher; show the US-verified subset as a statistic. (Carried over from PR #164.)
- **D-002 YIIK (1793).** Limited Run Games PS4 standard edition still "In Production" (checked 2026-12-18). The
  identity is INCLUDED with no regional evidence. Keep waiting, or review its INCLUDED status? Recommendation: keep
  INCLUDED and unresolved until LRG ships.

- **D-003 Duplicate merges M1-M4** (details and sources in `duplicate-audit-D01.md`). Merge each pair as one
  identity? M1 Mighty Gunvolt Burst into Gal Gunvolt Burst (514); M2 Earthlock into Earthlock: Festival of Magic
  (430); M3 Maldita Castilla EX / Cursed Castilla EX (keeper to choose); M4 The Swords of Ditto / Mormo's Curse
  (keeper to choose). Recommendation: merge M1 and M2 as suggested; merge M3 keeping 1956; check M4's disc version
  first. On yes: a curation pass like #16 (evidence, aliases, ownership and art migrate; nothing deleted).
- **D-004 Sonic Mania (1107).** Is there a base-game PS4 disc? The Collector's Edition used a code. Options: satisfy
  1107 through the Sonic Mania Plus disc, keep it as is, or review its INCLUDED status.
- **D-005 Wonder Boy Collection (1445).** Its only mapped physical product is "Wonder Boy Anniversary Collection" (a
  different 2023 compilation, also identity 2255). Recommendation: remap 1445 to its own 2021 disc after
  verification; no membership change.
- **D-006 `curation-josh-set-pass-v007.js`.** An unloaded staging copy; all its effects are applied by
  `census-finalize.js`. Keep it as a record (current state) or delete it?
- **D-007 Budget Cuts (210): PSVR-required?** INCLUDED today. GameStop lists it as "Budget Cuts PSVR"; pass #6 excluded
  comparable VR-native games. Recommendation: verify VR-only status and exclude as PSVR_REQUIRED if confirmed (it has no
  cover either). No change made.
- **D-008 Catlateral Damage: Remeowstered (2787) dossier.** It displays the original Catlateral Damage dossier through
  the alias. Recommendation: write a Remeowstered-specific dossier when you next run a dossier batch.
- **D-009 Trouble on Blobolonia (3280) evidence row.** Remove the research-ledger row citing the 2009 A Boy and His Blob
  PriceCharting page? NA status is unaffected (package row). Recommendation: remove it in the next ledger pass.

## Decided (for the record)
- 2026-12-18: Contraptions accepted (US) via the Contraptions Collection disc; Now That's What I Call Sing kept
  separate from Let's Sing 2016; Larry Wet Dreams Dry Twice accepted (NA) via Wet Dreams Saga disc; Monopoly Madness
  not counted via the Monopoly Plus bundle; Touhou Genso Wanderer and Wonderland TOD-Reloaded kept separate; five
  regional-name duplicates merged (pass #16); approved Fahrenheit cover moved onto Indigo Prophecy.
