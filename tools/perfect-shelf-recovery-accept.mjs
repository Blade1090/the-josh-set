// Operation Perfect Shelf (issue #147): record the owner's replacement-candidate decisions.
//
//   node tools/perfect-shelf-recovery-accept.mjs <candidates-export.json> [--dry-run]
//
// Input is an export from tools/cover-candidate-gallery.html (batch tweak-<n> or replace-<n>). Checks, per decision:
//   ACCEPT        the identity is still a REPLACE-type owner decision in the ledger (never overrides APPROVE),
//                 the image was offered in the campaign file with that sha256, it loaded in the owner's
//                 browser, and a fresh download still has exactly that sha256.
//                 For a tweak, the source image must also still have the recipe's sha256.
//   NONE_SUITABLE the rejected fingerprints are stored so later research passes skip those images; a
//                 rejected tweak moves the identity to the replacement batch on the next tweak run.
//   SUGGEST       the URL is queued for the next research pass (it is not an approval).
//   DEFER         recorded only.
// Writes audit-out/perfect-shelf/recovery/<batch>-owner-decisions.json (merged by identity).
// Accepted images are staged for a separate, owner-approved promotion into the runtime cover layers;
// this tool changes no production artwork. Exits 1 if any decision is rejected.
import fs from 'node:fs';
import { fetchFingerprint } from './lib/perfect-shelf.mjs';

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

const fromGallery = exp.tool === 'tools/cover-candidate-gallery.html';
const ledgerById = new Map(ledger.entries.map((e) => [e.id, e]));
const targetById = new Map(cand.units.map((u) => [u.id, u]));
const ok = [], rejected = [];
for (const d of exp.decisions || []) {
  const t = targetById.get(d.id);
  const bad = (why) => rejected.push({ id: d.id, title: d.title, decision: d.decision, why });
  if (!t) { bad('identity is not a target of this campaign'); continue; }
  if (!['ACCEPT', 'NONE_SUITABLE', 'SUGGEST', 'DEFER'].includes(d.decision)) { bad('unknown decision'); continue; }
  const led = ledgerById.get(d.id);
  if (!led || !['REPLACE', 'REPLACE_SOURCE', 'TWEAK_CURRENT'].includes(led.decision)) { bad(`ledger decision is ${led?.decision || 'none'}, not a REPLACE-type decision`); continue; }
  const entry = { id: d.id, title: t.title, decision: d.decision, note: d.note || null, decidedAt: d.decidedAt || exp.exportedAt?.slice(0, 10), decidedBy: 'owner', export: file.split(/[\\/]/).pop() };
  if (d.decision === 'ACCEPT') {
    const c = t.candidates.find((x) => x.sha256 === d.sha256);
    if (!c || c.imageUrl !== d.imageUrl) { bad('image was not offered for this identity with that fingerprint'); continue; }
    if (!fromGallery || (exp.browserProbe || {})[d.sha256] !== 'ok') { bad('image never loaded in the owner\'s browser'); continue; }
    const f = await fetchFingerprint(c.imageUrl);
    if (f.error) { bad(`image cannot be downloaded now (${f.error})`); continue; }
    if (f.sha256 !== c.sha256) { bad('image bytes changed since screening'); continue; }
    if (c.recipe) {
      const s = await fetchFingerprint(c.recipe.sourceUrl);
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
const result = { applied: ok.length, rejected: rejected.length, byDecision: ok.reduce((m, e) => ({ ...m, [e.decision]: (m[e.decision] || 0) + 1 }), {}), rejectedDetail: rejected };
if (!dry) fs.writeFileSync(outPath, JSON.stringify({ ...prior, updatedAt: new Date().toISOString(), entries: [...merged.values()].sort((a, b) => a.id - b.id) }, null, 1));
console.log(JSON.stringify(result, null, 2));
process.exit(rejected.length ? 1 : 0);
