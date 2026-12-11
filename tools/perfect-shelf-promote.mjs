// Operation Perfect Shelf (#147): promote owner-ACCEPTED recovery candidates into the app.
//
//   node tools/perfect-shelf-promote.mjs 001 [--dry-run]
//
// Inputs (written by tools/perfect-shelf-recovery-accept.mjs from the owner's gallery exports):
//   audit-out/perfect-shelf/recovery/tweak-<n>-owner-decisions.json    ACCEPTed crops of current art
//   audit-out/perfect-shelf/recovery/replace-<n>-owner-decisions.json  ACCEPTed replacement sources
// Outputs:
//   cover-perfect-shelf.js   owner-approved runtime layer, loaded LAST by maint-menu-v001.js so it wins
//                            over every other cover source (title-keyed, like the other recovery layers)
//   covers/ps4/<id>.jpg      accepted tweak crops (the cropped file only; originals are never stored)
//   covers/ps4/SOURCES.json  provenance for each stored crop (source URL, source sha256, crop box)
//
// Every ACCEPT is re-verified before it is written: the identity is INCLUDED and its title is unique
// among INCLUDED identities (the layer is title-keyed); the image is fetched (or read, for a crop) and
// must have exactly the sha256 the owner reviewed; a crop's bytes must equal the reviewed preview; a
// candidate matched through a physical package must still belong to that package in the runtime census.
// DEFER and NONE_SUITABLE decisions are left where they are: the ledger keeps the original review.
// Any failure aborts without writing anything.
import fs from 'node:fs';
import path from 'node:path';
import { loadRuntimeCensus } from './lib/runtime-census.mjs';
import { fetchFingerprint, sha256 } from './lib/perfect-shelf.mjs';

const BATCH = process.argv[2] || '001';
const DRY = process.argv.includes('--dry-run');
const REC = 'audit-out/perfect-shelf/recovery';
const LAYER = 'cover-perfect-shelf.js';
const SOURCES = 'covers/ps4/SOURCES.json';
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const list = (f) => { const e = read(f).entries; return Array.isArray(e) ? e : Object.values(e); };

const census = await loadRuntimeCensus();
const titleCount = new Map();
for (const x of census.included) titleCount.set(census.norm(x.title), (titleCount.get(census.norm(x.title)) || 0) + 1);
const packages = [...census.ctx.productMap.values()];

const problems = [], promoted = [];
const tweakCands = new Map(read(`${REC}/tweak-${BATCH}-candidates.json`).units.map((u) => [u.id, u]));
const replCands = new Map(read(`${REC}/replace-${BATCH}-candidates.json`).units.map((u) => [u.id, u]));
const accepted = [
  ...list(`${REC}/tweak-${BATCH}-owner-decisions.json`).filter((d) => d.decision === 'ACCEPT').map((d) => ({ ...d, batch: `tweak-${BATCH}` })),
  ...list(`${REC}/replace-${BATCH}-owner-decisions.json`).filter((d) => d.decision === 'ACCEPT').map((d) => ({ ...d, batch: `replace-${BATCH}` })),
];
const seen = new Set();
for (const d of accepted) {
  const fail = (why) => problems.push({ id: d.id, title: d.title, why });
  if (seen.has(d.id)) { fail('accepted twice'); continue; }
  seen.add(d.id);
  const x = census.byId.get(d.id);
  if (!x || x.set !== 'INCLUDED') { fail('not an INCLUDED census identity'); continue; }
  const key = census.norm(x.title);
  if (titleCount.get(key) !== 1) { fail(`title "${x.title}" is not unique among INCLUDED identities`); continue; }
  const isTweak = d.batch.startsWith('tweak');
  const unit = (isTweak ? tweakCands : replCands).get(d.id);
  const cand = unit?.candidates.find((c) => c.sha256 === d.sha256);
  if (!cand) { fail('accepted image is not a candidate in the batch file'); continue; }
  let url, bytes = null;
  if (isTweak) {
    if (!fs.existsSync(d.imageUrl)) { fail(`crop preview ${d.imageUrl} missing: run python tools/perfect-shelf-tweak.py ${BATCH}`); continue; }
    bytes = fs.readFileSync(d.imageUrl);
    if (sha256(bytes) !== d.sha256) { fail('crop preview no longer matches the reviewed bytes'); continue; }
    url = `covers/ps4/${d.id}.jpg`;
  } else {
    url = d.imageUrl;
    const fp = await fetchFingerprint(url);
    if (fp.error) { fail(`fetch failed: ${fp.error}`); continue; }
    if (fp.sha256 !== d.sha256) { fail('image URL now serves different bytes than were reviewed'); continue; }
  }
  if (cand.match === 'exact_via_package') {
    const pk = packages.find((p) => p.title === cand.package && (p.ids || []).includes(d.id));
    if (!pk) { fail(`package "${cand.package}" no longer contains this identity in the runtime census`); continue; }
  }
  promoted.push({ id: d.id, title: x.title, key, url, bytes, d, cand, batch: d.batch });
}

