#!/usr/bin/env node
// Regional evidence audit (v251): for every INCLUDED identity whose Japan (or Asia) region is "confirmed" in
// regional/availability-v001.json, classify the evidence and re-check each PriceCharting JP/Asia page it cites.
// A page counts as corroborated when it carries an Amazon ASIN or at least one sold listing; listing titles are
// scanned for Asian-English / Chinese / Korean markers that would mean the product is an Asia edition, not NTSC-J.
// Read-only: writes a report under audit-out/regional-audit-2026-12-21/ and never edits the availability layer.
//   node tools/regional-jp-evidence-check.mjs [--offline]   (--offline: classify only, no fetching)
import fs from 'node:fs/promises';
const OUT = 'audit-out/regional-audit-2026-12-21/jp-evidence-check.json';
const offline = process.argv.includes('--offline');
const a = JSON.parse(await fs.readFile('regional/availability-v001.json', 'utf8'));
const rows = Object.values(a.identities).filter((r) => r.josh === 'INCLUDED');
const naish = (r) => ['US', 'NA', 'CA'].some((k) => r.regions[k]?.status === 'confirmed');
const strength = (ev) => {
  const m = new Set(ev.map((e) => e.match));
  if ([...m].some((x) => /^verified/.test(x))) return 'verified-research';
  if (m.has('exact') || m.has('exact-included') || m.has('bound') || m.has('merged-identity')) return 'standalone';
  if (m.has('edition')) return 'edition-only';
  if (m.has('package') || m.has('verified-package')) return 'bundle-only';
  return 'other';
};
let prev = {}; try { prev = JSON.parse(await fs.readFile(OUT, 'utf8')).pages || {}; } catch {}
const pages = { ...prev };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function check(url) {
  const u = url.split('?')[0];
  if (pages[u]) return pages[u];
  const res = await fetch(u, { headers: { 'User-Agent': 'Mozilla/5.0 ShelfCheck-audit' } });
  const html = res.ok ? await res.text() : '';
  const asin = (html.match(/asin\s*:\s*"([A-Z0-9]{10})"/) || [])[1] || null;
  const titles = [...html.matchAll(/class="title"[^>]*>\s*<a[^>]*>([^<]{4,200})</g)].map((m) => m[1].trim());
  const asiaMarks = titles.filter((t) => /\b(asia|asian|chinese|chn|korea|korean|hk|hong kong|english version|eng ver)\b/i.test(t)).length;
  const jpMarks = titles.filter((t) => /\b(japan|japanese|jp|jpn|ntsc-j)\b/i.test(t)).length;
  const engMarks = titles.filter((t) => /\b(english|eng|w\/eng)\b/i.test(t)).length;
  pages[u] = { http: res.status, asin, sold: titles.length, jpMarks, asiaMarks, engMarks, sample: titles.slice(0, 3) };
  await sleep(1500);
  return pages[u];
}
const report = [];
for (const r of rows) {
  for (const reg of ['JP', 'ASIA']) {
    const x = r.regions[reg]; if (x?.status !== 'confirmed') continue;
    const ev = x.evidence || [];
    const item = { id: r.id, title: r.title, region: reg, naConfirmed: naish(r), euConfirmed: r.regions.EU?.status === 'confirmed', strength: strength(ev), products: [...new Set(ev.map((e) => e.product || e.package).filter(Boolean))], urls: [...new Set(ev.map((e) => e.url).filter(Boolean).map((u) => u.split('?')[0]))] };
    if (!offline) {
      item.pages = [];
      for (const u of item.urls.filter((u) => /pricecharting\.com\/game\/(jp|asian)/.test(u))) { try { item.pages.push({ url: u, ...(await check(u)) }); } catch (e) { item.pages.push({ url: u, error: String(e) }); } }
      const ok = item.pages.some((p) => p.http === 200 && (p.asin || p.sold > 0));
      const asia = item.pages.some((p) => p.asiaMarks > 0 && p.asiaMarks >= p.jpMarks);
      item.check = !item.pages.length ? 'NO_FETCHABLE_URL' : ok ? (asia && reg === 'JP' ? 'LISTINGS_LOOK_ASIAN' : 'CORROBORATED') : 'PAGE_ONLY_NO_SALES_OR_ASIN';
      await fs.writeFile(OUT, JSON.stringify({ generated: new Date().toISOString().slice(0, 10), partial: true, items: report.concat(item), pages }, null, 1));
    }
    report.push(item);
  }
}
const tally = (k) => report.reduce((t, i) => ((t[i.region + ':' + i[k]] = (t[i.region + ':' + i[k]] || 0) + 1), t), {});
const summary = { strength: tally('strength'), check: offline ? null : tally('check'), jpWithoutNA: report.filter((i) => i.region === 'JP' && !i.naConfirmed).length };
await fs.writeFile(OUT, JSON.stringify({ generated: new Date().toISOString().slice(0, 10), partial: false, source: 'regional/availability-v001.json', summary, items: report, pages }, null, 1));
console.log(JSON.stringify(summary, null, 1));
