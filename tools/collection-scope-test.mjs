// ShelfCheck collection scope (US / World) regression test.
//
// Runs the real collection-scope-v001.js + regional-scope-data-v001.js + progress-stable-v061.js
// against the real finalized runtime census and checks:
//   - World is the default and reproduces the pre-scope numbers exactly (2,908 INCLUDED,
//     status() identical for every identity, DATA.n untouched).
//   - US counts exactly the INCLUDED identities with US or NA evidence in
//     regional/availability-v001.json; the rest read OUTSIDE (never NEEDED), and owned ones stay OWNED.
//   - Scope never mutates census membership, DATA.n or ownership; the mode persists per device and
//     falls back to World on bad input or missing regional data.
//
// Usage: node tools/collection-scope-test.mjs   (exits 1 on failure)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { loadRuntimeCensus } from './lib/runtime-census.mjs';

const REPO = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (f) => fs.readFileSync(path.join(REPO, f), 'utf8');
const census = await loadRuntimeCensus({ repo: REPO });
const EXPECTED_INCLUDED = 2908;
assert.equal(census.included.length, EXPECTED_INCLUDED, 'finalized census INCLUDED count');

// Independent expectation from the full evidence layer.
const layer = JSON.parse(read('regional/availability-v001.json'));
const naIds = new Set(layer.identities.filter((r) => ['US', 'NA'].some((R) => r.regions[R]?.status === 'confirmed')).map((r) => r.id));
const expectedUS = census.included.filter((x) => naIds.has(x.id)).length;

const appStatus = read('app.js').split('\n').find((l) => l.startsWith('function status('));
assert.ok(appStatus, 'app.js status() found');

function makeContext({ store = new Map(), regions = true, owned = [], products = [] } = {}) {
  const items = census.items.map((x) => ({ ...x }));
  const byId = new Map(items.map((x) => [x.id, x]));
  const el = { textContent: '' };
  const document = { readyState: 'loading', addEventListener() {}, querySelector: (s) => (s === '#progress' ? el : null), dispatchEvent() {}, head: { appendChild() {} } };
  const ctx = {
    window: {}, document, items, byId, DATA: { n: EXPECTED_INCLUDED }, ownedSet: new Set(owned),
    productMap: new Map(products.map((p) => [p.key, p])), productSet: new Set(products.filter((p) => p.owned).map((p) => p.key)),
    priceFor: (x) => ({ m: x.id % 7 ? 10 : null }), // deterministic synthetic prices
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) },
    CustomEvent: class { constructor(t, o) { this.type = t; this.detail = o?.detail; } },
    setTimeout, clearTimeout, console,
  };
  vm.createContext(ctx);
  vm.runInContext(appStatus + '\nvar progress=function(){};', ctx);
  if (regions) vm.runInContext(read('regional-scope-data-v001.js'), ctx);
  vm.runInContext(read('collection-scope-v001.js'), ctx);
  vm.runInContext(read('progress-stable-v061.js'), ctx);
  ctx.baseStatus = (x) => (x.set !== 'INCLUDED' ? x.set : ctx.ownedSet.has(x.id) ? 'OWNED' : 'NEEDED');
  ctx.el = el;
  return ctx;
}
const progressOf = async (ctx) => { ctx.progress(); await new Promise((r) => setTimeout(r, 400)); return ctx.window.SHELFCHECK_PROGRESS; };
const setsOf = (ctx) => ctx.items.map((x) => x.set).join('');
let checks = 0; const ok = (...a) => { assert.ok(...a); checks++; }; const eq = (...a) => { assert.equal(...a); checks++; };

// ---- World default ----
{
  const ctx = makeContext();
  const S = ctx.window.SHELFCHECK_SCOPE;
  const before = setsOf(ctx);
  eq(S.mode, 'world', 'default mode is world');
  ok(S.available, 'regional data loaded');
  eq(S.denominator(ctx.items), EXPECTED_INCLUDED, 'World denominator');
  eq(ctx.items.filter(S.outside).length, 0, 'nothing outside World');
  ok(ctx.items.every((x) => ctx.status(x) === ctx.baseStatus(x)), 'World status() identical to app.js for every identity');
  const p = await progressOf(ctx);
  eq(p.denominator, EXPECTED_INCLUDED, 'World progress denominator');
  eq(ctx.DATA.n, EXPECTED_INCLUDED, 'DATA.n stays profile size');
  ok(!/WORLD|US/.test(ctx.el.textContent), 'World header text has no scope suffix (unchanged format)');
  eq(setsOf(ctx), before, 'World never mutates census membership');
}

