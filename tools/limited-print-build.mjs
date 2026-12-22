// Operation Limited Print: evidence-backed registry of physical PS4 releases from limited-print publishers and
// distributors, keyed by census identity.
//
//   node tools/limited-print-build.mjs
//
// Reads (never writes) the runtime census, dossier physical-release notes, the regional availability layer and
// the catalog intake files in limited-print/intake/catalogs/*.json (one per publisher, each row citing the page it
// came from). Writes limited-print/registry-v001.json, limited-print/audit-v001.json and the compact app layer
// limited-print-data-v001.js. Changes no census membership, ownership, price, dossier, HLTB or artwork.
//
// Evidence tiers (strongest first):
//   publisher-catalog  a row from the publisher's or distributor's own catalog page/feed
//   reference-list     a row from a public reference list (e.g. Wikipedia) when the publisher page had none
//   regional-evidence  a regional-layer evidence URL on the publisher's own domain
//   dossier-note       the census dossier's physical-release note (curator research; a lead, shown as such)
//
// Categories (never "exclusive"; absence of evidence is not evidence of absence):
//   LIMITED_ONLY_VERIFIED       every VERIFIED physical PS4 release is from a limited-print publisher (retail research may still find others)
//   LIMITED_AND_RETAIL       a limited-print edition and a standard retail release from another publisher are on record
//   MULTIPLE_BOUTIQUE        editions from two or more limited-print publishers are on record (may combine with the above)
//   INTERNATIONAL_ALTERNATIVE  a physical release is confirmed in a region the limited-print edition does not cover
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadRuntimeCensus, norm } from './lib/runtime-census.mjs';
import { loadDossierNotes } from './lib/dossier-notes.mjs';

const REPO = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const DIR = path.join(REPO, 'limited-print');
const census = await loadRuntimeCensus({ repo: REPO });

// ---- publishers ------------------------------------------------------------------------------------------------
export const PUBLISHERS = [
  { key: 'lrg', name: 'Limited Run Games', file: 'limited-run-games.json', domains: ['limitedrungames.com'], re: /\blimited run( games)?\b|\bLRG\b/i, home: ['US','NA'] },
  { key: 'srg', name: 'Super Rare Games', file: 'super-rare-games.json', domains: ['superraregames.com'], re: /\bsuper rare games\b/i, home: ['EU'] },
  { key: 'slg', name: 'Strictly Limited Games', file: 'strictly-limited-games.json', domains: ['strictlylimitedgames.com'], re: /\bstrictly limited\b/i, home: ['EU'] },
  { key: 'rag', name: 'Red Art Games', file: 'red-art-games.json', domains: ['redartgames.com'], re: /\bred art games?\b/i, home: ['EU'] },
  { key: 'pxh', name: 'PixelHeart', file: 'pixelheart.json', domains: ['pixelheart.eu'], re: /\bpixel ?heart\b/i, home: ['EU'] },
  { key: 'pnl', name: "Pix'n Love", file: 'pix-n-love.json', domains: ['pixnlove.com'], re: /\bpix.?n.?love\b/i, home: ['EU'] },
  { key: 'eas', name: 'eastasiasoft', file: 'eastasiasoft.json', domains: ['eastasiasoft.com'], re: /\beast ?asia ?soft\b/i, home: ['ASIA'] },
  { key: 'pla', name: 'Play-Asia', file: 'play-asia.json', domains: ['play-asia.com'], re: /\bplay-?asia\b/i, home: ['ASIA'] },
  { key: 'fpg', name: 'First Press Games', file: 'first-press-games.json', domains: ['firstpressgames.com'], re: /\bfirst press games\b/i, home: ['EU'] },
  { key: 'peg', name: 'Premium Edition Games', file: 'premium-edition-games.json', domains: ['premiumeditiongames.com'], re: /\bpremium edition games\b/i, home: ['US','NA'] },
  { key: 'tes', name: 'Tesura Games', file: 'tesura-games.json', domains: ['tesuragames.com'], re: /\btesura\b/i, distributor: true, home: ['EU'] },
  { key: 'vgp', name: 'Video Games Plus', file: 'video-games-plus.json', domains: ['videogamesplus.ca'], re: /\bvideo ?games ?plus\b|\bVGP\b/, sellerUnless: /exclusiv/i, home: ['NA'] },
  { key: 'sig', name: 'Signature Edition Games', file: 'signature-edition-games.json', domains: ['signatureeditiongames.com'], re: /\bsignature edition games\b/i, home: ['EU'] },
  { key: 'srv', name: 'Special Reserve Games', file: 'special-reserve-games.json', domains: ['specialreservegames.com'], re: /\bspecial reserve games\b/i, home: ['US','NA'] },
  { key: 'hcg', name: 'Hard Copy Games', file: 'hard-copy-games.json', domains: ['hardcopygames.com'], re: /\bhard ?copy games\b/i, home: ['US','NA'], statedRunsOnly: true },
  { key: 'llg', name: 'Limited Legacy Games', file: 'limited-legacy-games.json', domains: ['limitedlegacygames.com'], re: /\blimited legacy games\b/i, home: ['US','NA'], statedRunsOnly: true },
];
// statedRunsOnly: this label counts only through catalog rows whose print run a source states, never through its domain or a
// dossier note naming it (its catalog has not been researched as a whole).
const byKey = new Map(PUBLISHERS.map((p) => [p.key, p]));