// Same artwork for several identities is expected only for a shared physical package.
const bySha = new Map();
for (const p of promoted) { if (!bySha.has(p.d.sha256)) bySha.set(p.d.sha256, []); bySha.get(p.d.sha256).push(p); }
const shared = [];
for (const [sha, ps] of bySha) {
  if (ps.length < 2) continue;
  const pk = packages.find((k) => ps.every((p) => (k.ids || []).includes(p.id)));
  if (!pk) for (const p of ps) problems.push({ id: p.id, title: p.title, why: `shares image ${sha.slice(0, 12)} with ${ps.filter((q) => q !== p).map((q) => q.id).join(',')} but no physical package contains them all` });
  else shared.push({ sha256: sha, package: pk.title, ids: ps.map((p) => p.id) });
}

const summary = { batch: BATCH, accepted: accepted.length, promoted: promoted.length, tweakCrops: promoted.filter((p) => p.bytes).length,
  replacementSources: promoted.filter((p) => !p.bytes).length, sharedPackageArt: shared, problems, dryRun: DRY };
if (problems.length) { console.log(JSON.stringify(summary, null, 2)); console.error('nothing written'); process.exit(1); }

const covers = {}, meta = {};
for (const p of promoted.sort((a, b) => a.id - b.id)) {
  covers[p.key] = p.url;
  meta[p.id] = { title: p.title, url: p.url, sha256: p.d.sha256, batch: p.batch, decidedAt: p.d.decidedAt, decidedBy: p.d.decidedBy || 'owner',
    export: p.d.export, source: p.d.source, sourcePage: p.d.sourcePage || null,
    ...(p.bytes ? { derivedFrom: { url: p.d.recipe.sourceUrl, sha256: p.d.recipe.sourceSha256, box: p.d.recipe.box } } : {}) };
}
const layer = `// Generated by tools/perfect-shelf-promote.mjs. Operation Perfect Shelf (#147) owner-approved covers.
// Every image here was ACCEPTed by the owner in tools/cover-candidate-gallery.html and re-verified by sha256.
// Loaded last by maint-menu-v001.js, so it overrides every other cover source for these titles.
window.SHELFCHECK_PERFECT_SHELF_COVERS=${JSON.stringify(covers)};
window.SHELFCHECK_PERFECT_SHELF_META=${JSON.stringify(meta)};
if(typeof document!=='undefined'){(()=>{let n=0;const apply=()=>{n++;window.SHELFCHECK_TITLE_COVERS={...(window.SHELFCHECK_TITLE_COVERS||{}),...(window.SHELFCHECK_PERFECT_SHELF_COVERS||{})};if(window.SHELFCHECK_COVER_ART?.repaint)window.SHELFCHECK_COVER_ART.repaint();else if(n<80)setTimeout(apply,100)};if(document.readyState==='complete')apply();else window.addEventListener('load',apply,{once:true})})()}
`;
if (!DRY) {
  const src = read(SOURCES);
  for (const p of promoted.filter((q) => q.bytes)) {
    const dest = path.join('covers/ps4', `${p.id}.jpg`);
    if (fs.existsSync(dest) && sha256(fs.readFileSync(dest)) !== p.d.sha256 && !src.covers[p.id]?.perfectShelf) {
      console.error(`refusing to overwrite unrelated ${dest}`); process.exit(1);
    }
    fs.writeFileSync(dest, p.bytes);
    const a = p.cand.attribution || {};
    src.covers[p.id] = { title: p.title, original: p.d.recipe.sourceUrl, originalSha256: p.d.recipe.sourceSha256, cropBox: p.d.recipe.box,
      steps: p.d.recipe.steps, encode: p.d.recipe.encode, sha256: p.d.sha256, sourceHost: a.sourceHost || null, sourceLayer: a.sourceLayer || null,
      perfectShelf: `${p.batch} ACCEPT by owner ${p.d.decidedAt} (${p.d.export})`,
      verified: 'crop of the identity\'s previous cover: pixels unchanged, not resized; whole PS4 banner kept; attribution embedded as JPEG comment' };
  }
  fs.writeFileSync(SOURCES, JSON.stringify(src, null, 1) + '\n');
  fs.writeFileSync(LAYER, layer);
  // Ledger input: once the baseline shows these images as displayed, tools/cover-approval-ledger.mjs apply
  // records each ACCEPT as an APPROVE of the exact promoted bytes (the earlier REPLACE moves to history).
  fs.writeFileSync(`audit-out/perfect-shelf/decisions/promote-${BATCH}-ledger-approvals.json`, JSON.stringify({
    about: `APPROVE entries derived from owner ACCEPTs in recovery batch ${BATCH}; apply after promotion and rebaseline.`,
    decisions: promoted.map((p) => ({ decision: 'APPROVE', ids: [p.id], url: p.url, sha256: p.d.sha256, decidedBy: p.d.decidedBy || 'owner', decidedAt: p.d.decidedAt,
      note: p.bytes ? 'Perfect Shelf tweak crop accepted' : 'Perfect Shelf replacement accepted',
      evidence: `${p.batch} owner ACCEPT (${p.d.export}); promoted by tools/perfect-shelf-promote.mjs` })),
  }, null, 1) + '\n');
}
console.log(JSON.stringify(summary, null, 2));
