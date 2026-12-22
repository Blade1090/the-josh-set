#!/usr/bin/env node
// Builds the Data Scout 038-062 census batch from the Scout CSV + the consolidated decisions (scout/decisions-038-062.json,
// Josh-approved 2026-12-21: 74 accepts, Pure Hold'em rejected). Writes:
//   scout/batch-038-062-ids.json                         identity list with assigned IDs (input for prices/covers/HLTB/dossiers)
//   census-data-batches-038-062-v001.js                  census loader (guards copied from census-data-batches-020-037-v001.js)
//   regional/research-results-scout-038-062-verified.json  verified regional + edition-English findings for the regional builder
// Deterministic: IDs follow CSV order of accepted rows from FIRST_ID. Re-running reproduces the same files.
import fs from 'node:fs';
const FIRST_ID = 3364;
const CSV = 'scout/intake-038-062/scout-review-038-062.csv';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
function parseCsv(t) { const rows = []; let row = [], cell = '', q = false; t = t.replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; } else cell += c; }
  if (cell || row.length) { row.push(cell); rows.push(row); } const h = rows.shift(); return rows.filter((r) => r.length > 1).map((r) => Object.fromEntries(h.map((k, i) => [k, r[i] ?? ''])));
}
const csv = parseCsv(fs.readFileSync(CSV, 'utf8'));
const dec = new Map(J('scout/decisions-038-062.json').decisions.map((d) => [d.scoutId, d]));

// Reviewer overrides (each documented in scout/REVIEW-038-062.md and the ledger).
const ALIASES = { 'Farmers vs. Zombies': ['Farm for your Life'] };
// Package actually used for the identity when it differs from the Scout's package.
const PACKAGE_OVERRIDE = {
  "Leisure Suit Larry: Wet Dreams Don't Dry": { title: "Leisure Suit Larry: Wet Dreams Don't Dry", region: 'EU', identifiers: 'EAN 4020628740894 (Koch Media PAL standalone disc)',
    note: 'Standalone PAL disc. The Wet Dreams Saga package (UPC 850024469389) is NOT mapped: its disc contents were not confirmed (curator queue).' },
  'Fairy Tail 2': { region: 'NA', identifiers: 'UPC 040198003520 (North American disc)', note: 'The Scout EU EAN 5060327537486 was not confirmed.' },
  'River City: Rival Showdown': { region: 'ASIA', identifiers: 'PLAS-11454A (Asian English release)', note: 'English on the Scout JP PLJM-17281 was not confirmed.' },
};
// Existing census identities that are named on a new package and therefore satisfied by it too.
const EXISTING_MEMBERS = { 'Nexomon + Nexomon: Extinction - Complete Collection': [836] };
// Games that exist physically only inside their package: no own-title product row (it would list a disc that does not exist).
const STANDALONE_TOO = new Set(['TheNightfall']); // a separate standalone German disc exists (Redump 137159, CUSA-15215)

