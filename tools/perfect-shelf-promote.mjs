// Operation Perfect Shelf (#147): promote owner-ACCEPTed recovery candidates into the app.
//
//   node tools/perfect-shelf-promote.mjs <batch number, e.g. 001> [--dry-run]
//   node tools/perfect-shelf-promote.mjs 021,025,030 [--dry-run]   several batches reviewed against the same cover
//                            inputs, promoted together in one verified step (one live coverInputsHash for all)
//
// Inputs (written by tools/perfect-shelf-recovery-accept.mjs from the owner's gallery exports), for each
// batch kind that has them: audit-out/perfect-shelf/recovery/{tweak,replace,rectify}-<n>-candidates.json
// and ...-owner-decisions.json.
// Outputs:
//   cover-perfect-shelf.js   owner-approved runtime layer, loaded LAST by maint-menu-v001.js so it wins
//                            over every other cover source (title-keyed, like the other recovery layers).
//                            CUMULATIVE: every approval already in the layer is carried forward; a new
//                            ACCEPT for the same identity replaces only that identity's entry.
//   covers/ps4/<id>.jpg      accepted crops / corrected versions (the derived file only; originals are
//                            never stored), with provenance in covers/ps4/SOURCES.json
//   audit-out/perfect-shelf/decisions/promote-<batches>-ledger-approvals.json   input for the approval ledger
//
// Verification happens before anything is written; any problem aborts with nothing written:
//   - baseline: every ACCEPT to promote was verified by tools/perfect-shelf-recovery-accept.mjs against the
//     repository's live cover inputs (its recorded coverInputsHash equals the live hash); ACCEPTs already in
//     the layer with the same sha256 are already promoted and are carried forward, not re-promoted;
//   - each new ACCEPT: INCLUDED identity, title unique among INCLUDED identities (the layer is
//     title-keyed), image re-fetched (or, for a derived file, read) with exactly the reviewed sha256,
//     package matches still in that physical package in the runtime census;
//   - each carried-forward approval: still an INCLUDED identity with a unique title (or retired by a curator
//     duplicate merge: EXCLUDED as DUPLICATE_IDENTITY naming an INCLUDED keeper, carried unchanged, displayed on the
//     keeper only if the owner set meta.displayAs); a stored file still
//     has its approved bytes (remote images are re-checked by the visual audit, not here);
//   - shared artwork only within one physical package; no unrelated covers/ps4 file is overwritten. When
//     covers/ps4/<id>.jpg is a curated original that the accepted correction was derived from (its sha256 is the
//     recipe's sourceSha256), the correction is stored beside it as covers/ps4/<id>-perfect-shelf.jpg and the
//     original is kept byte-for-byte (SOURCES.json records the file).
// DEFER and NONE_SUITABLE decisions are never promoted; the ledger keeps the original reviews.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { loadRuntimeCensus } from './lib/runtime-census.mjs';
import { coverInputsHash, fetchFingerprint, sha256 } from './lib/perfect-shelf.mjs';

const pick = (o, keys) => Object.fromEntries(keys.filter((k) => o?.[k] !== undefined).map((k) => [k, o[k]]));
const BATCH = process.argv[2];
const DRY = process.argv.includes('--dry-run');
if (!/^\d+(?:-\d+)?(?:,\d+(?:-\d+)?)*$/.test(BATCH || '')) { console.error('usage: node tools/perfect-shelf-promote.mjs <batch number> [--dry-run]'); process.exit(2); }
const REC = 'audit-out/perfect-shelf/recovery';
const LAYER = 'cover-perfect-shelf.js';
const SOURCES = 'covers/ps4/SOURCES.json';
const srcCovers = fs.existsSync(SOURCES) ? (JSON.parse(fs.readFileSync(SOURCES, 'utf8')).covers || {}) : {};
// Where an accepted derived image is stored: covers/ps4/<id>.jpg, unless that path already holds another curated
// image (the original the correction derives from, or an unrelated earlier cover): that file is never overwritten,
// and the correction goes to covers/ps4/<id>-perfect-shelf.jpg.
const storePath = (id, d) => {
  if (srcCovers[id]?.perfectShelf && srcCovers[id].file) return srcCovers[id].file;
  const base = `covers/ps4/${id}.jpg`;
  if (!fs.existsSync(base) || srcCovers[id]?.perfectShelf) return base;
  const have = sha256(fs.readFileSync(base));
  return have !== d.sha256 ? `covers/ps4/${id}-perfect-shelf.jpg` : base;
};
const KINDS = ['tweak', 'replace', 'rectify'];
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const list = (f) => { const e = read(f).entries; return Array.isArray(e) ? e : Object.values(e); };
const isLocal = (u) => !/^https?:\/\//.test(u);

