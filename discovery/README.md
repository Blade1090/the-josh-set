# Operation Game Discovery (prototype)

`discovery-v001.js` adds a **🧭 DISCOVER** button beside Shelf Roulette. It filters in-scope INCLUDED games (never
EXCLUDED, never Josh's personal rejections) by:

- collection: not owned, owned or any; "curator picks" (dossier verdict BUY or stronger);
- genre (any of) and mechanics (all of): derived tags;
- main-story length (HLTB) and price ceiling (the app's own price records);
- confirmed physical regions, "no verified North American physical release", and English import status
  (stated, or likely for PAL);
- limited print: has a limited-print edition, no verified standard retail alternative, numbered, or none on record;
- similar to a chosen game (ranked by shared tags).

Results can be listed or dealt three at a time. Dealt games are not repeated until every match has been dealt, and
that memory persists across sessions under its own localStorage key (`shelfcheck.discover.seen.v1`). It never
touches ownership, wishlist, played/beaten or rejections.

## Data

- `tags-v001.json` / `../discovery-data-v001.js`: built by `node tools/discovery-tags-build.mjs`. Tags are
  **derived** by fixed keyword rules from each game's dossier text, not researched genres. Each tag records the word
  that produced it. Owner corrections go in `tag-overrides.json` as `{ "entries": { "<id>": { "add": [], "remove": [] } } }`.
  Of 2,871 identities with a dossier, 275 have no tag.
- Verdict tiers come from the dossier purchase verdict (3 STRONG BUY / TOP-TIER HUNT, 2 BUY / HUNT, 1 MAYBE,
  0 WAIT / BARGAIN BIN). This is a curator purchase verdict, not a popularity or review score.
- English import status comes from the regional layer's per-region English field.
- Limited print comes from `../limited-print-data-v001.js`.

Test: `node tools/discovery-browser-test.mjs` (needs `npm install`). It checks the brief's example query ("unowned,
English-playable European physical platformers lasting 5-15 hours, under $30, with no verified North American physical
release": 15 games on 2026-12-18) against an independent computation, plus partitions, isolation and no-repeat dealing.
