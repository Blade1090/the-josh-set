// ShelfCheck price-vs-census runtime audit.
//
// Runs the REAL census-mutating scripts through the actual runtime pipeline
// (registerCensusMutation -> census-finalize.js, exactly as shipped in index.html) followed
// by the real price-*.js scripts, in one deterministic Node vm pass, and reports price
// coverage against the resulting finalized INCLUDED set. The denominator always comes from
// the live runtime finalization, never a hardcoded number -- if a future census change moves
// the INCLUDED count, this tool's output moves with it automatically.
//
// Ownership: this stateless harness has no access to Josh's real GameEye-imported
// ownership (localStorage), so OWNED/NEEDED here use the same baseline:'OWNED' snapshot
// census-determinism-test.mjs uses -- clearly not Josh's real owned-collection count, but a
// fixed, reproducible substitute that still separates "would matter to what Josh owns" from
// "would matter to what Josh is hunting" in the pending breakdown.
//
// Usage:
//   node tools/price-runtime-audit.mjs [--json out.json]
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { censusMutators, indexScripts } from './lib/runtime-census.mjs';

const REPO = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

// Census mutators and price layers are derived from index.html (the order the page loads them),
// via tools/lib/runtime-census.mjs, instead of hand-maintained lists that silently went stale
// (the old list stopped before omission passes v004-v010, the GameEye/GameStop additions and
// curation pass v006+). PRICE_LAYER keeps exactly the data layers the old list named, so
// presentation-only scripts such as price-sort-v063.js are still skipped.
const CENSUS_MUTATORS = censusMutators(REPO);
// price-no-reliable-data-v089.js gates only on price-product-inherited-v086.js's own wrap flag
// (window.SHELFCHECK_PRODUCT_INHERITED_PRICING), which this stripped harness DOES set, so
// NO_RELIABLE_DATA identities still resolve; only Model A's product-inherited tier is affected by
// the known, documented model-fix.js gap (see the file header).
const PRICE_LAYER = /^(price-(import|alias|final|online|negative-space|direct|new-games|whole-census|batch-\d+|fix|product-inherited|no-reliable-data)-?|public-prices-full-)/;
const PRICE_FILES = indexScripts(REPO).filter((f) => PRICE_LAYER.test(f));
// Price layers that page scripts append at runtime (maint-menu-v001.js -> price-maintenance-v001.js,
// josh-reject-v001.js -> price-nrd-cleanup-v091.js), in page order. They run after every index.html
// script, as in the browser. Missing them made 32 priced identities read as NO_RELIABLE_DATA (2026-12-14 fix).
const MAINT_PRICE_FILES = indexScripts(REPO).filter((f) => fs.existsSync(path.join(REPO, f)))
  .flatMap((f) => [...readFile(f).matchAll(/\.src\s*=\s*['"](price-[^'"?]+)/g)].map((m) => m[1]))
  .filter((f, i, a) => a.indexOf(f) === i && fs.existsSync(path.join(REPO, f)));

function norm(s) {
  return String(s ?? '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[’'`]/g, '').replaceAll('&', ' and ').match(/[a-z0-9]+/g)?.join(' ') || '';
}
function readFile(name) { return fs.readFileSync(path.join(REPO, name), 'utf8'); }

async function loadCensusData() {
  const names = ['data0.txt', 'data1.txt', 'data2.txt', 'data3a.txt', 'data3b.txt'];
  const b64 = names.map((n) => fs.readFileSync(path.join(REPO, n), 'utf8')).join('').trim();
  return JSON.parse(zlib.gunzipSync(Buffer.from(b64, 'base64')).toString('utf8'));
}

function productKeys(raw, title) {
  const out = [];
  const add = (v) => { const n = norm(v); if (n && !out.includes(n)) out.push(n); if (n.startsWith('the ') && !out.includes(n.slice(4))) out.push(n.slice(4)); };
  add(title || ''); add(String(title || '').replace(/\s*\[[^\]]+\]\s*$/, '').trim()); add(raw || '');
  return out;
}
function mergedProducts(DATA) {
  const groups = new Map(), aliases = new Map();
  for (const [raw, title, ids] of DATA.p) {
    const keys = productKeys(raw, title), canonical = keys.find((k) => !k.includes(' not for resale')) || keys[0];
    if (!canonical) continue;
    let g = groups.get(canonical);
    if (!g) { g = { key: canonical, title, ids: [], titles: [] }; groups.set(canonical, g); }
    g.ids.push(...(ids || [])); g.titles.push(title);
    for (const k of keys) aliases.set(k, canonical);
  }
  for (const [raw, title] of DATA.p) {
    const base = norm(String(title || '').replace(/\s*\[[^\]]+\]\s*$/, '').trim()), exact = norm(title || '');
    if (base && exact !== base) {
      const target = aliases.get(base) || base, source = aliases.get(exact);
      if (source && source !== target && groups.has(source)) {
        let t = groups.get(target) || { key: target, title: String(title).replace(/\s*\[[^\]]+\]\s*$/, '').trim(), ids: [], titles: [] };
        const s = groups.get(source);
        t.ids.push(...s.ids); t.titles.push(...s.titles);
        groups.set(target, t); groups.delete(source);
        for (const [k, v] of aliases) if (v === source) aliases.set(k, target);
      }
      aliases.set(exact, target); aliases.set(base, target);
    }
  }
  return [...groups.values()].map((g) => ({ ...g, ids: [...new Set(g.ids)] }));
}

async function main() {
  const DATA = await loadCensusData();
  const items = DATA.i.map((r) => ({ id: r[0], title: r[1], set: r[2], baseline: r[3], strong: r[4], target: r[5], max: r[6], search: norm(r[1]) }));
  const byId = new Map(items.map((x) => [x.id, x]));
  const aliasesById = new Map();
  for (const [a, id] of DATA.a || []) { if (!aliasesById.has(id)) aliasesById.set(id, []); aliasesById.get(id).push(a); }
  const productMap = new Map(), reverseProducts = new Map();

  const fakeEl = { textContent: '', dataset: {}, querySelectorAll: () => [], querySelector: () => null, addEventListener: () => {}, appendChild: () => {}, style: {} };
  const fakeDocument = { getElementById: () => null, querySelector: () => fakeEl, querySelectorAll: () => [], createElement: () => ({ ...fakeEl }), addEventListener: () => {}, readyState: 'complete', head: { appendChild: () => {} }, body: { appendChild: () => {} } };
  let stateCache = { owned: [], products: [], prices: [] };
  let dataReadyResolveFn;

  const ctx = {
    DATA, items, byId, norm, aliasesById, productMap, reverseProducts,
    priceMap: new Map(),
    window: {}, console,
    document: fakeDocument,
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    DecompressionStream, Response, Blob, Uint8Array,
    setTimeout, clearTimeout, setInterval, clearInterval,
    progress: () => {}, resetBrowse: () => {},
    get stateCache() { return stateCache; }, set stateCache(v) { stateCache = v; },
    // Mirrors app.js's real saveState()/rebuildPriceMap(): priceMap stays live from
    // stateCache.prices on every save, exactly like the real app -- price-fix.js no longer
    // freezes it from a separate localStorage snapshot, so this harness must model the same
    // live-sync behavior or it will under/over-count coverage relative to a real browser.
    saveState: (s) => { stateCache = s; ctx.priceMap = new Map(); for (const p of stateCache?.prices || []) if (p?.t) ctx.priceMap.set(norm(p.t), p); },
    loadState: () => stateCache,
    ownedSet: new Set(), productSet: new Set(), filter: 'ALL',
    visibleLimit: 70,
    $: () => fakeEl,
    status: () => 'NEEDED', effectiveStatus: () => 'NEEDED',
    render: function () {},
    censusFinalized: false,
    censusQueue: { add: [], exclude: [] },
  };
  ctx.registerCensusMutation = (phase, fn) => {
    if (ctx.censusFinalized) throw new Error(`registerCensusMutation('${phase}') called after finalization`);
    ctx.censusQueue[phase].push(fn);
  };
  // price-online-v041.js and the price-new-games-v07x.js/price-whole-census-v077.js patches
  // now gate their byId-dependent work on `await dataReady` (the same primitive
  // census-finalize.js uses) instead of racing byId synchronously -- see census-finalize.js
  // and price-online-v041.js for why. Census is already fully finalized synchronously below
  // by the time PRICE_FILES runs, so data is "ready" the moment we resolve this.
  ctx.dataReady = new Promise((r) => { dataReadyResolveFn = r; });
  vm.createContext(ctx);

  // Run every census-mutating script (real runtime order), then finalize exactly like
  // census-finalize.js does -- add phase, then exclude phase, exactly once.
  // model-fix.js (loaded right after app.js) defines ensureMergedProducts(), the product index that
  // price-product-inherited-v086.js (Model A) prices compilation components through. Without it this
  // harness reported every package-priced identity as PRICE PENDING (2026-12-14 fix).
  vm.runInContext(readFile('model-fix.js'), ctx, { filename: 'model-fix.js', displayErrors: true });
  ctx.render = function () {}; // keep only its data helpers; its UI render needs the real DOM
  for (const f of CENSUS_MUTATORS) vm.runInContext(readFile(f), ctx, { filename: f, displayErrors: true });
  // Run the REAL census-finalize.js (language cuts, identity-model repairs) instead of re-implementing
  // only its add/exclude loop; the re-implementation over-counted INCLUDED by 5 (2026-12-14 fix).
  dataReadyResolveFn();
  vm.runInContext(readFile('census-finalize.js'), ctx, { filename: 'census-finalize.js', displayErrors: true });
  for (let i = 0; i < 400 && !ctx.censusFinalized; i++) await new Promise((r) => setTimeout(r, 5));
  if (!ctx.censusFinalized) throw new Error('census-finalize.js did not complete');

  const includedCount = ctx.items.filter((x) => x.set === 'INCLUDED').length;

  // Price pipeline, in real runtime order.
  for (const f of PRICE_FILES) vm.runInContext(readFile(f), ctx, { filename: f, displayErrors: true });
  // Runtime-appended price layers (see MAINT_PRICE_FILES).
  for (const f of MAINT_PRICE_FILES) vm.runInContext(readFile(f), ctx, { filename: f, displayErrors: true });
  // price-online-v041.js decompresses a real (local, deterministic-outcome) compressed
  // snapshot asynchronously -- let that settle before measuring.
  await new Promise((r) => setTimeout(r, 1500));
  if (typeof ctx.loadUserPriceProfile === 'function') ctx.loadUserPriceProfile();

  const included = ctx.items.filter((x) => x.set === 'INCLUDED');
  const isUsable = (v) => v != null && Number.isFinite(Number(v)) && Number(v) > 0;
  const priceVal = (x) => { const p = typeof ctx.priceFor === 'function' ? ctx.priceFor(x) : null; return p?.m ?? p?.x ?? x.max; };
  // NO_RELIABLE_DATA (price-no-reliable-data-v089.js): exact qualifying physical product
  // confirmed and researched, but no defensible CIB market value currently exists -- distinct
  // from PRICE PENDING (not yet researched). Mutually exclusive with `priced` by construction
  // (it's the outermost priceFor wrap, only reachable once every real price tier is empty).
  const isNoReliableData = (x) => { const p = typeof ctx.priceFor === 'function' ? ctx.priceFor(x) : null; return !isUsable(priceVal(x)) && !!p?.noReliableData; };
  const stats = (list) => {
    const priced = list.filter((x) => isUsable(priceVal(x))).length;
    const noReliableData = list.filter((x) => isNoReliableData(x)).length;
    return { total: list.length, priced, noReliableData, pending: list.length - priced - noReliableData, coveragePercent: +(100 * priced / list.length).toFixed(2) };
  };

  const owned = included.filter((x) => x.baseline === 'OWNED');
  const needed = included.filter((x) => x.baseline !== 'OWNED');

  const products = mergedProducts(DATA);
  const compIds = new Set();
  let multiIdentityProductCount = 0, productsAllPriced = 0, productsSomePriced = 0, productsNonePriced = 0;
  for (const p of products) {
    const comps = p.ids.filter((id) => byId.get(id)?.set === 'INCLUDED');
    if (comps.length > 1) {
      multiIdentityProductCount++;
      for (const id of comps) compIds.add(id);
      const pricedCount = comps.filter((id) => isUsable(priceVal(byId.get(id)))).length;
      if (pricedCount === comps.length) productsAllPriced++;
      else if (pricedCount > 0) productsSomePriced++;
      else productsNonePriced++;
    }
  }
  const productsStats = {
    total: multiIdentityProductCount,
    priced: productsAllPriced,
    pending: multiIdentityProductCount - productsAllPriced,
    somePriced: productsSomePriced,
    nonePriced: productsNonePriced,
    coveragePercent: +(100 * productsAllPriced / multiIdentityProductCount).toFixed(2),
  };

  const pendingFull = included.filter((x) => !isUsable(priceVal(x)) && !isNoReliableData(x)).map((x) => ({ id: x.id, title: x.title }));
  const noReliableDataFull = included.filter((x) => isNoReliableData(x)).map((x) => { const p = ctx.priceFor(x); return { id: x.id, title: x.title, product: p.product, region: p.region, reason: p.reason, researchedAt: p.researchedAt, source: p.source }; });
  const ownedPending = owned.filter((x) => !isUsable(priceVal(x)) && !isNoReliableData(x)).map((x) => ({ id: x.id, title: x.title, compilationComponent: compIds.has(x.id) }));

  const result = {
    generatedAt: new Date().toISOString(),
    included: includedCount,
    overall: stats(included),
    owned: stats(owned),
    needed: stats(needed),
    products: productsStats,
    packagePriced: (() => { const v = included.map((x) => ctx.priceFor?.(x)).filter((p) => p?.productInherited && isUsable(p.m)); return { count: v.length, packages: new Set(v.map((p) => p.productTitle)).size }; })(),
    ownedPending,
    neededPendingCount: pendingFull.length - ownedPending.length,
    pendingFull,
    noReliableDataFull,
    compilationComponentCount: compIds.size,
    note: 'OWNED/NEEDED use a synthetic baseline:\'OWNED\' snapshot (this stateless harness has no access to real GameEye-imported ownership), not Josh\'s real owned-collection state. included/overall are computed from the live finalized runtime census, never hardcoded.',
  };

  const jsonFlagIdx = process.argv.indexOf('--json');
  if (jsonFlagIdx !== -1 && process.argv[jsonFlagIdx + 1]) {
    fs.writeFileSync(process.argv[jsonFlagIdx + 1], JSON.stringify(result, null, 2));
  }

  console.log(`INCLUDED: ${result.included}`);
  console.log(`priced: ${result.overall.priced} / pending: ${result.overall.pending} / noReliableData: ${result.overall.noReliableData} / coverage: ${result.overall.coveragePercent}%`);
  console.log(`OWNED: ${JSON.stringify(result.owned)}`);
  console.log(`NEEDED: ${JSON.stringify(result.needed)}`);
  console.log(`OWNED pending: ${ownedPending.length} (${ownedPending.filter((x) => x.compilationComponent).length} compilation components)`);
  console.log(`products: ${JSON.stringify(result.products)}`);
  console.log(`model A (package-priced identities): ${result.packagePriced.count} via ${result.packagePriced.packages} packages`);
}

main().catch((e) => { console.error(e); process.exit(1); });
