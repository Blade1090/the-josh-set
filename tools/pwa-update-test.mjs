// ShelfCheck PWA update regression test (2026-12-14 hotfix).
//
// Runs the real sw.js in a simulated service-worker scope and checks the guarantees existing
// installations depend on:
//   1. One release name everywhere: sw.js cache name == version.json build == app-update-v001.js BUILD.
//   2. Install is all-or-nothing. If any file fails (the five census data files, app code, dossiers, HLTB,
//      cover tables), the update does not install, nothing is written, and the current release keeps
//      running offline from its own cache. A transient failure is retried, so one dropped request does not
//      block the update.
//   3. Activate deletes older shelfcheck-* caches only when the new cache is verified complete; the cover
//      cache and anything not ours always survive.
//   4. Fetch: version.json and sw.js always go to the network and are never cached; failed responses
//      (404/500) are never stored as the offline copy; offline navigation falls back to index.html.
//   5. Every local file the app loads at runtime (index.html scripts and files injected by them) is
//      precached, so offline use matches online use.
//   6. Updates never touch personal data: sw.js and app-update-v001.js contain no localStorage,
//      IndexedDB or storage-clearing calls (personal data lives in localStorage).
//   7. Three versions, never two: the update checker compares the published release, this page's code and the
//      worker controlling the page. A current page controlled by an outdated worker is never "up to date": it
//      registers this release's worker URL (sw.js?build=<BUILD>), reports the outdated offline copy, and never
//      clears browser data. Runs the real app-update-v001.js against a simulated service-worker container.
//   8. Registration bypasses the HTTP cache for sw.js; the page re-checks on launch and on return to the
//      foreground; the maintenance menu offers CHECK FOR UPDATES; REFRESH APP FILES clears nothing unless
//      the server is reachable; a restored backup explains its rejections.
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

const C = SW.match(/const C="([^"]+)"/)[1];
const precache = JSON.parse(SW.match(/A=(\[.*?\]);/s)[1]);
const injected = JSON.parse(SW.match(/INJECTED=(\[.*?\]);/s)?.[1] || '[]');
const ALL = [...precache, ...injected];
const CENSUS = ['data0.txt', 'data1.txt', 'data2.txt', 'data3a.txt', 'data3b.txt'];

