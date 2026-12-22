// ShelfCheck regional census — Phase 1 regional availability layer builder.
//
// Bulk-matches evidence ALREADY in the repository (no network) to the finalized runtime census
// and writes a regional availability layer keyed by stable census id, plus an audit summary.
//
// Evidence sources (all pre-existing):
//   1. PriceCharting product tuples in the v052-v059 census sweeps  [id,title,pcid,console,pcTitle]
//   2. PriceCharting price tuples in price-*.js                      [censusTitle,cib,pcTitle,console]
//   3. PriceCharting product URLs anywhere in tracked text files (scripts, ledgers, research logs,
//      cover recovery records). Region is read from the URL console slug.
//   4. JSON ledgers/research records that bind a census id to a PriceCharting URL in one record.
//   5. GameStop US PS4 pre-owned catalog (audit-out/gamestop-ps4-preowned-catalog*.csv).
//
// Rules:
//   - A region is CONFIRMED only by a matched physical product record. Absence of a match is
//     UNKNOWN, never "not released" / "import-only".
//   - Regional availability is independent of Josh Set curation: the layer never changes
//     INCLUDED/EXCLUDED, ownership, prices, dossiers, HLTB or artwork. It is not loaded by the app.
//   - Ambiguous matches (one product key -> several identities that are not one compilation) are
//     not applied; they go to the curator queue.
//
// Usage: node tools/regional-availability-build.mjs        (repo root = cwd)
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { loadRuntimeCensus, norm } from './lib/runtime-census.mjs';

const REPO = process.cwd();
const OUT_DIR = path.join(REPO, 'regional');
const census = await loadRuntimeCensus({ repo: REPO });

// ---------- regions ----------
// PriceCharting console -> market. "Playstation 4" is PriceCharting's NTSC-U/C (North American) PS4 market.
const MARKET = {
  // PriceCharting's 'Playstation 4' market is NTSC-U/C: a North American listing, not proof of a US-specific SKU.
  'playstation-4': { region: 'NA', market: 'NTSC-U/C', console: 'Playstation 4' },
  'pal-playstation-4': { region: 'EU', market: 'PAL', console: 'PAL Playstation 4' },
  'jp-playstation-4': { region: 'JP', market: 'NTSC-J', console: 'JP Playstation 4' },
  'asian-english-playstation-4': { region: 'ASIA', market: 'Asian English', console: 'Asian English Playstation 4' },
};
const CONSOLE_TO_SLUG = Object.fromEntries(Object.entries(MARKET).map(([k, v]) => [v.console.toLowerCase(), k]));
// US = specifically verified US release (US retailer catalog). NA = North American (NTSC-U/C) listing.
const REGIONS = ['US', 'NA', 'CA', 'EU', 'JP', 'ASIA', 'OTHER'];
// English availability per confirmed market: a stated basis, never a guess about a specific game.
const ENGLISH = {
  US: { english: 'yes', basis: 'US retail release' },
  NA: { english: 'yes', basis: 'North American (NTSC-U/C) release' },
  ASIA: { english: 'yes', basis: 'Asian English edition' },
  EU: { english: 'likely', basis: 'PAL release; some PAL SKUs are single-language (e.g. DE/FR/IT/ES only)' },
  JP: { english: 'unknown', basis: 'Japanese release; English support must be verified per game' },
};

// ---------- name index ----------
const EDITION_RE = /\s+(?:(?:game of the year|goty|complete|definitive|deluxe|ultimate|limited|collectors?|collector s|day one|day 1|special|launch|standard|gold|premium|signature|anniversary|enhanced|digital deluxe|steelbook|launch day)\s+edition|edition|game of the year|goty|playstation hits|greatest hits|ps hits|import)$/;
function stripEdition(n) {
  let prev; let s = n;
  do { prev = s; s = s.replace(EDITION_RE, ''); } while (s !== prev && s);
  return s || n;
}
const dropThe = (n) => (n.startsWith('the ') ? n.slice(4) : n);
const keys = (title) => {
  const n = norm(title); if (!n) return [];
  return [...new Set([n, dropThe(n), stripEdition(n), dropThe(stripEdition(n))])];
};