const regionOf = (s) => /north america|usa|esrb/i.test(s) ? 'NA' : /europe|pegi|uk/i.test(s) ? 'EU' : /japan/i.test(s) ? 'JP' : /asia/i.test(s) ? 'ASIA' : 'OTHER';
const MARKET = { NA: 'NTSC-U/C', EU: 'PAL', JP: 'Japan', ASIA: 'Asian English', OTHER: 'Other' };
const ids = [];
let next = FIRST_ID;
for (const r of csv) {
  const d = dec.get(r.playable_identity_id);
  if (!d || d.decision !== 'accept') continue;
  const ov = PACKAGE_OVERRIDE[d.title] || {};
  ids.push({ id: next++, title: r.exact_game_title, scoutId: r.playable_identity_id, scoutPackageId: r.physical_package_id,
    package: ov.title || r.physical_package_title, region: ov.region || regionOf(r.region), scoutRegion: r.region,
    identifiers: ov.identifiers || [r.ean_upc_jan && `EAN/UPC/JAN ${r.ean_upc_jan}`, r.cusa_identifier, r.other_product_identifier].filter(Boolean).join('; '),
    verifiedIdentifiers: d.physical.identifiers, publisher: r.publisher, released: r.physical_release_date,
    physicalEvidence: d.physical.live.map((s) => ({ url: s.url, quote: s.quote })), english: d.english, englishEdition: d.englishEdition,
    englishEvidence: d.englishEvidence.map((s) => ({ url: s.url, quote: s.quote })), psvr: d.psvr, onDisc: d.onDisc,
    compilation: r.compilation_contents, aliases: ALIASES[d.title] || [], packageNote: ov.note || d.package || null, flag: d.flag || null });
}
// Package groups among accepted identities (shared Scout package ID = one case), unless overridden to a standalone disc.
const groups = new Map();
for (const x of ids) { const k = PACKAGE_OVERRIDE[x.title]?.title ? 'own:' + x.id : x.scoutPackageId; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(x); }
const products = [];
for (const [, members] of groups) {
  const title = members[0].package, memberIds = members.map((m) => m.id), extra = EXISTING_MEMBERS[title] || [];
  const multi = memberIds.length + extra.length > 1;
  for (const m of members) m.packageOnly = multi && !STANDALONE_TOO.has(m.title) || (m.package !== m.title && /bundle|collection|double feature|pack\b|&/i.test(m.package) && !STANDALONE_TOO.has(m.title));
  if (multi || title !== members[0].title) products.push({ title, ids: [...memberIds, ...extra] });
}
fs.writeFileSync('scout/batch-038-062-ids.json', JSON.stringify({ firstId: FIRST_ID, nextFreeId: next, count: ids.length, products, identities: ids }, null, 1));

// Census loader.
const evidenceText = (x) => `Data Scout batches 038-062 (scout id ${x.scoutId}; independently re-verified 2026-12-21, approved by Josh 2026-12-21). Package: ${x.package} (${x.identifiers || x.verifiedIdentifiers}). ${x.packageNote ? x.packageNote + ' ' : ''}Independent evidence: ${x.physicalEvidence.map((s) => s.url).join(' ; ')}.`;
const ADD = ids.map((x) => ({ id: x.id, title: x.title, ...(x.aliases.length ? { aliases: x.aliases } : {}), ...(x.packageOnly ? { packageOnly: true } : {}), evidence: evidenceText(x) }));
const tmpl = fs.readFileSync('census-data-batches-020-037-v001.js', 'utf8');
const body = tmpl.slice(tmpl.indexOf('  registerCensusMutation('));
let loader = `// ShelfCheck — Data Scout batches 038-062 physical-omission additions (2026-12-21).
// ${ids.length} playable identities (IDs ${FIRST_ID}-${next - 1}) from Data's consolidated Scout handoff (scout-review-038-062.csv, 87 rows,
// 77 packages). Every row was reconciled against the finalized runtime census of main v252 (titles, aliases, all sets, package maps,
// identifiers) and independently re-verified 2026-12-21 (three verifiers + a live re-fetch of every quote). Josh approved the 74
// accepts and the rejection of Pure Hold'em World Poker Championship (duplicate of 1451) on 2026-12-21. The 12 held rows are not here.
// Review: scout/REVIEW-038-062.md. Built by tools/scout-batch-build.mjs. Loader and guards are those of census-data-batches-020-037-v001.js,
// plus an explicit packageOnly flag (a game that exists physically only inside a named package gets no own-title product row).
(()=>{
  const TAG='Data Scout batches 038-062';
  const ADD=[
${ADD.map((a) => '    ' + JSON.stringify(a)).join(',\n')}
  ];
  const EXISTING_ALIASES=[];
  const HELD=[${J('scout/decisions-038-062.json').decisions.filter((d) => d.decision === 'hold').map((d) => JSON.stringify({ title: d.title })).join(',')}];
  const PRODUCTS=[
${products.map((p) => '    ' + JSON.stringify(p)).join(',\n')}
  ];
${body}`;
loader = loader.replace("const packageOnly=PRODUCTS.some(p=>p.ids.length>1&&p.ids.includes(x.id));", "const packageOnly=s.packageOnly||PRODUCTS.some(p=>p.ids.length>1&&p.ids.includes(x.id)&&!s.standalone);")
  .replace('window.SHELFCHECK_DATA_BATCHES_020_037=results;', 'window.SHELFCHECK_DATA_SCOUT_038_062=results;');
