#!/usr/bin/env node
// v251 visual polish + Discover corrections, in a real browser (mobile 390x844 and desktop 1280x900):
//   - homepage: six feature buttons in one 2x3 grid, fixed order, identical size/radius/typography;
//   - Discover: dedicated screen (not the modal), unrestricted defaults (old saved v1 filters ignored), collapsed
//     categories, readable labels, active-filter summary + Clear all, Back returns home at the same scroll position,
//     Back with a game open closes only the game;
//   - region semantics: "No verified North American physical release" never includes games with no regional record;
//   - edition panel: limited print vs verified standard retail, bundle-only regions, price-scope note;
//   - World count check explains census minus personal rejections, with stale rejection records ignored;
//   - personal state (owned, products, wishlist, rejected, played, beaten, cover approvals) is untouched throughout
//     and the Wolfenstein GameEye alias is still applied.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const server = http.createServer(async (req, res) => {
  try {
    const p = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://x').pathname));
    if (p !== root && !p.startsWith(root + path.sep)) throw 0;
    const f = p === root ? path.join(root, 'index.html') : p;
    res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' }); res.end(await fs.readFile(f));
  } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port + '/';
const browser = await chromium.launch();
const ready = (page) => page.waitForFunction(() => window.SHELFCHECK_STATS?.current()?.total > 2000 && window.SHELFCHECK_DISCOVER && window.SHELFCHECK_EDITION_INFO && window.SHELFCHECK_PROGRESS, {}, { timeout: 120000 });
const PERSONAL = ['owned', 'excludedOwned', 'products', 'wishlist', 'rejected', 'played', 'beaten'];
const notes = [];

