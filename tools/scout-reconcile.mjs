#!/usr/bin/env node
// Reconciles a Data Scout review CSV against the finalized runtime census (all sets, aliases, package/product maps) and
// every identifier already in the repository. Read-only: writes only the reconciliation report.
//   node tools/scout-reconcile.mjs scout/intake-038-062/scout-review-038-062.csv scout/reconcile-038-062.json
import fs from 'node:fs';
import { execSync } from 'node:child_process';
import { loadRuntimeCensus, norm } from './lib/runtime-census.mjs';
const [CSV, OUT] = process.argv.slice(2);
function parseCsv(t) { const rows = []; let row = [], cell = '', q = false; t = t.replace(/^\uFEFF/, '');
  for (let i = 0; i < t.length; i++) { const c = t[i]; if (q) { if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; } else cell += c; }
  if (cell || row.length) { row.push(cell); rows.push(row); } const h = rows.shift(); return rows.filter((r) => r.length > 1).map((r) => Object.fromEntries(h.map((k, i) => [k, r[i] ?? ''])));
}
const rows = parseCsv(fs.readFileSync(CSV, 'utf8'));
const C = await loadRuntimeCensus();
const STRIP = /\b(complete|definitive|deluxe|standard|limited|collectors?|special|edition|remastered|hd|ps4|playstation 4|the|game of the year|goty|signature|day one|launch)\b/g;
const core = (s) => norm(s).replace(STRIP, ' ').replace(/\s+/g, ' ').trim();
const idx = { exact: new Map(), core: new Map() };
const add = (m, k, v) => { if (!k) return; if (!m.has(k)) m.set(k, new Set()); m.get(k).add(v); };
for (const x of C.items) { add(idx.exact, norm(x.title), x.id); add(idx.core, core(x.title), x.id); for (const a of C.aliasesById.get(x.id) || []) { add(idx.exact, norm(a), x.id); add(idx.core, core(a), x.id); } }
const toks = (s) => new Set(core(s).split(' ').filter((w) => w.length > 1));
const jac = (a, b) => { const A = toks(a), B = toks(b); if (!A.size || !B.size) return 0; let n = 0; for (const w of A) if (B.has(w)) n++; return n / (A.size + B.size - n); };
// Identifier search across tracked text files (EAN/UPC/JAN, CUSA) outside the intake itself.
const tracked = execSync('git ls-files', { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n').filter((f) => f && !f.startsWith('scout/') && !f.startsWith('covers/') && /\.(js|mjs|json|csv|md|txt)$/.test(f) && !/^data\d/.test(f));
const corpus = tracked.map((f) => { try { const s = fs.readFileSync(f, 'utf8'); return s.length < 30e6 ? [f, s] : null; } catch { return null; } }).filter(Boolean);
const idHits = (v) => { if (!v || v.replace(/\D/g, '').length < 8 && !/CUSA/i.test(v)) return []; const k = /CUSA/i.test(v) ? v.toUpperCase().replace(/[^A-Z0-9]/g, '').replace('CUSA', 'CUSA-?') : v.replace(/\D/g, ''); const re = new RegExp(k, 'i'); return corpus.filter(([, s]) => re.test(s)).map(([f]) => f).slice(0, 6); };
const view = (id) => { const x = C.byId.get(id); return { id, title: x.title, set: x.set }; };
const out = [];
for (const r of rows) {
  const t = r.exact_game_title, hits = { exact: [...(idx.exact.get(norm(t)) || [])].map(view), core: [...(idx.core.get(core(t)) || [])].map(view) };
  const fuzzy = C.items.map((x) => [x, Math.max(jac(t, x.title), ...(C.aliasesById.get(x.id) || []).map((a) => jac(t, a)))]).filter(([, s]) => s >= 0.6).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([x, s]) => ({ ...view(x.id), score: Math.round(s * 100) / 100 }));
  const ids = [r.ean_upc_jan, r.cusa_identifier].flatMap((v) => String(v || '').split(/[|;,/]\s*|\s+/)).filter((v) => v && (/CUSA/i.test(v) || v.replace(/\D/g, '').length >= 8));
  const idFiles = Object.fromEntries(ids.map((v) => [v, idHits(v)]).filter(([, f]) => f.length));
  const any = [...hits.exact, ...hits.core];
  const cls = any.some((h) => h.set === 'INCLUDED') ? 'EXISTS_INCLUDED' : any.some((h) => h.set !== 'INCLUDED') ? 'EXISTS_NOT_INCLUDED' : (fuzzy.length || Object.keys(idFiles).length) ? 'POSSIBLE_MATCH' : 'NEW';
  out.push({ scoutId: r.playable_identity_id, title: t, package: r.physical_package_id, packageTitle: r.physical_package_title, region: r.region, cls, hits, fuzzy, identifierFiles: idFiles });
}
const counts = out.reduce((a, r) => ((a[r.cls] = (a[r.cls] || 0) + 1), a), {});
fs.writeFileSync(OUT, JSON.stringify({ generated: new Date().toISOString(), censusIncluded: C.included.length, censusItems: C.items.length, counts, rows: out }, null, 1));
console.log(JSON.stringify({ included: C.included.length, counts }));
