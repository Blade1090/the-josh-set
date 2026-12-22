// Regression check: every owner-approved Operation Perfect Shelf cover (issue #147) is still what the app displays.
//   node tools/perfect-shelf-approved-display-test.mjs            offline (repository files only)
//   node tools/perfect-shelf-approved-display-test.mjs --fetch    also re-downloads remote approved URLs
// For each cover pinned in audit-out/perfect-shelf/quality-003/approved-display-baseline.json (the 616 covers of
// release 9ea4473; later approvals may supersede an entry only through the layer's `supersedes` record):
//   1. the identity is still INCLUDED and its title is unique in the census;
//   2. cover-perfect-shelf.js still carries it (same sha256, or a recorded owner supersession);
//   3. the app's coverFor(), emulated in browser load order, returns exactly the approved URL;
//   4. the runtime quality gate (cover-quality-v001.js) does not hide or downgrade it: its title is not in
//      cover-manual-qa.json confirmed_bad / eligibility / fallback, nor in cover-runtime-qa.json review / watch / fallback;
//   5. the image bytes still have the approved sha256 (local files always; remote URLs with --fetch).
// It also checks the pinned `originals` (owner-approved original covers outside the layer): still INCLUDED, the
// ledger still holds that APPROVE, coverFor() returns the approved URL, and no label hides it (a FALLBACK label keeps
// art visible and is allowed). An original the owner later replaced through the layer is reported, not failed, when the
// layer records the decision (META entry for the identity).
import fs from 'node:fs';
import crypto from 'node:crypto';
import vm from 'node:vm';
import { loadRuntimeCensus, norm } from './lib/runtime-census.mjs';
import { runtimeCoverResolver } from './lib/perfect-shelf.mjs';