const all = census.items; // every census identity (INCLUDED and EXCLUDED)
const exact = new Map(); // norm key -> Set(id)   (title + aliases, exact)
const loose = new Map(); // edition/the-stripped key -> Set(id)
const add = (m, k, id) => { if (!k) return; if (!m.has(k)) m.set(k, new Set()); m.get(k).add(id); };
for (const x of all) {
  const names = [x.title, ...(census.aliasesById.get(x.id) || [])];
  for (const nm of names) {
    const n = norm(nm); add(exact, n, x.id); add(exact, dropThe(n), x.id);
    for (const k of keys(nm)) add(loose, k, x.id);
  }
}
// Physical packages (compilations / multi-identity products) from census DATA.p + runtime productMap.
const packages = new Map(); // norm key -> { title, ids }
for (const [k, title, ids] of census.DATA.p || []) packages.set(k, { title, ids: [...ids] });
const pm = census.ctx.productMap;
if (pm && typeof pm.forEach === 'function') pm.forEach((v, k) => {
  const ids = Array.isArray(v) ? v : (v && (v.ids || v.identities)) || null;
  if (Array.isArray(ids) && ids.length && !packages.has(k)) packages.set(k, { title: (v && v.title) || k, ids: [...ids] });
});
// Multi-identity packages match only on their exact name; edition-stripped keys are used only for
// single-identity packages, so a base title can never be attributed to every game in a compilation.
const pkgKey = new Map();
for (const [k, p] of packages) {
  const n = norm(p.title); const ks = p.ids.length > 1 ? [k, n, dropThe(n)] : [k, ...keys(p.title)];
  for (const kk of ks) if (kk && !pkgKey.has(kk)) pkgKey.set(kk, k);
}

const byId = new Map(all.map((x) => [x.id, x]));
// Curator duplicate merges: an identity EXCLUDED as DUPLICATE_IDENTITY names the INCLUDED keeper it was folded into.
const keeperOf = (x) => {
  const k = /^DUPLICATE_IDENTITY — same playable game as canonical identity (\d+)/.exec(x?.cleanupReason || '');
  const y = k && byId.get(Number(k[1]));
  return y && y.set === 'INCLUDED' ? y : null;
};
const SIG = (s) => new Set(norm(s).split(' ').filter((w) => w.length > 2 && !['the', 'and', 'edition', 'for', 'ps4', 'playstation'].includes(w)));
function looseAgree(a, b) { // token overlap sanity check for explicitly bound records
  const A = SIG(a); const B = SIG(b); if (!A.size || !B.size) return false;
  let hit = 0; for (const w of A) if (B.has(w)) hit++;
  return hit / Math.min(A.size, B.size) >= 0.6;
}

// Resolve a product title to identities. Returns { ids, match, pkg } or { ambiguous } or null.
// Several identities on one key: when exactly one is INCLUDED (the rest being excluded edition
// duplicates folded by census dedupe rules) attribute to it; otherwise leave for curator review.
function pick(ids, key) {
  const inc = ids.filter((i) => byId.get(i)?.set === 'INCLUDED');
  return inc.length === 1 ? { ids: inc, match: 'exact-included' } : { ambiguous: ids, key };
}
function resolve(title) {
  const n = norm(title);
  // A named multi-game package is the physical product: it satisfies every identity it contains
  // (some compilations also exist as EXCLUDED product-identities, which must not absorb the match).
  for (const k of [n, dropThe(n)]) {
    const pk = pkgKey.get(k);
    if (pk && packages.get(pk).ids.length > 1) return { ids: packages.get(pk).ids, match: 'package', pkg: pk };
  }
  for (const k of [n, dropThe(n)]) {
    const s = exact.get(k);
    if (s && s.size === 1) return { ids: [...s], match: 'exact' };
    if (s && s.size > 1) return pick([...s], k);
  }
  for (const k of keys(title)) {
    const pk = pkgKey.get(k);
    if (pk) return { ids: packages.get(pk).ids, match: 'package', pkg: pk };
  }
  for (const k of keys(title)) {
    const s = loose.get(k);
    if (s && s.size === 1) return { ids: [...s], match: 'edition' };
    if (s && s.size > 1) { const r = pick([...s], k); if (r.ids) r.match = 'edition'; return r; }
  }
  return null;
}

