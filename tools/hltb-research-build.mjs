// Build hltb-v105-research.js from audit-out/hltb-research-decisions.json + GameEye candidates.
//
// Usage: node tools/hltb-research-build.mjs [--check] [--census-repo=<dir>] [qa.json] [audit-out/gameye-hltb-candidates.json]
//   --check  compute and verify everything, print the summary, write nothing.
//   --census-repo  repository whose runtime census validates explicit decisions (default: current directory).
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
//   - explicit decisions are validated first: each needs non-empty evidence and a title matching the
//     identity; CHANGE_VERIFIED needs at least one positive hour value and only ever replaces (a
//     change that would leave no row is refused); two or more explicit decisions for one id are a
//     conflict. A malformed or conflicting decision authorizes nothing and fails the build.
//   - explicit decisions are checked against the finalized runtime census (tools/lib/runtime-census.mjs,
//     the same identity map the app builds), not against the QA audit or candidate files, which can be
//     stale: the id must be a census identity and the title must be its title or one of its aliases.
//     If the census cannot be loaded, explicit decisions authorize nothing.
//   - on any violation the build exits 1 and writes nothing.
//
// Owner-read HLTB timings (2026-12-14, Wikidata-assisted pass approved by Josh). HowLongToBeat forbids
// automated retrieval, so a person reads the page and records ADD_OWNER_HLTB:
//   { id, title, action:'ADD_OWNER_HLTB', hltbId, main, extras?, completionist?, versionCheck, evidence, reviewer }
// Validated like the other explicit decisions (census id + title/alias, non-empty evidence), plus: integer
// hltbId named in the evidence as howlongtobeat.com/game/<hltbId>; main a positive number, extras and
// completionist positive or null; versionCheck WIKIDATA_PS4_LISTED or CURATOR_CONFIRMED (exact game and
// version checked before import); a non-empty human reviewer; and the identity must have no verified
// timing yet (use CHANGE_VERIFIED to replace one). Rows are written with q OWNER_HLTB and are protected
// by the same guard as every other verified row.
//
// Secondary figures (curator ruling 2026-12-22): ADD_SECONDARY_HLTB records HowLongToBeat hours read on another site that
// credits HowLongToBeat: { id, title, action, hltbId, main, extras?, completionist?, sourceName, sourceUrl, evidence, approvedBy }.
// They are written with q SECONDARY_HLTB, which the app labels as a secondary source and which is never a verified state.
// They only fill an identity with no timing; an ADD_OWNER_HLTB or ADD_GAMEYE for the same id replaces them.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const CHECK = args.includes('--check');
const censusRepo = path.resolve(args.find((a) => a.startsWith('--census-repo='))?.slice(14) || '.');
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

