#!/usr/bin/env node
// Reprint / restock watch over publishers' own product feeds and Limited Game News (no social media). The five Shopify shops
// often refuse this address as a group (429), so two sources that do not run on Shopify are read first.
//   node tools/reprint-watch.mjs [--only lrg,fpg] [--date YYYY-MM-DD] [--delay-ms 6000]
// For each feed: fetch every page politely (one request at a time, a delay between pages, stop at the first 403/429
// and record it), keep PS4 products, write limited-print/watch/snapshots/<publisher>/<date>.json, then diff against
// the newest earlier snapshot and write limited-print/watch/changes/<date>.json plus a short Markdown summary.
// The first run for a publisher is a baseline (no events). Never changes the census or any app data layer.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRuntimeCensus, norm } from './lib/runtime-census.mjs';
import { snapshot, diffSnapshots, fromNewsPost, fromWooProduct, mergeSnapshot } from './lib/reprint-watch.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const date = arg('--date', new Date().toISOString().slice(0, 10));
const delay = Number(arg('--delay-ms', 6000));
export const FEEDS = [
  { key: 'lgn', name: 'Limited Game News', type: 'news', url: 'https://limitedgamenews.com/wp-json/wp/v2/posts' },
  { key: 'pix', name: 'Pixelheart', type: 'woo', url: 'https://www.pixelheart.eu/wp-json/wc/store/v1/products' },
  { key: 'lrg', name: 'Limited Run Games', url: 'https://limitedrungames.com/products.json' },
  { key: 'fpg', name: 'First Press Games', url: 'https://www.firstpressgames.com/products.json' },
  { key: 'peg', name: 'Premium Edition Games', url: 'https://premiumeditiongames.com/products.json' },
  { key: 'srg', name: 'Super Rare Games', url: 'https://superraregames.com/products.json' },
  { key: 'slg', name: 'Strictly Limited Games', url: 'https://www.strictlylimitedgames.com/products.json' },
];
const only = arg('--only', null)?.split(',');
const WATCH = path.join(REPO, 'limited-print', 'watch');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const census = await loadRuntimeCensus({ repo: REPO });
const clean = (t) => String(t || '').replace(/\s*\(PS4\)\s*$/, '').replace(/\s*\[[^\]]*\]\s*$/, '')
  .replace(/\s+(?:for\s+)?(?:the\s+)?(?:nintendo switch|switch|playstation ?[45]|ps ?[45]|(?:ps ?|playstation )vita)\b.*$/i, '').replace(/^\s*limited run\s*#\s*\d+\s*:\s*/i, '')
  .replace(/\((?:[^)]*\b(?:ps4|ps5|psvr|playstation|switch|xbox|vita|pc|multi)\b[^)]*)\)/gi, ' ')
  .replace(/\s+(standard|limited|collector'?s?|classic|deluxe|special|signature|ultimate|premium|steelbook|vault|reserve|anniversary|reprint)(\s+(edition|bundle|variant|pack))?\s*$/i, '')
  .replace(/\s+edition\s*$/i, '').replace(/\b(for )?(ps4|playstation 4)\b/gi, ' ');
const index = new Map();
for (const x of census.included) for (const n of new Set([norm(x.title), ...(census.aliasesById.get(x.id) || [])])) { if (!n) continue; if (!index.has(n)) index.set(n, new Set()); index.get(n).add(x.id); }
const resolve = (t) => { const s = index.get(norm(clean(t))); return s && s.size === 1 ? [...s][0] : null; };

async function fetchFeed(feed, prev) {
  const products = []; const blocked = [];
  if (feed.type) {
    const size = 100, news = feed.type === 'news';
    // News: the whole PS4 archive once, afterwards only posts changed since the last snapshot (one day of overlap).
    const since = news && prev ? `&modified_after=${new Date(Date.parse(prev.fetchedAt) - 864e5).toISOString().slice(0, 19)}` : '';
    const query = news ? `per_page=${size}&search=PlayStation%204&_fields=id,date,modified,title,link${since}` : `per_page=${size}&search=ps4`;
    for (let page = 1; page <= 40; page++) {
      const u = `${feed.url}?${query}&page=${page}`;
      const res = await fetch(u, { headers: { 'User-Agent': 'ShelfCheck reprint watch (personal collection research)' } }).catch(() => ({ ok: false, status: 0 }));
      if (!res.ok) { blocked.push({ url: u, status: res.status }); break; }
      const got = await res.json().catch(() => null);
      if (!Array.isArray(got)) { blocked.push({ url: u, status: 'not a list' }); break; }
      products.push(...got.map(news ? fromNewsPost : fromWooProduct));
      if (page >= Number(res.headers.get('x-wp-totalpages') || 1)) break;
      await sleep(Math.min(delay, 2000));
    }
    return { products, blocked, incremental: !!since };
  }
  for (let page = 1; page <= 40; page++) {
    const u = `${feed.url}?limit=250&page=${page}`;
    const r = await fetch(u, { headers: { 'User-Agent': 'ShelfCheck reprint watch (personal collection research)' } }).catch((e) => ({ ok: false, status: 0, e }));
    if (!r.ok) { blocked.push({ url: u, status: r.status }); break; }
    const j = await r.json().catch(() => null); const got = j?.products || [];
    products.push(...got); if (got.length < 250) break;
    await sleep(delay);
  }
  return { products, blocked };
}

const latestBefore = (dir) => { if (!fs.existsSync(dir)) return null; const f = fs.readdirSync(dir).filter((n) => /^\d{4}-\d{2}-\d{2}\.json$/.test(n) && n < `${date}.json`).sort().pop(); return f ? path.join(dir, f) : null; };
const summary = { date, feeds: [], events: [] };
for (const feed of FEEDS.filter((f) => !only || only.includes(f.key))) {
  const dir = path.join(WATCH, 'snapshots', feed.key);
  const prevFile = latestBefore(dir), prev = prevFile ? JSON.parse(fs.readFileSync(prevFile, 'utf8')) : null;
  const { products, blocked, incremental } = await fetchFeed(feed, prev);
  if (!products.length && incremental && !blocked.length) { summary.feeds.push({ publisher: feed.name, products: 0, ps4Products: prev.products.length, baseline: false, comparedWith: path.basename(prevFile), events: 0 }); continue; }
  if (!products.length) { summary.feeds.push({ publisher: feed.name, products: 0, blocked, note: 'no data; no snapshot written' }); continue; }
  if (blocked.length) { summary.feeds.push({ publisher: feed.name, products: products.length, blocked, note: 'incomplete fetch; no snapshot written, so a partial feed is never diffed as delistings' }); continue; }
  let snap = snapshot(products, feed.name); if (incremental) snap = mergeSnapshot(prev, snap);
  snap = { ...snap, source: feed.url, fetchedAt: new Date().toISOString(), feedProducts: products.length };
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${date}.json`), JSON.stringify(snap, null, 1) + '\n');
  const events = prev ? diffSnapshots(prev, snap, resolve) : [];
  summary.feeds.push({ publisher: feed.name, feedProducts: products.length, ps4Products: snap.products.length, baseline: !prevFile, comparedWith: prevFile ? path.basename(prevFile) : null, events: events.length });
  summary.events.push(...events);
  await sleep(delay);
}
fs.mkdirSync(path.join(WATCH, 'changes'), { recursive: true });
fs.writeFileSync(path.join(WATCH, 'changes', `${date}.json`), JSON.stringify(summary, null, 1) + '\n');
const by = {}; for (const e of summary.events) by[e.kind] = (by[e.kind] || 0) + 1;
const md = [`# Reprint / restock watch ${date}`, '', '| Publisher | PS4 products | Baseline | Events |', '|---|---|---|---|',
  ...summary.feeds.map((f) => `| ${f.publisher} | ${f.ps4Products ?? 0} | ${f.baseline ? 'yes' : f.note ? 'skipped' : 'no'} | ${f.events ?? (f.note || '')} |`), '',
  ...Object.entries(by).map(([k, n]) => `- ${k}: ${n}`), '',
  ...summary.events.filter((e) => ['NEW_PRINTING', 'RESTOCK', 'REPRINT_TAG', 'NEW_RELEASE', 'STATUS'].includes(e.kind)).slice(0, 80)
    .map((e) => `- **${e.kind}** ${e.title}${e.censusId ? ` (census ${e.censusId})` : ''}${e.from || e.to ? `: ${e.from} → ${e.to}` : ''} (${e.publisher})`)].join('\n');
fs.writeFileSync(path.join(WATCH, 'changes', `${date}.md`), md + '\n');
console.log(JSON.stringify({ feeds: summary.feeds.map((f) => `${f.publisher}: ${f.ps4Products ?? 0} PS4${f.baseline ? ' (baseline)' : ''}${f.note ? ' ' + f.note : ''}`), byKind: by }));