const FETCH = process.argv.includes('--fetch');
const pinned = JSON.parse(fs.readFileSync('audit-out/perfect-shelf/quality-003/approved-display-baseline.json', 'utf8'));
const ctx = { window: {}, console }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync('cover-perfect-shelf.js', 'utf8'), ctx);
const layer = ctx.window.SHELFCHECK_PERFECT_SHELF_COVERS || {}, meta = ctx.window.SHELFCHECK_PERFECT_SHELF_META || {};
const manual = JSON.parse(fs.readFileSync('audit-out/cover-manual-qa.json', 'utf8'));
const runtime = JSON.parse(fs.readFileSync('audit-out/cover-runtime-qa.json', 'utf8'));
const hiding = new Map();
const mark = (list, why) => (list || []).forEach((x) => hiding.set(norm(x.title), `${why}${x.reason ? ` (${x.reason})` : ''}`));
mark(manual.fallback, 'cover-manual-qa.json fallback'); mark(runtime.fallback, 'cover-runtime-qa.json fallback');
mark(runtime.watch, 'cover-runtime-qa.json watch'); mark(runtime.review, 'cover-runtime-qa.json review');
mark(manual.eligibility, 'cover-manual-qa.json eligibility'); mark(manual.confirmed_bad, 'cover-manual-qa.json confirmed_bad');
const census = await loadRuntimeCensus();
const byId = new Map(census.items.map((x) => [x.id, x]));
// Same rule as tools/perfect-shelf-promote.mjs: the title-keyed layer needs a title unique among INCLUDED identities.
// An EXCLUDED identity with the same title (e.g. 1269 beside 1268 The Legend of Heroes: Trails of Cold Steel IV) then
// shows the same approved front, which never changes what an INCLUDED identity displays.
const titleCount = new Map(); for (const x of census.items.filter((y) => y.set === 'INCLUDED')) titleCount.set(norm(x.title), (titleCount.get(norm(x.title)) || 0) + 1);
// The app also loads the GameEye retail layer (production pins it; same source as tools/cover-source-audit.mjs).
let gameye = {};
{
  const g = { window: {} };
  if (fs.existsSync('cover-gameye-retail.js')) vm.runInNewContext(fs.readFileSync('cover-gameye-retail.js', 'utf8'), g);
  else {
    const u = fs.readFileSync('tools/cover-source-audit.mjs', 'utf8').match(/https:\/\/raw\.githubusercontent\.com[^']+cover-gameye-retail\.js/)[0];
    const r = await fetch(u); if (!r.ok) throw new Error(`GameEye retail layer HTTP ${r.status}`);
    vm.runInNewContext(await r.text(), g);
  }
  gameye = g.window.SHELFCHECK_GAMEYE_RETAIL || {};
}
const coverFor = runtimeCoverResolver(process.cwd(), gameye);
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

// A curator duplicate merge (cleanupReason DUPLICATE_IDENTITY naming an INCLUDED keeper) retires an identity on
// purpose. If the owner moved its approval onto the keeper (its layer entry names the keeper in displayAs),
// every check below runs against the keeper instead. Otherwise the approved cover is reported as retired, not failed,
// as long as the layer still records the approval unchanged. Any other loss of INCLUDED status still fails.
const keeperOf = (x) => {
  const k = /^DUPLICATE_IDENTITY — same playable game as canonical identity (\d+)/.exec(x?.cleanupReason || '');
  const y = k && byId.get(Number(k[1]));
  return y && y.set === 'INCLUDED' ? y : null;
};
const problems = [], retired = [], moved = []; let displayed = 0, fetched = 0;
for (const p of pinned.covers) {
  let x = byId.get(p.id), m = meta[p.id];
  const bad = (why) => problems.push(`${p.id} ${p.title}: ${why}`);
  const keeper = x?.set === 'EXCLUDED' ? keeperOf(x) : null;
  if (keeper && m?.displayAs?.id === keeper.id && m.sha256 === p.sha256) { moved.push(`${p.id}->${keeper.id}`); x = keeper; }
  else if (keeper && m?.sha256 === p.sha256) { retired.push(`${p.id}->${keeper.id}`); continue; }
  if (!x || x.set !== 'INCLUDED') { bad(`no longer INCLUDED (${x?.set || 'missing'})`); continue; }
  if (titleCount.get(norm(x.title)) !== 1) { bad('title is not unique in the census'); continue; }
  if (!m) { bad('missing from cover-perfect-shelf.js'); continue; }
  let want = p;
  if (m.sha256 !== p.sha256) {
    // A later owner approval of the same identity may replace the pinned image, but only with a recorded supersession.
    const chain = []; for (let s = m.supersedes; s; s = s.supersedes) chain.push(s.sha256);
    if (!chain.includes(p.sha256)) { bad(`layer sha256 ${m.sha256.slice(0, 12)} differs from the approved ${p.sha256.slice(0, 12)} with no supersedes record`); continue; }
    want = m;
  }
  if (layer[norm(x.title)] !== want.url) { bad(`layer title map gives ${layer[norm(x.title)]} instead of ${want.url}`); continue; }
  const shown = coverFor(x);
  if (shown !== want.url) { bad(`app coverFor() returns ${shown} instead of ${want.url}`); continue; }
  if (hiding.has(norm(x.title))) { bad(`runtime gate overrides the approval: ${hiding.get(norm(x.title))}`); continue; }
  if (!/^https?:/.test(want.url)) {
    if (!fs.existsSync(want.url)) { bad(`file ${want.url} is missing`); continue; }
    if (sha(fs.readFileSync(want.url)) !== want.sha256) { bad(`file ${want.url} no longer has the approved bytes`); continue; }
  } else if (FETCH) {
    try {
      const r = await fetch(want.url, { headers: { 'User-Agent': 'ShelfCheck-ArtAudit/1.8' } });
      if (!r.ok) { bad(`HTTP ${r.status} for ${want.url}`); continue; }
      if (sha(Buffer.from(await r.arrayBuffer())) !== want.sha256) { bad(`${want.url} now serves different bytes`); continue; }
      fetched++;
    } catch (e) { bad(`fetch failed for ${want.url}: ${e.message}`); continue; }
  }
  displayed++;
}

// ---- owner-approved originals
const ledger = JSON.parse(fs.readFileSync('audit-out/cover-approval-ledger.json', 'utf8')).entries;
const visibleLabel = new Set(); for (const l of [manual.fallback, runtime.fallback]) for (const x of l || []) visibleLabel.add(norm(x.title));
const originals = pinned.originals || []; let origShown = 0, origLabelled = 0; const origReplaced = [], origRetired = [];
for (const p of originals) {
  const x = byId.get(p.id);
  const bad = (why) => problems.push(`original ${p.id} ${p.title}: ${why}`);
  // Retired by a curator duplicate merge: the ledger must still hold the approval, and the keeper must show a cover.
  const keeper = x?.set === 'EXCLUDED' ? keeperOf(x) : null;
  if (keeper && ledger.some((e) => e.id === p.id && e.decision === 'APPROVE' && e.sha256 === p.sha256) && coverFor(keeper)) { origRetired.push(`${p.id}->${keeper.id}`); continue; }
  if (!x || x.set !== 'INCLUDED') { bad(`no longer INCLUDED (${x?.set || 'missing'})`); continue; }
  if (meta[p.id]) { origReplaced.push(p.id); continue; }   // a later owner approval moved it into the layer
  if (!ledger.some((e) => e.id === p.id && e.decision === 'APPROVE' && e.sha256 === p.sha256)) { bad('the ledger no longer holds this APPROVE'); continue; }
  const shown = coverFor(x);
  if (shown !== p.url) { bad(`app coverFor() returns ${shown} instead of ${p.url}`); continue; }
  const k = norm(x.title);
  if (hiding.has(k) && !visibleLabel.has(k)) { bad(`runtime gate hides the approved original: ${hiding.get(k)}`); continue; }
  if (visibleLabel.has(k)) origLabelled++;
  if (FETCH) {
    try {
      const r = await fetch(p.url, { headers: { 'User-Agent': 'ShelfCheck-ArtAudit/1.8' } });
      if (!r.ok) { bad(`HTTP ${r.status} for ${p.url}`); continue; }
      if (sha(Buffer.from(await r.arrayBuffer())) !== p.sha256) { bad(`${p.url} now serves different bytes`); continue; }
    } catch (e) { bad(`fetch failed for ${p.url}: ${e.message}`); continue; }
  }
  origShown++;
}

for (const msg of problems) console.error('FAIL', msg);
console.log(`approved covers pinned ${pinned.covers.length}, displayed as approved ${displayed}${FETCH ? `, remote bytes re-verified ${fetched}` : ''} (moved onto a merge keeper ${moved.length}${moved.length ? ` [${moved.join(', ')}]` : ''}), retired by a duplicate merge ${retired.length}${retired.length ? ` [${retired.join(', ')}]` : ''}`);
console.log(`approved originals pinned ${originals.length}, displayed ${origShown} (${origLabelled} with a visible FALLBACK label), replaced through the layer ${origReplaced.length}${origReplaced.length ? ` [${origReplaced.join(', ')}]` : ''}, retired by a duplicate merge ${origRetired.length}${origRetired.length ? ` [${origRetired.join(', ')}]` : ''}`);
if (problems.length || displayed + retired.length !== pinned.covers.length || origShown + origReplaced.length + origRetired.length !== originals.length) { console.error(`APPROVED_DISPLAY_REGRESSION (${problems.length} problems)`); process.exit(1); }
console.log(`APPROVED_DISPLAY_OK ${displayed}/${pinned.covers.length} originals ${origShown}/${originals.length}`);
