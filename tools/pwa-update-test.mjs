// ShelfCheck PWA update regression test (2026-12-14 hotfix).
//
// Runs the real sw.js in a simulated service-worker scope and checks the guarantees existing
// installations depend on:
//   1. One release name everywhere: sw.js cache name == version.json build == app-update-v001.js BUILD.
//   2. Install succeeds when a non-critical file fails (one flaky download must not strand a device on
//      the old release) and fails when a critical file fails.
//   3. Activate deletes only older shelfcheck-* app caches; the cover cache and anything not ours survive.
//   4. Fetch: version.json and sw.js always go to the network and are never cached; failed responses
//      (404/500) are never stored as the offline copy; offline navigation falls back to index.html.
//   5. Updates never touch personal data: sw.js and app-update-v001.js contain no localStorage,
//      IndexedDB or storage-clearing calls (personal data lives in localStorage).
//   6. Registration bypasses the HTTP cache for sw.js; the page re-checks on launch and on return to the
//      foreground; the maintenance menu offers CHECK FOR UPDATES; a restored backup explains its rejections.
//
// Usage: node tools/pwa-update-test.mjs   (exits 1 on any failure)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const REPO = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (f) => fs.readFileSync(path.join(REPO, f), 'utf8');
const SW = read('sw.js'), UPD = read('app-update-v001.js'), APP = read('app.js'), HTML = read('index.html');
const VERSION = JSON.parse(read('version.json'));
let failed = 0;
async function test(name, fn) {
  try { await fn(); console.log(`ok   ${name}`); } catch (e) { failed++; console.log(`FAIL ${name}\n     ${e.message.split('\n')[0]}`); }
}

// ---- simulated service-worker scope ---------------------------------------------------------------------
const ORIGIN = 'https://joshscott.example/shelfcheck/';
function scope({ failing = new Set(), offline = false } = {}) {
  const stores = new Map(), listeners = {}, log = { fetched: [], skipWaiting: 0, claimed: 0 };
  const keyOf = (r) => new URL(typeof r === 'string' ? r : r.url, ORIGIN).href;
  class Resp { constructor(body, status = 200) { this.body = body; this.status = status; this.ok = status >= 200 && status < 300; this.type = 'basic'; } clone() { return new Resp(this.body, this.status); } static error() { return new Resp(null, 0); } }
  class Req { constructor(u, init = {}) { this.url = keyOf(u); this.method = init.method || 'GET'; this.mode = init.mode || 'cors'; this.destination = init.destination || ''; this.cache = init.cache; } }
  const cacheFor = (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name);
    return { put: async (r, res) => { m.set(keyOf(r), res); }, match: async (r) => m.get(keyOf(r)), keys: async () => [...m.keys()].map((u) => new Req(u)), delete: async (r) => m.delete(keyOf(r)) };
  };
  const caches = {
    open: async (n) => cacheFor(n), keys: async () => [...stores.keys()], delete: async (n) => stores.delete(n),
    match: async (r) => { for (const n of stores.keys()) { const hit = await cacheFor(n).match(r); if (hit) return hit; } return undefined; },
  };
  const fetch = async (r) => {
    const u = keyOf(r); log.fetched.push(u);
    if (offline) throw new TypeError('offline');
    const rel = u.slice(ORIGIN.length);
    if (failing.has(rel)) return new Resp('nope', 404);
    return new Resp('body of ' + rel);
  };
  const self = {
    location: new URL(ORIGIN + 'sw.js'), addEventListener: (t, fn) => { (listeners[t] ||= []).push(fn); },
    skipWaiting: async () => { log.skipWaiting++; }, clients: { claim: async () => { log.claimed++; } },
  };
  vm.runInNewContext(SW, { self, caches, fetch, Request: Req, Response: Resp, URL, Promise, Error, TypeError, Set, Map, console });
  async function dispatch(type, extra = {}) {
    let waited = null, responded = null;
    const ev = { ...extra, waitUntil: (p) => { waited = Promise.all([waited, p]); }, respondWith: (p) => { responded = Promise.resolve(p); } };
    for (const fn of listeners[type] || []) fn(ev);
    const res = responded ? await responded : undefined;
    await waited;
    return res;
  }
  return { stores, log, dispatch, Req, Resp, cacheName: SW.match(/const C="([^"]+)"/)[1] };
}
const precache = JSON.parse(SW.match(/A=(\[.*?\]);/s)[1]);

