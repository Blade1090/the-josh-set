#!/usr/bin/env node
// Exportable collector dataset (F01 prototype). One CSV row per INCLUDED census identity, joining the census with the
// regional layer, the limited-print registry and the discovery tags. Contains no personal state (ownership lives in
// the browser, not the repo); the app's own CSV export covers that.
//   node tools/export-collector-dataset.mjs [out.csv]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRuntimeCensus } from './lib/runtime-census.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2] || path.join(REPO, 'exports', 'shelfcheck-collector-dataset.csv');
const census = await loadRuntimeCensus({ repo: REPO });
const avail = new Map(JSON.parse(fs.readFileSync(path.join(REPO, 'regional/availability-v001.json'), 'utf8')).identities.map((r) => [r.id, r]));
const lp = new Map(JSON.parse(fs.readFileSync(path.join(REPO, 'limited-print/registry-v001.json'), 'utf8')).identities.map((r) => [r.id, r]));
const tags = JSON.parse(fs.readFileSync(path.join(REPO, 'discovery/tags-v001.json'), 'utf8'));
const tagIds = tags.ids || tags.identities || {};
const REG = ['US', 'NA', 'CA', 'EU', 'JP', 'ASIA', 'OTHER'];
const q = (v) => { const s = v == null ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const rows = [['id', 'title', ...REG.map((r) => `region_${r}`), 'english_any', 'limited_print_categories', 'limited_print_publishers', 'numbered', 'tags']];
for (const x of [...census.included].sort((a, b) => a.id - b.id)) {
  const a = avail.get(x.id), l = lp.get(x.id), t = tagIds[x.id];
  const tagList = Object.keys(t?.tags || {});
  rows.push([x.id, x.title, ...REG.map((r) => a?.regions?.[r]?.status || 'unknown'),
    REG.some((r) => a?.regions?.[r]?.english === 'yes') ? 'yes' : 'unknown',
    (l?.categories || []).join('|'), [...new Set((l?.editions || []).map((e) => e.publisher))].join('|'),
    l ? (l.editions.some((e) => e.numbered === true) ? 'yes' : 'unknown') : '', tagList.join('|')]);
}
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, rows.map((r) => r.map(q).join(',')).join('\n') + '\n');
console.log(`${rows.length - 1} rows -> ${path.relative(REPO, out)}`);
