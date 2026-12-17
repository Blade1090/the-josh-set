// Operation Perfect Shelf (issue #147): durable cover approval ledger.
//
// audit-out/cover-approval-ledger.json records owner visual decisions per census identity, bound to
// the exact image bytes (sha256) that were reviewed. An APPROVE stays valid while the identity still
// displays the same fingerprint, so unchanged approved artwork never needs another review. If the art
// changes (new URL with different bytes, or the same URL serving new bytes), the identity returns to
// the review queue as changed_since_decision. Superseded decisions are kept in `history`.
//
// The ledger is review evidence only. It does not change what the app displays and is not loaded by
// the app; promoting decisions into the runtime gate or cover maps is a separate, reviewed change.
//
// Usage:
//   node tools/cover-approval-ledger.mjs apply <decisions.json> [--by owner] [--dry-run]
//       decisions.json: the cover review gallery's export, or a hand-written seed with the same shape:
//       {"decisions":[{"unit":"sha:..","decision":"APPROVE|TWEAK_CURRENT|REPLACE_SOURCE|DEFER" (legacy REPLACE accepted),"ids":[1,2],"url":"..",
//         "sha256":"..","reason":"photo_of_case","note":"..","decidedAt":"2026-12-11","decidedBy":"owner"}]}
//       Each decision is checked against audit-out/perfect-shelf/review-queue.json: the identity must
//       still display the reviewed URL/fingerprint, otherwise it is rejected as stale.
//   node tools/cover-approval-ledger.mjs check [--fetch]
//       Validates the ledger and reports decisions whose artwork has changed since review.
//       --fetch also re-downloads every approved image and confirms its sha256.
//
// Integrity rules (tools/lib/perfect-shelf.mjs decisionProblem; tested by perfect-shelf-integrity-test.mjs):
//   - The review queue must be fresh: its coverInputsHash must equal the repository's current cover and
//     census inputs, otherwise every decision is rejected (re-run the baseline first).
//   - Quarantined units cannot receive any decision.
//   - Every decision must refer to the image the identity displays now (sha256, or URL when unfingerprinted).
//   - APPROVE needs a fingerprinted image, a successful load in the review browser when the decision came
//     from the gallery, and a fresh download of the identity's own URL whose sha256 equals the reviewed one.
import fs from 'node:fs';
import { coverInputsHash, decisionProblem, fetchFingerprint, DECISIONS as DECISION_VOCABULARY } from './lib/perfect-shelf.mjs';

const LEDGER = 'audit-out/cover-approval-ledger.json';
const QUEUE = 'audit-out/perfect-shelf/review-queue.json';
const DECISIONS = new Set(DECISION_VOCABULARY);
const REASONS = new Set(['missing_cover', 'digital_store_art', 'key_art_only', 'missing_ps4_banner', 'angled_product_shot', 'photo_of_case',
  'blurry_or_low_res', 'cropped_or_incomplete', 'wrong_platform', 'wrong_region_or_edition', 'mockup_or_promo', 'physical_release_unverified',
  'image_fetch_failed', 'manual_review']);

const [cmd, file, ...rest] = process.argv.slice(2);
const opt = (name) => { const i = rest.indexOf(name); return i >= 0 ? rest[i + 1] : null; };
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const ledger = fs.existsSync(LEDGER) ? read(LEDGER) : {
  schema: 1, standard: 'docs/COVER_ART_STANDARD.md',
  about: 'Owner visual cover decisions per census identity, bound to the reviewed image sha256. Written by tools/cover-approval-ledger.mjs. Not loaded by the app.',
  entries: [], history: [],
};
const queue = fs.existsSync(QUEUE) ? read(QUEUE) : null;
const current = new Map();
if (queue) for (const u of queue.units) for (const x of u.identities) current.set(x.id, { title: x.title, url: x.url !== undefined ? x.url : u.url, sha256: u.sha256, unit: u.unit, bucket: u.bucket, quarantine: u.quarantine });

function save() {
  ledger.entries.sort((a, b) => a.id - b.id);
  ledger.updatedAt = new Date().toISOString();
  ledger.counts = ledger.entries.reduce((m, e) => { m[e.decision] = (m[e.decision] || 0) + 1; return m; }, {});
  fs.writeFileSync(LEDGER, JSON.stringify(ledger, null, 2) + '\n');
}

