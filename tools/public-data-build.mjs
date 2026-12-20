#!/usr/bin/env node
// Public collector database (research data only). Writes public-data/v1/:
//   identities.csv / identities.json  one row per INCLUDED census identity: regional physical-release status per region,
//                                     English where stated, limited-print categories, derived tags; the JSON adds every
//                                     evidence row's source and URL.
//   editions.csv                      limited-print editions with publisher, edition, number, print run, identifiers,
//                                     status and the source URL each was read from (leads and curator prose excluded).
//   SOURCES.md                        evidence counts by source domain.
// Never included: anyone's ownership, wishlist, rejections, played/beaten or any browser state (none is in the repo);
// prices, cover images, HLTB times and dossier text (third-party data or curator writing, not research facts).
//   node tools/public-data-build.mjs [outDir]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRuntimeCensus } from './lib/runtime-census.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.resolve(process.argv[2] || path.join(REPO, 'public-data', 'v1'));
const census = await loadRuntimeCensus({ repo: REPO });
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(REPO, p), 'utf8'));
const avail = readJson('regional/availability-v001.json');
const availById = new Map(avail.identities.map((r) => [r.id, r]));
const reg = readJson('limited-print/registry-v001.json');
const lpById = new Map(reg.identities.map((r) => [r.id, r]));
const tags = readJson('discovery/tags-v001.json').identities || {};
const REG = ['US', 'NA', 'CA', 'EU', 'JP', 'ASIA', 'OTHER'];
const q = (v) => { const s = v == null ? '' : String(v); return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csv = (rows) => rows.map((r) => r.map(q).join(',')).join('\n') + '\n';
const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return null; } };
const STRONG = new Set(['publisher-catalog', 'reference-list', 'regional-evidence']);

const ids = [...census.included].sort((a, b) => a.id - b.id);
const identities = [], domains = new Map(), sourceKinds = new Map();
for (const x of ids) {
  const a = availById.get(x.id), l = lpById.get(x.id);
  const regions = {};
  for (const k of REG) {
    const r = a?.regions?.[k]; if (!r) continue;
    const evidence = (r.evidence || []).map((e) => {
      const d = e.url ? host(e.url) : null; if (d) domains.set(d, (domains.get(d) || 0) + 1);
      sourceKinds.set(e.source, (sourceKinds.get(e.source) || 0) + 1);
      return { source: e.source, market: e.market || null, url: e.url || null, product: e.product || null, identifiers: e.identifiers || null, match: e.match || null, verified: e.verified || null };
    });
    regions[k] = { status: r.status || 'unknown', english: r.english || 'unknown', evidence };
  }
  identities.push({
    id: x.id, title: x.title, aliases: [...new Set((census.aliasesById.get(x.id) || []))],
    regions, limitedPrint: l ? { categories: l.categories, publishers: [...new Set(l.editions.filter((e) => STRONG.has(e.tier)).map((e) => e.publisher))] } : null,
    tags: Object.keys(tags[x.id]?.tags || {}),
  });
}
const editions = [];
for (const l of reg.identities) for (const e of l.editions) {
  if (!STRONG.has(e.tier)) continue;
  editions.push([l.id, l.title, e.publisher, e.edition || '', e.number || '', e.numbered === true ? 'yes' : e.numbered === false ? 'no' : 'unknown', e.region || '', e.printRun || '',
    Object.entries(e.identifiers || {}).filter(([, v]) => v).map(([k, v]) => `${k}:${v}`).join(' '), e.status || 'unknown', e.english || 'unknown', e.tier, e.source || '']);
}

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'identities.json'), JSON.stringify({
  schema: 'shelfcheck.public-collector-data.v1', generated: new Date().toISOString().slice(0, 10), censusBuild: avail.censusBuild,
  scope: 'Curated census of physical PS4 games (distinct playable identities). Status "unknown" means not yet verified, never "not released".',
  regions: REG, identities,
}, null, 1) + '\n');
fs.writeFileSync(path.join(OUT, 'identities.csv'), csv([
  ['id', 'title', ...REG.map((r) => `${r}_status`), ...REG.map((r) => `${r}_english`), 'limited_print_categories', 'limited_print_publishers', 'tags', 'evidence_urls'],
  ...identities.map((x) => [x.id, x.title, ...REG.map((r) => x.regions[r]?.status || 'unknown'), ...REG.map((r) => x.regions[r]?.english || 'unknown'),
    (x.limitedPrint?.categories || []).join('|'), (x.limitedPrint?.publishers || []).join('|'), x.tags.join('|'),
    [...new Set(Object.values(x.regions).flatMap((r) => r.evidence.map((e) => e.url).filter(Boolean)))].join(' ')]),
]));
fs.writeFileSync(path.join(OUT, 'editions.csv'), csv([['census_id', 'census_title', 'publisher', 'edition', 'number', 'numbered', 'region', 'print_run', 'identifiers', 'status', 'english', 'evidence_tier', 'source_url'], ...editions]));
const top = [...domains].sort((a, b) => b[1] - a[1]);
fs.writeFileSync(path.join(OUT, 'SOURCES.md'), [
  '# Evidence sources', '', `Generated ${new Date().toISOString().slice(0, 10)} from the regional layer and the limited-print registry.`, '',
  '## Regional evidence by kind', '', '| Kind | Rows |', '|---|---|', ...[...sourceKinds].sort((a, b) => b[1] - a[1]).map(([k, n]) => `| ${k} | ${n} |`), '',
  '## Regional evidence URLs by domain', '', '| Domain | Rows |', '|---|---|', ...top.map(([d, n]) => `| ${d} | ${n} |`), '',
  `Limited-print edition rows: ${editions.length}, each with the publisher or reference page it was read from (editions.csv).`, ''].join('\n'));
const counts = { identities: identities.length, editions: editions.length, domains: domains.size };
console.log(JSON.stringify(counts));
