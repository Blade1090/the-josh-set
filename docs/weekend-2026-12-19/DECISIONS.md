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

- **D-010 R04 evidence audit (Oniken/Odallus, Hammerwatch).** Research (2026-12-19, details in
  `regional/research-results-weekend-r0x-verified.json`, decision `audit`): (a) Oniken (874)'s NA row cites
  PriceCharting's NTSC-U/C "Oniken + Odallus Collection", which appears to be eastasiasoft's Asian two-disc box
  (PLAS-10339 + PLAS-10341); no North American edition of either game was found, and Odallus (2112) does not cite the
  same box, so the two rows disagree. (b) "Epics of Hammerwatch: Heroes' Edition" (Strictly Limited, USK 12) holds both
  Hammerwatch (2256) and Heroes of Hammerwatch (2257); its rows say `bound` rather than package, and 2256's NA row looks
  like a PriceCharting market misfile. Nothing removed (accepted evidence stays until verified). Recommendation: let me
  re-verify both PriceCharting NA pages in the browser; if they are Asian/EU products, retire those NA rows (Oniken
  NA -> ASIA; Hammerwatch NA -> none) in a documented ledger pass. Either way North America scope may drop by up to 2.
- **D-011 L04 retail alternatives held for review (29).** `limited-print/verified-l04.json` (decision `review`) lists
  them with reasons. Calls needed from you: does a **Limited Run-distributed open retail** edition count as a standard
  retail alternative (Deliver Us The Moon 347, TMNT Shredder's Revenge 1834, Sonic Racing CrossWorlds 3179)? Do
  **Tesura Games standard editions** count as open retail (1564, 2733, 3220, 3333, 3341, 3343 are Tesura-only)? Do
  **compilations** count as a retail alternative for a member game (Hotline Miami 2 602, Jedi Knight II/Academy
  1133/1134, Neversong 2330)? Is a **retailer-exclusive** copy standard (Metal Wolf Chaos XD 772, GameStop)? The rest are
  medium-certainty or snippet-only rows that need a second loaded source.
- **D-012 Regional leads deferred (not evidence).** PlateUp (2431) US: publisher release names US retailers, PS4 disc
  page not loadable. Adam Wolfe (2476) US: GameStop US PS4 listing (GS2 Games) confirmed; second site blocked. EDF 6
  (3224) US: Limited Run page says both "Now Shipping" and "in manufacturing". Each needs one more loaded source.

- **D-013 Public collector data (public-data/v1).** It is built but not published. Choose a licence (e.g. CC BY 4.0 for
  the compiled data; the source URLs stay their sites') and a venue (the repo, a GitHub release, or a separate data repo).
  Recommendation: CC BY 4.0, published as a GitHub release asset, after a spot check of editions.csv.
- **D-014 English on Japanese physical editions (47 leads).** Most rest on one Play-Asia product page per game that states
  the languages. Play-Asia challenges plain fetches, and opening it in the built-in browser was blocked, so they could
  not be re-read independently. Options:
  (a) allow a browser re-check of those pages;
  (b) accept them as single-source language statements (marked so);
  (c) leave them as leads.
  Recommendation: (a), then apply them as English evidence on the existing JP confirmations. This changes no region status.
- **D-007 update.** The cover research found PriceCharting sold listings titled "Budget Cuts (VR Required)" and
  "[PSVR Required]". That strengthens the recommendation to exclude 210 as PSVR_REQUIRED.
- **D-011 update.** Three more Tesura-only standard discs turned up (Zapling Bygone, Stonefly, Colossus Down). They wait
  on the same Tesura call.

## Decided (for the record)
- 2026-12-18: Contraptions accepted (US) via the Contraptions Collection disc; Now That's What I Call Sing kept
  separate from Let's Sing 2016; Larry Wet Dreams Dry Twice accepted (NA) via Wet Dreams Saga disc; Monopoly Madness
  not counted via the Monopoly Plus bundle; Touhou Genso Wanderer and Wonderland TOD-Reloaded kept separate; five
  regional-name duplicates merged (pass #16); approved Fahrenheit cover moved onto Indigo Prophecy.
