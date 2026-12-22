// Operation Perfect Shelf (#147): turn an owner approval-page export into a replace-<n> batch that
// tools/perfect-shelf-promote.mjs can promote.
//
//   node tools/cover-batch-import.mjs <approval page.html> <decisions.json> <batch number> [--dry-run]
//
// The self-contained approval pages (docs/cover-approval-batch-*.html on the research branch) are not the candidate
// gallery, so tools/perfect-shelf-recovery-accept.mjs rightly refuses their exports. This importer applies the same
// image rules and records the page as the source of the decision:
//   - the image must have been offered on that page for that identity with exactly that URL and sha256;
//   - a fresh download must still have exactly that sha256 (a corrected crop is embedded in the page byte for byte with its
//     recipe; it is unpacked to audit-out/perfect-shelf/work/salvage, and its source must still match the recipe);
//   - an existing owner APPROVE in the ledger for a different image is never overridden.
// APPROVE becomes ACCEPT; REPLACE_SOURCE becomes NONE_SUITABLE (the refused fingerprint is kept); identities without
// a decision are listed and left alone. Nothing is written if any decision fails.
import fs from 'node:fs';
import { coverInputsHash, fetchFingerprint, sha256 } from './lib/perfect-shelf.mjs';
const [page, file, n] = process.argv.slice(2).filter((a) => !a.startsWith('--')), dry = process.argv.includes('--dry-run');
if (!/^\d+$/.test(n || '')) { console.error('usage: node tools/cover-batch-import.mjs <page.html> <decisions.json> <batch number> [--dry-run]'); process.exit(2); }
const read = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));
const html = fs.readFileSync(page, 'utf8'), at = html.indexOf('const D=') + 8;
const D = JSON.parse(html.slice(at, html.indexOf(';const K=', at)));
const offered = new Map(D.s.flatMap((s) => s.rows.map((r) => [r.id, { ...r, section: s.key }])));
const exp = read(file), ledger = new Map(read('audit-out/cover-approval-ledger.json').entries.map((e) => [e.id, e]));
const hash = coverInputsHash(), batch = `replace-${n}`, exportName = file.split(/[\\/]/).pop(), pageName = page.split(/[\\/]/).pop();
const day = exp.decidedAt || exp.batch.match(/\d{4}-\d\d-\d\d/)[0], entries = [], units = [], bad = [], seen = new Set();
const jobs = exp.decisions.flatMap((d) => d.ids.map((id) => ({ ...d, id })));
const work = async (d) => {
  const r = offered.get(d.id), m = r?.imgs.find((i) => i.url === d.url && i.sha256 === d.sha256);
  if (seen.has(d.id)) return bad.push([d.id, 'decided twice']); seen.add(d.id);
  if (!m) return bad.push([d.id, 'image was not offered with that URL and fingerprint']);
  const led = ledger.get(d.id);
  if (d.decision === 'APPROVE' && led?.decision === 'APPROVE' && led.sha256 !== d.sha256) return bad.push([d.id, 'ledger already approves another image']);
  const base = { id: d.id, title: r.title, note: d.note || null, decidedAt: day, decidedBy: 'owner', export: exportName, reviewPage: pageName, coverInputsHash: hash };
  const [width, height] = m.size.split('×').map(Number);
  const cand = r.imgs.map((i) => ({ source: i.from.toLowerCase(), match: 'exact', sourcePage: i.page || null, imageUrl: i.url, sha256: i.sha256, ...(i.recipe ? { recipe: i.recipe } : {}), width: +i.size.split('×')[0], height: +i.size.split('×')[1] }));
  units.push({ unit: `replace:${d.id}`, identities: [{ id: d.id, title: r.title }], id: d.id, title: r.title, bucket: 'owner approval page', note: r.note, candidates: cand });
  if (d.decision === 'REPLACE_SOURCE') return entries.push({ ...base, decision: 'NONE_SUITABLE', rejectedSha256: [d.sha256] });
  if (d.decision === 'DEFER') return entries.push({ ...base, decision: 'DEFER' });
  if (d.decision !== 'APPROVE') return bad.push([d.id, `unknown decision ${d.decision}`]);
  if (m.recipe) {
    const raw = Buffer.from(m.src.slice(m.src.indexOf(',') + 1), 'base64');
    if (sha256(raw) !== d.sha256) return bad.push([d.id, 'embedded crop does not match its fingerprint']);
    if (!dry) { fs.mkdirSync(d.url.replace(/[^/]+$/, ''), { recursive: true }); fs.writeFileSync(d.url, raw); }
  }
  const f = m.recipe ? await fetchFingerprint(m.recipe.sourceUrl, undefined, { expect: m.recipe.sourceSha256 }) : await fetchFingerprint(d.url, undefined, { expect: d.sha256 });
  if (f.error) return bad.push([d.id, `download failed: ${f.error}`]);
  if (f.sha256 !== (m.recipe?.sourceSha256 || d.sha256)) return bad.push([d.id, 'image bytes changed since review']);
  entries.push({ ...base, ...(m.recipe ? { recipe: m.recipe } : {}), decision: 'ACCEPT', imageUrl: d.url, sha256: d.sha256, source: m.from.toLowerCase(), sourcePage: m.page || null, width, height, verifiedAt: new Date().toISOString() });
};
const q = [...jobs]; await Promise.all([1, 2, 3, 4].map(async () => { while (q.length) await work(q.shift()); }));
const undecided = [...offered.values()].filter((r) => r.section !== 'd' && !seen.has(r.id)).map((r) => ({ id: r.id, title: r.title }));
const count = entries.reduce((a, e) => ({ ...a, [e.decision]: (a[e.decision] || 0) + 1 }), {});
console.log(JSON.stringify({ batch, offered: offered.size, decided: jobs.length, count, undecided, rejected: bad, written: !dry && !bad.length }, null, 1));
if (bad.length) process.exit(1);
if (!dry) {
  const R = 'audit-out/perfect-shelf/recovery', by = (a, b) => a.id - b.id;
  fs.writeFileSync(`${R}/${batch}-candidates.json`, JSON.stringify({ summary: { batch, reviewPage: pageName, undecided }, coverInputsHash: hash, units: units.sort(by) }, null, 1) + '\n');
  fs.writeFileSync(`${R}/${batch}-owner-decisions.json`, JSON.stringify({ about: 'Owner decisions from a self-contained approval page. ACCEPT entries are staged for promotion.', batch, updatedAt: new Date().toISOString(), entries: entries.sort(by) }, null, 1) + '\n');
}