// ---------- evidence collection ----------
const layer = new Map(); // id -> { regions: { R: [evidence] } }
const ambiguous = new Map();
const stats = { sources: {}, matches: {} };
const bump = (o, k) => { o[k] = (o[k] || 0) + 1; };
// PriceCharting files some Asian copies under its North American console; those rows never prove a North American release.
const MISFILED_NA = new Set([3226]); // Kamen Rider: Memory of Heroez (curator item 29: Asian English edition)
// Curator corrections (Josh, 2026-12-22): a listing filed under the wrong market moves to the market its copies come from (`to`)
// or, where that market is already on record from the same edition, no longer proves the wrong one (`to: null`).
const CORRECTIONS = [
  { ids: [874], from: 'NA', url: /oniken-\+-odallus-collection/, to: 'ASIA', market: 'Asia (eastasiasoft, PLAS-10339/10341)', item: 8 },
  { ids: [2256], from: 'NA', url: /epics-of-hammerwatch-heroes-edition/, to: null, item: 9 },   // sales are the European Strictly Limited edition
  { ids: [2541], from: 'JP', url: /buried-stars/, to: 'OTHER', market: 'Korea', item: 11 },      // the Japanese release was digital
];
const corrected = new Map();
function addEvidence(id, region, ev) {
  const fix = CORRECTIONS.find((c) => c.ids.includes(id) && c.from === region && c.url.test(ev.url || ''));
  if (fix) {
    corrected.set(`${id}|${ev.url}`, { id, title: byId.get(id)?.title, url: ev.url, from: region, to: fix.to, curatorItem: fix.item });
    if (!fix.to) return;
    region = fix.to; ev = { ...ev, market: fix.market, correctedFrom: fix.from };
  }
  if (region === 'NA' && MISFILED_NA.has(id) && /^pricecharting/.test(ev.source || '')) return;
  if (!byId.has(id)) return;
  if (!layer.has(id)) layer.set(id, {});
  const r = layer.get(id); if (!r[region]) r[region] = [];
  const dupKey = ev.url || `${ev.source}|${ev.pcid || ''}|${ev.product || ''}|${ev.retailerId || ''}`;
  const hit = r[region].find((e) => (e.url || `${e.source}|${e.pcid || ''}|${e.product || ''}|${e.retailerId || ''}`) === dupKey);
  // A later verified reading of the same page may add the language it states.
  if (hit && ev.match === 'verified' && ev.english === 'yes' && hit.english === 'unknown') { hit.english = 'yes'; hit.languageFinding = ev.finding; hit.languageBasis = ev.languageBasis; }
  if (hit) { hit.files = [...new Set([...(hit.files || []), ...(ev.files || [])])]; for (const k of ['pcid', 'upc']) if (!hit[k] && ev[k]) hit[k] = ev[k]; return; }
  r[region].push(ev); bump(stats.sources, ev.source); bump(stats.matches, ev.match);
}
function noteAmbiguous(res, ev) {
  const k = `${res.key}|${ev.region}`;
  if (!ambiguous.has(k)) ambiguous.set(k, { key: res.key, region: ev.region, ids: res.ambiguous, titles: res.ambiguous.map((i) => byId.get(i)?.title), evidence: [] });
  const a = ambiguous.get(k); if (a.evidence.length < 3) a.evidence.push({ source: ev.source, url: ev.url, product: ev.product, file: ev.files?.[0] });
}
function apply(res, region, ev) {
  if (!res) return false;
  if (res.ambiguous) { noteAmbiguous(res, { ...ev, region }); return false; }
  for (const id of res.ids) addEvidence(id, region, { ...ev, match: res.match, ...(res.pkg ? { package: res.pkg } : {}) });
  return true;
}
const unmatched = { urls: new Map(), priceTuples: 0, gamestop: 0 };

const tracked = execSync('git ls-files', { cwd: REPO, encoding: 'utf8', maxBuffer: 64 << 20 }).split('\n')
  .filter((f) => f && !f.startsWith('covers/') && !f.startsWith('regional/') &&
    // Limited-print research intake and its retail-alternative verdicts are not regional evidence (unverified URLs).
    !f.startsWith('limited-print/intake/') && !/^limited-print\/verified-/.test(f) &&
    // Audit outputs and review queues cite URLs in order to question them; they are not evidence. Research-campaign
    // intake reaches the layer only through its regional/research-results-*-verified.json file.
    !f.startsWith('audit-out/regional-audit-') && !f.startsWith('research/') &&
    // The public export is generated from this layer; reading it back would let the layer confirm itself.
    !f.startsWith('public-data/') &&
    // Scout batch working files (decisions, rejected price candidates) and data-quality audits, for the same reason.
    !f.startsWith('scout/') && !f.startsWith('audit-out/price-owner-checklist-') && !f.startsWith('audit-out/census-quality-audit-') &&
    /\.(js|mjs|json|csv|md|py)$/i.test(f) && !/^data\d/.test(f));

