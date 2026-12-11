// Operation Perfect Shelf (issue #147): build the recovery target list for a campaign.
//
//   node tools/perfect-shelf-recovery-targets.mjs <handoff.json> [campaign=001]
//
// Targets are identities whose owner decision needs a new source: REPLACE_SOURCE, or a pre-split REPLACE that
// audit-out/perfect-shelf/recovery/replace-classification.json (tools/perfect-shelf-tweak.py) reads as
// REPLACE_SOURCE, with art unchanged since the decision (REPLACE_PENDING in the current review queue).
// TWEAK_CURRENT identities are handled by the tweak batch instead. Owner approvals and deferrals are never
// targets. Each target carries its runtime-census aliases and the physical packages it belongs to, so
// compilation members can share one verified package front. The handoff only contributes priority and
// supplied candidate images; it is not a decision source (decisions come from the ledger).
// Output: audit-out/perfect-shelf/work/recovery-targets-<campaign>.json (scratch, gitignored).
import fs from 'node:fs';
import { loadRuntimeCensus } from './lib/runtime-census.mjs';

const [handoffPath, campaign = '001'] = process.argv.slice(2);
if (!handoffPath) { console.error('usage: node tools/perfect-shelf-recovery-targets.mjs <handoff.json> [campaign]'); process.exit(2); }
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const handoff = read(handoffPath);
const ledger = read('audit-out/cover-approval-ledger.json');
const queue = read('audit-out/perfect-shelf/review-queue.json');
const census = await loadRuntimeCensus();
const CLASS = 'audit-out/perfect-shelf/recovery/replace-classification.json';
if (!fs.existsSync(CLASS)) { console.error('run python tools/perfect-shelf-tweak.py first'); process.exit(2); }
const pathById = new Map(read(CLASS).entries.map((e) => [e.id, e.path]));

const unitById = new Map();
for (const u of queue.units) for (const x of u.identities) unitById.set(x.id, { u, x });
const hintById = new Map();
for (const q of handoff.recovery_queue || []) for (const id of q.owner_decision.ids) hintById.set(id, q);
const packagesById = new Map();
for (const p of census.ctx.productMap.values()) {
  const ids = [...new Set(p.ids || [])];
  for (const id of ids) { if (!packagesById.has(id)) packagesById.set(id, []); packagesById.get(id).push({ key: p.key, title: p.title, ids }); }
}

const targets = [], skipped = [];
for (const e of ledger.entries.filter((x) => ['REPLACE', 'REPLACE_SOURCE', 'TWEAK_CURRENT'].includes(x.decision))) {
  if (pathById.get(e.id) !== 'REPLACE_SOURCE') { skipped.push({ id: e.id, title: e.title, why: `classified ${pathById.get(e.id) || 'unclassified'}` }); continue; }
  const cur = unitById.get(e.id);
  if (!cur || cur.x.approval !== 'REPLACE_PENDING') { skipped.push({ id: e.id, title: e.title, why: cur ? `queue state ${cur.x.approval}` : 'not in current queue' }); continue; }
  const hint = hintById.get(e.id);
  targets.push({
    id: e.id, title: e.title, aliases: census.aliasesById.get(e.id) || [],
    priority: hint?.priority ?? 3, reason: e.reason, bucket: cur.u.bucket,
    current: { url: cur.x.url, sha256: cur.u.sha256, source: cur.u.source, display: cur.u.display, auto: cur.u.auto, autoReason: cur.u.autoReason, width: cur.u.width, height: cur.u.height },
    packages: (packagesById.get(e.id) || []).filter((p) => p.ids.length > 1).map((p) => ({ ...p, memberTitles: p.ids.map((i) => census.byId.get(i)?.title) })),
    suppliedCandidates: (hint?.candidate_images || []).filter((c) => c.identity_id === e.id),
  });
}
targets.sort((a, b) => a.priority - b.priority || a.title.localeCompare(b.title));
const out = { campaign, generatedAt: new Date().toISOString(), handoff: handoffPath.split(/[\\/]/).pop(), coverInputsHash: queue.coverInputsHash,
  counts: { targets: targets.length, byPriority: targets.reduce((m, t) => ({ ...m, [t.priority]: (m[t.priority] || 0) + 1 }), {}), skipped: skipped.length },
  packageHints: handoff.package_deduplication_hints || [], skipped, targets };
fs.mkdirSync('audit-out/perfect-shelf/work', { recursive: true });
fs.writeFileSync(`audit-out/perfect-shelf/work/recovery-targets-${campaign}.json`, JSON.stringify(out, null, 1));
console.log(JSON.stringify(out.counts), 'packaged targets:', targets.filter((t) => t.packages.length).map((t) => `${t.id}:${t.packages.map((p) => p.title).join('|')}`).join('; '));
