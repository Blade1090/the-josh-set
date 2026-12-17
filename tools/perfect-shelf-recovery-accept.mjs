// Operation Perfect Shelf (issue #147): record the owner's replacement-candidate decisions.
//
//   node tools/perfect-shelf-recovery-accept.mjs <candidates-export.json> [--dry-run]
//
// Input is an export from tools/cover-candidate-gallery.html (batch tweak-<n>, replace-<n> or rectify-<n>).
// Baseline first. The export's coverInputsHash must equal the batch file's (the owner reviewed exactly this
// batch). If the repository's live cover inputs (lib/perfect-shelf.mjs coverInputsHash) still equal the
// batch's, the batch is current. If they moved on (for example an unrelated promotion), the baseline review
// queue must be fresh for the live inputs, and every decided identity must still display exactly the image
// (URL and sha256) its batch unit showed; a decision on an identity whose displayed art changed is rejected.
// Then, per decision:
//   ACCEPT        the identity is still a REPLACE-type owner decision in the ledger (never overrides APPROVE), or
//                 (campaign 003) a detector-flagged unit with no owner decision in the ledger yet,
//                 the image was offered in the campaign file with that sha256, it loaded in the owner's
//                 browser, and a fresh download still has exactly that sha256.
//                 For a tweak, the source image must also still have the recipe's sha256.
//   NONE_SUITABLE the rejected fingerprints are stored so later research passes skip those images; a
//                 rejected tweak moves the identity to the replacement batch on the next tweak run.
//   SUGGEST       the URL is queued for the next research pass (it is not an approval).
//   DEFER         recorded only.
// Writes audit-out/perfect-shelf/recovery/<batch>-owner-decisions.json (merged by identity), each entry
// stamped with the verified coverInputsHash; written only when every decision in the export passes.
// Accepted images are staged for a separate, owner-approved promotion into the runtime cover layers;
// this tool changes no production artwork. Exits 1, writing nothing, if any decision is rejected.
import fs from 'node:fs';
import { coverInputsHash, fetchFingerprint } from './lib/perfect-shelf.mjs';

const args = process.argv.slice(2);
const dry = args.includes('--dry-run');
const file = args.find((a) => !a.startsWith('--'));
if (!file) { console.error('usage: node tools/perfect-shelf-recovery-accept.mjs <export.json> [--dry-run]'); process.exit(2); }
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const exp = read(file);
const batch = exp.batch || (exp.campaign ? `replace-${exp.campaign}` : null);
if (!/^(tweak|replace|rectify)-[\w-]+$/.test(batch || '')) { console.error('export names no tweak-/replace-/rectify- batch'); process.exit(2); }
const REC = 'audit-out/perfect-shelf/recovery';
const cand = read(`${REC}/${batch}-candidates.json`);
const ledger = read('audit-out/cover-approval-ledger.json');
const outPath = `${REC}/${batch}-owner-decisions.json`;
const prior = fs.existsSync(outPath) ? read(outPath) : { about: 'Owner decisions on replacement candidates. ACCEPT entries are staged for promotion; nothing here is live artwork.', batch, entries: [] };

const liveHash = coverInputsHash();
const QUEUE = 'audit-out/perfect-shelf/review-queue.json';
const queue = fs.existsSync(QUEUE) ? read(QUEUE) : null;
const moved = cand.coverInputsHash && cand.coverInputsHash !== liveHash;
const baseline = !cand.coverInputsHash ? 'batch file records no coverInputsHash'
  : exp.coverInputsHash !== cand.coverInputsHash ? 'export was made from a different batch state than the batch file (coverInputsHash mismatch)'
  : moved && queue?.coverInputsHash !== liveHash ? `cover inputs changed since the batch (${cand.coverInputsHash.slice(0, 12)} -> ${liveHash.slice(0, 12)}) and the baseline is not fresh: rerun the baseline steps, then retry`
  : null;
