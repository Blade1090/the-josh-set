#!/usr/bin/env node
// Edition-specific English verification (research, read-only for the app). For every campaign target whose
// limited-print/publisher edition is recorded as English, re-fetch the publisher's own product page and accept English
// only when the page itself states a language list that includes English for that physical edition.
// Resumable: results are checkpointed after every page to research/regional-english-2026-12-21/english-phase-a.json.
//   node tools/english-edition-verify.mjs
import fs from 'node:fs';
const DIR = 'research/regional-english-2026-12-21', OUT = `${DIR}/english-phase-a.json`;
const T = JSON.parse(fs.readFileSync(`${DIR}/targets.json`, 'utf8')).targets;
const prev = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : { pages: {}, findings: [] };
const pages = prev.pages, done = new Set(prev.findings.map((f) => f.id));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const text = (h) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|li|div|tr|td|th|h\d)>/gi, '\n').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/[ \t]+/g, ' ');
const LANG = /(?:game\s+|text\s+|screen\s+|in-game\s+)?(?:languages?|langues?|idiomas?|sprachen?|lingue)\s*\*?\s*(?:\([^)]*\))?\s*[:：]\s*([^\n]{2,220})/gi;
// EFIGS = English, French, Italian, German, Spanish (FIGS alone excludes English).
const ENG = /\b(english|anglais|ingl[eé]s|englisch|inglese|EN|ENG|EFIGS)\b/i;
// A real language list: two or more language names ("Multi*" on its own is not a list).
const LIST = /(english|anglais|ingl[eé]s|french|fran[cç]ais|franc[eé]s|german|deutsch|alem[aá]n|spanish|espa[nñ]ol|italian|italiano|japanese|japon[eé]s|chinese|chino|korean|coreano|russian|ruso|portugu|polish|polaco|EFIGS|FIGS|\b[A-Z]{2}\b)/gi;
async function page(url) {
  if (pages[url]) return pages[url];
  let rec;
  try {
    const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 ShelfCheck-research' }, redirect: 'follow' });
    const t = r.ok ? text(await r.text()) : '';
    const statements = [...t.matchAll(LANG)].map((m) => m[0].trim().slice(0, 240)).filter((s) => !/cookie|newsletter|select your|site language|flag|\.svg|\.png/i.test(s));
    rec = { http: r.status, fetched: new Date().toISOString().slice(0, 10), statements: [...new Set(statements)].slice(0, 6) };
  } catch (e) { rec = { http: 0, error: String(e).slice(0, 120), statements: [] }; }
  pages[url] = rec; await sleep(/strictlylimitedgames/.test(url) ? 8000 : 1500); return rec;
}
const findings = prev.findings;
for (const t of T) {
  if (t.englishAlready || done.has(t.id)) continue;
  const eds = t.limitedPrintEditions.filter((e) => e.source && /^https?:/.test(e.source));
  if (!eds.length) continue;
  const checked = [];
  for (const e of eds) { const p = await page(e.source); checked.push({ publisher: e.publisher, edition: e.title || e.edition, url: e.source, http: p.http, statements: p.statements }); }
  const hit = checked.find((c) => c.statements.some((s) => ENG.test(s.split(/[:：]/).slice(1).join(':'))));
  const neg = !hit && checked.find((c) => c.statements.some((s) => (s.split(/[:：]/).slice(1).join(':').match(LIST) || []).length >= 2) && c.statements.every((s) => !ENG.test(s.split(/[:：]/).slice(1).join(':'))));
  findings.push({ id: t.id, title: t.title, regions: t.regions,
    decision: hit ? 'english_yes' : neg ? 'english_not_listed' : 'no_language_statement',
    edition: hit ? `${hit.publisher}: ${hit.edition}` : null, quote: hit ? hit.statements.find((s) => ENG.test(s)) : neg ? neg.statements[0] : null,
    url: (hit || neg || checked[0]).url, checked });
  fs.writeFileSync(OUT, JSON.stringify({ phase: 'A: publisher product pages', method: 'Re-fetched the publisher product page of each recorded physical edition; English accepted only from a language list on that page.', pages, findings }, null, 1));
}
const c = findings.reduce((a, f) => ((a[f.decision] = (a[f.decision] || 0) + 1), a), {});
console.log(JSON.stringify(c));