const problems = [];
const fail = (d, why) => problems.push({ id: d.id, title: d.title, why });

// ---- baseline ---------------------------------------------------------------------------------------
const liveHash = coverInputsHash();
const batches = BATCH.split(',').flatMap((n) => KINDS.map((k) => `${k}-${n}`)).filter((b) => fs.existsSync(`${REC}/${b}-owner-decisions.json`));
if (!batches.length) { console.error(`no owner decisions for batch ${BATCH}`); process.exit(2); }
const cands = new Map();
for (const b of batches) cands.set(b, new Map(read(`${REC}/${b}-candidates.json`).units.map((u) => [u.id, u])));

const census = await loadRuntimeCensus();
const titleCount = new Map();
for (const x of census.included) titleCount.set(census.norm(x.title), (titleCount.get(census.norm(x.title)) || 0) + 1);
const packages = [...census.ctx.productMap.values()];
const identity = (d) => {
  const x = census.byId.get(d.id);
  if (!x || x.set !== 'INCLUDED') { fail(d, 'not an INCLUDED census identity'); return null; }
  const key = census.norm(x.title);
  if (titleCount.get(key) !== 1) { fail(d, `title "${x.title}" is not unique among INCLUDED identities`); return null; }
  return { title: x.title, key };
};

// ---- new ACCEPTs ------------------------------------------------------------------------------------
let prior = {};
if (fs.existsSync(LAYER)) {
  const w = {}; vm.runInNewContext(fs.readFileSync(LAYER, 'utf8'), { window: w });
  prior = JSON.parse(JSON.stringify(w.SHELFCHECK_PERFECT_SHELF_META || {}));
}
const fresh = [];
const seen = new Set();
// Owner rulings for an identity decided in two galleries of this campaign (recovery/owner-precedence.json): only the
// named batch's decision is promoted; the other stays in the decision history. A ruling must match the recorded
// decisions exactly (batch, decision, sha256), otherwise promotion stops.
const PRECEDENCE = fs.existsSync(`${REC}/owner-precedence.json`) ? read(`${REC}/owner-precedence.json`).entries : [];
const overruled = new Map();
for (const r of PRECEDENCE) {
  if (!batches.includes(r.promote.batch)) continue;
  const find = (b, dec) => fs.existsSync(`${REC}/${b}-owner-decisions.json`) && list(`${REC}/${b}-owner-decisions.json`).find((x) => x.id === r.id && x.decision === dec.decision && (x.sha256 || null) === (dec.sha256 || null));
  if (!find(r.promote.batch, r.promote) || !find(r.notPromoted.batch, r.notPromoted)) { fail(r, `owner precedence ruling does not match the recorded decisions in ${r.promote.batch} / ${r.notPromoted.batch}`); continue; }
  overruled.set(`${r.notPromoted.batch}:${r.id}`, r);
}
for (const b of batches) {
  for (const d of list(`${REC}/${b}-owner-decisions.json`).filter((x) => x.decision === 'ACCEPT')) {
    if (prior[d.id]?.sha256 === d.sha256) continue;   // already promoted: carried forward below
    if (overruled.has(`${b}:${d.id}`)) continue;      // owner chose the other gallery's decision for this identity
    if (seen.has(d.id)) { fail(d, 'accepted in two batches of this campaign'); continue; }
    seen.add(d.id);
    if (d.coverInputsHash !== liveHash) { fail(d, `ACCEPT was verified against cover inputs ${(d.coverInputsHash || 'none').slice(0, 12)}, repository is now ${liveHash.slice(0, 12)}: re-record it with tools/perfect-shelf-recovery-accept.mjs`); continue; }
    const who = identity(d); if (!who) continue;
    const cand = cands.get(b).get(d.id)?.candidates.find((c) => c.sha256 === d.sha256);
    if (!cand) { fail(d, 'accepted image is not a candidate in the batch file'); continue; }
    let url = d.imageUrl, bytes = null;
    if (isLocal(d.imageUrl)) {
      if (!fs.existsSync(d.imageUrl)) { fail(d, `derived preview ${d.imageUrl} missing: regenerate it with tools/perfect-shelf-tweak.py`); continue; }
      bytes = fs.readFileSync(d.imageUrl);
      if (sha256(bytes) !== d.sha256) { fail(d, 'derived preview no longer matches the reviewed bytes'); continue; }
      if (!d.recipe) { fail(d, 'derived image has no recipe (source URL and sha256)'); continue; }
      url = storePath(d.id, d);
    } else {
      const fp = await fetchFingerprint(url, undefined, { expect: d.sha256 });
      if (fp.error) { fail(d, `fetch failed: ${fp.error}`); continue; }
      if (fp.sha256 !== d.sha256) { fail(d, 'image URL now serves different bytes than were reviewed'); continue; }
    }
    if (cand.match === 'exact_via_package' && !packages.some((p) => p.title === cand.package && (p.ids || []).includes(d.id))) {
      fail(d, `package "${cand.package}" no longer contains this identity in the runtime census`); continue;
    }
    fresh.push({ id: d.id, ...who, url, bytes, d, cand, batch: b });
  }
}