if (!loader.includes('s.packageOnly||') || !loader.includes('SHELFCHECK_DATA_SCOUT_038_062')) throw new Error('loader template changed');
// STANDALONE_TOO members keep their own-title row even inside a multi-member package.
for (const t of STANDALONE_TOO) { const x = ids.find((i) => i.title === t); if (x) loader = loader.replace(JSON.stringify({ id: x.id, title: x.title, evidence: evidenceText(x) }), JSON.stringify({ id: x.id, title: x.title, standalone: true, evidence: evidenceText(x) })); }
fs.writeFileSync('census-data-batches-038-062-v001.js', loader);

// Regional + English findings. `package` names only multi-identity packages (the builder spreads that evidence to co-members by exact
// package title); a single-identity package is recorded in identifiers/proposed.product instead.
const multiPkg = new Set(products.filter((p) => p.ids.length > 1).map((p) => p.title));
const pkgOf = (x) => (multiPkg.has(x.package) ? x.package : null);
const findings = [];
for (const x of ids) {
  const p = x.physicalEvidence[0];
  findings.push({ n: `${x.id}.scout038.1`, queue: 'data-scout-038-062', id: x.id, title: x.title, package: pkgOf(x), decision: 'accepted', region: x.region, market: MARKET[x.region],
    english: x.english === 'yes' && x.englishEvidence.some((e) => e.url === p.url) ? 'yes' : 'unknown', identifiers: x.identifiers || x.verifiedIdentifiers || null,
    proposed: { result_code: 'standalone_edition', region: x.region, english: 'unknown', certainty: 'verified_twice', product: `${x.package} (${x.identifiers || x.verifiedIdentifiers})` },
    url: p.url, corroborating: x.physicalEvidence.slice(1).map((s) => s.url),
    reason: `Physical PS4 edition verified for the Data Scout 038-062 intake. Quote: "${p.quote}". Re-fetched 2026-12-21: quote on the live page.` });
  const e = x.englishEvidence.find((s) => s.url !== p.url);
  if (x.english === 'yes' && e) findings.push({ n: `${x.id}.scout038.2`, queue: 'data-scout-038-062', id: x.id, title: x.title, package: pkgOf(x), decision: 'accepted', region: x.region, market: MARKET[x.region],
    english: 'yes', identifiers: x.identifiers || null, proposed: { result_code: 'english_stated', region: x.region, english: 'yes', certainty: 'verified_twice', product: x.englishEdition || x.package },
    url: e.url, corroborating: [], reason: `Edition page for the physical release states English. Quote: "${e.quote}". Re-fetched 2026-12-21: quote on the live page.` });
}
fs.writeFileSync('regional/research-results-scout-038-062-verified.json', JSON.stringify({ schema: 'shelfcheck.regional.verified-research.v1', name: 'Data Scout 038-062 intake (2026-12-21)',
  verifiedAt: '2026-12-21', censusBuild: 'shelfcheck-v252', intake: 'scout/decisions-038-062.json (census/scout-038-062-2026-12-21)',
  method: 'Three independent verifiers per row; every quote re-fetched from its live page. English only from pages about the physical edition (not PlayStation Store, ESRB, news, marketplace, press-release or database pages).',
  counts: { findings: findings.length, identities: ids.length, englishYes: new Set(findings.filter((f) => f.english === 'yes').map((f) => f.id)).size }, findings }, null, 1) + '\n');
console.log(JSON.stringify({ identities: ids.length, ids: `${FIRST_ID}-${next - 1}`, products: products.length, packageOnly: ids.filter((x) => x.packageOnly).map((x) => x.title), findings: findings.length }));