// ---- simulated service-worker scope ---------------------------------------------------------------------
// failing: Map(file -> number of failed attempts before it succeeds; Infinity = always fails)
// putFailsAfter: simulate the worker being killed part-way through writing the cache
const ORIGIN = 'https://joshscott.example/shelfcheck/';
function scope({ failing = new Map(), offline = false, putFailsAfter = Infinity, stores = new Map(), dropAfter = Infinity, published = null, body = C } = {}) {
  const listeners = {}, log = { fetched: [], skipWaiting: 0, claimed: 0, puts: 0 };
  const keyOf = (r) => new URL(typeof r === 'string' ? r : r.url, ORIGIN).href;
  class Resp { constructor(body, status = 200) { this.body = body; this.status = status; this.ok = status >= 200 && status < 300; this.type = 'basic'; } clone() { return new Resp(this.body, this.status); } async json() { return JSON.parse(this.body); } static error() { return new Resp(null, 0); } }
  class Req { constructor(u, init = {}) { this.url = keyOf(u); this.method = init.method || 'GET'; this.mode = init.mode || 'cors'; this.destination = init.destination || ''; this.cache = init.cache; } }
  const cacheFor = (name) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const m = stores.get(name);
    return {
      put: async (r, res) => { if (log.puts++ >= putFailsAfter) throw new Error('worker terminated'); m.set(keyOf(r), res); },
      match: async (r) => m.get(keyOf(r)), keys: async () => [...m.keys()].map((u) => new Req(u)), delete: async (r) => m.delete(keyOf(r)),
    };
  };
  const caches = {
    open: async (n) => cacheFor(n), has: async (n) => stores.has(n), keys: async () => [...stores.keys()], delete: async (n) => stores.delete(n),
    match: async (r) => { for (const n of stores.keys()) { const hit = await cacheFor(n).match(r); if (hit) return hit; } return undefined; },
  };
  const attempts = new Map();
  const fetch = async (r) => {
    const u = keyOf(r); log.fetched.push(u);
    if (offline || log.fetched.length > dropAfter) throw new TypeError('offline');
    const rel = u.slice(ORIGIN.length) || './';
    if (rel.startsWith('version.json')) return new Resp(JSON.stringify({ build: published || C }));
    const n = (attempts.get(rel) || 0) + 1; attempts.set(rel, n);
    if (n <= (failing.get(rel) || 0)) return new Resp('nope', 503);
    return new Resp(`${body} body of ${rel}`);
  };
  const self = {
    location: new URL(ORIGIN + 'sw.js'), addEventListener: (t, fn) => { (listeners[t] ||= []).push(fn); },
    skipWaiting: async () => { log.skipWaiting++; }, clients: { claim: async () => { log.claimed++; } },
  };
  vm.runInNewContext(SW, { self, caches, fetch, Request: Req, Response: Resp, URL, Promise, Error, TypeError, Set, Map, console, setTimeout: (f) => setTimeout(f, 0) });
  async function dispatch(type, extra = {}) {
    let waited = null, responded = null;
    const ev = { ports: [], ...extra, waitUntil: (p) => { waited = Promise.all([waited, p]); }, respondWith: (p) => { responded = Promise.resolve(p); } };
    for (const fn of listeners[type] || []) fn(ev);
    const res = responded ? await responded : undefined;
    await waited;
    return res;
  }
  return { stores, log, dispatch, Req, Resp };
}
// A device running the previous release: its complete cache, as the old worker left it.
function previousRelease() {
  const stores = new Map([['shelfcheck-v239', new Map(ALL.map((x) => [new URL(x, ORIGIN).href, { ok: true, status: 200, body: 'v239 body of ' + x }]))], ['shelfcheck-covers-v1', new Map()]]);
  return stores;
}
const offlineGet = async (stores, rel, mode) => scope({ stores, offline: true }).dispatch('fetch', { request: new (scope().Req)(ORIGIN + rel, { mode }) });

