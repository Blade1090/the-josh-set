// Turn a filled-in HLTB owner checklist (audit-out/hltb-owner-checklist-*.csv) into ADD_OWNER_HLTB decisions.
//
//   node tools/hltb-owner-import.mjs <filled-checklist.csv> [--dry-run]
//
// HowLongToBeat forbids automated retrieval, so a person opens each hltbUrl, confirms it is this PS4
// game and version, and types the hours (main required; extras/completionist optional) and their name
// (reviewer). Rows without main are skipped. A row whose versionCheck is empty is refused: the version
// must be WIKIDATA_PS4_LISTED (prefilled) or CURATOR_CONFIRMED (set by the reviewer). Decisions are
// appended to audit-out/hltb-research-decisions.json; tools/hltb-research-build.mjs then validates every
// one against the runtime census and its guard (see that file) before anything reaches the layer.
import fs from 'node:fs';
const [file] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const DRY = process.argv.includes('--dry-run');
if (!file) { console.error('usage: node tools/hltb-owner-import.mjs <filled-checklist.csv> [--dry-run]'); process.exit(2); }
const parse = (s) => { const rows = []; let f = '', r = [], q = false; for (let i = 0; i < s.length; i++) { const c = s[i];
  if (q) { if (c === '"' && s[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
  else if (c === '"') q = true; else if (c === ',') { r.push(f); f = ''; }
  else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; r.push(f); rows.push(r); r = []; f = ''; } else f += c; }
  if (f || r.length) { r.push(f); rows.push(r); } return rows.filter((x) => x.some((v) => v.trim())); };
const [head, ...body] = parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const num = (v) => (v == null || String(v).trim() === '' ? null : Number(String(v).trim()));
const out = [], problems = [];
for (const cells of body) {
  const r = Object.fromEntries(head.map((k, i) => [k, cells[i] ?? '']));
  if (!String(r.main).trim()) continue;
  const d = { id: Number(r.id), title: r.title, action: 'ADD_OWNER_HLTB', hltbId: Number(r.hltbId), main: num(r.main), extras: num(r.extras), completionist: num(r.completionist),
    versionCheck: r.versionCheck.trim(), reviewer: r.reviewer.trim(),
    evidence: `Owner read ${r.hltbUrl.trim()} (HLTB id via Wikidata P2816 ${r.wikidata.trim()}); version: ${r.versionCheck.trim()}${r.notes.trim() ? `; ${r.notes.trim()}` : ''}` };
  if (!d.versionCheck) problems.push(`${d.id} ${d.title}: versionCheck is empty (set CURATOR_CONFIRMED after checking the version)`);
  else if (!d.reviewer) problems.push(`${d.id} ${d.title}: reviewer is empty`);
  else out.push(d);
}
if (problems.length) { console.error(problems.join('\n')); console.error('nothing written'); process.exit(1); }
const p = 'audit-out/hltb-research-decisions.json', book = JSON.parse(fs.readFileSync(p, 'utf8'));
const have = new Set(book.decisions.filter((x) => x.action === 'ADD_OWNER_HLTB').map((x) => x.id));
const fresh = out.filter((d) => !have.has(d.id));
console.log(JSON.stringify({ filled: out.length, new: fresh.length, alreadyRecorded: out.length - fresh.length, dryRun: DRY }));
if (!DRY && fresh.length) { book.decisions.push(...fresh); fs.writeFileSync(p, JSON.stringify(book, null, 1) + '\n'); console.log('appended; now run node tools/hltb-research-build.mjs (it validates and guards every decision)'); }
