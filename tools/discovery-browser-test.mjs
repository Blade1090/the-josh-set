// Discover prototype: real app in headless Chromium (needs `npm install`; see docs/maintenance/2026-12-19-test-tooling-and-pass-v007.md).
// Checks the filter engine against an independent computation over the same runtime data, the brief's example query,
// dealing without repeats, personal-state isolation (ownership/wishlist/rejections untouched) and that the panel opens
// with no page errors.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer(async (req, res) => { try { const p = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://x').pathname)); if (p !== root && !p.startsWith(root + path.sep)) throw 0; const f = p === root ? path.join(root, 'index.html') : p; const b = await fs.readFile(f); res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' }); res.end(b); } catch { if (!res.headersSent) res.writeHead(404); res.end(); } });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ headless: true });
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await ctx.route('**/*', (r) => r.request().url().startsWith(base) ? r.continue() : r.abort());
  await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.SHELFCHECK_STATS?.current()?.total > 2000 && window.SHELFCHECK_DISCOVER && window.SHELFCHECK_DISCOVERY_TAGS && window.SHELFCHECK_LIMITED_PRINT, {}, { timeout: 90000 });
  await page.waitForTimeout(2500);
  const personal = () => { const s = JSON.parse(localStorage.getItem('joshSetState') || '{}'); return JSON.stringify(['owned', 'excludedOwned', 'products', 'wishlist', 'rejected', 'played', 'beaten'].map((k) => s[k])); };
  const before = await page.evaluate(personal);

  const r = await page.evaluate(() => {
    const D = window.SHELFCHECK_DISCOVER, T = window.SHELFCHECK_DISCOVERY_TAGS.ids, RB = window.SHELFCHECK_REGIONS.bits, RM = new Map(window.SHELFCHECK_REGIONS.map);
    const inc = items.filter((x) => x.set === 'INCLUDED' && (window.SHELFCHECK_SCOPE ? window.SHELFCHECK_SCOPE.inScope(x) : true) && !window.SHELFCHECK_REJECT?.isRejected?.(x.id));
    const own = (x) => effectiveStatus(x) === 'OWNED';
    const h = (x) => { const n = Number(hltbFor(x)?.a); return Number.isFinite(n) && n > 0 ? n : null; };
    const p = (x) => { const n = Number(priceFor(x)?.m); return Number.isFinite(n) && n > 0 ? n : null; };
    // Brief example: unowned, English-playable European physical platformers lasting 5-15 hours, under $30, with no
    // verified North American physical release. English needs edition-specific evidence (2); PAL alone (1) does not count.
    const ex = { own: 'not', genres: ['platformer'], hMin: '5', hMax: '15', pMax: '30', regionHas: ['EU'], noNA: true, eng: 'stated' };
    const legacyLikely = inc.filter((x) => D.matches(x, { ...ex, eng: 'likely' })).length, palOnly = inc.filter((x) => D.matches(x, { regionHas: ['EU'], noNA: true, eng: 'stated' }) && (T[x.id]?.[2] || 0) < 2).length;
    const indep = inc.filter((x) => !own(x) && (T[x.id]?.[0] || []).includes('platformer') && h(x) != null && h(x) >= 5 && h(x) <= 15 && p(x) != null && p(x) <= 30
      && (RM.get(x.id) || 0) & RB.EU && !((RM.get(x.id) || 0) & (RB.US | RB.NA | RB.CA)) && (T[x.id]?.[2] || 0) >= 2).map((x) => x.id).sort((a, b) => a - b);
    const eng = inc.filter((x) => D.matches(x, ex)).map((x) => x.id).sort((a, b) => a - b);
    const notOwned = D.count({ own: 'not' }), all = D.count({ own: 'any' }), ownedN = D.count({ own: 'owned' });
    const lpOnly = D.count({ own: 'any', lp: 'only-lp' }), lpAny = D.count({ own: 'any', lp: 'any-lp' }), lpNone = D.count({ own: 'any', lp: 'none' });
    const rejectedLeak = items.filter((x) => window.SHELFCHECK_REJECT?.isRejected?.(x.id)).some((x) => D.matches(x, { own: 'any' }));
    const excludedLeak = items.filter((x) => x.set !== 'INCLUDED').some((x) => D.matches(x, { own: 'any' }));
    return { legacyLikely, palOnly, indep, eng, notOwned, all, ownedN, lpOnly, lpAny, lpNone, rejectedLeak, excludedLeak, inc: inc.length };
  });
  assert.deepEqual(r.eng, r.indep, 'brief example query matches an independent computation');
  assert.equal(r.legacyLikely, r.eng.length, 'legacy "likely" English filter no longer infers English from PAL');
  const eng = await page.evaluate(() => { const say = (n) => items.filter((x) => x.set === 'INCLUDED' && SHELFCHECK_DISCOVERY_TAGS.ids[x.id]?.[2] === n).map((x) => SHELFCHECK_EDITION_INFO.info(x).status.map((s) => s.text).join('|')); return { stated: say(2), supported: say(3) }; });
  assert.ok(eng.supported.length && eng.supported.every((t) => !/confirmed/.test(t)), 'store-code matches are never worded as confirmed English');
  assert.ok(eng.supported.some((t) => /English supported/.test(t)) && eng.stated.some((t) => /English-playable import confirmed/.test(t)), 'supported and confirmed English are worded differently');
  assert.equal(r.palOnly, 0, 'English filter never admits a game without edition-specific English evidence');
  assert.equal(r.notOwned + r.ownedN, r.all, 'owned + not owned = any');
  assert.equal(r.all, r.inc, 'any = in-scope INCLUDED minus personal rejections');
  assert.equal(r.lpAny + r.lpNone, r.all, 'limited-print partition');
  assert.ok(r.lpOnly <= r.lpAny);
  assert.equal(r.rejectedLeak, false, 'personal rejections never appear'); assert.equal(r.excludedLeak, false, 'EXCLUDED never appears');

  // UI: open, filter by a chip, deal repeatedly without repeats until the pool is exhausted.
  await page.evaluate(() => { localStorage.removeItem('shelfcheck.discover.seen.v1'); localStorage.removeItem('shelfcheck.discover.filters.v3'); });
  await page.locator('#discoverBtn').click();
  await page.getByRole('heading', { name: 'Discover games', exact: true }).waitFor();
  await page.locator('.dz-cat[data-cat="own"]').click();
  await page.locator('.disc .chip[data-g="own"][data-v="not"]').click();
  await page.locator('.dz-cat[data-cat="genre"]').click();
  await page.locator('.disc .chip[data-g="genres"][data-v="metroidvania"]').click();
  await page.waitForFunction(() => document.querySelector('.disc .chip[data-v="metroidvania"]')?.getAttribute('aria-pressed') === 'true');
  await page.locator('.dz-cat[data-cat="len"]').click();
  await page.locator('#dHMax').fill('8'); await page.locator('#dHMax').dispatchEvent('change');
  await page.waitForFunction(() => document.querySelector('#dHMax')?.value === '8');
  const n = Number((await page.locator('.disc .sum').textContent()).match(/[\d,]+/)[0].replace(/,/g, ''));
  assert.ok(n >= 3, `metroidvania <= 8h, not owned: ${n} results`);
  const dealt = [];
  const hand = () => page.evaluate(() => [...document.querySelectorAll('.disc .dcard')].map((c) => c.dataset.id).join(','));
  for (let i = 0; i < Math.floor(n / 3); i++) {
    const prev = await hand(); await page.locator('#dDeal').click();
    await page.waitForFunction((p) => /dealt 3/.test(document.querySelector('.disc .sum')?.textContent || '') && [...document.querySelectorAll('.disc .dcard')].map((c) => c.dataset.id).join(',') !== p, prev);
    dealt.push(...(await hand()).split(','));
  }
  assert.equal(new Set(dealt).size, dealt.length, 'no game is dealt twice before every match has been dealt');
  // Shelf Roulette: games dealt in the last 7 days (any session) are dealt only when too few others remain.
  const rl = await page.evaluate(() => {
    const R = window.SHELFCHECK_ROULETTE, pool = R.eligiblePool().map((x) => x.id), keep = pool.slice(0, 3), now = Date.now();
    localStorage.setItem('shelfcheck.roulette.recent.v1', JSON.stringify(Object.fromEntries(pool.slice(3).map((id) => [id, now]))));
    window.SHELFCHECK_DISCOVER.close();
    R.openShelfRoulette(); const hand = R.currentHandIds.slice().sort((a, b) => a - b);
    document.getElementById('dlg')?.close?.();
    localStorage.setItem('shelfcheck.roulette.recent.v1', JSON.stringify(Object.fromEntries(pool.map((id) => [id, now - 8 * 864e5]))));
    R.openShelfRoulette(); const afterExpiry = R.currentHandIds.length; document.getElementById('dlg')?.close?.();
    return { pool: pool.length, keep: keep.sort((a, b) => a - b), hand, afterExpiry };
  });
  assert.ok(rl.pool >= 6, 'roulette pool in the test profile');
  assert.deepEqual(rl.hand, rl.keep, 'roulette deals the three games not dealt in the last 7 days');
  assert.equal(rl.afterExpiry, 3, 'entries older than 7 days no longer hold games back');
  assert.equal(await page.evaluate(personal), before, 'Josh Set personal state untouched');
  // Saved searches: save, re-apply after changing filters, survive reload; presets apply; delete works; Josh Set state untouched.
  const ss = await page.evaluate(() => {
    const D = window.SHELFCHECK_DISCOVER, ex = { own: 'not', genres: ['platformer'], hMin: '5', hMax: '15', pMax: '30', regionHas: ['EU'], noNA: true, eng: 'stated' };
    D.applySearch('Import hunting'); const preset = D.filters;
    localStorage.setItem('shelfcheck.discover.filters.v3', JSON.stringify(ex));
    return { preset: [preset.own, preset.noNA, preset.eng, preset.sort], presetRefused: D.saveSearch('Import hunting'), want: D.count(ex) };
  });
  assert.deepEqual(ss.preset, ['not', true, 'stated', 'cheapest'], 'built-in preset applies (English = stated for the edition)');
  assert.equal(ss.presetRefused, false, 'a saved search cannot shadow a preset name');
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.SHELFCHECK_DISCOVER && window.SHELFCHECK_STATS?.current()?.total > 2000, {}, { timeout: 120000 });
  await page.locator('#discoverBtn').click(); await page.getByRole('heading', { name: 'Discover games' }).waitFor();
  await page.locator('.dz-cat[data-cat="saved"]').click();
  await page.locator('#dSaveName').fill('EU platformers'); await page.locator('#dSave').click();
  await page.waitForFunction(() => !!document.querySelector('.disc [data-apply="EU platformers"]'));
  await page.locator('#dReset').click(); await page.waitForFunction(() => /games match/.test(document.querySelector('.disc .sum')?.textContent || ''));
  const resetCount = await page.evaluate(() => window.SHELFCHECK_DISCOVER.count(window.SHELFCHECK_DISCOVER.filters));
  await page.locator('.disc [data-apply="EU platformers"]').click();
  await page.waitForFunction((n) => new RegExp('^' + n.toLocaleString() + ' games? match').test(document.querySelector('.disc .sum')?.textContent || ''), ss.want);
  assert.ok(resetCount > ss.want, 'reset widened the results before re-applying');
  await page.locator('.disc [data-del="EU platformers"]').click();
  await page.waitForFunction(() => !document.querySelector('.disc [data-apply="EU platformers"]'));
  assert.equal(await page.evaluate(personal), before, 'saved searches leave Josh Set state untouched');
  await page.evaluate(() => window.SHELFCHECK_DISCOVER.close());
  await page.waitForFunction(() => !window.SHELFCHECK_DISCOVER.isOpen());

  // Wishlist price alerts: a target at or above the current price is a hit (badge + highlighted row); below is not.
  const al = await page.evaluate(() => {
    const W = window.SHELFCHECK_WISHLIST, D = window.SHELFCHECK_DISCOVER;
    const pr = (x) => { const n = Number(priceFor(x)?.m); return Number.isFinite(n) && n > 0 ? n : null; };
    const pool = items.filter((x) => x.set === 'INCLUDED' && pr(x) && !W.isWishlisted(x.id)).slice(0, 2);
    for (const x of pool) W.addWishlist(x.id);
    D.setAlert(pool[0].id, Math.ceil(pr(pool[0])) + 1); D.setAlert(pool[1].id, Math.max(1, Math.floor(pr(pool[1]) / 2)));
    const hits = D.alertHits().map((x) => x.id);
    const stored = JSON.parse(localStorage.getItem('shelfcheck.wishlist.alerts.v1'));
    D.setAlert(pool[1].id, ''); const cleared = !(pool[1].id in D.alerts());
    return { ids: pool.map((x) => x.id), hits, stored: Object.keys(stored).length, cleared };
  });
  assert.deepEqual(al.hits, [al.ids[0]], 'only the game at or under its target is a hit');
  assert.equal(al.stored, 2, 'alerts stored under their own key'); assert.ok(al.cleared, 'empty value clears an alert');
  await page.waitForFunction(() => /🔔 1/.test(document.querySelector('#discoverBtn .bell')?.textContent || ''));
  await page.locator('#discoverBtn').click(); await page.getByRole('heading', { name: 'Discover games' }).waitFor();
  assert.equal(await page.locator('.dz-cat[data-cat="alerts"] [data-n]').textContent(), '1', 'Price alerts category shows the hit count');
  await page.locator('.dz-cat[data-cat="alerts"]').click();
  assert.equal(await page.locator('.disc details.alerts .al.hit').count(), 1, 'alert section highlights the hit');
  await page.evaluate(() => window.SHELFCHECK_DISCOVER.close());

  // Backup / Restore carries saved searches and price targets, through the app's real buttons.
  const backupSeed = await page.evaluate(() => {
    const D = window.SHELFCHECK_DISCOVER, w = window.SHELFCHECK_WISHLIST.wishlistedItems()[0].id;
    D.saveSearch('Backed up', { ...D.defaults, hMax: '8', genres: ['RPG'] }); D.setAlert(w, 12.5); D.setAlert(w, 1e9);
    const hugeRefused = !(w in D.alerts()); D.setAlert(w, 12.5);
    return { w, hugeRefused, searches: D.savedSearches(), targets: D.alerts() };
  });
  assert.ok(backupSeed.hugeRefused, 'an absurd price target is refused');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.evaluate(() => document.querySelector('#backup').click())]);
  const file = JSON.parse(await (await import('node:fs/promises')).readFile(await dl.path(), 'utf8'));
  assert.deepEqual(file.discover, { v: 1, savedSearches: backupSeed.searches, priceTargets: backupSeed.targets }, 'backup file holds both lists');
  assert.ok(Array.isArray(file.owned) && Array.isArray(file.prices), 'the rest of the backup is as before');
  const restore = async (obj) => {
    await page.evaluate(() => { document.querySelector('#syncmsg').textContent = ''; });
    await page.setInputFiles('#restore', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(obj)) });
    await page.waitForFunction(() => /restored|Invalid/.test(document.querySelector('#syncmsg').textContent)); await page.waitForTimeout(100);
    return page.evaluate(() => ({ msg: document.querySelector('#syncmsg').textContent, s: window.SHELFCHECK_DISCOVER.savedSearches(), a: window.SHELFCHECK_DISCOVER.alerts(), leaked: 'discover' in JSON.parse(localStorage.getItem('joshSetState')) }));
  };
  const owned0 = await page.evaluate(personal);
  await page.evaluate(() => { localStorage.removeItem('shelfcheck.discover.saved.v1'); localStorage.removeItem('shelfcheck.wishlist.alerts.v1'); });
  const r1 = await restore(file);
  assert.deepEqual([r1.s, r1.a, r1.leaked], [backupSeed.searches, backupSeed.targets, false], 'a wiped device gets both lists back');
  assert.match(r1.msg, /Also restored: 1 saved search and 1 price target\./); assert.equal(await page.evaluate(personal), owned0, 'personal marks unchanged by the round trip');
  await page.evaluate(() => window.SHELFCHECK_DISCOVER.saveSearch('Made later', { ...window.SHELFCHECK_DISCOVER.defaults, own: 'owned' }));
  const { discover: _omit, ...oldFile } = file;
  const r2 = await restore(oldFile);
  assert.deepEqual(r2.s.map((x) => x.name), ['Made later', 'Backed up'], 'a backup made before v254 leaves both lists alone'); assert.deepEqual(r2.a, backupSeed.targets);
  const r3 = await restore(file);
  assert.deepEqual(r3.s.map((x) => x.name).sort(), ['Backed up', 'Made later'], 'restoring keeps searches the file does not have');
  const r4 = await restore({ ...file, discover: { v: 1, savedSearches: [null, 5, { name: 'x' }, { name: 'Odd <b>', f: { own: 7, evil: 'x', genres: 'RPG', hMax: '5' } }], priceTargets: { 99999999: 5, [backupSeed.w]: 'free', 1: -4, __proto__x: 3 } } });
  assert.deepEqual(r4.s.find((x) => x.name === 'Odd <b>').f, { hMax: '5' }, 'only known filters of the right type are kept'); assert.equal(r4.s.length, 3); assert.deepEqual(r4.a, backupSeed.targets, 'bad targets ignored');
  await page.evaluate((w) => { const D = window.SHELFCHECK_DISCOVER; for (const x of D.savedSearches()) D.deleteSearch(x.name); D.setAlert(w, ''); }, backupSeed.w);

  // Curation pass #16 (duplicate merges): personal marks on a merged duplicate move to its keeper on load;
  // personal rejections stay where they are.
  await page.evaluate(() => {
    const st = JSON.parse(localStorage.getItem('joshSetState') || 'null') || stateCache;
    localStorage.setItem('joshSetState', JSON.stringify({ ...st, owned: [...(st.owned || []), 2308], wishlist: [...(st.wishlist || []), 2407], played: [...(st.played || []), 2429], beaten: [...(st.beaten || []), 2658] }));
  });
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.SHELFCHECK_STATS?.current()?.total > 2000, {}, { timeout: 120000 });
  await page.waitForTimeout(1500);
  const mig = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('joshSetState')); const has = (k, id) => (s[k] || []).includes(id); return { owned: [has('owned', 2308), has('owned', 618)], wish: [has('wishlist', 2407), has('wishlist', 3057)], played: [has('played', 2429), has('played', 3051)], beaten: [has('beaten', 2658), has('beaten', 2050)] }; });
  assert.deepEqual(mig, { owned: [false, true], wish: [false, true], played: [false, true], beaten: [false, true] }, 'merged duplicates hand owned/wishlist/played/beaten to their keepers');
  assert.deepEqual(errors, [], 'no page errors');
  console.log(`PASS: discover - example query ${r.eng.length} games (matches independent computation), owned/not-owned/limited-print partitions, rejections and EXCLUDED never shown, ${dealt.length} dealt without repeats from ${n}, personal state untouched; roulette prefers games not dealt in the last 7 days; merge migration moves owned/wishlist/played/beaten to keepers; saved searches and wishlist price alerts work without touching Josh Set state.`);
} finally { await browser.close(); server.close(); }
