#!/usr/bin/env node
// Second-source audit for identities whose confirmed regions rest on a single PriceCharting listing
// (audit-out/census-quality-audit-2026-12-21.json, singleWeakSourceOnly). Looks each title up on GameEye, which keeps
// one record per country with its own box-front scan. Records only; it never changes a region.
//   SUPPORTED   every PriceCharting-only region has a physical PS4 GameEye record for that market
//   PARTIAL     some regions have one
//   GENERIC     only records without a specific country (GameEye country 34): supports a release, not a market
//   OTHER_ONLY  physical PS4 records exist, but only for other markets (needs a person; not a contradiction by itself)
//   NOT_FOUND   no exact-title physical PS4 record
// GameEye is a community database: SUPPORTED means "a second database agrees", never "proved".
// Usage: node tools/regional-secondary-gameye.mjs [limit]   (resumable; one search request per title, 450 ms apart)
import fs from 'node:fs';
const OUT = 'research/regional-secondary-2026-12-22/gameye.json', PS4 = 46, DIGITAL = 7;
const MARKET = { 1: 'NA', 2: 'NA', 3: 'JP', 15: 'EU', 14: 'EU', 9: 'ASIA', 39: 'ASIA' }; // other ids are kept raw in the output
const src = JSON.parse(fs.readFileSync('audit-out/census-quality-audit-2026-12-21.json', 'utf8')).singleWeakSourceOnly.rows;
const alias = JSON.parse(fs.readFileSync('regional/availability-v001.json', 'utf8')).identities.reduce((m, x) => m.set(x.id, x.aliases || []), new Map());
export const norm = (s) => String(s ?? '').replace(/\s*[[(][^\])]*[\])]\s*/g, ' ').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  .replace(/&/g, ' and ').replace(/['’`]/g, '').replace(/[^a-z0-9]+/g, ' ').trim().replace(/^(the|a|an) /, '');
const out = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { source: 'gameye.app public search', rows: {} };
const save = () => { fs.mkdirSync('research/regional-secondary-2026-12-22', { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n'); };
let left = Number(process.argv[2] || 1e9);
for (const r of src) {
  if (out.rows[r.id] || left-- <= 0) continue;
  const names = [...new Set([r.title, ...(alias.get(r.id) || [])])], want = new Set(names.map(norm)), recs = new Map();
  for (const q of [...new Set([norm(r.title) && r.title.replace(/^(the|a|an) /i, ''), ...names.slice(1)])].slice(0, 2)) {
    const res = await fetch(`https://www.gameye.app/api/deep_search?title=${encodeURIComponent(q)}&limit=60&offset=0`, { headers: { 'user-agent': 'ShelfCheck audit', accept: 'application/json' } });
    if (!res.ok) { save(); console.error('stopped at', r.id, res.status); process.exit(res.status === 429 ? 3 : 1); }
    for (const x of (await res.json()).records || []) if (x.platform_id === PS4 && x.release_type !== DIGITAL && want.has(norm(x.title))) recs.set(x.id, { id: x.id, title: x.title, country: x.country_id, market: MARKET[x.country_id] || null, art: x.image?.File || null });
    await new Promise((s) => setTimeout(s, 450));
    if (recs.size) break;
  }
  const regions = r.regions.map((g) => g.region), have = new Set([...recs.values()].map((x) => x.market)), hit = regions.filter((g) => have.has(g));
  out.rows[r.id] = { title: r.title, regions, supported: hit, verdict: !recs.size ? 'NOT_FOUND' : hit.length === regions.length ? 'SUPPORTED' : hit.length ? 'PARTIAL' : 'OTHER_ONLY', records: [...recs.values()] };
  if (Object.keys(out.rows).length % 20 === 0) save();
}
for (const x of Object.values(out.rows)) if (x.verdict === 'OTHER_ONLY' && x.records.some((q) => q.country === 34)) x.verdict = 'GENERIC';
save();
const c = {}; for (const x of Object.values(out.rows)) c[x.verdict] = (c[x.verdict] || 0) + 1; console.log(JSON.stringify({ done: Object.keys(out.rows).length, of: src.length, ...c }));
