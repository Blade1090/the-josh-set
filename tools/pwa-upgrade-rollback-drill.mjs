#!/usr/bin/env node
// Release drill: a real installed PWA (persistent Chromium profile, real service worker) upgrades from the production
// build to the release candidate, works offline, rolls back to production, and upgrades again, while personal state
// (ownership, wishlist, rejections, played/beaten) seeded through the app's own APIs stays byte-identical.
//   node tools/pwa-upgrade-rollback-drill.mjs <old build root> <new build root>
// Both roots are checkouts (e.g. a worktree of origin/main and this branch). One origin serves whichever root is
// "deployed", as a host would. Uses a throwaway profile directory; never touches a real browser profile.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const [OLD, NEW] = process.argv.slice(2).map((p) => path.resolve(p));
if (!OLD || !NEW) { console.error('usage: pwa-upgrade-rollback-drill.mjs <oldRoot> <newRoot>'); process.exit(2); }
const build = async (root) => JSON.parse(await fs.readFile(path.join(root, 'version.json'), 'utf8')).build;
const B_OLD = await build(OLD), B_NEW = await build(NEW);
assert.notEqual(B_OLD, B_NEW, 'the two roots must be different releases');
let root = OLD;
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer(async (req, res) => {
  try {
    const p = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (p !== root && !p.startsWith(root + path.sep)) throw 0;
    const f = p === root ? path.join(root, 'index.html') : p; const b = await fs.readFile(f);
    res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); res.end(b);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port + '/';
const profile = await fs.mkdtemp(path.join(os.tmpdir(), 'shelfcheck-drill-'));
const ctx = await chromium.launchPersistentContext(profile, { headless: true, viewport: { width: 390, height: 844 } });
await ctx.route('**/*', (r) => r.request().url().startsWith(base) ? r.continue() : r.abort());
const page = ctx.pages()[0] || await ctx.newPage();
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
const log = (...a) => console.log('  ', ...a);

const ready = () => page.waitForFunction(() => window.SHELFCHECK_STATS?.current()?.total > 2000, {}, { timeout: 120000 });
const workerBuild = () => page.evaluate(async () => {
  const c = navigator.serviceWorker?.controller; if (!c) return null;
  return new URL(c.scriptURL).searchParams.get('build');
});
// Reload until the page is controlled by the expected release's worker and runs that release's code.
async function settleOn(b) {
  for (let i = 0; i < 12; i++) {
    try { await page.reload({ waitUntil: 'domcontentloaded' }); await ready(); } catch {}
    await page.waitForTimeout(2500);
    const wb = await workerBuild().catch(() => null);
    const code = await page.evaluate(() => [...document.scripts].map((s) => s.src).find((s) => /app-update-v001\.js/.test(s)) || '').catch(() => '');
    const ui = await page.evaluate(() => !!document.getElementById('discoverBtn')).catch(() => null);
    if (wb === b) return { tries: i + 1, discoverButton: ui, appUpdate: code.split('/').pop() };
  }
  throw new Error(`never settled on ${b} (worker ${await workerBuild().catch(() => '?')})`);
}
const personal = () => page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('joshSetState') || '{}');
  // joshSetState also caches the app's own price catalogue (prices + its batch marker). A release that ships a price batch
  // extends it, so it is checked separately by catalogue(): existing rows must be identical, only new ones may appear.
  return JSON.stringify(Object.fromEntries(Object.keys(s).filter((k) => !['updated', 'prices', 'priceSupplement'].includes(k)).sort().map((k) => [k, s[k]])));
});
const catalogue = () => page.evaluate(() => Object.fromEntries((JSON.parse(localStorage.getItem('joshSetState') || '{}').prices || []).map((p) => [p.t, JSON.stringify(p)])));
const checkCatalogue = async (was, when) => {
  const now = await catalogue(); const changed = Object.keys(was).filter((t) => now[t] !== was[t]);
  assert.deepEqual(changed, [], `existing prices unchanged ${when}`);
  log(`prices ${when}: ${Object.keys(was).length} -> ${Object.keys(now).length}, 0 existing rows changed`);
};