// ---- carried-forward approvals ----------------------------------------------------------------------
const freshIds = new Set(fresh.map((p) => p.id));
const carried = [], retiredByMerge = [];
// An identity folded into another by a curator duplicate merge (EXCLUDED, cleanupReason DUPLICATE_IDENTITY naming an
// INCLUDED keeper) keeps its approval record unchanged, so the INCLUDED/unique-title checks do not apply to it. If the
// owner moved that approved front onto the keeper (meta.displayAs names the keeper), the layer's title map keys it by the
// keeper's title, which must then be a unique INCLUDED title with no approval of its own. Any other approval whose
// identity left the census still stops promotion.
const keeperOf = (x) => {
  const k = /^DUPLICATE_IDENTITY — same playable game as canonical identity (\d+)/.exec(x?.cleanupReason || '');
  const y = k && census.byId.get(Number(k[1]));
  return y && y.set === 'INCLUDED' ? y : null;
};
for (const [id, m] of Object.entries(prior)) {
  if (freshIds.has(Number(id))) continue;   // superseded by a new owner ACCEPT for the same identity
  const d = { id: Number(id), title: m.title };
  const gone = census.byId.get(d.id);
  if (gone?.set === 'EXCLUDED' && keeperOf(gone)) {
    if (isLocal(m.url) && (!fs.existsSync(m.url) || sha256(fs.readFileSync(m.url)) !== m.sha256)) { fail(d, `stored approved file ${m.url} is missing or changed`); continue; }
    const k = keeperOf(gone);
    if (m.displayAs) {
      if (m.displayAs.id !== k.id || m.displayAs.title !== k.title) { fail(d, `displayAs ${m.displayAs.id} "${m.displayAs.title}" is not the merge keeper ${k.id} "${k.title}"`); continue; }
      if (prior[k.id] || freshIds.has(k.id)) { fail(d, `merge keeper ${k.id} has its own approval; displayAs would conflict`); continue; }
      if (!identity({ id: k.id, title: k.title })) continue;
    }
    carried.push({ id: d.id, title: m.title, key: census.norm(m.title), url: m.url, meta: m });
    retiredByMerge.push(`${d.id}->${k.id}${m.displayAs ? ' (displayed on keeper)' : ''}`);
    continue;
  }
  const who = identity(d); if (!who) continue;
  if (isLocal(m.url) && (!fs.existsSync(m.url) || sha256(fs.readFileSync(m.url)) !== m.sha256)) { fail(d, `stored approved file ${m.url} is missing or changed`); continue; }
  carried.push({ id: d.id, ...who, url: m.url, meta: m });
}

