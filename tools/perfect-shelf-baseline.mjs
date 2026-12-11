// Operation Perfect Shelf (issue #147): read-only cover baseline and deduplicated review queue.
//
// Reuses the existing cover tools instead of re-implementing them:
//   1. node tools/cover-source-audit.mjs audit-out/perfect-shelf/work/cover-source-audit.json
//   2. COVER_AUDIT_SRC=audit-out/perfect-shelf/work/cover-source-audit.json COVER_AUDIT_OUTDIR=audit-out/perfect-shelf/work \
//      COVER_AUDIT_FINGERPRINT_ALL=1 python tools/cover-visual-audit.py
//   3. node tools/perfect-shelf-baseline.mjs
//
// Read-only with respect to production quality data: it READS audit-out/cover-runtime-qa.json and
// audit-out/cover-manual-qa.json (what the app hides/shows today) and the approval ledger, and WRITES
// only audit-out/perfect-shelf/{review-queue.json,baseline-summary.json} plus work/baseline-rows.json.
//
// Automated quality (the banner heuristic's GOOD) is never treated as a visual approval. Only an
// APPROVE entry in audit-out/cover-approval-ledger.json whose image fingerprint (sha256) still matches
// the displayed artwork exempts an identity from review.
import fs from 'node:fs';
import path from 'node:path';
import { loadRuntimeCensus, norm } from './lib/runtime-census.mjs';
import { accountCensus, coverInputsHash, runtimeCoverResolver, DECISION_STATE } from './lib/perfect-shelf.mjs';

const DIR = 'audit-out/perfect-shelf';
const WORK = path.join(DIR, 'work');
const readJson = (p, fallback) => (fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : fallback);
const visual = readJson(path.join(WORK, 'cover-visual-audit.json'));
if (!visual) { console.error(`Missing ${WORK}/cover-visual-audit.json: run steps 1-2 in this file's header first.`); process.exit(2); }
const runtimeQa = readJson('audit-out/cover-runtime-qa.json', {});
const manualQa = readJson('audit-out/cover-manual-qa.json', {});
const ledger = readJson('audit-out/cover-approval-ledger.json', { entries: [] });
// Candidate sets: covers already researched and shown to the owner (e.g. a batch handoff gallery).
// Tagged on matching units so they can be approved in the gallery without repeating research.
// Listing here is never an approval. A candidate only matches while the identity shows the same URL.
const CAND_DIR = path.join(DIR, 'candidates');
const candidateSets = fs.existsSync(CAND_DIR) ? fs.readdirSync(CAND_DIR).filter((f) => f.endsWith('.json')).map((f) => readJson(path.join(CAND_DIR, f))) : [];
const synManifest = readJson('covers/ps4-synthetic/manifest.json', { covers: {} }).covers || {};