await test('one release name: sw.js cache == version.json build == app-update BUILD', () => {
  const C = SW.match(/const C="([^"]+)"/)[1], B = UPD.match(/const BUILD='([^']+)'/)[1];
  assert.equal(VERSION.build, C, 'version.json build must equal the sw.js cache name');
  assert.equal(B, C, 'app-update-v001.js BUILD must equal the sw.js cache name');
});
await test('app-update script is loaded by index.html and precached as critical', () => {
  const src = HTML.match(/<script src="(app-update-v001\.js\?v=\d+)"><\/script>/)?.[1];
  assert.ok(src, 'index.html loads app-update-v001.js');
  assert.ok(precache.includes(src), 'precached');
  assert.match(SW, new RegExp(`CRITICAL=new Set\\(\\[[^\\]]*"${src.replace(/[?.]/g, '\\$&')}"`), 'listed as critical');
  const app = HTML.match(/<script src="(app\.js\?v=\d+)">/)[1];
  assert.match(SW, new RegExp(`CRITICAL=new Set\\(\\[[^\\]]*"${app.replace(/[?.]/g, '\\$&')}"`), 'app.js listed as critical with its current version');
});
await test('install: a failing non-critical file does not block the update', async () => {
  const s = scope({ failing: new Set(['dossier-overrides-50.js?v=1']) });
  await s.dispatch('install');
  assert.equal(s.log.skipWaiting, 1, 'new worker installs and takes over');
  assert.ok(s.stores.get(s.cacheName).size >= precache.length - 1, 'everything else precached');
});
await test('install: a failing critical file fails the install (old release keeps working)', async () => {
  const s = scope({ failing: new Set(['index.html']) });
  await assert.rejects(s.dispatch('install'), /required files failed/);
  assert.equal(s.log.skipWaiting, 0);
});
await test('activate: deletes only older ShelfCheck app caches', async () => {
  const s = scope();
  for (const n of ['shelfcheck-v228', 'shelfcheck-v239', 'shelfcheck-covers-v1', 'someone-else']) s.stores.set(n, new Map());
  await s.dispatch('install'); await s.dispatch('activate');
  assert.deepEqual([...s.stores.keys()].sort(), ['shelfcheck-covers-v1', s.cacheName, 'someone-else'].sort());
  assert.equal(s.log.claimed, 1);
});
await test('fetch: version.json and sw.js always hit the network and are never cached', async () => {
  const s = scope();
  for (const f of ['version.json?t=1', 'sw.js']) {
    const res = await s.dispatch('fetch', { request: new s.Req(ORIGIN + f) });
    assert.ok(res?.ok, f);
  }
  assert.ok(![...(s.stores.get(s.cacheName)?.keys() || [])].some((u) => /version\.json|sw\.js/.test(u)), 'not cached');
});
await test('fetch: a 404/500 during a deploy never becomes the offline copy', async () => {
  const s = scope({ failing: new Set(['price-batch-017-v098.js?v=1']) });
  await s.dispatch('install');
  const good = (await caches_get(s, 'price-batch-017-v098.js?v=1'));
  await s.dispatch('fetch', { request: new s.Req(ORIGIN + 'price-batch-017-v098.js?v=1') });
  assert.equal(await caches_get(s, 'price-batch-017-v098.js?v=1'), good, 'failed response not stored');
});
await test('fetch: offline navigation falls back to the cached app shell', async () => {
  const s = scope();
  await s.dispatch('install');
  const off = scope({ offline: true });
  off.stores.set(s.cacheName, s.stores.get(s.cacheName));
  const res = await off.dispatch('fetch', { request: new off.Req(ORIGIN + 'some/deep/link', { mode: 'navigate' }) });
  assert.equal(res?.body, 'body of index.html');
});
await test('fetch: online requests are network-first, so new code reaches an install before its worker updates', async () => {
  const s = scope();
  await s.dispatch('install');
  s.log.fetched.length = 0;
  const res = await s.dispatch('fetch', { request: new s.Req(ORIGIN + 'index.html') });
  assert.equal(s.log.fetched.length, 1); assert.ok(res.ok);
});
await test('updates never touch personal data', () => {
  for (const [name, src] of [['sw.js', SW], ['app-update-v001.js', UPD.replace(/^\s*\/\/.*$/gm, '')]]) {
    assert.doesNotMatch(src, /localStorage|indexedDB|\.clear\(\)|deleteDatabase|joshSetState/, `${name} must not touch personal storage`);
  }
  assert.match(SW, /x\.startsWith\("shelfcheck-"\)&&x!==C&&x!==COVERS/, 'activate deletes only older shelfcheck-* caches');
  assert.match(UPD, /if\(k\.startsWith\('shelfcheck-'\)\)await caches\.delete\(k\)/, 'refresh deletes only shelfcheck-* caches');
});
await test('registration and update checks', () => {
  assert.match(APP, /navigator\.serviceWorker\.register\("sw\.js",\{updateViaCache:"none"\}\)/);
  assert.match(UPD, /visibilitychange/, 're-checks when the app returns to the foreground');
  assert.match(UPD, /reg\?\.update\(\)/);
  assert.match(UPD, /dialog\[open\]/, 'never reloads under an open dialog');
  assert.match(UPD, /CHECK FOR UPDATES/); assert.match(UPD, /REFRESH APP FILES/); assert.match(UPD, /\.app-version button\[hidden\]\{display:none\}/, 'hidden buttons stay hidden');
  assert.match(UPD, /Backup restored\. It includes/, 'restore explains personal rejections');
  assert.match(read('josh-reject-v001.js'), /appliedIds:\(\)=>\[\.\.\.appliedIds\]/);
});

async function caches_get(s, rel) { const m = s.stores.get(s.cacheName); return m?.get(ORIGIN + rel); }

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
