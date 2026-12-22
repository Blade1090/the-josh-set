#!/usr/bin/env node
// HLTB owner checklist for identities with no verified main-story time (approved workflow, see
// docs/maintenance/2026-12-13-hltb-alternative-sources.md). Claude never reads howlongtobeat.com: this tool asks
// Wikidata (CC0, public SPARQL) for each title's HowLongToBeat ID (P2816) and whether the item lists PlayStation 4
// (P400 = Q5014725), then writes a CSV for a person to fill in (main/extras/completionist), imported later with
// tools/hltb-owner-import.mjs.
//   node tools/hltb-wikidata-checklist.mjs <qc-audit.json with noHltb[]> <out.csv> [previous checklist.csv ...]
import fs from 'node:fs';

const [qcFile, outFile, ...prevFiles] = process.argv.slice(2);
if (!qcFile || !outFile) { console.error('usage: hltb-wikidata-checklist.mjs <qc-audit.json> <out.csv> [prev.csv ...]'); process.exit(2); }
const missing = JSON.parse(fs.readFileSync(qcFile, 'utf8')).noHltb;
const COLS = ['id', 'title', 'hltbUrl', 'hltbId', 'versionCheck', 'versionNote', 'wikidata', 'main', 'extras', 'completionist', 'reviewer', 'notes'];
const parseCsv = (text) => {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; } else cell += c; }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [h, ...b] = rows; const H = h.map((s) => s.replace(/^\uFEFF/, ''));
  return b.filter((r) => r.length > 1).map((r) => Object.fromEntries(H.map((k, i) => [k, r[i] ?? ''])));
};
const prev = new Map();
for (const f of prevFiles) for (const r of parseCsv(fs.readFileSync(f, 'utf8'))) prev.set(Number(r.id), r);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const esc = (s) => s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
async function lookup(titles) {
  const values = titles.map((t) => `"${esc(t)}"@en`).join(' ');
  const sparql = `SELECT ?label ?item ?hltb (MAX(IF(?plat = wd:Q5014725, 1, 0)) AS ?ps4) WHERE {
    VALUES ?label { ${values} } ?item rdfs:label ?label; wdt:P2816 ?hltb. OPTIONAL { ?item wdt:P400 ?plat }
  } GROUP BY ?label ?item ?hltb`;
  const r = await fetch('https://query.wikidata.org/sparql?format=json&query=' + encodeURIComponent(sparql), { headers: { 'User-Agent': 'ShelfCheckCensus/1.0 (personal collection research; HLTB checklist)', Accept: 'application/sparql-results+json' } });
  if (!r.ok) throw new Error(`wikidata ${r.status}`);
  return (await r.json()).results.bindings.map((b) => ({ label: b.label.value, item: b.item.value, hltb: b.hltb.value, ps4: b.ps4?.value === '1' }));
}
const variants = (t) => [...new Set([t, t.replace(/\s*\[[^\]]*\]\s*/g, ' ').trim(), t.replace(/\s*[-–:]\s*(remastered|definitive edition|complete edition|game of the year edition|goty edition)$/i, '').trim()])];
const byTitle = new Map();
const all = [...new Set(missing.flatMap((x) => variants(x.title)))];
for (let i = 0; i < all.length; i += 40) {
  const chunk = all.slice(i, i + 40);
  try { for (const m of await lookup(chunk)) { if (!byTitle.has(m.label)) byTitle.set(m.label, []); byTitle.get(m.label).push(m); } }
  catch (e) { console.error('chunk', i, e.message); }
  await sleep(1500);
}
const q = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const out = [COLS.join(',')]; const stat = { carried: 0, ps4Listed: 0, notListed: 0, ambiguous: 0, noLink: 0 };
for (const x of missing) {
  const p = prev.get(x.id);
  if (p && (p.main || p.reviewer)) { out.push(COLS.map((k) => q(p[k])).join(',')); stat.carried++; continue; }
  const hits = variants(x.title).flatMap((t) => byTitle.get(t) || []);
  const uniq = [...new Map(hits.map((h) => [h.hltb, h])).values()];
  let row;
  if (!uniq.length) { row = { id: x.id, title: x.title, versionCheck: 'NO_WIKIDATA_LINK', versionNote: 'No Wikidata item with this label carries a HowLongToBeat ID; look the game up manually.' }; stat.noLink++; }
  else if (uniq.length > 1) { row = { id: x.id, title: x.title, versionCheck: 'AMBIGUOUS', versionNote: `Several Wikidata items share this title: ${uniq.map((u) => `hltb ${u.hltb}${u.ps4 ? ' (PS4)' : ''}`).join('; ')}`, wikidata: uniq.map((u) => u.item).join(' ') }; stat.ambiguous++; }
  else { const u = uniq[0]; row = { id: x.id, title: x.title, hltbUrl: `https://howlongtobeat.com/game/${u.hltb}`, hltbId: u.hltb, versionCheck: u.ps4 ? 'WIKIDATA_PS4_LISTED' : 'CURATOR_CONFIRM', versionNote: u.ps4 ? 'Wikidata item lists PS4: same game and version' : 'Wikidata item does not list PS4: confirm it is the same game/version before entering times', wikidata: u.item.replace('http://', 'https://') }; u.ps4 ? stat.ps4Listed++ : stat.notListed++; }
  out.push(COLS.map((k) => q(row[k] ?? '')).join(','));
}
fs.writeFileSync(outFile, '\uFEFF' + out.join('\n') + '\n');
console.log(JSON.stringify({ missing: missing.length, ...stat }));