// ---- census title index ------------------------------------------------------------------------------------------
const EDITION = /\b(standard|limited|collector'?s?|classic|deluxe|special|signature|premium|anniversary|launch|day one|steelbook|big box|ultimate|complete|definitive|game of the year|goty|edition|bundle|variant|pax|retro|soundtrack|ost|set|box|pack|reprint)\b/g;
const cleanTitle = (t) => String(t || '')
  .replace(/^\s*limited run\s*#\s*\d+\s*:\s*/i, '')
  .replace(/\s+[–-]\s+PXM\s*#\s*\d+.*$/i, '')
  .replace(/\[[^\]]*\]/g, ' ')
  .replace(/:\s*special reserve edition\s*$/i, '')
  .replace(/\s+-\s+(first|deluxe|limited|collector'?s?|standard|signature|classic|ultra collector'?s?|premium)\s+edition\b.*$/i, '')
  .replace(/\((?:[^)]*\b(?:ps4|ps5|psvr|playstation|switch|xbox|vita|pc|multi)\b[^)]*)\)/gi, ' ')
  .replace(/\s+-\s+(standard|limited|collector'?s?|classic|deluxe|special|signature|ultimate|premium)\b.*$/i, '')
  .replace(/\b(for )?(ps4|playstation 4|ps5|psvr)\b/gi, ' ');
const inc = census.included;
const exact = new Map(), loose = new Map();
const put = (m, k, id) => { if (!k) return; if (!m.has(k)) m.set(k, new Set()); m.get(k).add(id); };
for (const x of inc) for (const n of new Set([norm(x.title), ...(census.aliasesById.get(x.id) || [])])) {
  put(exact, n, x.id); put(exact, n.replace(/^the /, ''), x.id);
  put(loose, n.replace(EDITION, ' ').replace(/^the /, '').replace(/\s+/g, ' ').trim(), x.id);
}
function match(title) {
  const n = norm(cleanTitle(title));
  for (const k of [n, n.replace(/^the /, '')]) { const s = exact.get(k); if (s?.size === 1) return { id: [...s][0], how: 'exact' }; if (s?.size > 1) return { ambiguous: [...s] }; }
  const l = n.replace(EDITION, ' ').replace(/^the /, '').replace(/\s+/g, ' ').trim();
  const s = loose.get(l); if (s?.size === 1) return { id: [...s][0], how: 'edition-stripped' }; if (s?.size > 1) return { ambiguous: [...s] };
  return null;
}

// ---- collect editions ---------------------------------------------------------------------------------------------
const rec = new Map(); // id -> { editions: [], leads: [], distributionLeads? }
const R = (id) => { if (!rec.has(id)) rec.set(id, { editions: [], leads: [] }); return rec.get(id); };
const unmatched = [], ambiguousRows = [], catalogs = [];

for (const p of PUBLISHERS) {
  const f = path.join(DIR, 'intake', 'catalogs', p.file);
  if (!fs.existsSync(f)) { catalogs.push({ publisher: p.name, file: null, rows: 0, note: 'not yet researched' }); continue; }
  const doc = JSON.parse(fs.readFileSync(f, 'utf8'));
  const rows = (doc.rows || []).filter((r) => !r.platform || /ps4|playstation 4/i.test(r.platform));
  let m = 0;
  const leadsOnly = [], skipped = [];
  for (const r of rows) {
    // A shop's partner product (another label's release it merely sells) is not that publisher's edition.
    const named = r.publisherStatedOnPage || r.publisherStated;
    if (r.sourceType === 'retailer' && (!named || !p.re.test(named))) { skipped.push(r.title); continue; }
    // A store acting only as seller/distributor of another label's release (e.g. VGP stocking Red Art discs) is skipped.
    if (p.sellerUnless && !p.sellerUnless.test(r.vgpRole || r.edition || '')) { skipped.push(r.title); continue; }
    // Distributor catalogues (Tesura) mix their own limited/collector editions with ordinary distribution of other
    // publishers' standard editions, so only an edition that is itself special counts; the rest are leads.
    if (p.distributor && !/limited|collector|special|signature|numbered|steelbook|chronicles|legacy|executive|deluxe/i.test(r.edition || '')) {
      const res = match(r.title); if (res?.id) R(res.id).distributionLeads = [...(R(res.id).distributionLeads || []), { publisher: p.name, title: r.title, edition: r.edition || null, source: r.productUrl || r.sourceUrl, note: 'standard edition in a distributor catalogue (platform from catalogue icon); verify' }];
      leadsOnly.push(r.title); continue;
    }
    const res = match(r.title);
    const tier = r.sourceType === 'wiki-list' ? 'reference-list' : r.sourceType === 'publisher' ? 'publisher-catalog' : 'reference-list';
    const ed = {
      publisher: p.name, publisherKey: p.key, distributor: r.distributor || null, publisherNamed: r.publisherNamed || null,
      title: r.title, edition: r.edition || null, number: r.lrgNumber || r.catalogNumber || null,
      numbered: r.numbered ?? null, region: r.region || null, printRun: r.printRun || null,
      identifiers: Object.fromEntries(Object.entries(r.identifiers || {}).filter(([, v]) => v)),
      date: r.releaseOrShipDate || null, status: r.status || 'unknown', english: r.english || 'unknown',
      psvrRequired: r.psvrRequired === true || undefined,
      // A boutique collector box whose own page names another publisher for the game (e.g. a Pix'n Love box around a
      // SEGA retail disc) is an explicit statement that a retail edition by that publisher exists.
      otherPhysicalNoted: r.otherPhysicalNoted || (r.publisherStated && !p.re.test(r.publisherStated) ? `publisher page names ${r.publisherStated} as the game's publisher (boutique box around that publisher's disc)` : null),
      publisherStated: r.publisherStated || undefined, printRunStatement: r.printRunStatement || undefined,
      tier, source: r.productUrl || r.sourceUrl, sourceFetched: r.sourceUrl, file: `limited-print/intake/catalogs/${p.file}`,
    };
    if (res?.id) { R(res.id).editions.push({ ...ed, match: res.how }); m++; }
    else if (res?.ambiguous) ambiguousRows.push({ ...ed, candidates: res.ambiguous.map((i) => ({ id: i, title: census.byId.get(i).title })) });
    else unmatched.push(ed);
  }
  catalogs.push({ publisher: p.name, file: `limited-print/intake/catalogs/${p.file}`, researchedAt: doc.researchedAt || null, rows: rows.length, matched: m, distributionLeads: leadsOnly.length, partnerProductsSkipped: skipped.length, blocked: (doc.blocked || []).length });
}

// Regional-layer evidence on a publisher's own domain.
const APPROVED_LABELS = new Set([449, 634, 1849, 2067, 1631]);
const av = JSON.parse(fs.readFileSync(path.join(REPO, 'regional/availability-v001.json'), 'utf8'));
const regionsById = new Map(av.identities.map((r) => [r.id, r]));
for (const r of av.identities) {
  if (r.josh !== 'INCLUDED') continue;
  for (const [Rg, v] of Object.entries(r.regions)) for (const e of v.evidence || []) {
    // English-campaign rows state a language for an edition already on record; they are not another edition.
    // Josh approved the new labels for five games (curator items 32-33, 2026-12-22).
    if (/research-results-english-/.test(e.file || '') && !APPROVED_LABELS.has(r.id)) continue;
    const p = e.url && PUBLISHERS.find((q) => !q.statedRunsOnly && q.domains.some((d) => e.url.includes(d)));
    if (p) R(r.id).editions.push({ publisher: p.name, publisherKey: p.key, title: e.product || r.title, region: Rg, status: 'unknown', english: 'unknown', tier: 'regional-evidence', source: e.url, file: e.file || 'regional/availability-v001.json', identifiers: e.identifiers || {} });
  }
}

// Dossier physical-release notes (curator research): leads naming a limited-print publisher, plus the note itself so
// a reviewer can see what else the note says about other physical releases.
const notes = loadDossierNotes(REPO, norm);
const noteFor = (x) => notes.get(norm(x.title)) || (census.aliasesById.get(x.id) || []).map((a) => notes.get(a)).find(Boolean);
for (const x of inc) {
  const d = noteFor(x); if (!d?.b) continue;
  const named = PUBLISHERS.filter((p) => !p.statedRunsOnly && p.re.test(d.b));
  if (named.length) R(x.id).leads.push({ tier: 'dossier-note', publishers: named.map((p) => p.name), note: d.b, file: d.file });
}

// Verified retail-alternative research (limited-print/verified-*.json): accepted findings only.
const verified = new Map();
for (const f of fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((n) => /^verified-.*\.json$/.test(n)).sort() : []) {
  for (const v of JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')).findings || []) if (v.decision === 'accepted' && v.kind === 'retail-alternative') {
    if (!verified.has(v.id)) verified.set(v.id, []); verified.get(v.id).push({ ...v, file: 'limited-print/' + f });
  }
}

// ---- classify -------------------------------------------------------------------------------------------------------
const STANDARD_RETAIL = /\bstandard (?:ps4 )?(?:physical|retail)|\bretail (?:release|edition|distribution|copies|disc)|\bwide(?:ly)? retail|\bmainstream retail/i;
const RETAIL_HINT = /\b(standard retail|retail release|retail edition|wide retail|also (?:released|available) (?:at|in) retail|published by (?!limited run)|from (?!limited run|strictly|red art|super rare|play-?asia|eastasiasoft|pixel ?heart|tesura)[A-Z][\w&.' -]+ (?:games|interactive|entertainment|digital|studios?|publishing|inc\.?)\b)/i;
const identities = [], distributionOnly = [];
for (const [id, r] of [...rec].sort((a, b) => a[0] - b[0])) {
  const x = census.byId.get(id);
  const pubs = [...new Set([...r.editions.map((e) => e.publisher), ...r.leads.flatMap((l) => l.publishers)])];
  if (!pubs.length) { distributionOnly.push({ id, title: x.title, leads: r.distributionLeads || [] }); continue; }
  const strong = r.editions.filter((e) => e.tier !== 'dossier-note');
  const note = noteFor(x)?.b || null;
  // A standard retail alternative is recorded only from an explicit statement: a catalog row's otherPhysicalNoted, or
  // a dossier note naming a non-boutique publisher for a physical release. Everything else stays unknown.
  const retail = [];
  // Catalog statements count only when they speak of a PS4 standard/retail edition (not another platform, not "no PS4 ...").
  for (const e of r.editions) if (e.otherPhysicalNoted) {
    const t = e.otherPhysicalNoted, ps4 = /\b(ps4|playstation 4)\b/i.test(t) && !/\bno ps4\b/i.test(t);
    if (/boutique box around/.test(t) || (ps4 && /\b(standard|retail|regular)\b/i.test(t)) || (/regular edition:\s*"?yes|lists a standard edition|standard \(se\) listing/i.test(t))) retail.push({ basis: 'catalog statement', text: t, source: e.source });
    else retail.push({ basis: 'catalog statement about another platform or edition; not a PS4 retail alternative', text: t, source: e.source, review: true });
  }
  // An unlimited-print standard edition is not scarce even when the publisher is a boutique label.
  for (const e of r.editions) if (/unlimited/i.test(String(e.printRun || '') + ' ' + String(e.printRunStatement || ''))) retail.push({ basis: `unlimited-print standard edition from ${e.publisher}`, text: e.title, source: e.source });
  // Dossier notes are curator prose, not proof (one calls a Red Art Games disc a "retail release"): they only ever
  // produce leads. A retail alternative needs a catalog statement or verified research (limited-print/verified-*.json).
  if (note && (STANDARD_RETAIL.test(note) || RETAIL_HINT.test(note) || !PUBLISHERS.some((p) => p.re.test(note)))) retail.push({ basis: STANDARD_RETAIL.test(note) ? 'dossier note claims a standard retail release; verify' : 'dossier note mentions a physical release without naming it limited-print; verify', text: note, review: true });
  for (const v of verified.get(id) || []) retail.push({ basis: 'verified research', text: v.text, source: v.url, publisher: v.publisher, file: v.file });
  const reg = regionsById.get(id)?.regions || {};
  const confirmed = Object.entries(reg).filter(([, v]) => v.status === 'confirmed').map(([k]) => k);
  // Regions the limited-print editions cover: the row's stated region, else the label's home market. A confirmed
  // physical release anywhere else is an alternative in another region (LRG title with a PAL release, Red Art title
  // with a US release, ...). North America counts as covered by US and vice versa.
  const covered = new Set();
  for (const e of r.editions) { const rg = String(e.region || '').toUpperCase(); const hm = byKey.get(e.publisherKey)?.home || []; for (const c of (/^(US|NA|EU|JP|ASIA)$/.test(rg) ? [rg] : hm)) covered.add(c); }
  for (const l of r.leads) for (const n of l.publishers) for (const c of PUBLISHERS.find((p) => p.name === n)?.home || []) covered.add(c);
  if (covered.has('US') || covered.has('NA')) { covered.add('US'); covered.add('NA'); covered.add('CA'); }
  const intl = confirmed.filter((k) => !covered.has(k) && !(k === 'CA' && covered.has('NA')));
  const cats = [];
  if (pubs.length) cats.push(retail.some((t) => !t.review) ? 'LIMITED_AND_RETAIL' : 'LIMITED_ONLY_VERIFIED');
  if (pubs.length > 1) cats.push('MULTIPLE_BOUTIQUE');
  if (intl.length) cats.push('INTERNATIONAL_ALTERNATIVE');
  identities.push({
    id, title: x.title, publishers: pubs, categories: cats,
    evidenceTier: strong.some((e) => e.tier === 'publisher-catalog') ? 'publisher-catalog' : strong.length ? strong[0].tier : 'dossier-note',
    numbered: r.editions.some((e) => e.numbered === true) ? true : r.editions.some((e) => e.numbered === false) ? false : null,
    editions: r.editions, leads: r.leads,
    retailAlternative: retail.some((t) => !t.review) ? retail.filter((t) => !t.review) : 'unknown',
    retailAlternativeLeads: [...retail.filter((t) => t.review), ...(r.distributionLeads || []).map((d) => ({ basis: d.note, text: `${d.publisher}: ${d.title} (${d.edition || 'edition not stated'})`, source: d.source, review: true }))],
    internationalAlternative: intl.length ? { regions: intl, basis: 'regional/availability-v001.json confirmed physical regions outside the markets the limited-print editions cover (stated region, else the label home market); price comparison not available' } : null,
    english: r.editions.some((e) => e.english === 'yes') ? 'yes' : 'unknown',
  });
}

const count = (c) => identities.filter((i) => i.categories.includes(c)).length;
const audit = {
  generated: new Date().toISOString().slice(0, 10), censusIncluded: inc.length,
  identities: identities.length,
  byTier: Object.fromEntries(['publisher-catalog', 'reference-list', 'regional-evidence', 'dossier-note'].map((t) => [t, identities.filter((i) => i.evidenceTier === t).length])),
  categories: Object.fromEntries(['LIMITED_ONLY_VERIFIED', 'LIMITED_AND_RETAIL', 'MULTIPLE_BOUTIQUE', 'INTERNATIONAL_ALTERNATIVE'].map((c) => [c, count(c)])),
  byPublisher: Object.fromEntries(PUBLISHERS.map((p) => [p.name, identities.filter((i) => i.publishers.includes(p.name)).length])),
  numbered: identities.filter((i) => i.numbered === true).length,
  catalogs, unmatchedCatalogRows: unmatched.length, ambiguousCatalogRows: ambiguousRows.length,
  rules: [
    'Publisher branding is not scarcity: a category says which publishers released a game physically, not how rare it is.',
    'LIMITED_ONLY_VERIFIED means no other physical PS4 release is on record yet; it is never treated as exclusivity.',
    'retailAlternative is recorded only from an explicit statement; otherwise it is "unknown".',
    'Unmatched catalog rows are not census changes: they are games the census may not track (PS4 title absent, or a different title form) and are listed for review.',
  ],
};
fs.mkdirSync(DIR, { recursive: true });
fs.writeFileSync(path.join(DIR, 'registry-v001.json'), JSON.stringify({ schema: 1, name: 'ShelfCheck limited-print registry', status: 'review', generated: audit.generated, publishers: PUBLISHERS.map(({ re, ...p }) => p), identities }, null, 1) + '\n');
fs.writeFileSync(path.join(DIR, 'audit-v001.json'), JSON.stringify({ ...audit, distributionOnlyIdentities: distributionOnly.length, unmatched, ambiguous: ambiguousRows, distributionOnly }, null, 1) + '\n');
// Compact app layer: id -> [categoryBits, publisherKeys, numbered(1/0/-1), tierRank]
const BIT = { LIMITED_ONLY_VERIFIED: 1, LIMITED_AND_RETAIL: 2, MULTIPLE_BOUTIQUE: 4, INTERNATIONAL_ALTERNATIVE: 8 };
const TIER = { 'publisher-catalog': 3, 'reference-list': 2, 'regional-evidence': 2, 'dossier-note': 1 };
const compact = Object.fromEntries(identities.map((i) => [i.id, [i.categories.reduce((s, c) => s | BIT[c], 0), i.publishers.map((n) => PUBLISHERS.find((p) => p.name === n).key).join(','), i.numbered === true ? 1 : i.numbered === false ? 0 : -1, TIER[i.evidenceTier]]]));
fs.writeFileSync(path.join(REPO, 'limited-print-data-v001.js'), `// Generated by tools/limited-print-build.mjs. Operation Limited Print registry (read by discovery-v001.js and the Collection Stats breakdown).\n// id -> [category bits (1 limited-only-known, 2 limited+retail, 4 multiple boutique, 8 international alternative), publisher keys, numbered (1/0/-1), evidence tier (3 publisher catalog, 2 reference/regional, 1 dossier note)]\nwindow.SHELFCHECK_LIMITED_PRINT={generated:${JSON.stringify(audit.generated)},publishers:${JSON.stringify(Object.fromEntries(PUBLISHERS.map((p) => [p.key, p.name])))},ids:${JSON.stringify(compact)}};\n`);
console.log(JSON.stringify(audit, null, 1));
