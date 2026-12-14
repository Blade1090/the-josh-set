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
const titleCount = new Map(); for (const x of census.items) titleCount.set(norm(x.title), (titleCount.get(norm(x.title)) || 0) + 1);
const coverFor = runtimeCoverResolver();
const sha = (b) => crypto.createHash('sha256').update(b).digest('hex');

const problems = []; let displayed = 0, fetched = 0;
for (const p of pinned.covers) {
  const x = byId.get(p.id), m = meta[p.id];
  const bad = (why) => problems.push(`${p.id} ${p.title}: ${why}`);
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
for (const msg of problems) console.error('FAIL', msg);
console.log(`approved covers pinned ${pinned.covers.length}, displayed as approved ${displayed}${FETCH ? `, remote bytes re-verified ${fetched}` : ''}`);
if (problems.length || displayed !== pinned.covers.length) { console.error(`APPROVED_DISPLAY_REGRESSION (${problems.length} problems)`); process.exit(1); }
console.log(`APPROVED_DISPLAY_OK ${displayed}/${pinned.covers.length}`);