// ---- US scope ----
{
  const store = new Map();
  const ctx = makeContext({ store });
  const S = ctx.window.SHELFCHECK_SCOPE;
  const before = setsOf(ctx);
  eq(S.set('us'), 'us');
  eq(store.get('shelfcheck.collectionScope.v1'), 'us', 'mode persisted');
  eq(S.denominator(ctx.items), expectedUS, 'US denominator = INCLUDED with US or NA evidence');
  eq(expectedUS, 2308, 'US denominator matches the Phase 1 audit');
  const outside = ctx.items.filter(S.outside);
  eq(outside.length, EXPECTED_INCLUDED - expectedUS, 'US-unverified count');
  ok(outside.every((x) => x.set === 'INCLUDED' && !naIds.has(x.id)), 'only INCLUDED identities without NA evidence are outside');
  ok(outside.every((x) => ctx.status(x) === 'OUTSIDE'), 'unowned US-unverified identities read OUTSIDE, never NEEDED');
  ok(ctx.items.filter(S.inScope).every((x) => ctx.status(x) === ctx.baseStatus(x)), 'in-scope status unchanged');
  ok(ctx.items.filter((x) => x.set !== 'INCLUDED').every((x) => ctx.status(x) === x.set), 'EXCLUDED status unchanged');
  const p = await progressOf(ctx);
  eq(p.denominator, expectedUS, 'US progress denominator'); eq(p.scope, 'us');
  eq(ctx.DATA.n, EXPECTED_INCLUDED, 'DATA.n still the profile size in US mode');
  ok(/ · US$/.test(ctx.el.textContent), 'US header shows scope suffix');
  eq(setsOf(ctx), before, 'US never mutates census membership');
  const sum = S.summary(ctx.items);
  eq(sum.profile, EXPECTED_INCLUDED); eq(sum.denominator, expectedUS); eq(sum.outside, EXPECTED_INCLUDED - expectedUS);
  eq(sum.remaining, expectedUS, 'nothing owned: remaining = denominator');
  ok(sum.remainingValue > 0 && sum.remainingPriced < sum.remaining, 'remaining value sums priced in-scope identities only');
  eq(S.set('world'), 'world'); eq(S.denominator(ctx.items), EXPECTED_INCLUDED, 'switching back restores World');
}

// ---- Ownership and compilations across scopes ----
{
  const outsideId = census.included.find((x) => !naIds.has(x.id)).id;
  const insideA = census.included.find((x) => naIds.has(x.id)).id;
  const insideB = census.included.filter((x) => naIds.has(x.id))[1].id;
  const outside2 = census.included.filter((x) => !naIds.has(x.id))[1].id;
  const ctx = makeContext({ owned: [outsideId, insideA], products: [{ key: 'synthetic pack', ids: [insideB, outside2], owned: true }] });
  const S = ctx.window.SHELFCHECK_SCOPE;
  const world = await progressOf(ctx);
  eq(world.satisfied, 4, 'World: two owned + both compilation identities');
  S.set('us');
  eq(ctx.status(ctx.byId.get(outsideId)), 'OWNED', 'owned identity outside US scope stays OWNED');
  ok(ctx.ownedSet.has(outsideId), 'ownership untouched');
  const us = await progressOf(ctx);
  eq(us.satisfied, 2, 'US: only in-scope owned/compilation identities count');
  eq(S.summary(ctx.items).outsideOwned, 2, 'owned out-of-scope identities reported, not dropped');
}

// ---- Fallbacks ----
{
  const bad = makeContext({ store: new Map([['shelfcheck.collectionScope.v1', 'mars']]) });
  eq(bad.window.SHELFCHECK_SCOPE.mode, 'world', 'invalid stored mode falls back to World');
  const persisted = makeContext({ store: new Map([['shelfcheck.collectionScope.v1', 'us']]) });
  eq(persisted.window.SHELFCHECK_SCOPE.mode, 'us', 'stored US mode restored');
  const noData = makeContext({ regions: false, store: new Map([['shelfcheck.collectionScope.v1', 'us']]) });
  eq(noData.window.SHELFCHECK_SCOPE.mode, 'world', 'no regional data: World only');
  eq(noData.window.SHELFCHECK_SCOPE.set('us'), 'world', 'US refused without regional data');
  eq(noData.window.SHELFCHECK_SCOPE.denominator(noData.items), EXPECTED_INCLUDED);
}

// ---- Regional runtime map matches the evidence layer ----
{
  const ctx = makeContext();
  const S = ctx.window.SHELFCHECK_SCOPE;
  ok(layer.identities.every((r) => {
    const confirmed = Object.entries(r.regions).filter(([, v]) => v.status === 'confirmed').map(([k]) => k).sort().join();
    return S.regionsOf(r.id).sort().join() === confirmed;
  }), 'runtime bitmask equals confirmed regions in availability-v001.json');
}

console.log(`PASS: collection scope - ${checks} checks. World=${EXPECTED_INCLUDED} (default, unchanged), US=${expectedUS}, US-unverified=${EXPECTED_INCLUDED - expectedUS}.`);
