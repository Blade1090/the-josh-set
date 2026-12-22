// Curation pass #17 (curation-josh-set-pass-v009.js): the four merges and the Budget Cuts exclusion, run in the real app.
// Checks that owned, wishlist, played and beaten marks and price targets reach the kept entry, that rejections stay where
// they were made, that conflicts resolve to the keeper, that an old backup restores correctly, and that a profile without
// any merged entry is not rewritten. Every profile is synthetic.
//   node tools/identity-merge-test.mjs
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';

const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
const server = http.createServer(async (q, r) => {
  try { const p = path.join(process.cwd(), decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html')); const b = await fs.readFile(p); r.writeHead(200, { 'content-type': mime[path.extname(p)] || 'application/octet-stream' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;
const PAIRS = [[1670, 514], [1610, 430], [1665, 1956], [1761, 1299]], DROPS = PAIRS.map((p) => p[0]), KEEPS = PAIRS.map((p) => p[1]);
const browser = await chromium.launch();
let checks = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };
const sorted = (a) => [...(a || [])].sort((x, y) => x - y);

async function open(state, targets) {
  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => r.request().url().startsWith(base) ? r.continue() : r.abort());
  await ctx.addInitScript(([s, t]) => { if (localStorage.getItem('seeded')) return; localStorage.setItem('seeded', '1'); if (s) localStorage.setItem('joshSetState', JSON.stringify(s)); if (t) localStorage.setItem('shelfcheck.wishlist.alerts.v1', JSON.stringify(t)); }, [state && { version: 13, excludedOwned: [], products: [], prices: [], ...state }, targets]);
  const page = await ctx.newPage(), errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  const ready = () => page.waitForFunction(() => window.SHELFCHECK_CENSUS_FINALIZED && window.SHELFCHECK_STATS?.current()?.total > 2000 && window.SHELFCHECK_DISCOVER, {}, { timeout: 60000 });
  await ready(); await page.waitForTimeout(400);
  const read = () => page.evaluate(() => ({ s: JSON.parse(localStorage.getItem('joshSetState')), t: JSON.parse(localStorage.getItem('shelfcheck.wishlist.alerts.v1') || 'null'), n: DATA.n }));
  return { page, read, ready, close: async () => { eq(errors, [], 'no page errors'); await ctx.close(); } };
}

async function ownedEverything() {
  const p = await open({ owned: [7, 210, ...DROPS] }), { s, n } = await p.read();
  eq(n, 2977, 'denominator 2,977');
  eq(sorted(s.owned), sorted([7, 210, ...KEEPS]), 'owned marks moved, others kept');
  eq(s.excludedOwned.includes(210), true, 'an owned Budget Cuts is still recorded as owned');
  eq(sorted(s.identityMerges.map((e) => e.drop)), sorted(DROPS), 'every move is recorded');
  eq(await p.page.evaluate((ids) => ids.map((i) => effectiveStatus(byId.get(i))), KEEPS), KEEPS.map(() => 'OWNED'), 'keepers read OWNED');
  eq(await p.page.evaluate(([d, k]) => d.map((i, n) => items.filter((x) => x.set === 'INCLUDED' && x.search.includes(norm(byId.get(i).title))).some((x) => x.id === k[n])), [DROPS, KEEPS]), DROPS.map(() => true), 'the old titles find the keepers');
  eq(await p.page.evaluate(() => findProduct('Wonder Boy Anniversary Collection').ids), [2255], 'the Anniversary Collection is its own game');
  await p.page.reload(); await p.ready(); await p.page.waitForTimeout(300);
  const again = await p.read(); eq(sorted(again.s.owned), sorted(s.owned), 'a second load changes nothing'); eq(again.s.identityMerges, s.identityMerges, 'no duplicate records');
  await p.close();
}
async function conflicts() {
  // 1610 owned / 430 rejected; 1761 rejected / 1299 owned; 1670 played / 514 beaten; 1665 wishlisted / 1956 owned.
  const p = await open({ owned: [7, 1610, 1299, 1956], wishlist: [1665, 1670, 8], rejected: [430, 1761], played: [1670], beaten: [514] }, { 1670: 20, 514: 15, 1610: 12, 8: 9 });
  const { s, t, n } = await p.read();
  eq(sorted(s.owned), sorted([7, 430, 1299, 1956]), 'ownership kept on a rejected keeper');
  eq(sorted(s.rejected), [430, 1761], 'rejections untouched');
  eq(await p.page.evaluate(() => [430, 1299].map((i) => byId.get(i).set)), ['EXCLUDED', 'INCLUDED'], "rejecting the removed entry does not reject the keeper; the keeper's own rejection stands");
  eq(n, 2976, 'one personal rejection counts against 2,977');
  eq([sorted(s.wishlist), s.played, s.beaten], [[8, 514], [], [514]], 'wishlist moved, an owned game leaves it, the keeper keeps its own status');
  eq(t, { 514: 15, 430: 12, 8: 9 }, "targets move; the keeper's own target wins");
  await p.page.evaluate(() => restoreGame(1761));
  eq([(await p.read()).n, (await p.read()).s.rejected], [2976, [430]], 'undoing a rejection on the removed entry does not bring it back');
  await p.close();
}
async function backupRestore() {
  const p = await open({ owned: [7] });
  const old = { version: 13, owned: [7, 1665, 210], wishlist: [1761], rejected: [1670], played: [1665], beaten: [], excludedOwned: [], products: [], prices: [], discover: { v: 1, savedSearches: [], priceTargets: { 1761: 18 } } };
  await p.page.setInputFiles('#restore', { name: 'old.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(old)) });
  await p.page.waitForFunction(() => /Backup restored/.test(document.querySelector('#syncmsg').textContent)); await p.page.waitForTimeout(200);
  const { s, t, n } = await p.read();
  eq([sorted(s.owned), s.wishlist, s.played, s.rejected], [[7, 210, 1956], [1299], [1956], [1670]], 'an old backup lands on the kept entries at once');
  eq([t, n], [{ 1299: 18 }, 2977], 'its price target too');
  await p.close();
}
async function untouched() {
  const seed = { owned: [7, 8, 514], wishlist: [11], rejected: [12], played: [7], beaten: [8] }, p = await open(seed), { s } = await p.read();
  eq(Object.fromEntries(Object.keys(seed).map((k) => [k, s[k]])), seed, 'a profile without merged entries is unchanged');
  eq('identityMerges' in s, false, 'and gains no record');
  await p.close();
}
try { await Promise.all([ownedEverything(), conflicts(), backupRestore(), untouched()]); console.log(`PASS: identity merge migration - ${checks} checks.`); }
finally { await browser.close(); server.close(); }