const problems = [];
const recorded = book.decisions.filter((d) => d.action === 'ADD_GAMEYE');
// Explicit REJECT_VERIFIED / CHANGE_VERIFIED decisions: only valid, unconflicted ones authorize anything.
const rejects = new Map(), changes = new Map(), ownerAdds = new Map(), secondary = new Map();
const VERIFIED_Q = new Set(['AUTO_OK', 'WEB_OK', 'MANUAL_OK', 'INHERITED_OK', 'GAMEYE_HLTB', 'OWNER_HLTB']);
{
  const explicitDecisions = book.decisions.filter((x) => ['REJECT_VERIFIED', 'CHANGE_VERIFIED', 'ADD_OWNER_HLTB', 'ADD_SECONDARY_HLTB'].includes(x.action));
  // Identity map: the finalized runtime census, which every rebuild can regenerate from the repository.
  let census = null;
  if (explicitDecisions.length) {
    try {
      const { loadRuntimeCensus } = await import(pathToFileURL(path.join(censusRepo, 'tools/lib/runtime-census.mjs')).href);
      census = await loadRuntimeCensus({ repo: censusRepo });
    } catch (e) { problems.push(`cannot load the runtime census from ${censusRepo} to validate explicit decisions (${e.message}); none were applied`); }
  }
  const byId = new Map();
  for (const d of census ? explicitDecisions : []) {
    const label = `${d.action} for id ${d.id} (${d.title ?? 'no title'})`;
    const why = [];
    if (!Number.isInteger(d.id)) why.push('id is not an integer');
    if (typeof d.evidence !== 'string' || !d.evidence.trim()) why.push('missing evidence');
    if (typeof d.title !== 'string' || !norm(d.title)) why.push('missing title');
    if (Number.isInteger(d.id) && !census.byId.has(d.id)) why.push(`unknown census id ${d.id}`);
    else if (Number.isInteger(d.id) && typeof d.title === 'string' && norm(d.title)) {
      const names = [census.byId.get(d.id).title, ...(census.aliasesById.get(d.id) || [])];
      if (!names.some((t) => norm(t) === norm(d.title))) why.push(`title does not match census id ${d.id} ("${names[0]}")`);
    }
    if (d.action === 'CHANGE_VERIFIED') {
      const vals = [d.main, d.extras, d.completionist];
      if (vals.some((v) => v != null && !(typeof v === 'number' && Number.isFinite(v) && v > 0))) why.push('hour values must be positive numbers or null');
      if (!vals.some((v) => v != null)) why.push('no replacement hours (a change cannot delete; use REJECT_VERIFIED)');
    }
    if (d.action === 'ADD_OWNER_HLTB') {
      const pos = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
      if (!pos(d.main)) why.push('main must be a positive number');
      if ([d.extras, d.completionist].some((v) => v != null && !pos(v))) why.push('extras/completionist must be positive numbers or null');
      if (!Number.isInteger(d.hltbId) || d.hltbId <= 0) why.push('hltbId must be a positive integer');
      else if (typeof d.evidence === 'string' && !d.evidence.includes(`howlongtobeat.com/game/${d.hltbId}`)) why.push(`evidence must cite howlongtobeat.com/game/${d.hltbId}`);
      if (!['WIKIDATA_PS4_LISTED', 'CURATOR_CONFIRMED'].includes(d.versionCheck)) why.push('versionCheck must be WIKIDATA_PS4_LISTED or CURATOR_CONFIRMED');
      if (typeof d.reviewer !== 'string' || !d.reviewer.trim()) why.push('missing reviewer');
      const prevRow = prevLayer.find((row) => row[0] === norm(census?.byId.get(d.id)?.title ?? d.title));
      const auditRow = rowsById.get(d.id);
      if ((prevRow && VERIFIED_Q.has(prevRow[5]) && prevRow[5] !== 'OWNER_HLTB') || (auditRow && auditRow.class === 'VERIFIED' && !(prevRow && prevRow[5] === 'OWNER_HLTB'))) why.push('identity already has a verified timing (use CHANGE_VERIFIED)');
    }
    if (d.action === 'ADD_SECONDARY_HLTB') {
      const pos = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0;
      if (!pos(d.main)) why.push('main must be a positive number');
      if ([d.extras, d.completionist].some((v) => v != null && !pos(v))) why.push('extras/completionist must be positive numbers or null');
      if (!Number.isInteger(d.hltbId) || d.hltbId <= 0) why.push('hltbId must be a positive integer');
      if (typeof d.sourceName !== 'string' || !d.sourceName.trim() || !/^https:\/\//.test(d.sourceUrl || '')) why.push('missing sourceName or sourceUrl');
      else if (/howlongtobeat\.com/i.test(d.sourceUrl)) why.push('sourceUrl must be the secondary page that was read');
      if (typeof d.approvedBy !== 'string' || !d.approvedBy.trim()) why.push('missing approvedBy');
      const auditRow = rowsById.get(d.id), prevRow = prevLayer.find((row) => row[0] === norm(census?.byId.get(d.id)?.title ?? d.title));
      if ((prevRow && VERIFIED_Q.has(prevRow[5]) && !book.decisions.some((x) => x.id === d.id && ['ADD_OWNER_HLTB', 'ADD_GAMEYE'].includes(x.action))) || auditRow?.class === 'VERIFIED') why.push('identity already has a verified timing');
    }
    if (why.length) { problems.push(`malformed ${label}: ${why.join('; ')}`); continue; }
    byId.set(d.id, [...(byId.get(d.id) || []), d]);
  }
  for (const [id, all] of byId) {
    const sec = all.filter((d) => d.action === 'ADD_SECONDARY_HLTB'), ds = all.filter((d) => d.action !== 'ADD_SECONDARY_HLTB');
    if (sec.length > 1) { problems.push(`conflicting explicit decisions for id ${id}: ${sec.length} ADD_SECONDARY_HLTB`); continue; }
    if (!ds.length) { if (!recorded.some((d) => d.id === id)) secondary.set(id, sec[0]); continue; }   // anything better replaces it
    if (ds.length > 1) { problems.push(`conflicting explicit decisions for id ${id}: ${ds.map((d) => d.action).join(', ')}`); continue; }
    (ds[0].action === 'REJECT_VERIFIED' ? rejects : ds[0].action === 'ADD_OWNER_HLTB' ? ownerAdds : changes).set(id, ds[0]);
  }
}
const explicitIds = new Set([...rejects.keys(), ...changes.keys()]);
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
const adds = [...recorded.filter((d) => !explicitIds.has(d.id)), ...fresh].sort((a, b) => a.id - b.id);
book.decisions = [...manual, ...adds, ...reviews];

// Runtime rows: [hltbKey, title, a, e, c, q, matchedTitle, source]
const prevByTitle = new Map(prevLayer.map((row) => [row[1], row]));
const layer = [];
for (const d of book.decisions) {
  const r = rowsById.get(d.id);
  const title = r?.title ?? d.title;
  if (ownerAdds.get(d.id) === d) {
    layer.push([norm(title), title, d.main, d.extras ?? null, d.completionist ?? null, 'OWNER_HLTB', d.matchedTitle ?? null, `HLTB:${d.hltbId}`]);
    continue;
  }
  if (d.action === 'ADD_SECONDARY_HLTB') {
    if (secondary.get(d.id) === d) layer.push([norm(title), title, d.main, d.extras ?? null, d.completionist ?? null, 'SECONDARY_HLTB', null, `HLTB:${d.hltbId} via ${d.sourceName}`]);
    continue;
  }
  if (d.action === 'ADD_GAMEYE' || changes.get(d.id) === d) {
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
const VERIFIED = VERIFIED_Q;
const keyOf = (d) => norm(rowsById.get(d.id)?.title ?? d.title);
const exemptKeys = new Set([...rejects.values()].map(keyOf)); // only a valid REJECT_VERIFIED may remove a row
const changeByKey = new Map([...changes.values()].map((d) => [keyOf(d), d]));
const newByKey = new Map(layer.map((row) => [row[0], row]));
for (const row of prevLayer) {
  if (!VERIFIED.has(row[5]) || exemptKeys.has(row[0])) continue;
  const now = newByKey.get(row[0]);
  const change = changeByKey.get(row[0]);
  if (change) {
    const want = [change.main ?? null, change.extras ?? null, change.completionist ?? null];
    if (!now || now[5] !== 'GAMEYE_HLTB' || JSON.stringify(now.slice(2, 5)) !== JSON.stringify(want)) problems.push(`CHANGE_VERIFIED for ${row[1]} does not produce its replacement row; refusing (a change never deletes)`);
    continue;
  }
  if (!now) problems.push(`verified row would be dropped: ${row[1]} (${row[0]})`);
  else if (JSON.stringify(now) !== JSON.stringify(row)) problems.push(`verified row would change: ${row[1]}: ${JSON.stringify(row.slice(2, 7))} -> ${JSON.stringify(now.slice(2, 7))}`);
}
// A secondary row may only disappear when a better timing takes its place.
for (const row of prevLayer) if (row[5] === 'SECONDARY_HLTB' && !newByKey.has(row[0])) problems.push(`secondary row would be dropped: ${row[1]}`);
const addIds = new Set(adds.map((d) => d.id));
for (const d of recorded) if (!addIds.has(d.id) && !explicitIds.has(d.id)) problems.push(`ADD_GAMEYE decision would be dropped: ${d.id} ${d.title}`);
const summary = { manual: manual.length, addGameye: adds.length, carriedForward: adds.length - fresh.length, newGameye: fresh.length, gameyeReview: reviews.length, layerRows: layer.length, previousLayerRows: prevLayer.length, mode: CHECK ? 'check' : 'write' };
if (problems.length) {
  console.error(`HLTB rebuild guard: ${problems.length} problem(s); nothing written.\n` + problems.slice(0, 50).map((p) => '  - ' + p).join('\n'));
  console.error(JSON.stringify(summary, null, 2));
  process.exit(1);
}
const js = `// ShelfCheck v1.05 HLTB research layer. Generated by tools/hltb-research-build.mjs from
// audit-out/hltb-research-decisions.json -- edit the decisions, not this file.
// GAMEYE_HLTB rows are HowLongToBeat hours mirrored by GameEye for an exact PS4 title match.
// SECONDARY_HLTB rows are HowLongToBeat hours shown by another site; the app labels them as a secondary source.
// Rows never overwrite verified timing: they fill empty records, upgrade reviewed LIKELY rows,
// or remove a mapping a curator rejected.
(()=>{const rows=${JSON.stringify(layer)};const VERIFIED=new Set(['AUTO_OK','WEB_OK','MANUAL_OK','INHERITED_OK','GAMEYE_HLTB','OWNER_HLTB']);const timed=d=>d&&[d.a,d.e,d.c].some(v=>v!=null);let tries=0,t=setInterval(()=>{if(typeof HLTB==='undefined'||typeof norm!=='function'||!hltbReady){if(++tries>200)clearInterval(t);return}clearInterval(t);let n=0;for(const [k,title,a,e,c,q,m,src] of rows){const old=HLTB.get(k);if(timed(old)&&VERIFIED.has(old.q))continue;if(q==='MANUAL_OK'||q==='INHERITED_OK'){if(timed(old)){HLTB.set(k,{...old,q,src});n++}continue}if(q==='REJECTED_MAPPING'||q==='HLTB_NO_VERIFIED_MATCH'){HLTB.set(k,{t:title,q,rejected:m,note:src});n++;continue}if(timed(old))continue;const d={...(old||{}),t:title,m,q,src};if(a!=null)d.a=a;if(e!=null)d.e=e;if(c!=null)d.c=c;HLTB.set(k,d);n++}console.info('ShelfCheck HLTB v1.05 research layer applied:',n,'records');},50)})();
`;
if (!CHECK) {
  fs.writeFileSync(decPath, JSON.stringify(book, null, 1));
  fs.writeFileSync(layerPath, js);
}
console.log(JSON.stringify(summary, null, 2));