// ---- whole-layer checks -----------------------------------------------------------------------------
const all = [...carried.map((c) => ({ id: c.id, title: c.title, sha: c.meta.sha256 })), ...fresh.map((p) => ({ id: p.id, title: p.title, sha: p.d.sha256 }))];
const bySha = new Map();
for (const p of all) { if (!bySha.has(p.sha)) bySha.set(p.sha, []); bySha.get(p.sha).push(p); }
const shared = [];
for (const [sha, ps] of bySha) {
  if (ps.length < 2) continue;
  // The physical package: a census product containing all of them, or (compilations the product map does not list)
  // one PriceCharting physical product recorded as every identity's census audit source.
  const src0 = census.byId.get(ps[0].id)?.auditSource || '';
  const pk = packages.find((k) => ps.every((p) => (k.ids || []).includes(p.id)))
    || (/^PriceCharting product \d+ · Playstation 4 · /.test(src0) && ps.every((p) => census.byId.get(p.id)?.auditSource === src0) ? { title: src0.split(' · ').pop(), auditSource: src0 } : null);
  if (!pk) for (const p of ps) problems.push({ id: p.id, title: p.title, why: `shares image ${sha.slice(0, 12)} with ${ps.filter((q) => q !== p).map((q) => q.id).join(',')} but no physical package contains them all` });
  else shared.push({ sha256: sha, package: pk.title, ...(pk.auditSource ? { auditSource: pk.auditSource } : {}), ids: ps.map((p) => p.id).sort((a, b) => a - b) });
}
const src = read(SOURCES);
for (const p of fresh.filter((q) => q.bytes)) {
  const dest = p.url, own = src.covers[p.id]?.perfectShelf && (src.covers[p.id].file || `covers/ps4/${p.id}.jpg`) === dest;
  if (fs.existsSync(dest) && sha256(fs.readFileSync(dest)) !== p.d.sha256 && !own) fail(p.d, `refusing to overwrite unrelated ${dest}`);
}

if (!fresh.length && !problems.length) { console.log(JSON.stringify({ batch: BATCH, batches, newAccepts: 0, note: 'nothing new to promote; nothing written' }, null, 2)); process.exit(0); }
const freshBatches = [...new Set(fresh.map((p) => p.batch))].sort();
const LEDGER_INPUT = `audit-out/perfect-shelf/decisions/promote-${freshBatches.join('+')}-ledger-approvals.json`;
const summary = { ledgerInput: LEDGER_INPUT, batch: BATCH, batches: freshBatches, coverInputsHash: liveHash, newAccepts: fresh.length, carriedForward: carried.length,
  supersededPrior: fresh.filter((p) => prior[p.id]).map((p) => p.id), retiredByMerge, layerTotal: carried.length + fresh.length,
  storedFiles: fresh.filter((p) => p.bytes).length, remoteSources: fresh.filter((p) => !p.bytes).length, sharedPackageArt: shared, problems, dryRun: DRY };
if (problems.length) { console.log(JSON.stringify(summary, null, 2)); console.error('nothing written'); process.exit(1); }