if (cmd === 'apply') {
  if (!file || !queue) { console.error(!file ? 'usage: apply <decisions.json>' : `missing ${QUEUE}: run tools/perfect-shelf-baseline.mjs first`); process.exit(2); }
  const input = read(file);
  const list = Array.isArray(input) ? input : input.decisions || [];
  const probe = Array.isArray(input) ? {} : input.browserProbe || {};
  const fromGallery = !Array.isArray(input) && /cover-review-gallery/.test(input.tool || '');
  const byId = new Map(ledger.entries.map((e) => [e.id, e]));
  const res = { applied: 0, unchanged: 0, rejected: [] };
  const fresh = queue.coverInputsHash && queue.coverInputsHash === coverInputsHash();
  const fetched = new Map();
  for (const d of list) {
    const decision = String(d.decision || '').toUpperCase();
    if (!DECISIONS.has(decision)) { res.rejected.push({ d, why: 'unknown decision' }); continue; }
    if (d.reason && !REASONS.has(d.reason)) { res.rejected.push({ d, why: `unknown reason code ${d.reason}` }); continue; }
    if (!fresh) { res.rejected.push({ ids: d.ids, why: 'stale queue: cover or census inputs changed since the baseline; re-run tools/perfect-shelf-baseline.mjs and review again' }); continue; }
    const browserLoaded = fromGallery ? probe[d.unit] === 'ok' : undefined;
    for (const id of d.ids || []) {
      const cur = current.get(id);
      if (decision === 'APPROVE' && cur?.url && !fetched.has(cur.url)) fetched.set(cur.url, await fetchFingerprint(cur.url, undefined, { expect: d.sha256 || cur.sha256 }));
      const why = decisionProblem({ ...d, decision, browserLoaded }, cur, cur?.url ? fetched.get(cur.url) : null);
      if (why) { res.rejected.push({ id, title: cur?.title, why }); continue; }
      const entry = {
        id, title: cur.title, decision, url: cur.url, sha256: cur.sha256 || null,
        reason: d.reason || null, note: d.note || null, replacementUrl: d.replacementUrl || null,
        decidedBy: d.decidedBy || opt('--by') || 'owner', decidedAt: d.decidedAt || new Date().toISOString().slice(0, 10),
        evidence: d.evidence || null, unit: cur.unit,
        ...(decision === 'APPROVE' ? { verifiedAt: new Date().toISOString() } : {}),
      };
      const prev = byId.get(id);
      if (prev && prev.decision === entry.decision && prev.sha256 === entry.sha256 && prev.url === entry.url && prev.note === entry.note && prev.reason === entry.reason) { res.unchanged++; continue; }
      if (prev) ledger.history.push({ ...prev, supersededAt: entry.decidedAt });
      byId.set(id, entry); res.applied++;
    }
  }
  ledger.entries = [...byId.values()];
  if (!rest.includes('--dry-run')) save();
  console.log(JSON.stringify({ ...res, rejected: res.rejected.length, rejectedDetail: res.rejected.slice(0, 25), dryRun: rest.includes('--dry-run') }, null, 2));
  process.exit(res.rejected.length ? 1 : 0);
} else if (cmd === 'check') {
  const problems = [], changed = [];
  if (queue && queue.coverInputsHash !== coverInputsHash()) problems.push('review queue is stale: cover or census inputs changed since the baseline');
  if ([file, ...rest].includes('--fetch')) for (const e of ledger.entries.filter((x) => x.decision === 'APPROVE')) {
    const f = await fetchFingerprint(e.url, undefined, { expect: e.sha256 });
    if (f.error || f.sha256 !== e.sha256) changed.push({ id: e.id, title: e.title, why: f.error ? `approved image unreachable: ${f.error}` : 'approved URL now serves different bytes' });
  }
  const seen = new Set();
  for (const e of ledger.entries) {
    if (seen.has(e.id)) problems.push(`duplicate entry for id ${e.id}`); seen.add(e.id);
    if (!DECISIONS.has(e.decision)) problems.push(`id ${e.id}: bad decision ${e.decision}`);
    if (e.decision === 'APPROVE' && !e.url) problems.push(`id ${e.id}: APPROVE without url`);
    if (e.decision === 'APPROVE' && !e.sha256) problems.push(`id ${e.id}: APPROVE not bound to a fingerprint (url-only)`);
    if (queue) {
      const cur = current.get(e.id);
      if (!cur) changed.push({ id: e.id, title: e.title, why: 'no longer an INCLUDED identity' });
      else if (e.sha256 ? cur.sha256 !== e.sha256 : cur.url !== e.url) changed.push({ id: e.id, title: e.title, decision: e.decision, why: 'artwork changed since decision' });
    }
  }
  console.log(JSON.stringify({ entries: ledger.entries.length, counts: ledger.counts || {}, history: (ledger.history || []).length, problems, changedSinceDecision: changed }, null, 2));
  process.exit(problems.length ? 1 : 0);
} else {
  console.error('usage: node tools/cover-approval-ledger.mjs apply <decisions.json> [--by owner] [--dry-run] | check');
  process.exit(2);
}
