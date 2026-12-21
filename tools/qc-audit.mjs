#!/usr/bin/env node
// Read-only QC audit of the real app (headless Chromium; needs `npm install`). Changes nothing: it reports.
//   node tools/qc-audit.mjs [out.json]
// Per in-scope INCLUDED identity it checks the cover the app would display (and that the file exists locally), price,
// HLTB, dossier, dossier title vs census title, aliases that resolve to more than one identity, and layer coverage
// (regional, discovery tags, limited print). Writes a JSON report (default audit-out is not used; pass a path).
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs/promises';
import fss from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const out = process.argv[2] || path.join(root, 'docs/weekend-2026-12-19/qc-audit.json');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer(async (req, res) => { try { const p = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://x').pathname)); if (p !== root && !p.startsWith(root + path.sep)) throw 0; const f = p === root ? path.join(root, 'index.html') : p; const b = await fs.readFile(f); res.writeHead(200, { 'Content-Type': mime[path.extname(f)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); } });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = 'http://127.0.0.1:' + server.address().port;
const browser = await chromium.launch({ headless: true });
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
const page = await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
const failed = []; page.on('requestfailed', (r) => { if (r.url().startsWith(base)) failed.push(r.url()); });
page.on('response', (r) => { if (r.url().startsWith(base) && r.status() >= 400) failed.push(`${r.status()} ${r.url()}`); });
await ctx.route('**/*', (r) => r.request().url().startsWith(base) ? r.continue() : r.abort());
const t0 = Date.now();
await page.goto(base + '/', { waitUntil: 'domcontentloaded' });
await page.waitForFunction(() => window.SHELFCHECK_STATS?.current()?.total > 2000, {}, { timeout: 120000 });
const loadMs = Date.now() - t0;
await page.waitForTimeout(2500);
const r = await page.evaluate(() => {
  const inc = items.filter((x) => x.set === 'INCLUDED');
  const norm = (s) => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, ' ').trim();
  const rows = inc.map((x) => {
    let cover = null; try { cover = window.SHELFCHECK_COVER_POLICY?.displayCoverFor?.(x)?.url || null; } catch {}
    const pr = priceFor(x); const h = hltbFor(x); const d = dossierFor(x);
    return { id: x.id, title: x.title, cover, price: pr && Number(pr.m) > 0 ? Number(pr.m) : null, hltb: h && Number(h.a) > 0 ? Number(h.a) : null,
      dossier: !!d, dossierTitle: d?.t || null, region: window.SHELFCHECK_REGIONS ? new Map(window.SHELFCHECK_REGIONS.map).has(x.id) : null,
      tags: !!window.SHELFCHECK_DISCOVERY_TAGS?.ids?.[x.id], inScope: window.SHELFCHECK_SCOPE ? window.SHELFCHECK_SCOPE.inScope(x) : true };
  });
  const aliasOwners = new Map();
  for (const x of inc) for (const a of (x.aliases || [])) { const k = norm(a); if (!k) continue; if (!aliasOwners.has(k)) aliasOwners.set(k, new Set()); aliasOwners.get(k).add(x.id); }
  const titleOwners = new Map(); for (const x of inc) { const k = norm(x.title); if (!titleOwners.has(k)) titleOwners.set(k, []); titleOwners.get(k).push(x.id); }
  const aliasCollisions = [...aliasOwners].filter(([, s]) => s.size > 1).map(([a, s]) => ({ alias: a, ids: [...s] }));
  const aliasShadowsTitle = [...aliasOwners].filter(([a, s]) => titleOwners.has(a) && [...s].some((id) => !titleOwners.get(a).includes(id))).map(([a, s]) => ({ alias: a, aliasOf: [...s], titleOf: titleOwners.get(a) }));
  const dupTitles = [...titleOwners].filter(([, v]) => v.length > 1).map(([t, v]) => ({ title: t, ids: v }));
  return { rows, aliasCollisions, aliasShadowsTitle, dupTitles, total: inc.length };
});
await browser.close(); server.close();

const local = (u) => { if (!u || /^(https?:|data:)/.test(u)) return null; return path.join(root, decodeURIComponent(u.split('?')[0])); };
const missingCoverFile = [], remoteCover = [], noCover = [];
for (const x of r.rows) {
  if (!x.cover) { noCover.push(x.id); continue; }
  const f = local(x.cover); if (f === null) { remoteCover.push(x.id); continue; }
  if (!fss.existsSync(f)) missingCoverFile.push({ id: x.id, title: x.title, url: x.cover });
}
const normT = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const dossierTitleMismatch = r.rows.filter((x) => x.dossier && x.dossierTitle && normT(x.dossierTitle) !== normT(x.title)).map((x) => ({ id: x.id, title: x.title, dossierTitle: x.dossierTitle }));
const pick = (f) => r.rows.filter(f).map((x) => ({ id: x.id, title: x.title }));
const report = {
  generated: new Date().toISOString(), loadMs, pageErrors: errors, failedRequests: [...new Set(failed)].slice(0, 50), included: r.total,
  counts: {
    noCover: noCover.length, remoteCover: remoteCover.length, missingCoverFile: missingCoverFile.length,
    noPrice: r.rows.filter((x) => x.price == null).length, noHltb: r.rows.filter((x) => x.hltb == null).length,
    noDossier: r.rows.filter((x) => !x.dossier).length, dossierTitleMismatch: dossierTitleMismatch.length,
    noRegional: r.rows.filter((x) => x.region === false).length, noTags: r.rows.filter((x) => !x.tags).length,
    aliasCollisions: r.aliasCollisions.length, aliasShadowsTitle: r.aliasShadowsTitle.length, duplicateTitles: r.dupTitles.length,
  },
  missingCoverFile, noCover: pick((x) => !x.cover), noPrice: pick((x) => x.price == null), noHltb: pick((x) => x.hltb == null), noDossier: pick((x) => !x.dossier),
  dossierTitleMismatch, aliasCollisions: r.aliasCollisions, aliasShadowsTitle: r.aliasShadowsTitle, duplicateTitles: r.dupTitles,
  hltbOutliers: r.rows.filter((x) => x.hltb != null && (x.hltb < 0.2 || x.hltb > 200)).map((x) => ({ id: x.id, title: x.title, hltb: x.hltb })),
  priceOutliers: r.rows.filter((x) => x.price != null && (x.price < 1 || x.price > 1000)).map((x) => ({ id: x.id, title: x.title, price: x.price })),
};
await fs.writeFile(out, JSON.stringify(report, null, 1) + '\n');
console.log(JSON.stringify({ loadMs, pageErrors: errors.length, failedRequests: report.failedRequests.length, ...report.counts }));