const URL_RE = /https?:\/\/(?:www\.)?pricecharting\.com\/game\/(playstation-4|pal-playstation-4|jp-playstation-4|asian-english-playstation-4)\/([A-Za-z0-9%\-._~'!*()+]+)/g;
const SWEEP_RE = /\[(\d+),"((?:\\.|[^"\\])*)",(\d+),"((?:PAL |JP |Asian English )?Playstation 4)","((?:\\.|[^"\\])*)"\]/g;
const PRICE_RE = /\[\s*(['"])((?:\\.|(?!\1)[^\\])*)\1\s*,\s*[\d.]+\s*,\s*(['"])((?:\\.|(?!\3)[^\\])*)\3\s*,\s*(['"])((?:PAL |JP |Asian English )?Playstation 4)\5\s*\]/gi;
const unesc = (s) => s.replace(/\\(.)/g, '$1');
const slugTitle = (slug) => { let s = slug; try { s = decodeURIComponent(slug); } catch {} return s.replace(/[-_]+/g, ' '); };

for (const f of tracked) {
  let text; try { text = fs.readFileSync(path.join(REPO, f), 'utf8'); } catch { continue; }
  if (!/pricecharting|Playstation 4/i.test(text)) continue;

  // 1. census sweep tuples: explicit id binding with PriceCharting product id
  for (const m of text.matchAll(SWEEP_RE)) {
    const id = +m[1]; const mk = MARKET[CONSOLE_TO_SLUG[m[4].toLowerCase()]];
    if (!byId.has(id) || !mk) continue;
    addEvidence(id, mk.region, { source: 'pricecharting-census-sweep', market: mk.market, pcid: m[3], product: unesc(m[5]), match: 'bound', files: [f] });
  }
  // 2. price tuples: census title -> PriceCharting product it was priced from
  if (f.startsWith('price-')) for (const m of text.matchAll(PRICE_RE)) {
    const mk = MARKET[CONSOLE_TO_SLUG[m[6].toLowerCase()]]; if (!mk) continue;
    const ct = unesc(m[2]); const res = resolve(ct);
    const ev = { source: 'pricecharting-price-record', market: mk.market, product: unesc(m[4]), files: [f] };
    if (res && !res.ambiguous) apply({ ...res, match: res.match === 'exact' ? 'bound' : res.match }, mk.region, ev);
    else if (res) apply(res, mk.region, ev); else unmatched.priceTuples++;
  }
  // 3. JSON records binding a census id to PriceCharting URLs in the same object
  const boundUrls = new Set();
  if (f.endsWith('.json')) {
    let j = null; try { j = JSON.parse(text); } catch {}
    const walk = (o, depth) => {
      if (!o || typeof o !== 'object' || depth > 12) return;
      if (Array.isArray(o)) { for (const v of o) walk(v, depth + 1); return; }
      const idv = o.census_id ?? o.censusId ?? o.id;
      const id = typeof idv === 'number' ? idv : (/^\d+$/.test(String(idv ?? '')) ? +idv : null);
      if (id && byId.has(id)) {
        const s = JSON.stringify(o);
        if (s.length < 20000) for (const m of s.matchAll(URL_RE)) {
          const mk = MARKET[m[1]]; const st = slugTitle(m[2]);
          if (!looseAgree(st, byId.get(id).title) && !(census.aliasesById.get(id) || []).some((a) => looseAgree(st, a))) continue;
          const pc = o.pricecharting && typeof o.pricecharting === 'object' ? o.pricecharting : {};
          addEvidence(id, mk.region, { source: 'research-ledger', market: mk.market, url: m[0], pcid: pc.pcid || o.pcid || undefined, upc: pc.upc || o.upc || undefined, match: 'bound', files: [f] });
          boundUrls.add(m[0]);
        }
      }
      for (const v of Object.values(o)) walk(v, depth + 1);
    };
    walk(j, 0);
  }
  // 4. any PriceCharting product URL: match by product slug title
  for (const m of text.matchAll(URL_RE)) {
    if (boundUrls.has(m[0])) continue;
    const mk = MARKET[m[1]]; const st = slugTitle(m[2]);
    const ok = apply(resolve(st), mk.region, { source: 'pricecharting-url', market: mk.market, url: m[0], files: [f] });
    if (!ok && !unmatched.urls.has(m[0])) unmatched.urls.set(m[0], f);
  }
}

// 6. Pricing-campaign PriceCharting refresh scan (optional, untracked output of the pricing campaign).
//    Verified selections are bound evidence when the product title agrees with the identity; other
//    listed search results count only when their title resolves back to the same identity.
const REFRESH = process.env.REGIONAL_PRICE_REFRESH || path.join(REPO, '..', 'the-josh-set', 'audit-out', 'price-refresh-report.json');
const RMAP = { US: 'playstation-4', PAL: 'pal-playstation-4', JP: 'jp-playstation-4', 'Asian English': 'asian-english-playstation-4' };
let refreshUsed = null;
if (fs.existsSync(REFRESH)) {
  const j = JSON.parse(fs.readFileSync(REFRESH, 'utf8'));
  refreshUsed = { file: REFRESH.replace(/\\/g, '/'), generatedAt: j.summary?.generatedAt, scanned: j.summary?.scanned };
  const tag = 'pricing-refresh-scan ' + (j.summary?.generatedAt || '').slice(0, 10);
  const VERIFIED = new Set(['SAFE_UPDATE', 'UNCHANGED', 'REVIEW_LARGE_MOVE']);
  for (const x of j.results || []) {
    if (!byId.has(x.id)) continue;
    const names = [byId.get(x.id).title, ...(census.aliasesById.get(x.id) || [])];
    const sel = x.candidate;
    for (const c of [...(sel ? [sel] : []), ...(x.candidates || [])]) {
      const mk = MARKET[RMAP[c.region]]; if (!mk || !c.url) continue;
      const ev = { source: 'pricecharting-refresh-scan', market: mk.market, url: c.url, product: c.title, files: [tag] };
      if (c === sel && VERIFIED.has(x.status) && names.some((nm) => looseAgree(c.title, nm))) { addEvidence(x.id, mk.region, { ...ev, match: 'bound' }); continue; }
      const res = resolve(c.title);
      // After a curator merge the dropped title resolves to its keeper; the scan row still belongs to the dropped
      // identity (and is carried to the keeper in step 8).
      if (res && res.ids && (res.ids.includes(x.id) || res.ids.includes(keeperOf(byId.get(x.id))?.id))) addEvidence(x.id, mk.region, { ...ev, match: res.match });
    }
  }
}

// 7. Independently verified research results (regional/research-results-*-verified.json).
//    Only ACCEPTED findings become evidence. A finding on a census package (compilation) applies to
//    every identity of that existing package; English is kept only for the named identity.
const verifiedFiles = fs.readdirSync(path.join(REPO, 'regional')).filter((f) => /^research-results-.*-verified\.json$/.test(f)).sort();
const verifiedUsed = [];
const priorLeads = new Map(); // id -> rejected/deferred verified-research findings (kept separate from evidence)
for (const vf of verifiedFiles) {
  const doc = JSON.parse(fs.readFileSync(path.join(REPO, 'regional', vf), 'utf8'));
  verifiedUsed.push({ file: 'regional/' + vf, verifiedAt: doc.verifiedAt, counts: doc.counts });
  for (const f of doc.findings || []) if (f.decision !== 'accepted' && byId.has(f.id)) {
    if (!priorLeads.has(f.id)) priorLeads.set(f.id, []);
    priorLeads.get(f.id).push({ finding: f.n, decision: f.decision, proposedRegion: f.proposed?.region || null, region: f.region, url: f.url, corroborating: f.corroborating, identifiers: f.identifiers, reason: f.reason, file: 'regional/' + vf });
  }
  const accepted = (doc.findings || []).filter((f) => f.decision === 'accepted' && REGIONS.includes(f.region) && byId.has(f.id));
  // How the language is known (curator ruling 2026-12-22): 'disc-record' = a dump of the physical disc; 'edition-source' = a page
  // about the boxed edition; 'store-code-match' = a PlayStation Store page with the boxed copy's product code. The last supports
  // English but never verifies the disc, and needs the code tied to the boxed copy by a source other than the store.
  const langBasis = (f) => {
    const b = f.languageBasis || (/redump\.info/.test(f.url) ? 'disc-record' : 'edition-source');
    if (/store\.playstation\.com/.test(f.url) && b !== 'store-code-match') throw new Error(`${f.n}: a store page is only store-code-match evidence`);
    if (b === 'store-code-match') {
      const m = f.productCodeMatch, c = (m?.code || '').replace('-', '');
      if (!/^CUSA\d{5}$/.test(c) || !m.storeUrl.includes(`${c}_`) || !f.identifiers.includes(m.code) || m.platform !== 'PS4' || m.region !== f.region
        || !m.physicalCodeSource?.barcode || !f.identifiers.includes(m.physicalCodeSource.barcode) || /playstation\.com/.test(m.physicalCodeSource.url)) throw new Error(`${f.n}: store-code-match without an exact, independently sourced code`);
    }
    return b;
  };
  const evOf = (f) => ({ source: 'verified-research', market: f.market, url: f.url, product: f.package || f.title, identifiers: f.identifiers || undefined, verified: doc.verifiedAt, finding: f.n, ...(f.bundle ? { bundle: f.bundle } : {}), files: ['regional/' + vf] });
  // Direct findings first, so an identity's own verified row (with its English) wins over a sibling's propagation.
  for (const f of accepted) addEvidence(f.id, f.region, { ...evOf(f), english: f.english, ...(f.english === 'yes' ? { languageBasis: langBasis(f) } : {}), match: 'verified' });
  for (const f of accepted) {
    const pk = f.package && [...packages.values()].find((p) => p.title === f.package);
    if (f.package && !pk) throw new Error(`verified finding ${f.n}: package not in census: ${f.package}`);
    if (pk) for (const id of pk.ids) if (id !== f.id) addEvidence(id, f.region, { ...evOf(f), english: 'unknown', match: 'verified-package' });
  }
}

// 5. GameStop US catalog
function parseCsv(t) {
  const rows = []; let row = []; let cell = ''; let q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"' && t[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
const gsSeen = new Set();
for (const f of tracked.filter((x) => /gamestop-ps4-preowned-catalog.*\.csv$/.test(x))) {
  const rows = parseCsv(fs.readFileSync(path.join(REPO, f), 'utf8').replace(/^\uFEFF/, ''));
  const h = rows.shift(); const ix = (n) => h.indexOf(n);
  for (const r of rows) {
    const gid = r[ix('gamestop_product_id')]; if (!gid || gsSeen.has(gid)) continue; gsSeen.add(gid);
    const t = (r[ix('title')] || '').replace(/\s*-\s*PlayStation 4\s*$/i, '');
    const ok = apply(resolve(t), 'US', { source: 'gamestop-us-catalog', market: 'US retail', product: t, retailerId: gid, url: r[ix('product_url')], files: [f] });
    if (!ok) unmatched.gamestop++;
  }
}

// 8. Curator duplicate merges. An identity EXCLUDED as DUPLICATE_IDENTITY (a curation pass folded it into an
//    INCLUDED keeper as the same playable game under another regional or original-language title) keeps its own
//    record, and every piece of its evidence and every prior lead is also carried to the keeper, tagged mergedFrom,
//    so no regional evidence is lost when Josh approves a merge.
const mergesFolded = [];
for (const x of all) {
  const k = x.set === 'EXCLUDED' ? keeperOf(x) : null; if (!k) continue;
  const from = { id: x.id, title: x.title };
  let n = 0;
  for (const [R, list] of Object.entries(layer.get(x.id) || {})) for (const e of list) { addEvidence(k.id, R, { ...e, match: 'merged-identity', mergedFrom: { ...from, match: e.match } }); n++; }
  for (const l of priorLeads.get(x.id) || []) { if (!priorLeads.has(k.id)) priorLeads.set(k.id, []); priorLeads.get(k.id).push({ ...l, mergedFrom: from }); }
  mergesFolded.push({ from: x.id, fromTitle: x.title, into: k.id, intoTitle: k.title, evidence: n, leads: (priorLeads.get(x.id) || []).length });
}

// ---------- assemble layer ----------
const included = new Set(census.included.map((x) => x.id));
const recordFor = (x) => {
  const ev = layer.get(x.id) || {};
  const regions = {};
  for (const R of REGIONS) {
    const list = ev[R] || [];
    regions[R] = list.length
      ? { status: 'confirmed', ...(R === 'ASIA' && list.every((e) => (e.match === 'verified' || e.correctedFrom) && e.english !== 'yes' && !/asian-english-playstation-4/.test(e.url || '')) ? { english: 'unknown', basis: 'Asian release; English not stated for this edition' } : ENGLISH[R] || {}), ...(ENGLISH[R]?.english !== 'yes' && list.some((e) => e.match === 'verified' && e.english === 'yes') ? { english: 'yes', ...(list.some((e) => e.match === 'verified' && e.english === 'yes' && e.languageBasis !== 'store-code-match') ? { basis: 'English stated for this edition (verified research)' } : { basis: 'English listed by the PlayStation Store for the same product code; the disc itself is not verified', languageBasis: 'store-code-match' }) } : {}), evidence: list.map(({ files, ...e }) => ({ ...e, file: files[0] })) }
      : { status: 'unknown' };
  }
  if (regions.US.status === 'unknown' && regions.NA.status === 'confirmed') regions.US.note = 'North American listing only; US-specific release not separately verified.';
  if (regions.CA.status === 'unknown' && regions.NA.status === 'confirmed') regions.CA.note = 'North American listing only; Canada not separately verified.';
  return { id: x.id, title: x.title, josh: x.set, regions };
};
const identities = all.filter((x) => included.has(x.id) || layer.has(x.id)).sort((a, b) => a.id - b.id).map(recordFor);

// ---------- audit counts ----------
const inc = identities.filter((r) => r.josh === 'INCLUDED');
const conf = (r, R) => r.regions[R].status === 'confirmed';
const na = (r) => conf(r, 'US') || conf(r, 'NA');
const intl = (r) => ['EU', 'JP', 'ASIA', 'OTHER'].some((R) => conf(r, R));
const count = (f) => inc.filter(f).length;
const summary = {
  includedIdentities: inc.length,
  northAmericanAvailable: count(na),
  usVerified: count((r) => conf(r, 'US')),
  northAmericanListingOnly: count((r) => !conf(r, 'US') && conf(r, 'NA')),
  confirmedInternational: count(intl),
  northAmericanAndInternational: count((r) => na(r) && intl(r)),
  internationalOnlyUSUnverified: count((r) => !na(r) && intl(r)),
  northAmericanOnlyInternationalUnknown: count((r) => na(r) && !intl(r)),
  unresolvedNoRegionalEvidence: count((r) => !REGIONS.some((R) => conf(r, R))),
  byRegionConfirmed: Object.fromEntries(REGIONS.map((R) => [R, count((r) => conf(r, R))])),
  englishOnInternationalOnly: {
    asianEnglish: count((r) => !na(r) && conf(r, 'ASIA')),
    palLikely: count((r) => !na(r) && !conf(r, 'ASIA') && conf(r, 'EU')),
    jpUnknown: count((r) => !na(r) && !conf(r, 'ASIA') && !conf(r, 'EU') && conf(r, 'JP')),
  },
  excludedIdentitiesWithEvidence: identities.length - inc.length,
};
const audit = {
  generated: new Date().toISOString().slice(0, 10),
  censusBuild: JSON.parse(fs.readFileSync(path.join(REPO, 'version.json'), 'utf8')).build,
  censusIncluded: census.included.length,
  pricingRefreshScan: refreshUsed,
  verifiedResearch: verifiedUsed,
  curatorDuplicateMerges: mergesFolded,
  curatorCorrections: [...corrected.values()].sort((a, b) => a.id - b.id),
  sourcesInspectedNotUsed: {
    'price-online-v041.js': 'labels every snapshot entry "Playstation 4" by default; not product-level regional evidence',
    'tools/gameeye-2026-08-30-ps4.json / gameye-hltb.json': 'titles and HLTB only; no region or product identifiers',
    'GameEye ownership export Country column': 'ownership lives in browser storage, not the repository; candidate Phase 2 source',
    Redump: 'no Redump records exist in the repository or working folders',
  },
  summary,
  evidenceBySource: stats.sources,
  evidenceByMatch: stats.matches,
  curatorQueueIncludedTiebreak: identities.flatMap((r) => Object.entries(r.regions).flatMap(([R, v]) => (v.evidence || []).filter((e) => e.match === 'exact-included').map((e) => ({ id: r.id, title: r.title, region: R, product: e.product || e.url })))),
  curatorQueueAmbiguous: [...ambiguous.values()].sort((a, b) => a.key.localeCompare(b.key)),
  unmatched: {
    pricechartingUrls: unmatched.urls.size,
    priceTuples: unmatched.priceTuples,
    gamestopListings: unmatched.gamestop,
    pricechartingUrlSample: [...unmatched.urls.entries()].slice(0, 40).map(([u, f]) => ({ url: u, file: f })),
  },
  unresolvedIncluded: inc.filter((r) => !REGIONS.some((R) => conf(r, R))).map((r) => [r.id, r.title]),
  internationalOnlyUSUnverified: inc.filter((r) => !na(r) && intl(r)).map((r) => [r.id, r.title, ['EU', 'JP', 'ASIA', 'OTHER'].filter((R) => conf(r, R)).join('+')]),
};

fs.mkdirSync(OUT_DIR, { recursive: true });
const layerDoc = {
  schema: 1,
  name: 'ShelfCheck regional availability layer',
  status: 'STAGED - not loaded by the app; does not change the collection denominator',
  generated: audit.generated,
  censusBuild: audit.censusBuild,
  builder: 'tools/regional-availability-build.mjs',
  regions: { US: 'United States - specifically verified US release (US retailer catalog)', NA: 'North America - NTSC-U/C listing (PriceCharting "Playstation 4"); not proof of a US-specific SKU', CA: 'Canada', EU: 'Europe / PAL territories', JP: 'Japan (NTSC-J)', ASIA: 'Asia (incl. Asian English editions)', OTHER: 'Other territories' },
  statuses: { confirmed: 'matched to a physical product record for that region', unknown: 'no matched record yet - NOT evidence of non-release' },
  identities,
};
// One identity per line: reviewable diffs without a multi-megabyte pretty print.
const body = JSON.stringify({ ...layerDoc, identities: [] }, null, 1).replace(/"identities": \[\]\n\}$/, '"identities": [\n' + identities.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n}\n');
fs.writeFileSync(path.join(OUT_DIR, 'availability-v001.json'), body);
fs.writeFileSync(path.join(OUT_DIR, 'phase1-audit.json'), JSON.stringify(audit, null, 1) + '\n');
// ---------- research queues (for external research; never classify import-only from absence) ----------
const pkgsOf = new Map();
for (const p of packages.values()) if (p.ids.length > 1) for (const id of p.ids) { if (!pkgsOf.has(id)) pkgsOf.set(id, []); pkgsOf.get(id).push(p.title); }
const flatEvidence = (r) => Object.entries(r.regions).flatMap(([R, v]) => (v.evidence || []).map((e) => ({ region: R, ...e })));
const queueRow = (r, ask) => ({
  id: r.id, title: r.title,
  aliases: census.aliasesById.get(r.id) || [],
  packages: [...new Set(pkgsOf.get(r.id) || [])],
  current: Object.fromEntries(Object.entries(r.regions).map(([R, v]) => [R, v.status])),
  evidence: flatEvidence(r),
  priorLeads: priorLeads.get(r.id) || [],
  ask,
});
const RESULT_CODES = {
  us_verified: 'US-specific physical release found (US retailer listing, US SKU/UPC, US publisher page). Cite URL.',
  na_listing: 'North American (NTSC-U/C) physical listing found but US-specific release not verified. Cite URL.',
  intl_confirmed: 'Physical release confirmed in another region (give region: EU/JP/ASIA/OTHER, English yes/no/unknown). Cite URL.',
  package_only: 'Playable physically only inside a compilation/bundle (name the package and its regions).',
  not_found: 'No physical record found after searching. This is NOT a finding of import-only or non-release.',
};
const queueDoc = (name, rows, about) => ({
  queue: name, generated: audit.generated, censusBuild: audit.censusBuild, count: rows.length, about,
  rules: [
    'Research only the identities listed here.',
    'Keep every existing evidence row; add new evidence with source URLs and product identifiers (PriceCharting id, UPC/EAN/JAN, retailer SKU).',
    'Distinguish a North American (NTSC-U/C) listing from a specifically verified US release.',
    'priorLeads are earlier findings that were REJECTED or DEFERRED on independent verification (reason given). They are not evidence; resolve the stated gap or find a different source.',
    'Never classify a game as import-only because a US match is missing; record not_found instead.',
    'Do not change Josh Set INCLUDED/EXCLUDED; regional availability is separate from curation.',
  ],
  resultCodes: RESULT_CODES,
  identities: rows,
});
const qUnresolved = inc.filter((r) => !REGIONS.some((R) => conf(r, R))).map((r) => queueRow(r, 'Find any physical PS4 release in any region (check compilations/bundles first).'));
const qUS = inc.filter((r) => !na(r) && intl(r)).map((r) => queueRow(r, 'Confirmed outside North America; determine whether a US or North American physical release exists.'));
const csvCell = (v) => { const t = String(v ?? ''); return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
for (const f of fs.readdirSync(OUT_DIR)) if (/^research-queue-(unresolved|us-unverified)-\d{3}\.(csv|json)$/.test(f)) fs.unlinkSync(path.join(OUT_DIR, f));
function writeQueue(file, doc) {
  fs.writeFileSync(path.join(OUT_DIR, file + '.json'), JSON.stringify(doc, null, 1) + '\n');
  const head = ['id', 'title', 'aliases', 'packages', 'confirmed_regions', 'existing_evidence', 'prior_unverified_leads', 'ask', 'result_code', 'result_region', 'english', 'evidence_url', 'product_identifier', 'notes'];
  const lines = [head.join(',')].concat(doc.identities.map((r) => [
    r.id, r.title, r.aliases.join(' | '), r.packages.join(' | '),
    Object.entries(r.current).filter(([, v]) => v === 'confirmed').map(([k]) => k).join('+'),
    r.evidence.map((e) => `${e.region}:${e.source}:${e.url || e.product || ''}${e.pcid ? ' pcid=' + e.pcid : ''}${e.upc ? ' upc=' + e.upc : ''}`).join(' | '),
    r.priorLeads.map((l) => `${l.finding} ${l.decision.toUpperCase()} ${l.region || '?'}: ${l.url} -- ${l.reason}`).join(' | '),
    r.ask, '', '', '', '', '', '',
  ].map(csvCell).join(',')));
  fs.writeFileSync(path.join(OUT_DIR, file + '.csv'), '\uFEFF' + lines.join('\r\n') + '\r\n');
}
writeQueue(`research-queue-unresolved-${String(qUnresolved.length).padStart(3, '0')}`, queueDoc('unresolved-no-regional-evidence', qUnresolved, 'INCLUDED identities with no regional evidence in any existing repository source.'));
writeQueue(`research-queue-us-unverified-${String(qUS.length).padStart(3, '0')}`, queueDoc('international-confirmed-us-unverified', qUS, 'INCLUDED identities confirmed physically outside North America with no US or North American evidence yet. US status is UNVERIFIED, not import-only.'));

// ---------- compact runtime map for collection-scope-v001.js ----------
// Bit per confirmed region; only identities with at least one confirmed region are listed.
const BITS = Object.fromEntries(REGIONS.map((R, i) => [R, 1 << i]));
const pairs = identities.map((r) => [r.id, REGIONS.reduce((b, R) => b | (conf(r, R) ? BITS[R] : 0), 0)]).filter(([, b]) => b);
fs.writeFileSync(path.join(REPO, 'regional-scope-data-v001.js'),
  `// Generated by tools/regional-availability-build.mjs from regional/availability-v001.json. Do not edit.\n` +
  `// Regional availability bitmask per census id (confirmed regions only; absent = unknown, never "not released").\n` +
  `window.SHELFCHECK_REGIONS={v:${JSON.stringify(audit.generated)},census:${JSON.stringify(audit.censusBuild)},bits:${JSON.stringify(BITS)},map:${JSON.stringify(pairs)}};\n`);

console.log(JSON.stringify({ summary, evidenceBySource: stats.sources, evidenceByMatch: stats.matches, ambiguous: ambiguous.size, unmatched: { urls: unmatched.urls.size, priceTuples: unmatched.priceTuples, gamestop: unmatched.gamestop } }, null, 1));