// ---- write (only after every check passed) ----------------------------------------------------------
const meta = {};
for (const c of carried) meta[c.id] = c.meta;
for (const p of fresh) {
  meta[p.id] = { title: p.title, url: p.url, sha256: p.d.sha256, batch: p.batch, decidedAt: p.d.decidedAt, decidedBy: p.d.decidedBy || 'owner',
    export: p.d.export, source: p.d.source, sourcePage: p.d.sourcePage || null,
    ...(p.bytes ? { derivedFrom: { url: p.d.recipe.sourceUrl, sha256: p.d.recipe.sourceSha256, ...(p.d.recipe.box ? { box: p.d.recipe.box } : p.d.recipe.quad ? { quad: p.d.recipe.quad } : {}), ...pick(p.d.recipe, ['boundary', 'creaseRefinePx', 'inset']) } } : {}),
    ...(prior[p.id] ? { supersedes: { sha256: prior[p.id].sha256, batch: prior[p.id].batch } } : {}) };
}
const ordered = Object.keys(meta).map(Number).sort((a, b) => a - b);
const covers = {};
for (const id of ordered) covers[census.norm(meta[id].displayAs?.title || meta[id].title)] = meta[id].url;
const metaOut = Object.fromEntries(ordered.map((id) => [id, meta[id]]));
const layer = `// Generated by tools/perfect-shelf-promote.mjs. Operation Perfect Shelf (#147) owner-approved covers.
// Every image here was ACCEPTed by the owner in tools/cover-candidate-gallery.html and re-verified by sha256.
// Cumulative across campaigns. Loaded last by maint-menu-v001.js, so it overrides every other cover source.
window.SHELFCHECK_PERFECT_SHELF_COVERS=${JSON.stringify(covers)};
window.SHELFCHECK_PERFECT_SHELF_META=${JSON.stringify(metaOut)};
if(typeof document!=='undefined'){(()=>{let n=0;const apply=()=>{n++;window.SHELFCHECK_TITLE_COVERS={...(window.SHELFCHECK_TITLE_COVERS||{}),...(window.SHELFCHECK_PERFECT_SHELF_COVERS||{})};if(window.SHELFCHECK_COVER_ART?.repaint)window.SHELFCHECK_COVER_ART.repaint();else if(n<80)setTimeout(apply,100)};if(document.readyState==='complete')apply();else window.addEventListener('load',apply,{once:true})})()}
`;
if (!DRY) {
  for (const p of fresh.filter((q) => q.bytes)) {
    fs.writeFileSync(p.url, p.bytes);
    const a = p.cand.attribution || {}, r = p.d.recipe;
    const prev = src.covers[p.id];   // provenance of a kept original stays with it
    src.covers[p.id] = { title: p.title, ...(p.url !== `covers/ps4/${p.id}.jpg` ? { file: p.url, keptOriginal: `covers/ps4/${p.id}.jpg`, ...(prev && !prev.perfectShelf && prev.original !== r.sourceUrl ? { keptOriginalSha256: sha256(fs.readFileSync(`covers/ps4/${p.id}.jpg`)), keptOriginalSource: prev } : {}) } : {}), original: r.sourceUrl, originalSha256: r.sourceSha256,
      ...(r.box ? { cropBox: r.box } : r.quad ? { quad: r.quad, transform: r.transform, ...pick(r, ['boundary', 'creaseRefinePx']) } : {}), ...pick(r, ['inset']), steps: r.steps || [r.method], encode: r.encode, sha256: p.d.sha256,
      sourceHost: a.sourceHost || null, sourceLayer: a.sourceLayer || null,
      perfectShelf: `${p.batch} ACCEPT by owner ${p.d.decidedAt} (${p.d.export})`,
      verified: (r.quad ? 'perspective-corrected front face of the source image: real pixels resampled, nothing generated'
        : p.d.source === 'tweak' ? 'crop of the identity\'s previous cover: pixels unchanged, not resized; whole PS4 banner kept'
        : 'crop of the source image: pixels unchanged, not resized, nothing generated')
        + (r.inset ? `; ${r.inset * 100}% trimmed from each side (case rim)` : '') + '; attribution embedded as JPEG comment' };
  }
  fs.writeFileSync(SOURCES, JSON.stringify(src, null, 1) + '\n');
  fs.writeFileSync(LAYER, layer);
  // Ledger input: once the baseline shows these images as displayed, tools/cover-approval-ledger.mjs apply
  // records each ACCEPT as an APPROVE of the exact promoted bytes (the earlier decision moves to history).
  fs.mkdirSync('audit-out/perfect-shelf/decisions', { recursive: true });
  fs.writeFileSync(LEDGER_INPUT, JSON.stringify({
    about: `APPROVE entries derived from owner ACCEPTs in recovery batch ${BATCH}; apply after promotion and rebaseline.`,
    decisions: fresh.map((p) => ({ decision: 'APPROVE', ids: [p.id], url: p.url, sha256: p.d.sha256, decidedBy: p.d.decidedBy || 'owner', decidedAt: p.d.decidedAt,
      note: p.bytes ? 'Perfect Shelf derived image accepted' : 'Perfect Shelf replacement accepted',
      evidence: `${p.batch} owner ACCEPT (${p.d.export}); promoted by tools/perfect-shelf-promote.mjs`
        + (p.d.supersedes ? `; supersedes owner ${p.d.supersedes.decision} of ${p.d.supersedes.decidedAt}${p.d.supersedes.batch ? ` in ${p.d.supersedes.batch}` : ''} (sha256 ${p.d.supersedes.sha256 ? p.d.supersedes.sha256.slice(0, 16) : 'not recorded'}) by explicit owner authorization ${p.d.supersedes.authorizedAt} (${p.d.supersedes.record})` : '') })),
  }, null, 1) + '\n');
}
console.log(JSON.stringify(summary, null, 2));