if (baseline) {
  console.log(JSON.stringify({ applied: 0, rejected: (exp.decisions || []).length, baseline, rejectedDetail: [] }, null, 2));
  console.error('nothing written'); process.exit(1);
}
const liveShown = new Map();
if (moved) for (const u of queue.units) for (const x of u.identities) liveShown.set(x.id, { url: x.url || null, sha256: x.url ? u.sha256 || null : null });
const fromGallery = exp.tool === 'tools/cover-candidate-gallery.html';
const RECONSIDER_FILE = 'audit-out/perfect-shelf/recovery/owner-reconsiderations.json';
const RECONSIDER = fs.existsSync(RECONSIDER_FILE) ? JSON.parse(fs.readFileSync(RECONSIDER_FILE, 'utf8')).entries : [];
const ledgerById = new Map(ledger.entries.map((e) => [e.id, e]));
const FIRST_DECISION_BUCKETS = ['newly flagged by the detectors', 'missing artwork', 'synthetic recreation / hidden key art',
  'detector-verified but below the owner standard on visual inspection (overnight 2026-12-14)', 'overnight'];
function firstDecisionUnit(t) {
  if (!FIRST_DECISION_BUCKETS.includes(t.bucket)) return false;
  return t.bucket !== 'newly flagged by the detectors' || (t.current?.detectorFlags || []).length > 0;
}
const targetById = new Map(cand.units.map((u) => [u.id, u]));
const ok = [], rejected = [];
for (const d of exp.decisions || []) {
  const t = targetById.get(d.id);
  const bad = (why) => rejected.push({ id: d.id, title: d.title, decision: d.decision, why });
  if (!t) { bad('identity is not a target of this campaign'); continue; }
  if (!['ACCEPT', 'NONE_SUITABLE', 'SUGGEST', 'DEFER'].includes(d.decision)) { bad('unknown decision'); continue; }
  if (moved) {
    const was = t.current || {}, now = liveShown.get(d.id);
    if (!now || (was.url || null) !== now.url || (was.sha256 || null) !== now.sha256) { bad('displayed art changed since the batch was built (identity-level baseline check): rebuild the batch and review again'); continue; }
  }
  const led = ledgerById.get(d.id);
  // The one exception to "an owner APPROVE is never overridden": a unit that offers a refined version of
  // exactly the image the owner approved (same identity, approved sha256 recorded on the unit).
  const refines = t.refinesApproved && led?.decision === 'APPROVE' && led.sha256 === t.refinesApproved.sha256;
  // Census-wide angled-cover audit (checkpoint 8): a perspective correction of exactly the image the identity
  // displays now (`corrected_current`, derivedFrom sha256 == unit.current sha256). The owner's ACCEPT may be the
  // first owner decision on that identity, or refine exactly the image already approved. Any other owner verdict
  // (or a correction of a different image) is still rejected; every image check below still applies.
  const pick = d.decision === 'ACCEPT' ? t.candidates.find((x) => x.sha256 === d.sha256) : null;
  const correctsShown = pick?.source === 'corrected_current' && !!t.current?.sha256 && pick.derivedFrom?.sha256 === t.current.sha256;
  const auditOk = correctsShown && (!led?.decision || (led.decision === 'APPROVE' && led.sha256 === pick.derivedFrom.sha256));
  // An earlier owner DEFER is superseded only by an explicit owner reconsideration that names this identity, the
  // deferred image, this batch and exactly this accepted image (recovery/owner-reconsiderations.json). The DEFER is
  // either the identity's ledger decision, or (supersedes.batch set) a DEFER recorded in that gallery's owner decisions.
  const recon = RECONSIDER.find((r) => r.id === d.id && r.authorizes === 'supersede' && r.batch === exp.batch);
  const galleryDefer = (s) => !!s?.batch && fs.existsSync(`${REC}/${s.batch}-owner-decisions.json`)
    && read(`${REC}/${s.batch}-owner-decisions.json`).entries.some((e) => e.id === d.id && e.decision === 'DEFER' && e.decidedAt === s.decidedAt);
  const deferMatches = recon?.supersedes?.decision === 'DEFER' && (recon.supersedes.batch ? galleryDefer(recon.supersedes)
    : led?.decision === 'DEFER' && (led.sha256 || null) === (recon.supersedes.sha256 || null) && led.decidedAt === recon.supersedes.decidedAt);
  const reconsidered = !!recon && !!pick && deferMatches && pick.sha256 === recon.acceptSha256;
  // First owner decision (campaign 003 and later): a unit offered because the art shown now is detector-flagged
  // (bucket "newly flagged by the detectors" with detector flags recorded on unit.current), missing, a synthetic
  // recreation, or failed the owner standard on the overnight visual inspection. The owner's decision may be the
  // first owner decision on that identity; an existing ledger decision (APPROVE, DEFER, ...) is never overridden
  // here. Every image check below still applies.
  const flaggedFirst = firstDecisionUnit(t) && !led?.decision;
  if (!auditOk && !reconsidered && !flaggedFirst && (!led || !(['REPLACE', 'REPLACE_SOURCE', 'TWEAK_CURRENT'].includes(led.decision) || refines))) { bad(`ledger decision is ${led?.decision || 'none'}, not a REPLACE-type decision${t.refinesApproved ? ' (or not the approved image this unit refines)' : ''}`); continue; }
  const entry = { id: d.id, title: t.title, decision: d.decision, note: d.note || null, decidedAt: d.decidedAt || exp.exportedAt?.slice(0, 10), decidedBy: 'owner', export: file.split(/[\\/]/).pop(), coverInputsHash: liveHash, ...(moved ? { batchCoverInputsHash: cand.coverInputsHash } : {}) };
  if (reconsidered) entry.supersedes = { ...recon.supersedes, authorizedBy: recon.authorizedBy, authorizedAt: recon.authorizedAt, record: RECONSIDER_FILE };
  if (d.decision === 'ACCEPT') {
    const c = t.candidates.find((x) => x.sha256 === d.sha256);
    if (!c || c.imageUrl !== d.imageUrl) { bad('image was not offered for this identity with that fingerprint'); continue; }
    if (!fromGallery || (exp.browserProbe || {})[d.sha256] !== 'ok') { bad('image never loaded in the owner\'s browser'); continue; }
    const f = await fetchFingerprint(c.imageUrl, undefined, { expect: c.sha256 });
    if (f.error) { bad(`image cannot be downloaded now (${f.error})`); continue; }
    if (f.sha256 !== c.sha256) { bad('image bytes changed since screening'); continue; }
    if (c.recipe) {
      const s = await fetchFingerprint(c.recipe.sourceUrl, undefined, { expect: c.recipe.sourceSha256 });
      if (s.error || s.sha256 !== c.recipe.sourceSha256) { bad(`tweak source image changed or unavailable (${s.error || 'different bytes'})`); continue; }
      entry.recipe = c.recipe;
    }
    Object.assign(entry, { imageUrl: c.imageUrl, sha256: c.sha256, source: c.source, sourcePage: c.sourcePage || null, width: c.width, height: c.height, screen: c.screen, verifiedAt: new Date().toISOString() });
  } else if (d.decision === 'NONE_SUITABLE') {
    entry.rejectedSha256 = (d.rejected || t.candidates.map((c) => c.sha256)).filter((s) => t.candidates.some((c) => c.sha256 === s));
  } else if (d.decision === 'SUGGEST') {
    if (!/^https:\/\//.test(d.suggestedUrl || '')) { bad('suggested URL must be https'); continue; }
    entry.suggestedUrl = d.suggestedUrl;
  }
  ok.push(entry);
}
const merged = new Map(prior.entries.map((e) => [e.id, e]));
for (const e of ok) merged.set(e.id, e);
const result = { written: !dry && !rejected.length, coverInputsHash: liveHash, identityLevelBaseline: !!moved, applied: ok.length, rejected: rejected.length, byDecision: ok.reduce((m, e) => ({ ...m, [e.decision]: (m[e.decision] || 0) + 1 }), {}), rejectedDetail: rejected };
if (!dry && !rejected.length) fs.writeFileSync(outPath, JSON.stringify({ ...prior, updatedAt: new Date().toISOString(), entries: [...merged.values()].sort((a, b) => a.id - b.id) }, null, 1));
console.log(JSON.stringify(result, null, 2));
process.exit(rejected.length ? 1 : 0);
