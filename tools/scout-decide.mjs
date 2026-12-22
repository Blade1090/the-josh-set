#!/usr/bin/env node
// Consolidates Data Scout verification batches into accepted / held / rejected decisions with live-checked evidence.
// Inputs: scout/verify-results-{1..3}.json (independent verifiers) + scout/verify-quotes-{1..3}.json (live quote re-fetch)
// + the original Scout CSV. Curator overrides below are this reviewer's, each with its reason. Writes scout/decisions-038-062.json.
import fs from 'node:fs';
const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const host = (u) => { try { return new URL(u).host.replace(/^www\./, ''); } catch { return '?'; } };
// English counts only from a page about the physical edition (retailer/publisher/distributor/disc dump/disc test).
const NOT_EDITION = /(^|\.)(store\.playstation\.com|esrb\.org|gematsu\.com|allegrolokalnie\.pl|gamespress\.com|ogdb\.eu|ebay\.[a-z.]+|redump\.info|(www\.)?doesitplay\.org|steampowered\.com)$/;
const HOLD = {
  'Outbreak': 'Disc confirmed (UPC 819976026279), but that all five games are on it comes only from search-result text; the LRG page was rate-limited.',
  'Outbreak: Epidemic': 'Same five-game disc as Outbreak; contents not read from a live page.',
  'Outbreak: Lost Hope': 'Same five-game disc as Outbreak; contents not read from a live page.',
  'Outbreak: The Nightmare Chronicles': 'Same five-game disc as Outbreak; contents not read from a live page.',
  'Outbreak: The New Nightmare': 'Same five-game disc as Outbreak; contents not read from a live page.',
  'The Wanderer: Frankenstein’s Creature': 'Physical evidence quote no longer on the live page at re-check.',
  'Mountain Rescue Simulator': 'Thin: two PAL sales without an EAN; the EAN match comes from unread search results.',
  'Strike Force 2: Terrorist Hunt': 'Physical confirmed; budget Funbox release, so curator to decide whether the shovelware rule applies.',
};
const ENGLISH_ONLY_HOLD = new Set(['Wing of Darkness']);
const PACKAGE = {
  'Leisure Suit Larry: Wet Dreams Don\'t Dry': 'Standalone PAL disc (Koch Media, EAN 4020628740894). Do NOT link to the Wet Dreams Saga package (3166) until its disc contents are confirmed.',
  'Fairy Tail 2': 'North American disc (UPC 040198003520); the Scout EU EAN 5060327537486 was not confirmed.',
  'River City: Rival Showdown': 'Asia English release PLAS-11454A; English on the Scout JP PLJM-17281 is not confirmed.',
  'TheNightfall': 'Standalone German disc (Redump 137159, CUSA-15215) is also available as a package.',
};
const FLAGS = {
  'The Smurfs: Village Party': 'Licensed party game; accepted on its adventure mode. Confirm not shovelware.',
  'Train Sim World 4': 'Numbered sequel; TSW, TSW 2020, 2 and 3 are already INCLUDED.',
  'The Jackbox Party Pack 7': 'Needs phone controllers online to play.',
  'Steredenn: Binary Stars': 'Strictly Limited #8; print run unverified.',
  'Farmers vs. Zombies': 'Retail title of Farm for your Life (alias); neither name is in the census.',
  'FINAL FANTASY TACTICS - The Ivalice Chronicles': 'English source page barcode field differs from the JP Deluxe JAN; confirm from the back of the box.',
  'Transport Giant': 'Also on UIG "Giants" bundle with Industry Giant II (620, INCLUDED).',
  'The Escapists: The Walking Dead': 'The Escapists (2233) is EXCLUDED in the census; this is a separate game.',
};
const decisions = [];
for (const b of [1, 2, 3]) {
  const q = new Map(J(`scout/verify-quotes-${b}.json`).rows.map((x) => [x.id, x]));
  for (const r of J(`scout/verify-results-${b}.json`).rows) {
    const checks = q.get(r.scoutId)?.checks || [];
    const live = (s) => checks.some((k) => k.url === s.url && k.quote === s.quote && k.verified);
    const phys = (r.physical?.sources || []).filter(live);
    const engLive = (r.english?.sources || []).filter(live).filter((s) => !NOT_EDITION.test(host(s.url)));
    const english = r.english?.value === 'yes' && engLive.length ? 'yes' : r.english?.value === 'no' && engLive.length ? 'no' : 'unknown';
    let decision = r.decision, reason = r.reason;
    if (decision === 'accept' && !phys.length) { decision = 'hold'; reason = 'No physical-evidence quote was on its live page at re-check.'; }
    if (decision === 'accept' && HOLD[r.title]) { decision = 'hold'; reason = HOLD[r.title]; }
    // English never decides membership: a verified physical disc held only over English is an accept with English unknown.
    if (decision === 'hold' && ENGLISH_ONLY_HOLD.has(r.title) && phys.length) { decision = 'accept'; reason = `Physical disc verified; held by the verifier only over English, which stays unknown. ${r.reason}`; }
    decisions.push({ scoutId: r.scoutId, title: r.title, batch: b, decision, reason, verifierDecision: r.decision,
      physical: { identifiers: r.physical?.identifiers || '', live: phys }, onDisc: r.onDisc, psvr: r.psvr,
      english, englishEdition: english === 'yes' ? r.english?.edition || '' : '', englishEvidence: english === 'yes' ? engLive : [],
      englishVerifierClaim: r.english?.value, package: PACKAGE[r.title] || null, flag: FLAGS[r.title] || null, concerns: r.concerns || '' });
  }
}
const count = (k) => decisions.reduce((a, d) => ((a[d[k]] = (a[d[k]] || 0) + 1), a), {});
fs.writeFileSync('scout/decisions-038-062.json', JSON.stringify({ generated: new Date().toISOString(), census: 'main 3932315 (shelfcheck-v252), INCLUDED 2903',
  rules: { english: 'yes only from a live page about the physical edition; PS Store, ESRB, news, marketplace, press-release and database pages do not count', accept: 'at least one live physical-evidence quote, game on the disc, no exclusion' },
  counts: { decision: count('decision'), english: count('english') }, decisions }, null, 1));
console.log(JSON.stringify({ decision: count('decision'), english: count('english'), rows: decisions.length }));
