#!/usr/bin/env node
// Verifies US physical PS4 releases from Limited Run Games' own product feed, corroborated by Wikipedia's
// "List of Limited Run Games releases". Deterministic: it reads files you fetched (it never fetches).
//
//   node tools/regional-lrg-feed-verify.mjs <dir with products.json pages p1.json..pN.json> <wikitext json> [YYYY-MM-DD]
//
// A finding is accepted only when ALL hold:
//   - the feed product is a PS4 product ("(PS4)" in its title, or a PS4 tag with no other platform in the title);
//   - the feed tags it "Shipping Complete" (LRG's own shipped marker), not a pre-order or in-production product;
//   - its cleaned title matches exactly one INCLUDED census identity (title or alias, exact normalized form);
//   - Wikipedia's list has a row with the same LRG number marked PS4/PSVR whose title normalizes to the same identity.
// Limited Run Games is a US publisher, so a shipped LRG PS4 edition is a US-specific edition under the regional rules.
// English is left unknown. Writes regional/research-results-lrg-feed-<date>-verified.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRuntimeCensus, norm } from './lib/runtime-census.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [feedDir, wikiFile, date = new Date().toISOString().slice(0, 10)] = process.argv.slice(2);
if (!feedDir || !wikiFile) { console.error('usage: regional-lrg-feed-verify.mjs <feedDir> <wikiJson> [date]'); process.exit(2); }

const census = await loadRuntimeCensus({ repo: REPO });
const avail = JSON.parse(fs.readFileSync(path.join(REPO, 'regional/availability-v001.json'), 'utf8'));
const usConfirmed = new Set(avail.identities.filter((r) => r.regions?.US?.status === 'confirmed').map((r) => r.id));

const clean = (t) => String(t || '')
  .replace(/^\s*limited run\s*#\s*\d+\s*:\s*/i, '')
  .replace(/\((?:[^)]*\b(?:ps4|ps5|psvr|playstation|switch|xbox|vita|pc|multi)\b[^)]*)\)/gi, ' ')
  .replace(/\s+(standard|limited|collector'?s?|classic|deluxe|special|signature|ultimate|premium|steelbook|vault|reserve|anniversary)(\s+(edition|bundle|variant|pack))?\s*$/i, '')
  .replace(/\s+edition\s*$/i, '');
const index = new Map();
for (const x of census.included) for (const n of new Set([norm(x.title), ...(census.aliasesById.get(x.id) || [])])) {
  if (!n) continue; if (!index.has(n)) index.set(n, new Set()); index.get(n).add(x.id);
}
const resolve = (t) => { const s = index.get(norm(clean(t))); return s && s.size === 1 ? [...s][0] : null; };

// Wikipedia rows: '' title '' cell, then a number cell such as "250 (PS4)" or "128 (PS4)\n129 (Vita)".
const wiki = JSON.parse(fs.readFileSync(wikiFile, 'utf8')).parse.wikitext;
const wikiByNum = new Map();
for (const row of wiki.split(/\n\|-\s*\n/)) {
  const cells = row.split(/\n\|(?!\|)/).map((c) => c.trim()).filter(Boolean);
  const tCell = cells.find((c) => /''/.test(c)); if (!tCell) continue;
  const title = tCell.replace(/^\|/, '').replace(/<ref[\s\S]*?(<\/ref>|\/>)/g, '').replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1').replace(/'{2,}/g, '').trim();
  const numCell = cells[cells.indexOf(tCell) + 1] || '';
  for (const m of numCell.matchAll(/(\d{1,4})\s*\((PS4|PSVR)\)/gi)) {
    if (!wikiByNum.has(+m[1])) wikiByNum.set(+m[1], []); wikiByNum.get(+m[1]).push(title);
  }
}

const products = [];
for (const f of fs.readdirSync(feedDir).filter((f) => /^p\d+\.json$/.test(f)).sort((a, b) => parseInt(a.slice(1)) - parseInt(b.slice(1)))) {
  for (const p of JSON.parse(fs.readFileSync(path.join(feedDir, f), 'utf8')).products || []) products.push({ ...p, page: parseInt(f.slice(1)) });
}

const findings = [], rejected = { notPs4: 0, notShipped: 0, noMatch: 0, noNumber: 0, wikiMismatch: 0, alreadyUs: 0 };
const seen = new Set();
for (const p of products) {
  const tags = (p.tags || []).map(String);
  const ps4 = /\(\s*PS4\s*\)/i.test(p.title) || (tags.includes('PS4') && !/\((?:[^)]*(switch|ps5|xbox|vita|pc))[^)]*\)/i.test(p.title) && /\bps4\b/i.test(p.handle));
  if (!ps4) { rejected.notPs4++; continue; }
  if (!tags.includes('Shipping Complete')) { rejected.notShipped++; continue; }
  const id = resolve(p.title); if (!id) { rejected.noMatch++; continue; }
  const num = +(String(p.title).match(/limited run\s*#\s*(\d+)/i) || [])[1];
  if (!num) { rejected.noNumber++; continue; }
  const wikiTitles = wikiByNum.get(num) || [];
  if (!wikiTitles.some((t) => resolve(t) === id)) { rejected.wikiMismatch++; continue; }
  if (usConfirmed.has(id)) { rejected.alreadyUs++; continue; }
  if (seen.has(id)) continue; seen.add(id);
  const x = census.byId.get(id);
  findings.push({
    n: `${id}.lrgfeed.${date}`, queue: 'lrg-feed-second-pass', id, title: x.title, package: null, decision: 'accepted', region: 'US',
    market: 'US edition (Limited Run Games)', english: 'unknown', identifiers: `Limited Run #${num}; LRG product ${p.id}`,
    url: `https://limitedrungames.com/products/${p.handle}`,
    corroborating: [`https://limitedrungames.com/products.json?limit=250&page=${p.page}`, 'https://en.wikipedia.org/wiki/List_of_Limited_Run_Games_releases'],
    reason: `Limited Run Games (US publisher) product feed lists "${p.title}" tagged "Shipping Complete"; Wikipedia's LRG release list has #${num} (PS4) for the same game. Checked by tools/regional-lrg-feed-verify.mjs on ${date}.`,
  });
}
findings.sort((a, b) => a.id - b.id);
const out = {
  schema: 'shelfcheck.regional.verified-research.v1', name: `lrg-feed-${date}`, verifiedAt: date, censusBuild: avail.censusBuild,
  intake: 'Limited Run Games products.json feed (all pages) + Wikipedia List of Limited Run Games releases (wikitext)',
  method: 'Deterministic: PS4 product, "Shipping Complete" tag, unique exact census title/alias match, Wikipedia row with the same LRG number marked PS4/PSVR for the same identity. US because LRG is a US publisher. English not assessed.',
  counts: { products: products.length, accepted: findings.length, ...rejected }, findings,
};
const file = path.join(REPO, 'regional', `research-results-lrg-feed-${date}-verified.json`);
fs.writeFileSync(file, JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify(out.counts));
