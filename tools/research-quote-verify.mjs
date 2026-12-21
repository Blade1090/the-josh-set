#!/usr/bin/env node
// Independent check of researcher (agent) findings: re-fetch every cited URL and accept a source only when its quote
// appears on the live page (HTML stripped, plus image alt/title text, which some retailers use for language flags; entities decoded, whitespace/case/punctuation normalised; a quote also
// passes when 85% of its words appear in one contiguous window of the page). A finding is ACCEPTED when at least one
// source verifies; otherwise it stays a LEAD. Nothing here edits the census or the availability layer.
//   node tools/research-quote-verify.mjs <results.json> <verified-out.json>
import fs from 'node:fs';
const [IN, OUT] = process.argv.slice(2);
const res = JSON.parse(fs.readFileSync(IN, 'utf8'));
// Page cache is in memory only (the output keeps fetch status, not page text), so a rerun re-fetches.
const pages = {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ent = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const norm = (s) => ent(String(s)).normalize('NFKC').toLowerCase().replace(/[\u2018\u2019\u201c\u201d"'`´]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const BLOCK = /play-asia\.com|howlongtobeat\.com/i;
async function get(url) {
  if (pages[url]) return pages[url];
  let rec;
  if (BLOCK.test(url)) rec = { http: 0, skipped: 'site excluded (Cloudflare challenge / robots policy)' };
  else {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 ShelfCheck-research', 'Accept-Language': 'en,ja;q=0.8' }, redirect: 'follow', signal: AbortSignal.timeout(30000) });
      const h = r.ok ? await r.text() : '';
      rec = { http: r.status, fetched: new Date().toISOString().slice(0, 10), text: norm(h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ') + ' ' + [...h.matchAll(/\b(?:alt|title)="([^"]{2,200})"/gi)].map((m) => m[1]).join(' \n ')).slice(0, 600000) };
    } catch (e) { rec = { http: 0, error: String(e).slice(0, 100) }; }
    await sleep(1200);
  }
  pages[url] = rec; return rec;
}
function found(text, quote) {
  const q = norm(quote); if (!q || !text) return false;
  if (text.includes(q)) return true;
  const w = q.split(' ').filter(Boolean); if (w.length < 4) return false;
  const tw = text.split(' '), need = Math.ceil(w.length * 0.85), set = new Set(w);
  for (let i = 0; i + w.length <= tw.length + 2; i += 1) { let n = 0; for (const x of tw.slice(i, i + w.length + 4)) if (set.has(x)) n++; if (n >= need) return true; }
  return false;
}
const rows = [];
for (const r of res.rows || []) {
  const checks = [];
  for (const s of r.sources || []) { const p = await get(s.url); checks.push({ url: s.url, quote: s.quote, http: p.http, verified: p.http === 200 && found(p.text, s.quote), note: p.skipped || p.error || (p.http !== 200 ? 'not fetchable' : undefined) }); }
  rows.push({ ...r, verification: checks.some((c) => c.verified) ? 'ACCEPTED' : 'LEAD', checks });
  fs.writeFileSync(OUT, JSON.stringify({ source: IN, verifiedAt: new Date().toISOString().slice(0, 10), method: 'Every cited URL re-fetched; quote matched on the live page.', rows, pages: Object.fromEntries(Object.entries(pages).map(([k, v]) => [k, { ...v, text: undefined }])) }, null, 1));
}
const c = rows.reduce((a, r) => { const k = r.result + ':' + r.verification; a[k] = (a[k] || 0) + 1; return a; }, {});
console.log(JSON.stringify(c));
