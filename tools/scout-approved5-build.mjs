#!/usr/bin/env node
// Builds the five held Data Scout games Josh approved in the curator review of 2026-12-22 (items 15-19), IDs 3438-3442.
// Writes the census loader (guards copied from census-data-batches-038-062-v001.js) and the regional findings file.
// Evidence is scout/holds-verified.json (quotes re-read on their live pages 2026-12-21). English stays unknown here:
// none of these quotes is an edition page that states a language.
import fs from 'node:fs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const held = new Map(J('scout/holds-verified.json').rows.map((r) => [r.id, r]));
const GAMES = [
  { id: 3438, title: 'Mountain Rescue Simulator', scout: 'sc-ps4-game-mountain-rescue-simulator', region: 'EU', identifiers: 'EAN 4020636153259', package: 'Mountain Rescue Simulator', item: 15 },
  { id: 3439, title: 'The Escapists: The Walking Dead', scout: 'sc-ps4-game-the-escapists-the-walking-dead', region: 'EU', identifiers: 'EAN 5060236964120', package: 'The Escapists: The Walking Dead Edition', item: 16 },
  { id: 3440, title: 'Transport Giant', scout: 'sc-ps4-game-transport-giant', region: 'EU', identifiers: 'EAN 4020636133244', package: 'Transport Giant', item: 17, note: 'European disc only; the North American UPC is unconfirmed.' },
  { id: 3441, title: 'The Wanderer: Frankenstein’s Creature', scout: 'sc-ps4-game-the-wanderer-frankensteins-creature', region: 'NA', identifiers: 'UPC 810105672411', package: 'The Wanderer: Frankenstein’s Creature', item: 18, note: 'Not the PSVR game The Wanderer.' },
  { id: 3442, title: 'Strike Force 2: Terrorist Hunt', scout: 'sc-ps4-game-strike-force-2-terrorist-hunt', region: 'EU', identifiers: 'EAN 5055377605186', package: 'Strike Force 2: Terrorist Hunt', item: 19 },
];
const ADD = GAMES.map((g) => {
  const r = held.get(g.scout); if (!r || r.verification !== 'ACCEPTED') throw new Error('no verified evidence for ' + g.title);
  g.sources = r.sources.filter((s) => !/prnewswire|store\.playstation/.test(s.url));
  return { id: g.id, title: g.title, evidence: `Data Scout batches 038-062, held row (scout id ${g.scout}); approved by Josh 2026-12-22, curator item ${g.item}. Package: ${g.package}${g.identifiers ? ` (${g.identifiers})` : ''}. ${g.note ? g.note + ' ' : ''}Independent evidence: ${[...new Set(g.sources.map((s) => s.url))].join(' ; ')}.` };
});
const tmpl = fs.readFileSync('census-data-batches-038-062-v001.js', 'utf8');
const body = tmpl.slice(tmpl.indexOf('  registerCensusMutation(')).replace('window.SHELFCHECK_DATA_SCOUT_038_062=', 'window.SHELFCHECK_DATA_SCOUT_APPROVED5=');
if (!body.includes('SHELFCHECK_DATA_SCOUT_APPROVED5')) throw new Error('loader template changed');
const products = [{ title: 'The Escapists: The Walking Dead Edition', ids: [3439] }];
fs.writeFileSync('census-data-scout-approved5-v001.js', `// ShelfCheck — five held Data Scout games approved by Josh on 2026-12-22 (curator items 15-19), IDs 3438-3442.
// Built by tools/scout-approved5-build.mjs; loader and guards are those of census-data-batches-038-062-v001.js.
(()=>{
  const TAG='Data Scout approved holds';
  const ADD=[
${ADD.map((a) => '    ' + JSON.stringify(a)).join(',\n')}
  ];
  const EXISTING_ALIASES=[];
  const HELD=[];
  const PRODUCTS=${JSON.stringify(products)};
${body}`);
const MARKET = { NA: 'NTSC-U/C', EU: 'PAL' };
const findings = GAMES.map((g) => ({ n: `${g.id}.approved5.1`, queue: 'data-scout-038-062-holds', id: g.id, title: g.title, package: null, decision: 'accepted', region: g.region, market: MARKET[g.region], english: 'unknown', identifiers: g.identifiers,
  proposed: { result_code: 'standalone_edition', region: g.region, english: 'unknown', certainty: 'verified_twice', product: g.package }, url: g.sources[0].url, corroborating: [...new Set(g.sources.slice(1).map((s) => s.url))].filter((u) => u !== g.sources[0].url),
  reason: `Physical PS4 edition. Quote: "${g.sources[0].quote}". Quote re-read on the live page 2026-12-21. Approved by Josh 2026-12-22 (item ${g.item}).` }));
fs.writeFileSync('regional/research-results-scout-approved5-verified.json', JSON.stringify({ schema: 'shelfcheck.regional.verified-research.v1', name: 'Data Scout held games approved 2026-12-22', verifiedAt: '2026-12-21', censusBuild: 'shelfcheck-v253', intake: 'scout/holds-verified.json', counts: { findings: findings.length, identities: 5, englishYes: 0 }, findings }, null, 1) + '\n');
console.log(ADD.map((a) => a.id + ' ' + a.title).join('\n'));
