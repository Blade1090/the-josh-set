#!/usr/bin/env node
// Independent second check of proposed-changes.json, separate from the first-pass verifiers. Each positive proposal
// (English yes, region corroboration, standalone edition) passes only if ALL hold on a fresh fetch of its evidence:
//   1. the page returns HTTP 200;
//   2. the quote appears on the page (visible text plus image alt/title, normalised);
//   3. the page identifies a PS4 product (PS4 / PlayStation 4 / a PS4 product code such as PLJM/PCJS/PLAS/CUSA);
//   4. for English: the quote itself names English (in any of the page languages, or EN/EFIGS in a language list).
// Output: research/regional-english-2026-12-21/reverify.json (PASS/FAIL with reasons per proposal).
//   node tools/english-findings-reverify.mjs
import fs from 'node:fs';
const DIR = 'research/regional-english-2026-12-21';
const P = JSON.parse(fs.readFileSync(`${DIR}/proposed-changes.json`, 'utf8')).proposals.filter((p) => (p.change === 'english' && p.to === 'yes') || p.change === 'corroborate' || p.change === 'standalone');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const dec = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'");
const norm = (s) => dec(String(s)).normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const cache = new Map();
async function page(url) {
  if (cache.has(url)) return cache.get(url);
  let rec;
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ShelfCheck-reverify', 'Accept-Language': 'en,ja;q=0.8,de;q=0.6' }, redirect: 'follow', signal: AbortSignal.timeout(30000) });
    const h = r.ok ? await r.text() : '';
    const body = h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ');
    const visible = body.replace(/<[^>]+>/g, ' '), attrs = [...body.matchAll(/\b(?:alt|title)="([^"]{2,200})"/gi)].map((m) => m[1]).join(' \n ');
    const titleTag = (h.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || '';
    rec = { http: r.status, finalUrl: r.url, text: norm(visible + ' ' + attrs), title: dec(titleTag).trim().slice(0, 160) };
  } catch (e) { rec = { http: 0, error: String(e).slice(0, 80), text: '' }; }
  cache.set(url, rec); await sleep(1300); return rec;
}
const hasQuote = (t, q) => { const n = norm(q); if (!n) return false; if (t.includes(n)) return true; const w = n.split(' '); if (w.length < 4) return false; const tw = t.split(' '), set = new Set(w), need = Math.ceil(w.length * 0.85); for (let i = 0; i < tw.length; i++) { let k = 0; for (const x of tw.slice(i, i + w.length + 4)) if (set.has(x)) k++; if (k >= need) return true; } return false; };
const PS4 = /\bps4\b|playstation\s*4|playstation 4|\bpljm|\bpljs|\bpcjs|\bplas|\bpcas|\bcusa|ｐｓ４/;
const ENG = /\b(english|anglais|englisch|ingl[eé]s|inglese|engelsk|angli[cč]tina|angielski|engels|englanti\w*|en|eng|efigs|英語)\b|英語/i;
const out = [];
for (const p of P) {
  const checks = [];
  for (const e of p.evidence) {
    const g = await page(e.url); const why = [];
    if (g.http !== 200) why.push(`http ${g.http}${g.error ? ' ' + g.error : ''}`);
    else {
      if (!hasQuote(g.text, e.quote)) why.push('quote not on page');
      if (!PS4.test(g.text)) why.push('page does not identify a PS4 product');
      if (p.change === 'english' && !ENG.test(norm(e.quote).replace(/\b(\w)/g, '$1'))) why.push('quote does not name English');
    }
    checks.push({ url: e.url, quote: e.quote, pageTitle: g.title, pass: !why.length, why });
  }
  out.push({ id: p.id, title: p.title, change: p.change, region: p.region, verdict: checks.some((c) => c.pass) ? 'PASS' : 'FAIL', checks });
  if (out.length % 10 === 0 || out.length === P.length) fs.writeFileSync(`${DIR}/reverify.json`, JSON.stringify({ checkedAt: new Date().toISOString().slice(0, 10), method: 'Fresh fetch; quote on page, PS4 product on page, English named in the quote (English proposals).', counts: out.reduce((a, r) => ((a[`${r.change}:${r.verdict}`] = (a[`${r.change}:${r.verdict}`] || 0) + 1), a), {}), results: out }, null, 1));
}
console.log(JSON.stringify(out.reduce((a, r) => ((a[`${r.change}:${r.verdict}`] = (a[`${r.change}:${r.verdict}`] || 0) + 1), a), {})));