for (const [name, viewport] of [['mobile', { width: 390, height: 844 }], ['desktop', { width: 1280, height: 900 }]]) {
  const ctx = await browser.newContext({ viewport, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => r.request().url().startsWith(base) ? r.continue() : r.abort());
  const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(base); await ready(page); await page.waitForTimeout(1200);

  // Seed a personal profile through localStorage: 92 rejections of INCLUDED identities plus two stale records (one the
  // census already excludes, one id that no longer exists), and a saved v250 Discover filter with Curator picks on.
  const seeded = await page.evaluate(() => {
    const inc = items.filter((x) => x.set === 'INCLUDED').map((x) => x.id);
    const exc = items.find((x) => x.set === 'EXCLUDED').id;
    const s = JSON.parse(localStorage.getItem('joshSetState') || 'null') || stateCache;
    const next = { ...s, rejected: [...inc.slice(40, 132), exc, 999999], wishlist: [inc[5], inc[6]], played: [inc[7]], beaten: [inc[7]] };
    localStorage.setItem('joshSetState', JSON.stringify(next));
    localStorage.setItem('shelfcheck.discover.filters.v1', JSON.stringify({ own: 'not', pick: true, genres: ['platformer'] }));
    return { census: inc.length };
  });
  await page.reload(); await ready(page); await page.waitForTimeout(1500);
  const snap = () => page.evaluate((K) => { const s = JSON.parse(localStorage.getItem('joshSetState') || '{}'); return JSON.stringify([K.map((k) => s[k]), Object.keys(localStorage).filter((k) => /cover|art/i.test(k) && !/discover/i.test(k)).sort().map((k) => [k, localStorage.getItem(k)])]); }, PERSONAL);
  const before = await snap();

  // World count check.
  const cc = await page.evaluate(() => window.SHELFCHECK_COUNT_CHECK());
  assert.equal(cc.census, seeded.census, 'census count is the finalized census');
  assert.equal(cc.applied, 92, 'the 92 INCLUDED rejections apply');
  assert.equal(cc.personalWorld, seeded.census - 92, 'personal World = census - applied rejections');
  assert.equal(cc.shown, cc.personalWorld, 'homepage denominator matches');
  assert.equal(cc.unexplained, 0); assert.equal(cc.explained, true);
  assert.equal(cc.rejections, 94); assert.equal(cc.staleMerged.length, 1); assert.equal(cc.staleCensusExcluded.length, 1);
  assert.match(await page.locator('#progress').textContent(), new RegExp(`/ ${cc.personalWorld} `), 'header shows the personal World count');

  // Homepage grid.
  const grid = await page.evaluate(() => {
    const ids = ['discoverBtn', 'shelfRouletteBtn', 'myShelfBtn', 'quickBuyBtn', 'wishlistEntryBtn', 'scstatsEntryBtn'];
    return ids.map((id) => { const el = document.getElementById(id); const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      return { id, parent: el.parentElement.className, x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height), radius: cs.borderRadius, font: cs.fontSize + ' ' + cs.fontWeight }; });
  });
  for (const b of grid) assert.match(b.parent, /shelf-actions/, `${b.id} sits in the grid`);
  const rows = [[0, 1], [2, 3], [4, 5]];
  for (const [l, r] of rows) { assert.equal(grid[l].y, grid[r].y, `${grid[l].id} and ${grid[r].id} share a row`); assert.ok(grid[l].x < grid[r].x, `${grid[l].id} is left of ${grid[r].id}`); }
  assert.ok(grid[0].y < grid[2].y && grid[2].y < grid[4].y, 'three rows top to bottom');
  for (const b of grid) {
    assert.ok(Math.abs(b.w - grid[0].w) <= 1 && Math.abs(b.h - grid[0].h) <= 1, `${b.id} ${b.w}x${b.h} matches ${grid[0].w}x${grid[0].h}`);
    assert.equal(b.radius, grid[0].radius); assert.equal(b.font, grid[0].font);
  }
  const gapX = grid[1].x - (grid[0].x + grid[0].w), gapY = grid[2].y - (grid[0].y + grid[0].h);
  assert.ok(Math.abs(gapX - gapY) <= 1, `even spacing (${gapX} / ${gapY})`);

  // Discover screen.
  await page.evaluate(() => window.scrollTo(0, 300)); await page.waitForTimeout(200);
  const scrollBefore = await page.evaluate(() => window.scrollY);
  await page.locator('#discoverBtn').click();
  await page.locator('#discoverScreen').waitFor({ state: 'visible' });
  const d = await page.evaluate(() => {
    const s = document.getElementById('discoverScreen'), r = s.getBoundingClientRect();
    const D = window.SHELFCHECK_DISCOVER;
    return { dialogOpen: document.getElementById('dlg').open, hash: location.hash, cover: [r.width, r.height, innerWidth, innerHeight],
      count: Number(document.getElementById('dCount').textContent.replace(/,/g, '')), unrestricted: D.count({}), any: D.count({ own: 'any' }), notOwned: D.count({ own: 'not' }), defaults: [D.defaults.own, D.defaults.pick],
      catsOverflow: (() => { const c = s.querySelector('.dz-cats'); return c.scrollWidth - c.clientWidth; })(), catsInView: [...s.querySelectorAll('.dz-cat')].every((b) => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }),
      cardLines: [...s.querySelectorAll('.res .card.dcard')].slice(0, 20).map((c) => [c.querySelectorAll('.sub > span').length, !!c.querySelector('.pr'), !!c.querySelector('.hr'), !!c.querySelector('.rg'), c.querySelectorAll('.fl,.lp,.tg').length]),
      regionLines: [...s.querySelectorAll('.res .card.dcard .rg')].map((r) => [r.textContent, r.classList.contains('imp')]),
      openPanels: [...s.querySelectorAll('.dz-panel')].filter((p) => !p.hidden).length, none: !!s.querySelector('.dz-active .none'),
      chipText: [...s.querySelectorAll('.chip')].map((c) => c.textContent.trim()), cards: s.querySelectorAll('.res .card.dcard .cover-shell').length };
  });
  assert.equal(d.dialogOpen, false, 'Discover is not the modal dialog'); assert.equal(d.hash, '#discover');
  assert.deepEqual(d.cover.slice(0, 2), d.cover.slice(2), 'Discover fills the viewport');
  assert.deepEqual(d.defaults, ['not', false], 'default: Not owned, Curator Picks disabled');
  assert.equal(d.count, d.notOwned, 'default shows every unowned game (old saved filters ignored)'); assert.equal(d.count, d.unrestricted);
  assert.ok(d.count < d.any && d.any === cc.personalWorld, 'All games = personal World count');
  assert.ok(d.catsOverflow <= 0 && d.catsInView, 'filter categories wrap: no horizontal scrolling');
  for (const l of d.cardLines) assert.deepEqual(l, [2, true, true, true, 0], 'card shows price, playtime and one concise region line only');
  for (const [t, imp] of d.regionLines) { assert.doesNotMatch(t, /Import/, 'no "Import" wording'); if (imp) assert.match(t, / · NA unverified$/, `non-NA line reads "[region] · NA unverified": ${t}`); }
  assert.equal(d.openPanels, 0, 'filter categories start collapsed'); assert.ok(d.none, 'no active filters');
  assert.ok(d.cards >= 20, 'results use the ShelfCheck game cards with artwork');
  const raw = d.chipText.filter((t) => /^[a-z]+(-[a-z]+)+$/.test(t) || /^[a-z]/.test(t));
  assert.deepEqual(raw, [], 'no raw tag labels');

  // Filters, active summary, Clear all.
  await page.locator('.dz-cat[data-cat="region"]').click();
  await page.locator('.chip[data-g="regionHas"][data-v="JP"]').click();
  await page.waitForFunction(() => document.querySelector('.dz-active .on'));
  const jp = await page.evaluate(() => {
    const D = window.SHELFCHECK_DISCOVER, RB = window.SHELFCHECK_REGIONS.bits, RM = new Map(window.SHELFCHECK_REGIONS.map);
    const ids = [...document.querySelectorAll('#discoverScreen .res .dcard')].map((c) => +c.dataset.id);
    return { n: Number(document.getElementById('dCount').textContent.replace(/,/g, '')), allJP: ids.every((id) => RM.get(id) & RB.JP), active: [...document.querySelectorAll('.dz-active .on')].map((b) => b.textContent.replace('×', '').trim()), expect: D.count({ regionHas: ['JP'] }) };
  });
  assert.equal(jp.n, jp.expect); assert.ok(jp.allJP, 'Japan filter shows confirmed Japanese physical releases only'); assert.deepEqual(jp.active, ['Physical in Japan']);
  await page.locator('#dReset').click(); await page.waitForFunction(() => !!document.querySelector('.dz-active .none'));

  // Region semantics.
  const reg = await page.evaluate(() => {
    const D = window.SHELFCHECK_DISCOVER, RB = window.SHELFCHECK_REGIONS.bits, RM = new Map(window.SHELFCHECK_REGIONS.map);
    const inc = items.filter((x) => D.matches(x, {}));
    const noNA = inc.filter((x) => D.matches(x, { noNA: true })), unk = inc.filter((x) => D.matches(x, { regionUnknown: true }));
    return { noNAhasUnknown: noNA.some((x) => !RM.get(x.id)), noNAhasNA: noNA.some((x) => RM.get(x.id) & (RB.US | RB.NA | RB.CA)), unkAll: unk.every((x) => !RM.get(x.id)), noNA: noNA.length, unk: unk.length };
  });
  assert.equal(reg.noNAhasUnknown, false, 'unknown-region games are not reported as lacking a North American release');
  assert.equal(reg.noNAhasNA, false); assert.ok(reg.unkAll);

  // Card -> game detail; Back closes the game only, then Back returns home at the same scroll position.
  await page.locator('#discoverScreen .res .dcard').first().click();
  await page.waitForFunction(() => document.getElementById('dlg').open);
  await page.goBack(); await page.waitForTimeout(400);
  assert.deepEqual(await page.evaluate(() => [document.getElementById('dlg').open, !document.getElementById('discoverScreen').hidden]), [false, true], 'Back closes the game, Discover stays');
  await page.goBack(); await page.waitForTimeout(400);
  const home = await page.evaluate(() => [document.getElementById('discoverScreen').hidden, location.hash, window.scrollY, document.documentElement.style.overflow]);
  assert.deepEqual(home.slice(0, 2), [true, ''], 'Back returns to the homepage');
  assert.equal(home[2], scrollBefore, 'homepage scroll position preserved'); assert.equal(home[3], '', 'page scroll unlocked');
  await page.locator('#discoverBtn').click(); await page.locator('#dBack').click(); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => document.getElementById('discoverScreen').hidden), true, 'Home button closes Discover');

  // Edition panel and price note.
  const ed = await page.evaluate(() => {
    const read = (id) => { detail(id); const t = document.querySelector('#detail .edition-panel')?.innerText || ''; const n = document.querySelector('#detail .ed-price-note')?.innerText || ''; document.getElementById('dlg').close(); return [t, n]; };
    return { blas: read(176), unravel: read(1385), celeste: read(239) };
  });
  assert.match(ed.blas[0], /Limited Run Games · PS4 #304/); assert.match(ed.blas[0], /Standard retail alternative/i); assert.match(ed.blas[0], /Sold Out \(Team17\)/);
  assert.doesNotMatch(ed.blas[0], /EAN|UPC|PriceCharting ID/, 'identifier lists trimmed from display');
  assert.match(ed.blas[1], /does not apply to every edition/);
  assert.match(ed.unravel[0], /Japan via Unravel \[Yarny Bundle\]/); assert.match(ed.unravel[1], /Unravel \[Collector's Edition\]/);
  assert.match(ed.celeste[0], /not proof that none exists/);

  assert.equal(await snap(), before, 'personal state and cover approvals untouched');
  assert.equal(await page.evaluate(() => window.SHELFCHECK_GAMEEYE_WOLFENSTEIN_V001?.applied), true, 'Wolfenstein GameEye alias still applied');
  assert.deepEqual(errors, [], 'no page errors');
  notes.push(`${name}: grid ${grid[0].w}x${grid[0].h}, Discover ${d.count} default, JP ${jp.n}, noNA ${reg.noNA}, unknown ${reg.unk}`);
  await ctx.close();
}
await browser.close(); server.close();
console.log('PASS: v251 visual polish -', notes.join('; '));