const census = await loadRuntimeCensus();
const inputsHash = coverInputsHash();
// Pinned GameEye retail layer (same source as tools/cover-source-audit.mjs) for the runtime emulation.
const gameyeSrc = fs.readFileSync('tools/cover-source-audit.mjs', 'utf8').match(/https:\/\/raw\.githubusercontent\.com[^']+cover-gameye-retail\.js/)[0];
const gameyeCtx = { window: {} };
{ const res = await fetch(gameyeSrc); if (!res.ok) throw new Error(`GameEye layer ${res.status}`); (await import('node:vm')).runInNewContext(await res.text(), gameyeCtx); }
const runtimeCoverFor = runtimeCoverResolver(process.cwd(), gameyeCtx.window.SHELFCHECK_GAMEYE_RETAIL || {});
const included = new Map(census.included.map((x) => [x.id, x]));
const packagesById = new Map();
for (const p of census.ctx.productMap.values()) {
  for (const id of new Set(p.ids || [])) {
    if (!packagesById.has(id)) packagesById.set(id, []);
    packagesById.get(id).push({ key: p.key, title: p.title, members: [...new Set(p.ids)].length });
  }
}

// What the production gate does today (mirrors cover-quality-v001.js qualityForTitle/displayCoverFor).
const tset = (arr) => new Set((arr || []).map((x) => norm(x.title)));
const gate = {
  eligibility: tset(manualQa.eligibility), bad: tset(manualQa.confirmed_bad), fixed: tset(manualQa.fixed),
  hidden: new Set([...tset(runtimeQa.review), ...tset(runtimeQa.watch)]),
  fallback: new Set([...tset(runtimeQa.fallback), ...tset(manualQa.fallback)]),
  synthetic: new Map((runtimeQa.synthetic || []).filter((x) => x?.url).map((x) => [norm(x.title), x.url])),
};
function productionDisplay(title, realUrl) {
  const k = norm(title);
  const hidden = gate.eligibility.has(k) || gate.bad.has(k) || gate.hidden.has(k);
  if (!hidden) return realUrl ? { tier: gate.fallback.has(k) ? 'FALLBACK' : 'REAL', url: realUrl } : { tier: 'NONE', url: null };
  const syn = !gate.eligibility.has(k) ? gate.synthetic.get(k) : null;
  return syn ? { tier: 'SYNTHETIC', url: syn } : { tier: 'NONE', url: null };
}

// Ledger: latest decision per identity.
const ledgerById = new Map((ledger.entries || []).map((e) => [e.id, e]));
function approvalFor(id, url, sha) {
  const e = ledgerById.get(id);
  if (!e) return { state: 'UNREVIEWED' };
  const same = e.sha256 && sha ? e.sha256 === sha : (!e.sha256 && e.url === url);
  if (!same) return { state: 'CHANGED_SINCE_DECISION', previous: e.decision, decidedAt: e.decidedAt };
  return { state: DECISION_STATE[e.decision], decidedAt: e.decidedAt, by: e.decidedBy, urlOnly: !e.sha256 };
}

// Heuristic suspicion flags. These raise review priority only; they are never verdicts.
const BOT_BLOCKED_HOSTS = /gamefaqs\.gamespot\.com|images\.launchbox-app\.com/;
const CASE_PHOTO_URL = /ebayimg\.com|\/DSCN|\/IMG_|\/PXL_|\/s-l\d{3,4}\.|photo|_case|casecover|in-hand|used-/i;
const MOCKUP_URL = /(^|[^a-z0-9])(mockup|mock-up|3d|render|renders|angled|glamour|packshot3d|boxshot3d)([^a-z0-9]|$)/i;
function flagsFor(r) {
  const f = [];
  const host = (() => { try { return new URL(r.url).host; } catch { return ''; } })();
  if (r.error) f.push(BOT_BLOCKED_HOSTS.test(r.url || '') ? 'fetch_blocked_host' : 'broken_link');
  if (r.url && CASE_PHOTO_URL.test(r.url)) f.push('case_photo_suspect');
  if (r.url && MOCKUP_URL.test(r.url.replace(host, ''))) f.push('mockup_suspect');
  // Framing comes from the trimmed content box (uniform background removed) measured by the audit.
  // A flat PS4 insert front trims to about 0.76-0.82; a scan that includes the case shell to about 0.63-0.69.
  if (r.padFrac != null && r.padFrac > 0.12) f.push('padded_or_mockup_suspect');
  if (r.contentAspect != null) {
    const ar = r.contentAspect;
    if (ar > 0.95 && ar < 1.05) f.push('square_art_suspect');
    else if (ar < 0.6 || ar > 0.9) f.push('aspect_off');
    else if (ar < 0.72) f.push('case_shell_framing'); // info only: style uniformity, not a defect
  }
  if (r.width && r.height && Math.min(r.width, r.height) < 300) f.push('low_res');
  if (r.qualityState === 'FALLBACK') f.push('known_fallback');
  if (r.reasonCode === 'missing_ps4_banner') f.push('missing_ps4_banner');
  if (r.reasonCode === 'key_art_only') f.push('key_art_only');
  if (r.reasonCode === 'digital_store_art') f.push('digital_store_art');
  return f;
}

// Rows come from the complete finalized census. An INCLUDED identity the audit did not cover still gets a
// row (flagged, and it fails accounting); audit rows for identities no longer INCLUDED are counted, not used.
const auditById = new Map(visual.rows.map((v) => [v.id, v]));
const rows = [];
for (const x of census.included) {
  const v = auditById.get(x.id) || { id: x.id, title: x.title, source: 'NOT_AUDITED', url: null, qualityState: 'REVIEW', reasonCode: 'missing_from_audit' };
  const disp = productionDisplay(v.title, v.url);
  const row = {
    id: v.id, title: v.title, source: v.source, url: v.url || null,
    sha256: v.sha256 || null, dhash: v.dhash || null, width: v.width || null, height: v.height || null,
    padFrac: v.padFrac ?? null, contentAspect: v.contentAspect ?? null,
    auto: v.qualityState, autoReason: v.reasonCode, fetchError: v.error || null,
    display: disp.tier, displayUrl: disp.url, prodFixed: gate.fixed.has(norm(v.title)),
    packages: (packagesById.get(v.id) || []).map((p) => p.key),
    approval: approvalFor(v.id, v.url, v.sha256),
  };
  row.flags = row.url ? flagsFor({ ...v, url: row.url }) : ['missing_cover'];
  if (!auditById.has(x.id)) row.flags.push('missing_from_audit');
  // Quarantine: the audit's image is not the one the app's coverFor() returns, so approving it would
  // approve the wrong artwork. The identity cannot be approved until the audit agrees with the runtime.
  row.runtimeUrl = runtimeCoverFor(x);
  if ((row.runtimeUrl || null) !== (row.url || null)) row.quarantine = `audit image differs from the image the app displays (${row.runtimeUrl || 'none'})`;
  const prodShows = row.display === 'REAL' || row.display === 'FALLBACK';
  if (prodShows && (row.auto === 'REVIEW' || row.auto === 'WATCH')) row.flags.push('gate_drift_now_failing');
  if (!prodShows && row.url && row.auto === 'GOOD') row.flags.push('gate_drift_now_passing');
  if (row.approval.state === 'CHANGED_SINCE_DECISION') row.flags.push('changed_since_decision');
  rows.push(row);
}

// Deduplicate by image fingerprint. Identities sharing one image form one review unit only when they
// share a physical package (intentional compilation art). Unrelated identities showing the same image
// are split per identity and flagged, because one of them is probably wrong.
const fpKey = (r) => (r.quarantine ? `quarantine:${r.id}` : r.sha256 ? `sha:${r.sha256}` : r.url ? `url:${r.url}` : `none:${r.id}`);
const byFp = new Map();
for (const r of rows) { const k = fpKey(r); if (!byFp.has(k)) byFp.set(k, []); byFp.get(k).push(r); }
const byDhash = new Map();
for (const r of rows) if (r.dhash && r.dhash !== '0000000000000000' && r.dhash !== 'ffffffffffffffff') { if (!byDhash.has(r.dhash)) byDhash.set(r.dhash, new Set()); byDhash.get(r.dhash).add(fpKey(r)); }
const sharePackage = (group) => {
  const sets = group.map((r) => new Set(r.packages));
  return group.length > 1 && [...sets[0]].some((k) => sets.every((s) => s.has(k)));
};

const units = [];
for (const [k, group] of byFp) {
  const intentional = sharePackage(group);
  const parts = group.length === 1 || intentional || k.startsWith('none:') ? [group] : group.map((r) => [r]);
  for (const part of parts) {
    if (!intentional && group.length > 1) for (const r of part) r.flags.push('shared_image_unrelated');
    const r0 = part[0];
    const nearDup = r0.dhash && byDhash.get(r0.dhash)?.size > 1;
    if (nearDup && !intentional) for (const r of part) if (!r.flags.includes('near_duplicate_art')) r.flags.push('near_duplicate_art');
    units.push({ key: parts.length > 1 ? `${k}#${r0.id}` : k, intentionalCompilation: intentional, rows: part });
  }
}

const QUESTIONABLE = new Set(['case_photo_suspect', 'mockup_suspect', 'padded_or_mockup_suspect', 'aspect_off', 'square_art_suspect', 'low_res', 'known_fallback',
  'shared_image_unrelated', 'near_duplicate_art', 'gate_drift_now_failing', 'gate_drift_now_passing', 'changed_since_decision', 'missing_ps4_banner', 'fetch_blocked_host']);
const BUCKETS = ['quarantined', 'missing', 'broken', 'not_authentic', 'questionable', 'routine', 'deferred', 'tweak_pending', 'replace_pending', 'approved'];
function bucketFor(u) {
  const rs = u.rows, flags = new Set(rs.flatMap((r) => r.flags)), states = new Set(rs.map((r) => r.approval.state));
  if (rs.some((r) => r.quarantine)) return 'quarantined';
  if (rs.every((r) => r.approval.state === 'APPROVED')) return 'approved';
  if (rs.every((r) => r.approval.state === 'TWEAK_PENDING')) return 'tweak_pending';
  if (rs.every((r) => ['TWEAK_PENDING', 'REPLACE_PENDING'].includes(r.approval.state))) return 'replace_pending';
  if (rs.some((r) => r.display === 'NONE')) return 'missing';
  if (flags.has('broken_link')) return 'broken';
  if (rs.some((r) => r.display === 'SYNTHETIC') || rs.some((r) => !r.url)) return 'not_authentic';
  if (states.has('DEFERRED') && ![...flags].some((f) => f === 'changed_since_decision')) return 'deferred';
  if ([...flags].some((f) => QUESTIONABLE.has(f))) return 'questionable';
  return 'routine';
}
const RANK = Object.fromEntries(BUCKETS.map((b, i) => [b, i]));
const out = units.map((u) => {
  const r0 = u.rows[0];
  const flags = [...new Set(u.rows.flatMap((r) => r.flags))].sort();
  return {
    unit: u.key, bucket: bucketFor(u), url: r0.url, sha256: r0.sha256, dhash: r0.dhash, width: r0.width, height: r0.height,
    padFrac: r0.padFrac, contentAspect: r0.contentAspect,
    source: r0.source, auto: r0.auto, autoReason: r0.autoReason, fetchError: r0.fetchError,
    display: r0.display, syntheticUrl: u.rows.find((r) => r.display === 'SYNTHETIC')?.displayUrl || null,
    intentionalCompilation: u.intentionalCompilation, flags,
    quarantine: u.rows.find((r) => r.quarantine)?.quarantine || null, runtimeUrl: u.rows.find((r) => r.quarantine)?.runtimeUrl || null,
    packages: [...new Set(u.rows.flatMap((r) => r.packages))],
    // Each identity keeps its own URL: one review unit can hold identical bytes served from several URLs
    // (e.g. LaunchBox serves the NINJA GAIDEN Master Collection front at three URLs).
    identities: u.rows.map((r) => ({ id: r.id, title: r.title, url: r.url, approval: r.approval.state })),
    candidateSets: candidateSets.filter((c) => c.ids.some((x) => u.rows.some((r) => r.id === x.id && r.url === x.url))).map((c) => c.set),
  };
}).sort((a, b) => RANK[a.bucket] - RANK[b.bucket] || b.flags.length - a.flags.length || a.identities[0].title.localeCompare(b.identities[0].title));
out.forEach((u, i) => { u.n = i + 1; });

const count = (arr, f) => arr.reduce((m, x) => { const k = f(x); m[k] = (m[k] || 0) + 1; return m; }, {});
const flagCounts = {};
for (const r of rows) for (const f of r.flags) flagCounts[f] = (flagCounts[f] || 0) + 1;
const needsReview = out.filter((u) => !['approved', 'tweak_pending', 'replace_pending'].includes(u.bucket));
const summary = {
  operation: 'Operation Perfect Shelf (issue #147) phase 1 baseline',
  generatedAt: new Date().toISOString(),
  sourceAuditGeneratedAt: visual.summary?.generatedAt,
  includedIdentities: rows.length,
  productionDisplay: count(rows, (r) => r.display),
  automatedQuality: count(rows, (r) => r.auto),
  visualApproval: count(rows, (r) => r.approval.state),
  priorTitleLevelFixes: rows.filter((r) => r.prodFixed).length,
  distinctImages: new Set(rows.filter((r) => r.sha256).map((r) => r.sha256)).size,
  unfingerprinted: rows.filter((r) => r.url && !r.sha256).length,
  reviewUnits: out.length,
  reviewUnitsNeedingDecision: needsReview.length,
  identitiesCoveredByIntentionalCompilationUnits: out.filter((u) => u.intentionalCompilation).reduce((n, u) => n + u.identities.length, 0),
  intentionalCompilationUnits: out.filter((u) => u.intentionalCompilation).length,
  unitsByBucket: Object.fromEntries(BUCKETS.map((b) => [b, out.filter((u) => u.bucket === b).length])),
  identitiesByBucket: Object.fromEntries(BUCKETS.map((b) => [b, out.filter((u) => u.bucket === b).reduce((n, u) => n + u.identities.length, 0)])),
  identityFlags: Object.fromEntries(Object.entries(flagCounts).sort((a, b) => b[1] - a[1])),
  sources: count(rows, (r) => r.source),
};
// Accounting against the complete finalized census (tools/lib/perfect-shelf.mjs accountCensus).
summary.accounting = accountCensus({
  includedIds: census.included.map((x) => x.id), rowIds: visual.rows.map((v) => v.id), units: out, buckets: BUCKETS,
  ledgerEntries: ledger.entries || [], approvalById: new Map(rows.map((r) => [r.id, r.approval.state])),
});
const A = summary.accounting;
summary.quarantined = rows.filter((r) => r.quarantine).map((r) => ({ id: r.id, title: r.title, auditUrl: r.url, runtimeUrl: r.runtimeUrl }));
summary.coverInputsHash = inputsHash;
summary.candidateSets = Object.fromEntries(candidateSets.map((c) => {
  const us = out.filter((u) => u.candidateSets.includes(c.set));
  const matched = us.reduce((n, u) => n + u.identities.filter((x) => c.ids.some((y) => y.id === x.id)).length, 0);
  return [c.set, { listed: c.ids.length, stillDisplayed: matched, units: us.length, byBucket: count(us, (u) => u.bucket) }];
}));
const baselineId = `${summary.generatedAt.slice(0, 10)}-${rows.length}-${out.length}`;
summary.baselineId = baselineId;
fs.mkdirSync(WORK, { recursive: true });
fs.writeFileSync(path.join(DIR, 'review-queue.json'), JSON.stringify({ baselineId, generatedAt: summary.generatedAt, coverInputsHash: inputsHash, buckets: BUCKETS, units: out }, null, 1));
fs.writeFileSync(path.join(DIR, 'baseline-summary.json'), JSON.stringify(summary, null, 2));
fs.writeFileSync(path.join(WORK, 'baseline-rows.json'), JSON.stringify(rows, null, 1));
console.log(JSON.stringify(summary, null, 2));
if (!A.ok) { console.error('ACCOUNTING FAILED: see summary.accounting'); process.exit(1); }
