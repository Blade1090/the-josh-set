// ShelfCheck collection scope (World / North America) regression test.
//
// Runs the real collection-scope-v001.js + regional-scope-data-v001.js + progress-stable-v061.js
// against the real finalized runtime census and checks:
//   - World is the default and reproduces the pre-scope numbers exactly (2,977 INCLUDED,
//     status() identical for every identity, DATA.n untouched).
//   - North America counts exactly the INCLUDED identities with US or NA evidence in
//     regional/availability-v001.json (reported separately as US-verified vs NA listing, never as
//     verified US); the rest read OUTSIDE (never NEEDED), and owned ones stay OWNED.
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
const EXPECTED_INCLUDED = 2982;   // 2,903 after curation pass #16, plus the 74 approved Data Scout 038-062 identities (3364-3437) and the five approved 2026-12-22 (3438-3442). The approved exclusion and four merges bring it back to 2,977.
assert.equal(census.included.length, EXPECTED_INCLUDED, 'finalized census INCLUDED count');

// Independent expectation from the full evidence layer.
const layer = JSON.parse(read('regional/availability-v001.json'));
const naIds = new Set(layer.identities.filter((r) => ['US', 'NA'].some((R) => r.regions[R]?.status === 'confirmed')).map((r) => r.id));
const expectedUS = census.included.filter((x) => naIds.has(x.id)).length;
const usIds = new Set(layer.identities.filter((r) => r.regions.US?.status === 'confirmed').map((r) => r.id));
const expectedUSVerified = census.included.filter((x) => usIds.has(x.id)).length;
const audit = JSON.parse(read('regional/phase1-audit.json'));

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

// ---- North America scope ----
{
  const store = new Map();
  const ctx = makeContext({ store });
  const S = ctx.window.SHELFCHECK_SCOPE;
  const before = setsOf(ctx);
  eq(S.set('us'), 'world', 'no separate strict-US mode is offered');
  eq(S.set('na'), 'na');
  eq(store.get('shelfcheck.collectionScope.v1'), 'na', 'mode persisted');
  eq(S.modes.na.label, 'NORTH AMERICA', 'mode is labelled North America, not US');
  ok(/Not a verified-US count/.test(S.modes.na.title), 'mode title states it is not a verified-US count');
  eq(S.denominator(ctx.items), expectedUS, 'NA denominator = INCLUDED with US or NA evidence');
  eq(expectedUS, audit.summary.northAmericanAvailable, 'NA denominator matches the audit');
  const outside = ctx.items.filter(S.outside);
  eq(outside.length, EXPECTED_INCLUDED - expectedUS, 'NA-unverified count');
  ok(outside.every((x) => x.set === 'INCLUDED' && !naIds.has(x.id)), 'only INCLUDED identities without NA evidence are outside');
  ok(outside.every((x) => ctx.status(x) === 'OUTSIDE'), 'unowned NA-unverified identities read OUTSIDE, never NEEDED');
  ok(ctx.items.filter(S.inScope).every((x) => ctx.status(x) === ctx.baseStatus(x)), 'in-scope status unchanged');
  ok(ctx.items.filter((x) => x.set !== 'INCLUDED').every((x) => ctx.status(x) === x.set), 'EXCLUDED status unchanged');
  const p = await progressOf(ctx);
  eq(p.denominator, expectedUS, 'NA progress denominator'); eq(p.scope, 'na');
  eq(ctx.DATA.n, EXPECTED_INCLUDED, 'DATA.n still the profile size in NA mode');
  ok(/ · NA$/.test(ctx.el.textContent) && !/US/.test(ctx.el.textContent), 'header says NA, never US');
  eq(setsOf(ctx), before, 'NA never mutates census membership');
  const sum = S.summary(ctx.items);
  eq(sum.profile, EXPECTED_INCLUDED); eq(sum.denominator, expectedUS); eq(sum.outside, EXPECTED_INCLUDED - expectedUS);
  eq(sum.usVerified, expectedUSVerified, 'US-verified subset reported separately'); eq(sum.usVerified, audit.summary.usVerified);
  ok(sum.usVerified < sum.denominator, 'US-verified is a strict subset of North America');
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
  S.set('na');
  eq(ctx.status(ctx.byId.get(outsideId)), 'OWNED', 'owned identity outside NA scope stays OWNED');
  ok(ctx.ownedSet.has(outsideId), 'ownership untouched');
  const us = await progressOf(ctx);
  eq(us.satisfied, 2, 'NA: only in-scope owned/compilation identities count');
  eq(S.summary(ctx.items).outsideOwned, 2, 'owned out-of-scope identities reported, not dropped');
}

// ---- Fallbacks ----
{
  const bad = makeContext({ store: new Map([['shelfcheck.collectionScope.v1', 'mars']]) });
  eq(bad.window.SHELFCHECK_SCOPE.mode, 'world', 'invalid stored mode falls back to World');
  const persisted = makeContext({ store: new Map([['shelfcheck.collectionScope.v1', 'na']]) });
  eq(persisted.window.SHELFCHECK_SCOPE.mode, 'na', 'stored NA mode restored');
  const legacy = makeContext({ store: new Map([['shelfcheck.collectionScope.v1', 'us']]) });
  eq(legacy.window.SHELFCHECK_SCOPE.mode, 'na', 'prototype "us" value migrates to na');
  const noData = makeContext({ regions: false, store: new Map([['shelfcheck.collectionScope.v1', 'na']]) });
  eq(noData.window.SHELFCHECK_SCOPE.mode, 'world', 'no regional data: World only');
  eq(noData.window.SHELFCHECK_SCOPE.set('na'), 'world', 'NA refused without regional data');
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

console.log(`PASS: collection scope - ${checks} checks. World=${EXPECTED_INCLUDED} (default, unchanged), North America=${expectedUS} (US-verified ${expectedUSVerified}, NA listing only ${expectedUS - expectedUSVerified}), NA-unverified=${EXPECTED_INCLUDED - expectedUS}.`);