try {
  console.log(`drill ${B_OLD} -> ${B_NEW} -> ${B_OLD} -> ${B_NEW}`);
  await page.goto(base, { waitUntil: 'domcontentloaded' }); await ready();
  const s0 = await settleOn(B_OLD); log('installed', B_OLD, JSON.stringify(s0));
  // The old build's own UI fingerprint (Discover button present? which app-update file?), compared after rollback.
  // No assumption about which release the old build is (v248 had no Discover button; v249+ do).

  // Seed personal state through the production build's own APIs.
  const seeded = await page.evaluate(() => {
    const inc = items.filter((x) => x.set === 'INCLUDED'); const pick = inc.filter((x) => effectiveStatus(x) !== 'OWNED').slice(40, 52).map((x) => x.id);
    const st = JSON.parse(localStorage.getItem('joshSetState') || 'null') || stateCache;
    st.owned = [...new Set([...(st.owned || []), pick[0], pick[1], pick[2]])]; saveState(st);
    window.SHELFCHECK_WISHLIST.addWishlist(pick[3]); window.SHELFCHECK_WISHLIST.addWishlist(pick[4]);
    window.SHELFCHECK_REJECT.rejectGame(pick[5]);
    window.SHELFCHECK_ROULETTE?.setStatus?.(pick[0], 'PLAYED');
    return { owned: pick.slice(0, 3), wishlist: pick.slice(3, 5), rejected: pick[5] };
  });
  await page.waitForTimeout(500);
  const before = await personal(); const pricesBefore = await catalogue();
  assert.ok(before.includes(String(seeded.rejected)), 'seeded state recorded');
  log('seeded', JSON.stringify(seeded));

  root = NEW; const s1 = await settleOn(B_NEW); log('upgraded to', B_NEW, JSON.stringify(s1));
  assert.equal(s1.discoverButton, true, 'release candidate UI is live after the upgrade');
  assert.notEqual(s1.appUpdate, s0.appUpdate, 'the new build serves its own app-update file');
  assert.equal(await personal(), before, 'personal state identical after upgrade');
  await checkCatalogue(pricesBefore, 'after upgrade');
  // Use the new features, then confirm they did not write personal state.
  await page.evaluate(() => { window.SHELFCHECK_DISCOVER?.open?.(); document.getElementById('dlg')?.close?.(); window.SHELFCHECK_ROULETTE?.openShelfRoulette?.(); document.getElementById('dlg')?.close?.(); });
  await page.waitForTimeout(500);
  assert.equal(await personal(), before, 'Discover and Roulette leave personal state untouched');
  const counts = await page.evaluate(() => ({ owned: window.SHELFCHECK_STATS.current().owned, total: window.SHELFCHECK_STATS.current().total }));
  log('stats on RC', JSON.stringify(counts));

  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' }); await ready();
  assert.equal(await workerBuild(), B_NEW, 'offline: served by the RC worker');
  assert.equal(await page.evaluate(() => !!document.getElementById('discoverBtn')), true, 'offline: RC UI loads from cache');
  assert.equal(await personal(), before, 'offline: personal state identical');
  log('offline reload OK');
  await ctx.setOffline(false);

  root = OLD; const s2 = await settleOn(B_OLD); log('rolled back to', B_OLD, JSON.stringify(s2));
  assert.deepEqual([s2.discoverButton, s2.appUpdate], [s0.discoverButton, s0.appUpdate], 'production UI is back after rollback');
  assert.equal(await personal(), before, 'personal state identical after rollback');

  root = NEW; const s3 = await settleOn(B_NEW); log('re-upgraded to', B_NEW, JSON.stringify(s3));
  assert.equal(await personal(), before, 'personal state identical after re-upgrade');
  assert.deepEqual(errors, [], 'no page errors');
  console.log(`PASS: PWA drill ${B_OLD} -> ${B_NEW} (offline OK) -> rollback ${B_OLD} -> ${B_NEW}; personal state byte-identical throughout; 0 page errors.`);
} finally {
  await ctx.close(); server.close(); await fs.rm(profile, { recursive: true, force: true });
}
