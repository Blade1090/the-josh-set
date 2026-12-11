// Build hltb-v105-research.js from audit-out/hltb-research-decisions.json + GameEye candidates.
//
// Usage: node tools/hltb-research-build.mjs [--check] [qa.json] [audit-out/gameye-hltb-candidates.json]
//   --check  compute and verify everything, print the summary, write nothing.
//
// 1. Keeps every recorded ADD_GAMEYE decision exactly as recorded, and adds new ADD_GAMEYE decisions
//    from the candidates for identities that have none: an identity with no verified timing gets
//    GameEye's mirrored HLTB hours only when every exact normalized PS4 match that carries HLTB data
//    agrees (all main values within 10%); otherwise it is left for review (GAMEYE_REVIEW). Manual
//    decisions (VERIFY_EXISTING / REJECT_LIKELY / WITHHOLD_LIKELY / CHANGE_* / REJECT_*) are preserved.
// 2. Writes the runtime layer. It keys rows by the exact HLTB map key hltbFor() resolves, never
//    alters a row that already carries verified timing (only VERIFY_EXISTING may upgrade q on a
//    LIKELY row), and fills times only where none exist.
//
// Rebuild guard (2026-12-11). Earlier versions regenerated ADD_GAMEYE only from identities present in
// the QA audit, so a rebuild against an audit older than the census silently dropped verified timings
// (49 Data Batch 001 timings were exposed this way). Now:
//   - a recorded ADD_GAMEYE decision survives a rebuild even if its identity is missing from the QA
//     audit or the candidates file; fresh candidates never overwrite it;
//   - before writing, every verified row in the current hltb-v105-research.js must still be present
//     with identical values in the new layer, and every recorded ADD_GAMEYE id must still be there.
//     The only way to drop or change one is an explicit evidenced decision for that id:
//     REJECT_VERIFIED (drop) or CHANGE_VERIFIED with main/extras/completionist (replace).
//   - on any violation the build exits 1 and writes nothing.
import fs from 'node:fs';