await test('one release name: sw.js cache == version.json build == app-update BUILD', () => {
  const B = UPD.match(/const BUILD='([^']+)'/)[1];
  assert.equal(VERSION.build, C, 'version.json build must equal the sw.js cache name');
  assert.equal(B, C, 'app-update-v001.js BUILD must equal the sw.js cache name');
});
await test('every census data file loadData() needs is precached', () => {
  const names = JSON.parse(APP.match(/async function loadData\(\)\{const names=(\[[^\]]+\])/)[1]);
  assert.deepEqual(names, CENSUS, 'loadData() file list changed: update CENSUS in this test');
  for (const n of names) assert.ok(precache.includes(n), n);
});
await test('every local file loaded at runtime is precached (index.html scripts and the files they inject)', () => {
  const start = [...HTML.matchAll(/<script src="([^"?]+)/g)].map((m) => m[1]).filter((f) => !/^https?:/.test(f));
  const seen = new Set(start), queue = [...start], found = new Set();
  while (queue.length) {
    const f = queue.shift(); if (!fs.existsSync(path.join(REPO, f))) continue;
    for (const m of read(f).matchAll(/(?:\.src=|fetch\()'([a-z0-9./_-]+\.(?:js|json|txt)(?:\?v=\d+)?)'/gi)) {
      found.add(m[1]); const p = m[1].split('?')[0];
      if (p.endsWith('.js') && !seen.has(p)) { seen.add(p); queue.push(p); }
    }
  }
  const missing = [...found].filter((u) => !ALL.includes(u));
  assert.deepEqual(missing, [], 'add these to INJECTED in sw.js');
  for (const u of injected) assert.ok(fs.existsSync(path.join(REPO, u.split('?')[0])), `INJECTED file missing: ${u}`);
});
await test('install: a clean update installs every file and takes over', async () => {
  const s = scope();
  await s.dispatch('install');
  assert.equal(s.log.skipWaiting, 1);
  assert.equal(s.stores.get(C).size, ALL.length);
});
for (const f of CENSUS) {
  await test(`install: census file ${f} failing blocks the update and leaves the old release working offline`, async () => {
    const stores = previousRelease();
    const s = scope({ stores, failing: new Map([[f, Infinity]]) });
    await assert.rejects(s.dispatch('install'), /not installed/);
    assert.equal(s.log.skipWaiting, 0, 'never takes over');
    assert.ok(!stores.has(C), 'no partial new cache written');
    assert.equal(stores.get('shelfcheck-v239').size, ALL.length, 'old cache untouched');
    for (const n of [...CENSUS, 'index.html', precache.find((x) => x.startsWith('app.js'))]) {
      const res = await offlineGet(stores, n);
      assert.ok(res?.ok && res.body.startsWith('v239'), `offline ${n} served from the old release`);
    }
  });
}
await test('install: any other failing file (dossiers, HLTB, approved covers) also blocks the update', async () => {
  const layer = fs.readFileSync('sw.js', 'utf8').match(/"(cover-perfect-shelf\.js\?v=\d+)"/)[1];   // the approved-cover layer at its current version
  const manualQa = fs.readFileSync('sw.js', 'utf8').match(/"(audit-out\/cover-manual-qa\.json\?v=\d+)"/)[1];   // likewise at its current version
  for (const f of ['shelfcheck-dossiers.txt', 'hltb-data.txt', layer, manualQa]) {
    if (!ALL.includes(f)) throw new Error(`${f} not precached`);
    const s = scope({ stores: previousRelease(), failing: new Map([[f, Infinity]]) });
    await assert.rejects(s.dispatch('install'), /not installed/, f);
    assert.ok(!s.stores.has(C), f);
  }
});
await test('install: a transient failure is retried and the update still installs', async () => {
  const s = scope({ failing: new Map([['data2.txt', 2], ['index.html', 1]]) });
  await s.dispatch('install');
  assert.equal(s.log.skipWaiting, 1);
  assert.equal(s.stores.get(C).size, ALL.length);
});
await test('interrupted upgrade: worker killed while writing the cache never takes over', async () => {
  const stores = previousRelease();
  const s = scope({ stores, putFailsAfter: 100 });
  await assert.rejects(s.dispatch('install'));
  assert.equal(s.log.skipWaiting, 0);
  assert.equal(stores.get('shelfcheck-v239').size, ALL.length, 'old cache untouched');
  // Even if a partial cache were somehow activated, the old release is kept as the offline fallback.
  await s.dispatch('activate');
  assert.ok(stores.has('shelfcheck-v239'), 'old cache kept because the new one is incomplete');
  const res = await offlineGet(stores, 'data3b.txt');
  assert.ok(res?.ok, 'census data still available offline');
});
await test('interrupted upgrade, retried later: the next install completes and replaces the old release', async () => {
  const stores = previousRelease();
  await assert.rejects(scope({ stores, putFailsAfter: 50 }).dispatch('install'));
  const s = scope({ stores });
  await s.dispatch('install'); await s.dispatch('activate');
  assert.deepEqual([...stores.keys()].sort(), ['shelfcheck-covers-v1', C].sort());
  const res = await offlineGet(stores, 'data0.txt');
  assert.ok(res.body.startsWith(C), 'offline copy is the new release');
});
await test('activate: deletes only older ShelfCheck app caches, once the new cache is complete', async () => {
  const s = scope();
  for (const n of ['shelfcheck-v228', 'shelfcheck-v239', 'shelfcheck-covers-v1', 'someone-else']) s.stores.set(n, new Map());
  await s.dispatch('install'); await s.dispatch('activate');
  assert.deepEqual([...s.stores.keys()].sort(), ['shelfcheck-covers-v1', C, 'someone-else'].sort());
  assert.equal(s.log.claimed, 1);
});
await test('fetch: version.json and sw.js always hit the network and are never cached', async () => {
  const s = scope();
  for (const f of ['version.json?t=1', 'sw.js']) {
    const res = await s.dispatch('fetch', { request: new s.Req(ORIGIN + f) });
    assert.ok(res?.ok, f);
  }
  assert.ok(![...(s.stores.get(C)?.keys() || [])].some((u) => /version\.json|sw\.js/.test(u)), 'not cached');
});
await test('fetch: a 404/500 during a deploy never becomes the offline copy', async () => {
  const s = scope();
  await s.dispatch('install');
  const f = 'price-batch-017-v098.js?v=1', good = s.stores.get(C).get(ORIGIN + f);
  const t = scope({ stores: s.stores, failing: new Map([[f, Infinity]]) });
  await t.dispatch('fetch', { request: new t.Req(ORIGIN + f) });
  assert.equal(s.stores.get(C).get(ORIGIN + f), good, 'failed response not stored');
});
await test('fetch: offline navigation falls back to the cached app shell', async () => {
  const s = scope();
  await s.dispatch('install');
  const res = await offlineGet(s.stores, 'some/deep/link', 'navigate');
  assert.equal(res?.body, `${C} body of index.html`);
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
  assert.match(SW, /if\(await complete\(\)\)await Promise\.all/, 'only after the new cache is verified complete');
});
// REFRESH APP FILES: the worker re-downloads its own release in place; the page never deletes or unregisters.
async function installed() { const s = scope({ body: 'old' }); await s.dispatch('install'); return s.stores; }
async function refresh(opts) {
  const s = scope(opts); let reply;
  await s.dispatch('message', { data: { type: 'refresh' }, ports: [{ postMessage: (m) => { reply = m; } }] });
  return { reply, stores: s.stores };
}
const bodies = (stores) => [...stores.get(C).values()].map((r) => r.body);
await test('refresh app files: a complete download replaces the copy in place', async () => {
  const { reply, stores } = await refresh({ stores: await installed(), body: 'fresh' });
  assert.equal(reply.ok, true);
  assert.equal(stores.get(C).size, ALL.length);
  assert.ok(bodies(stores).every((b) => b.startsWith('fresh')));
});
await test('refresh app files: a failing file changes nothing', async () => {
  const { reply, stores } = await refresh({ stores: await installed(), body: 'fresh', failing: new Map([['data1.txt', Infinity]]) });
  assert.equal(reply.ok, false);
  assert.equal(stores.get(C).size, ALL.length);
  assert.ok(bodies(stores).every((b) => b.startsWith('old')), 'every offline file still the working copy');
});
for (const n of [0, 1, 40, 150, ALL.length]) {
  await test(`refresh app files: connection lost after ${n} requests leaves the working copy intact`, async () => {
    const { reply, stores } = await refresh({ stores: await installed(), body: 'fresh', dropAfter: n });
    assert.equal(reply.ok, false);
    assert.equal(stores.get(C).size, ALL.length);
    assert.ok(bodies(stores).every((b) => b.startsWith('old')));
    const res = await offlineGet(stores, 'data0.txt');
    assert.ok(res?.ok, 'still starts offline');
  });
}
await test('refresh app files: worker killed while writing still leaves every file of this release in place', async () => {
  const stores = await installed();
  const s = scope({ stores, body: 'fresh', putFailsAfter: 60 }); let reply;
  await s.dispatch('message', { data: { type: 'refresh' }, ports: [{ postMessage: (m) => { reply = m; } }] });
  assert.equal(reply.ok, false);
  assert.equal(stores.get(C).size, ALL.length, 'no file removed');
  for (const n of CENSUS) assert.ok((await offlineGet(stores, n))?.ok, `offline ${n}`);
});
await test('refresh app files: refuses when a newer release is published (that goes through the atomic update)', async () => {
  const { reply, stores } = await refresh({ stores: await installed(), body: 'fresh', published: 'shelfcheck-v999' });
  assert.equal(reply.ok, false);
  assert.ok(bodies(stores).every((b) => b.startsWith('old')));
});
await test('refresh app files: the page never deletes a cache or unregisters the worker', () => {
  const code = UPD.replace(/^\s*\/\/.*$/gm, '');
  assert.doesNotMatch(code, /caches\.delete|unregister\(/);
  assert.match(code, /postMessage\(\{type:'refresh'\}/);
  assert.match(code, /nothing was changed/);
});
// ---- simulated page: the real app-update-v001.js against a mocked service-worker container ------------------
// worker: the release the controlling worker answers ({type:'build'}); null = no controller.
// onRegister: what the browser does when the page registers a worker URL: 'install' (new worker installs and takes
// over), 'nothing' (browser does not install, e.g. offline), 'pending' (installing, not finished yet).
const BUILD = UPD.match(/const BUILD='([^']+)'/)[1];
async function page({ published = BUILD, worker = BUILD, onRegister = 'install', answers = true } = {}) {
  const log = { registered: [], reloads: 0, updates: 0, storage: 0 };
  const listeners = {}, winListeners = {};
  let controllerBuild = worker;
  const controller = () => (controllerBuild === null ? null : { postMessage: (m, [port]) => { if (m.type === 'build' && answers) port._peer.onmessage?.({ data: { build: controllerBuild } }); } });
  const reg = { installing: null, waiting: null, update: async () => { log.updates++; } };
  const container = {
    get controller() { return controller(); },
    getRegistration: async () => reg,
    register: async (url) => {
      log.registered.push(url);
      if (onRegister === 'pending') reg.installing = { state: 'installing' };
      if (onRegister === 'install') setTimeout(() => { controllerBuild = new URL(url, ORIGIN).searchParams.get('build'); (listeners.controllerchange || []).forEach((f) => f()); }, 5);
      return reg;
    },
    addEventListener: (t, f) => { (listeners[t] ||= []).push(f); },
  };
  class MessageChannel { constructor() { this.port1 = {}; this.port2 = { _peer: this.port1 }; } }
  const forbidden = new Proxy({}, { get() { log.storage++; throw new Error('localStorage touched'); } });
  const session = new Map();
  const el = () => ({ setAttribute() {}, appendChild() {}, querySelector: () => null, addEventListener() {}, style: {} });
  const document = { visibilityState: 'visible', activeElement: null, querySelector: () => null, getElementById: () => null, createElement: el, head: el(), body: el(), addEventListener() {} };
  const win = { addEventListener: (t, f) => { (winListeners[t] ||= []).push(f); } };
  const ctx = {
    window: win, document, navigator: { serviceWorker: container }, MessageChannel, MutationObserver: class { observe() {} },
    sessionStorage: { getItem: (k) => session.get(k) ?? null, setItem: (k, v) => session.set(k, String(v)), removeItem: (k) => session.delete(k) },
    localStorage: forbidden, indexedDB: forbidden,
    location: { reload: () => { log.reloads++; } },
    fetch: async (u) => ({ ok: true, json: async () => ({ build: published }) }),
    setTimeout: (f, ms) => setTimeout(f, Math.min(ms, 30)), clearTimeout, Date, Promise, String, Number, URL, Error, console,
  };
  vm.runInNewContext(UPD, ctx);
  return { api: win.SHELFCHECK_UPDATE, log, reg, worker: () => controllerBuild };
}
const older = 'shelfcheck-v100';
await test('update check: page, worker and published release all current -> up to date, nothing registered', async () => {
  const p = await page();
  const r = await p.api.check({ manual: true });
  assert.equal(r.state, 'current'); assert.equal(r.worker, BUILD); assert.equal(r.published, BUILD);
  assert.deepEqual(p.log.registered, []); assert.equal(p.log.reloads, 0);
});
await test('update check: current page controlled by an outdated worker is NOT up to date; it installs this release\'s worker without clearing data', async () => {
  const p = await page({ worker: older, onRegister: 'install' });
  const r = await p.api.check({ manual: true });
  assert.deepEqual(p.log.registered, [`sw.js?build=${BUILD}`], 'registers this release\'s worker URL');
  assert.equal(p.worker(), BUILD, 'the new worker took over');
  assert.equal(r.state, 'current', 'up to date only once the worker serves this release');
  assert.equal(r.worker, BUILD);
  assert.equal(p.log.reloads, 0, 'the page already runs this release: no reload'); assert.equal(p.log.storage, 0);
});
await test('update check: outdated worker that cannot be replaced yet is reported with all three versions, never as up to date', async () => {
  for (const onRegister of ['nothing', 'pending']) {
    const p = await page({ worker: older, onRegister });
    const r = await p.api.check({ manual: true });
    assert.equal(r.state, 'worker-behind', onRegister);
    assert.equal(r.published, BUILD); assert.equal(r.page, BUILD); assert.equal(r.worker, older);
    assert.equal(r.installing, onRegister === 'pending');
    assert.equal(p.worker(), older, 'old worker and its offline copy stay in use');
    assert.equal(p.log.reloads, 0); assert.equal(p.log.storage, 0, 'personal data untouched');
  }
});
await test('update check: a worker that does not answer is treated as outdated, not as current', async () => {
  const p = await page({ worker: older, answers: false, onRegister: 'nothing' });
  const r = await p.api.check({ manual: true });
  assert.equal(r.state, 'worker-behind'); assert.equal(r.worker, 'unknown');
});
await test('update check: first visit (no worker yet) with the published page is up to date', async () => {
  const p = await page({ worker: null });
  assert.equal((await p.api.check({ manual: true })).state, 'current');
});
await test('update check: a page older than the published release still reloads once (unchanged behaviour)', async () => {
  const p = await page({ published: 'shelfcheck-v99999', worker: older, onRegister: 'nothing' });
  const r = await p.api.check({ manual: true });
  assert.equal(r.state, 'updating'); assert.equal(p.log.reloads, 1); assert.deepEqual(p.log.registered, []);
});
await test('update check: the menu shows all three versions and never says "Up to date" for an outdated worker', () => {
  assert.match(UPD, /Published \$\{label\(x\.published\)\|\|'unknown'\} · this page \$\{label\(BUILD\)\} · offline copy/);
  const upToDate = UPD.match(/if\(r\.state==='current'\)status\.textContent=`Up to date/g) || [];
  assert.equal(upToDate.length, 1, '"Up to date" only for state current');
  assert.doesNotMatch(UPD.replace(/^\s*\/\/.*$/gm, ''), /unregister\(|caches\.delete|localStorage/);
});
await test('registration: each release registers its own worker URL (sw.js?build=<BUILD>), from app.js on load', () => {
  assert.match(APP, /navigator\.serviceWorker\.register\(window\.SHELFCHECK_UPDATE\?\.workerUrl\|\|"sw\.js",\{updateViaCache:"none"\}\)/);
  assert.match(UPD, /const WORKER_URL='sw\.js\?build='\+BUILD;/);
  assert.ok(HTML.indexOf('app-update-v001.js') > HTML.indexOf('app.js'), 'app-update loads before the load event that registers');
  assert.match(SW, /NEVER_CACHE=\/\\\/\(version\\\.json\|sw\\\.js\)\$\//, 'sw.js with a query is still never cached (pathname test)');
});
await test('registration and update checks', () => {
  assert.match(UPD, /visibilitychange/, 're-checks when the app returns to the foreground');
  assert.match(UPD, /reg\?\.update\(\)/);
  assert.match(UPD, /dialog\[open\]/, 'never reloads under an open dialog');
  assert.match(UPD, /CHECK FOR UPDATES/); assert.match(UPD, /REFRESH APP FILES/); assert.match(UPD, /\.app-version button\[hidden\]\{display:none\}/, 'hidden buttons stay hidden');
  assert.match(UPD, /Backup restored\. It includes/, 'restore explains personal rejections');
  assert.match(read('josh-reject-v001.js'), /appliedIds:\(\)=>\[\.\.\.appliedIds\]/);
});

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