const args = process.argv.slice(2);
const CHECK = args.includes('--check');
const [qaArg, candArg] = args.filter((a) => !a.startsWith('--'));
const qaPath = qaArg || 'audit-out/hltb-runtime-qa.pre-v105.json'; // audit WITHOUT this layer
const candPath = candArg || 'audit-out/gameye-hltb-candidates.json';
const decPath = 'audit-out/hltb-research-decisions.json';
const layerPath = 'hltb-v105-research.js';
const qa = JSON.parse(fs.readFileSync(qaPath, 'utf8'));
const rowsById = new Map(qa.rows.map((r) => [r.id, r]));
const cand = fs.existsSync(candPath) ? JSON.parse(fs.readFileSync(candPath, 'utf8')) : {};
const book = JSON.parse(fs.readFileSync(decPath, 'utf8'));
const norm = (s) => String(s ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[’'`]/g, '').replaceAll('&', ' and ').match(/[a-z0-9]+/g)?.join(' ') || '';
const readLayer = (src) => { const i = src.indexOf('const rows='), j = src.indexOf(';const VERIFIED'); return i < 0 || j < 0 ? null : JSON.parse(src.slice(i + 11, j)); };
const prevLayer = fs.existsSync(layerPath) ? readLayer(fs.readFileSync(layerPath, 'utf8')) : [];
if (!prevLayer) { console.error(`Cannot parse ${layerPath}; refusing to overwrite it.`); process.exit(1); }

const explicit = new Map(book.decisions.filter((d) => ['REJECT_VERIFIED', 'CHANGE_VERIFIED'].includes(d.action) && d.evidence).map((d) => [d.id, d]));
const recorded = book.decisions.filter((d) => d.action === 'ADD_GAMEYE');
const recordedIds = new Set(recorded.map((d) => d.id));
const manual = book.decisions.filter((d) => d.action !== 'ADD_GAMEYE' && d.action !== 'GAMEYE_REVIEW');
const manualIds = new Set(manual.map((d) => d.id));

const fresh = [], reviews = [];
for (const c of Object.values(cand)) {
  const r = rowsById.get(c.id);
  if (!r || manualIds.has(c.id) || recordedIds.has(c.id) || r.class !== 'NO_VERIFIED_MATCH') continue;
  const timed = c.matches.filter((m) => [m.main, m.extras, m.completionist].some((v) => v != null));
  if (!timed.length) continue;
  const mains = timed.map((m) => m.main).filter((v) => v != null);
  const spread = mains.length ? (Math.max(...mains) - Math.min(...mains)) / Math.min(...mains) : 0;
  const sigs = new Map();
  for (const m of timed) { const k = JSON.stringify([m.main, m.extras, m.completionist]); sigs.set(k, (sigs.get(k) || 0) + 1); }
  const [best] = [...sigs.entries()].sort((a, b) => b[1] - a[1]);
  const [a, e, cpl] = JSON.parse(best[0]);
  const src = timed.find((m) => JSON.stringify([m.main, m.extras, m.completionist]) === best[0]);
  const entry = { id: c.id, title: c.title, matchedTitle: src.gameyeTitle, gameyeId: src.gameyeId, main: a, extras: e, completionist: cpl,
    evidence: `GameEye PS4 item ${src.gameyeId} ("${src.gameyeTitle}") exact normalized title/alias match; HLTB block main_story/main_sides/completionist (seconds -> hours); ${timed.length} PS4 record(s) with HLTB data${sigs.size > 1 ? `, ${sigs.size} distinct value sets, main spread ${(spread * 100).toFixed(1)}%` : ', all identical'}` };
  if (spread > 0.10) reviews.push({ ...entry, action: 'GAMEYE_REVIEW', evidence: entry.evidence + ' -- conflicting values, not applied' });
  else fresh.push({ ...entry, action: 'ADD_GAMEYE' });
}
const adds = [...recorded.filter((d) => !explicit.has(d.id)), ...fresh].sort((a, b) => a.id - b.id);
book.decisions = [...manual, ...adds, ...reviews];

// Runtime rows: [hltbKey, title, a, e, c, q, matchedTitle, source]
const prevByTitle = new Map(prevLayer.map((row) => [row[1], row]));
const problems = [], layer = [];
for (const d of book.decisions) {
  const r = rowsById.get(d.id);
  const title = r?.title ?? d.title;
  if (d.action === 'ADD_GAMEYE' || (d.action === 'CHANGE_VERIFIED' && d.evidence && [d.main, d.extras, d.completionist].some((v) => v != null))) {
    layer.push([norm(title), title, d.main ?? null, d.extras ?? null, d.completionist ?? null, 'GAMEYE_HLTB', d.matchedTitle, d.gameyeId ? `GAMEYE:${d.gameyeId}` : d.evidence]);
    continue;
  }
  if (!['VERIFY_EXISTING', 'REJECT_LIKELY', 'WITHHOLD_LIKELY'].includes(d.action)) continue;
  // The exact key hltbFor() resolves (may be an alias key) comes from the audit; an identity the
  // audit does not know keeps the key its previous layer row used.
  const key = r ? (r.hltbKey || norm(r.title)) : prevByTitle.get(title)?.[0];
  if (!key) { problems.push(`decision ${d.action} for id ${d.id} (${title}) has no audit row and no previous layer row`); continue; }
  if (d.action === 'VERIFY_EXISTING') layer.push([key, title, null, null, null, d.kind, null, 'curator review 2026-09-28']);
  else if (d.action === 'REJECT_LIKELY') layer.push([key, title, null, null, null, 'REJECTED_MAPPING', d.matchedTitle, d.evidence]);
  else layer.push([key, title, null, null, null, 'HLTB_NO_VERIFIED_MATCH', d.matchedTitle, d.evidence]);
}

// Guard: nothing verified may disappear or change without an explicit evidenced decision.
const VERIFIED = new Set(['AUTO_OK', 'WEB_OK', 'MANUAL_OK', 'INHERITED_OK', 'GAMEYE_HLTB']);
const exemptKeys = new Set([...explicit.values()].map((d) => norm(rowsById.get(d.id)?.title ?? d.title)));
const newByKey = new Map(layer.map((row) => [row[0], row]));
for (const row of prevLayer) {
  if (!VERIFIED.has(row[5]) || exemptKeys.has(row[0])) continue;
  const now = newByKey.get(row[0]);
  if (!now) problems.push(`verified row would be dropped: ${row[1]} (${row[0]})`);
  else if (JSON.stringify(now) !== JSON.stringify(row)) problems.push(`verified row would change: ${row[1]}: ${JSON.stringify(row.slice(2, 7))} -> ${JSON.stringify(now.slice(2, 7))}`);
}
const addIds = new Set(adds.map((d) => d.id));
for (const d of recorded) if (!addIds.has(d.id) && !explicit.has(d.id)) problems.push(`ADD_GAMEYE decision would be dropped: ${d.id} ${d.title}`);
const summary = { manual: manual.length, addGameye: adds.length, carriedForward: adds.length - fresh.length, newGameye: fresh.length, gameyeReview: reviews.length, layerRows: layer.length, previousLayerRows: prevLayer.length, mode: CHECK ? 'check' : 'write' };
if (problems.length) {
  console.error(`HLTB rebuild guard: ${problems.length} problem(s); nothing written.\n` + problems.slice(0, 50).map((p) => '  - ' + p).join('\n'));
  console.error(JSON.stringify(summary, null, 2));
  process.exit(1);
}
const js = `// ShelfCheck v1.05 HLTB research layer. Generated by tools/hltb-research-build.mjs from
// audit-out/hltb-research-decisions.json -- edit the decisions, not this file.
// GAMEYE_HLTB rows are HowLongToBeat hours mirrored by GameEye for an exact PS4 title match.
// Rows never overwrite verified timing: they fill empty records, upgrade reviewed LIKELY rows,
// or remove a mapping a curator rejected.
(()=>{const rows=${JSON.stringify(layer)};const VERIFIED=new Set(['AUTO_OK','WEB_OK','MANUAL_OK','INHERITED_OK','GAMEYE_HLTB']);const timed=d=>d&&[d.a,d.e,d.c].some(v=>v!=null);let tries=0,t=setInterval(()=>{if(typeof HLTB==='undefined'||typeof norm!=='function'||!hltbReady){if(++tries>200)clearInterval(t);return}clearInterval(t);let n=0;for(const [k,title,a,e,c,q,m,src] of rows){const old=HLTB.get(k);if(timed(old)&&VERIFIED.has(old.q))continue;if(q==='MANUAL_OK'||q==='INHERITED_OK'){if(timed(old)){HLTB.set(k,{...old,q,src});n++}continue}if(q==='REJECTED_MAPPING'||q==='HLTB_NO_VERIFIED_MATCH'){HLTB.set(k,{t:title,q,rejected:m,note:src});n++;continue}if(timed(old))continue;const d={...(old||{}),t:title,m,q,src};if(a!=null)d.a=a;if(e!=null)d.e=e;if(c!=null)d.c=c;HLTB.set(k,d);n++}console.info('ShelfCheck HLTB v1.05 research layer applied:',n,'records');},50)})();
`;
if (!CHECK) {
  fs.writeFileSync(decPath, JSON.stringify(book, null, 1));
  fs.writeFileSync(layerPath, js);
}
console.log(JSON.stringify(summary, null, 2));
