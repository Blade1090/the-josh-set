// Regression test: tools/hltb-research-build.mjs must never lose verified HLTB timings on a rebuild.
//
// Background: the builder used to regenerate ADD_GAMEYE decisions only for identities in the QA audit,
// and the committed audits predate later census batches, so a routine rebuild silently dropped every
// newer verified timing (49 Data Batch 001 rows on 2026-12-11). Runs the real builder on copies of the
// real data in a temp folder; never touches the repository files.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const FILES = ['tools/hltb-research-build.mjs', 'audit-out/hltb-research-decisions.json', 'audit-out/hltb-runtime-qa.pre-v105.json', 'audit-out/gameye-hltb-candidates.json', 'hltb-v105-research.js'];
const lf = (s) => s.replace(/\r\n/g, '\n');
const rowsOf = (src) => JSON.parse(src.slice(src.indexOf('const rows=') + 11, src.indexOf(';const VERIFIED')));
const original = lf(fs.readFileSync(path.join(REPO, 'hltb-v105-research.js'), 'utf8'));
const originalRows = rowsOf(original);
const originalDecisions = JSON.parse(fs.readFileSync(path.join(REPO, 'audit-out/hltb-research-decisions.json'), 'utf8'));
const timedKeys = originalRows.filter((r) => r[5] === 'GAMEYE_HLTB').map((r) => r[0]);

let failed = 0;
const check = (ok, msg) => { console.log(`${ok ? 'PASS' : 'FAIL'}: ${msg}`); if (!ok) failed++; };
function sandbox(mutate) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hltb-guard-'));
  for (const f of FILES) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.copyFileSync(path.join(REPO, f), path.join(dir, f)); }
  mutate?.(dir);
  return dir;
}
// Explicit decisions are validated against the real repository's runtime census (--census-repo).
const run = (dir, ...args) => spawnSync(process.execPath, ['tools/hltb-research-build.mjs', `--census-repo=${REPO}`, ...args], { cwd: dir, encoding: 'utf8' });
const runWithCensus = (dir, censusRepo, ...args) => spawnSync(process.execPath, ['tools/hltb-research-build.mjs', `--census-repo=${censusRepo}`, ...args], { cwd: dir, encoding: 'utf8' });
const read = (dir, f) => lf(fs.readFileSync(path.join(dir, f), 'utf8'));
const writeJson = (dir, f, v) => fs.writeFileSync(path.join(dir, f), JSON.stringify(v, null, 1));

// 1. Rebuild with the committed (stale) audit: identical layer, every verified timing kept.
{
  const dir = sandbox();
  const r = run(dir);
  check(r.status === 0, 'rebuild with the committed audit succeeds');
  check(read(dir, 'hltb-v105-research.js') === original, `rebuilt layer is identical to the committed layer (${originalRows.length} rows)`);
  const keys = new Set(rowsOf(read(dir, 'hltb-v105-research.js')).map((x) => x[0]));
  check(timedKeys.every((k) => keys.has(k)), `all ${timedKeys.length} verified GameEye timings survive`);
  check(JSON.stringify(JSON.parse(read(dir, 'audit-out/hltb-research-decisions.json'))) === JSON.stringify(originalDecisions), 'decision log is unchanged');
  fs.rmSync(dir, { recursive: true, force: true });
}

// 2. Rebuild against an empty audit and no candidates (worst-case stale inputs): still nothing lost.
{
  const dir = sandbox((d) => { writeJson(d, 'audit-out/hltb-runtime-qa.pre-v105.json', { rows: [] }); fs.rmSync(path.join(d, 'audit-out/gameye-hltb-candidates.json')); });
  const r = run(dir);
  check(r.status === 0, 'rebuild with an empty audit and no candidates succeeds');
  check(read(dir, 'hltb-v105-research.js') === original, 'layer is still identical (rows carried forward with their previous keys)');
  fs.rmSync(dir, { recursive: true, force: true });
}

// 3. A silently deleted ADD_GAMEYE decision is refused and nothing is written.
const victim = originalDecisions.decisions.filter((d) => d.action === 'ADD_GAMEYE').at(-1);
{
  // Also drop the victim's GameEye candidate evidence: with its evidence present the builder legitimately
  // re-derives the same row (nothing is lost), which is not the silent deletion this case must catch.
  const dir = sandbox((d) => {
    writeJson(d, 'audit-out/hltb-research-decisions.json', { ...originalDecisions, decisions: originalDecisions.decisions.filter((x) => x !== victim && !(x.id === victim.id && x.action === 'ADD_GAMEYE')) });
    const cp = path.join(d, 'audit-out/gameye-hltb-candidates.json'), cand = JSON.parse(fs.readFileSync(cp, 'utf8'));
    delete cand[String(victim.id)]; writeJson(d, 'audit-out/gameye-hltb-candidates.json', cand);
  });
  const before = read(dir, 'hltb-v105-research.js'), beforeDec = read(dir, 'audit-out/hltb-research-decisions.json');
  const r = run(dir);
  check(r.status === 1 && /verified row would be dropped/.test(r.stderr), `deleting the decision for "${victim.title}" without evidence is refused`);
  check(read(dir, 'hltb-v105-research.js') === before && read(dir, 'audit-out/hltb-research-decisions.json') === beforeDec, 'a refused build writes nothing');
  fs.rmSync(dir, { recursive: true, force: true });
}

// 4. An explicit, evidenced REJECT_VERIFIED drops exactly that row.
{
  const reject = { id: victim.id, title: victim.title, action: 'REJECT_VERIFIED', evidence: 'test: curator rejected this GameEye mapping' };
  const dir = sandbox((d) => writeJson(d, 'audit-out/hltb-research-decisions.json', { ...originalDecisions, decisions: [...originalDecisions.decisions, reject] }));
  const r = run(dir);
  const rows = rowsOf(read(dir, 'hltb-v105-research.js'));
  check(r.status === 0 && rows.length === originalRows.length - 1 && !rows.some((x) => x[1] === victim.title), 'an evidenced REJECT_VERIFIED removes only that row');
  fs.rmSync(dir, { recursive: true, force: true });
}

// 5. A changed value without an explicit decision is refused.
{
  const dir = sandbox((d) => writeJson(d, 'audit-out/hltb-research-decisions.json', { ...originalDecisions, decisions: originalDecisions.decisions.map((x) => (x === victim ? { ...x } : x)).map((x) => (x.id === victim.id && x.action === 'ADD_GAMEYE' ? { ...x, main: (x.main || 1) + 5 } : x)) }));
  const r = run(dir);
  check(r.status === 1 && /verified row would change/.test(r.stderr), 'an unexplained change to a verified timing is refused');
  fs.rmSync(dir, { recursive: true, force: true });
}

// 6. --check verifies without writing.
{
  const dir = sandbox((d) => fs.writeFileSync(path.join(d, 'hltb-v105-research.js'), original.replace('const rows=[', 'const rows=[["zz test","ZZ Test",1,null,null,"GAMEYE_HLTB","ZZ Test","GAMEYE:1"],')));
  const before = read(dir, 'hltb-v105-research.js');
  const r = run(dir, '--check');
  check(r.status === 1 && read(dir, 'hltb-v105-research.js') === before, '--check reports a would-be loss and writes nothing');
  fs.rmSync(dir, { recursive: true, force: true });
}

// 7. Malformed or conflicting explicit decisions authorize nothing: refused, nothing written, row intact.
const ev = 'test: curator review';
const refusedCases = [
  ['CHANGE_VERIFIED with evidence but no hours (would delete)', [{ id: victim.id, title: victim.title, action: 'CHANGE_VERIFIED', evidence: ev }], /no replacement hours/],
  ['CHANGE_VERIFIED with all hours null', [{ id: victim.id, title: victim.title, action: 'CHANGE_VERIFIED', evidence: ev, main: null, extras: null, completionist: null }], /no replacement hours/],
  ['CHANGE_VERIFIED without evidence', [{ id: victim.id, title: victim.title, action: 'CHANGE_VERIFIED', main: 9 }], /missing evidence/],
  ['CHANGE_VERIFIED with blank evidence', [{ id: victim.id, title: victim.title, action: 'CHANGE_VERIFIED', evidence: '  ', main: 9 }], /missing evidence/],
  ['CHANGE_VERIFIED with non-numeric hours', [{ id: victim.id, title: victim.title, action: 'CHANGE_VERIFIED', evidence: ev, main: '9' }], /positive numbers/],
  ['CHANGE_VERIFIED with zero/negative hours', [{ id: victim.id, title: victim.title, action: 'CHANGE_VERIFIED', evidence: ev, main: 0, extras: -2 }], /positive numbers/],
  ['CHANGE_VERIFIED whose title does not match the id', [{ id: victim.id, title: 'Some Other Game', action: 'CHANGE_VERIFIED', evidence: ev, main: 9 }], /title does not match/],
  ['REJECT_VERIFIED whose title does not match the id', [{ id: victim.id, title: 'Some Other Game', action: 'REJECT_VERIFIED', evidence: ev }], /title does not match/],
  ['REJECT_VERIFIED without evidence', [{ id: victim.id, title: victim.title, action: 'REJECT_VERIFIED' }], /missing evidence/],
  ['CHANGE_VERIFIED and REJECT_VERIFIED for one id', [{ id: victim.id, title: victim.title, action: 'CHANGE_VERIFIED', evidence: ev, main: 9 }, { id: victim.id, title: victim.title, action: 'REJECT_VERIFIED', evidence: ev }], /conflicting explicit decisions/],
  ['two CHANGE_VERIFIED for one id', [{ id: victim.id, title: victim.title, action: 'CHANGE_VERIFIED', evidence: ev, main: 9 }, { id: victim.id, title: victim.title, action: 'CHANGE_VERIFIED', evidence: ev, main: 10 }], /conflicting explicit decisions/],
  ['a malformed CHANGE_VERIFIED next to a valid REJECT_VERIFIED', [{ id: victim.id, title: victim.title, action: 'CHANGE_VERIFIED', evidence: ev }, { id: victim.id, title: victim.title, action: 'REJECT_VERIFIED', evidence: ev }], /malformed CHANGE_VERIFIED/],
];
for (const [name, extra, why] of refusedCases) {
  const dir = sandbox((d) => writeJson(d, 'audit-out/hltb-research-decisions.json', { ...originalDecisions, decisions: [...originalDecisions.decisions, ...extra] }));
  const before = read(dir, 'hltb-v105-research.js'), beforeDec = read(dir, 'audit-out/hltb-research-decisions.json');
  const r = run(dir);
  const intact = read(dir, 'hltb-v105-research.js') === before && read(dir, 'audit-out/hltb-research-decisions.json') === beforeDec;
  check(r.status === 1 && why.test(r.stderr) && intact, `${name}: refused, nothing written`);
  fs.rmSync(dir, { recursive: true, force: true });
}

// 8. A valid CHANGE_VERIFIED replaces exactly that row's hours and keeps every other row.
{
  const change = { id: victim.id, title: victim.title, action: 'CHANGE_VERIFIED', evidence: ev, matchedTitle: victim.matchedTitle, gameyeId: victim.gameyeId, main: 9.5, extras: null, completionist: 20 };
  const dir = sandbox((d) => writeJson(d, 'audit-out/hltb-research-decisions.json', { ...originalDecisions, decisions: [...originalDecisions.decisions, change] }));
  const r = run(dir);
  const rows = rowsOf(read(dir, 'hltb-v105-research.js'));
  const row = rows.find((x) => x[1] === victim.title);
  const others = rows.filter((x) => x[1] !== victim.title), origOthers = originalRows.filter((x) => x[1] !== victim.title);
  check(r.status === 0 && rows.length === originalRows.length && JSON.stringify(row?.slice(2, 6)) === JSON.stringify([9.5, null, 20, 'GAMEYE_HLTB'])
    && JSON.stringify(others) === JSON.stringify(origOthers), 'a valid CHANGE_VERIFIED replaces only that row\'s hours');
  fs.rmSync(dir, { recursive: true, force: true });
}

// 8b. ADD_OWNER_HLTB (owner-read HowLongToBeat page, Wikidata-assisted pass 2026-12-14).
{
  const qaRows = JSON.parse(fs.readFileSync(path.join(REPO, 'audit-out/hltb-runtime-qa.pre-v105.json'), 'utf8')).rows;
  const free = qaRows.find((r) => r.class === 'NO_VERIFIED_MATCH' && !originalRows.some((x) => x[0] === r.title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()) && /^[A-Za-z0-9 ]+$/.test(r.title));
  const own = { id: free.id, title: free.title, action: 'ADD_OWNER_HLTB', hltbId: 4242, main: 7.5, extras: 9, completionist: null, versionCheck: 'WIKIDATA_PS4_LISTED',
    evidence: 'test: read on https://howlongtobeat.com/game/4242', reviewer: 'test owner' };
  const withOwn = (extra) => (d) => writeJson(d, 'audit-out/hltb-research-decisions.json', { ...originalDecisions, decisions: [...originalDecisions.decisions, ...extra] });
  let dir = sandbox(withOwn([own]));
  let r = run(dir);
  let rows = rowsOf(read(dir, 'hltb-v105-research.js'));
  const row = rows.find((x) => x[1] === free.title);
  check(r.status === 0 && rows.length === originalRows.length + 1 && JSON.stringify(row?.slice(2, 8)) === JSON.stringify([7.5, 9, null, 'OWNER_HLTB', null, 'HLTB:4242'])
    && JSON.stringify(rows.filter((x) => x[1] !== free.title)) === JSON.stringify(originalRows), 'a valid ADD_OWNER_HLTB adds exactly one OWNER_HLTB row');
  const layerAfter = read(dir, 'hltb-v105-research.js');
  r = run(dir);
  check(r.status === 0 && read(dir, 'hltb-v105-research.js') === layerAfter, 'a rebuild keeps the owner row unchanged (not refused as already verified)');
  const dec = JSON.parse(read(dir, 'audit-out/hltb-research-decisions.json'));
  writeJson(dir, 'audit-out/hltb-research-decisions.json', { ...dec, decisions: dec.decisions.filter((x) => x.action !== 'ADD_OWNER_HLTB') });
  r = run(dir);
  check(r.status === 1 && /verified row would be dropped/.test(r.stderr) && read(dir, 'hltb-v105-research.js') === layerAfter, 'deleting an imported owner decision without evidence is refused');
  fs.rmSync(dir, { recursive: true, force: true });
  // 8c. ADD_SECONDARY_HLTB (hours read on another site that credits HowLongToBeat; curator ruling 2026-12-22).
  const sec = { id: free.id, title: free.title, action: 'ADD_SECONDARY_HLTB', hltbId: 4242, main: 6, extras: null, completionist: 8, sourceName: 'Test Site', sourceUrl: 'https://example.com/game', evidence: 'test: shown by Test Site', approvedBy: 'test owner' };
  const rowIn = (extra) => { const d = sandbox(withOwn(extra)), q = run(d), out = { r: q, row: rowsOf(read(d, 'hltb-v105-research.js')).find((x) => x[1] === free.title) }; fs.rmSync(d, { recursive: true, force: true }); return out; };
  let s = rowIn([sec]);
  check(s.r.status === 0 && JSON.stringify(s.row?.slice(2, 8)) === JSON.stringify([6, null, 8, 'SECONDARY_HLTB', null, 'HLTB:4242 via Test Site']), 'a secondary figure is stored as SECONDARY_HLTB with its source');
  s = rowIn([sec, own]);
  check(s.r.status === 0 && s.row?.[5] === 'OWNER_HLTB' && s.row?.[2] === 7.5, 'an owner reading replaces a secondary figure');
  for (const [name, bad] of [['that claims HowLongToBeat as the page read', { sourceUrl: 'https://howlongtobeat.com/game/4242' }], ['without approval', { approvedBy: '' }], ['without a main figure', { main: null }], ['for an identity whose timing is already verified', (({ id, title }) => ({ id, title }))(qaRows.find((r) => r.class === 'VERIFIED' && !originalDecisions.decisions.some((x) => x.id === r.id)))]])
    check(rowIn([{ ...sec, ...bad }]).r.status === 1, `a secondary figure ${name} is refused`);
  { const d = sandbox(withOwn([{ ...sec, id: victim.id, title: victim.title }])), q = run(d), after = rowsOf(read(d, 'hltb-v105-research.js')); fs.rmSync(d, { recursive: true, force: true });
    check(q.status === 0 && JSON.stringify(after) === JSON.stringify(originalRows), 'a secondary figure never replaces a GameEye timing'); }
  const ownerRefused = [
    ['ADD_OWNER_HLTB without versionCheck', { ...own, versionCheck: undefined }, /versionCheck must be/],
    ['ADD_OWNER_HLTB whose evidence does not cite the HLTB page', { ...own, evidence: 'test: looked it up' }, /evidence must cite howlongtobeat.com\/game\/4242/],
    ['ADD_OWNER_HLTB with zero main', { ...own, main: 0 }, /main must be a positive number/],
    ['ADD_OWNER_HLTB without reviewer', { ...own, reviewer: ' ' }, /missing reviewer/],
    ['ADD_OWNER_HLTB for an identity that already has a verified timing', { ...own, id: victim.id, title: victim.title }, /already has a verified timing/],
  ];
  for (const [name, d, why] of ownerRefused) {
    dir = sandbox(withOwn([d]));
    const before = read(dir, 'hltb-v105-research.js'), beforeDec = read(dir, 'audit-out/hltb-research-decisions.json');
    r = run(dir);
    check(r.status === 1 && why.test(r.stderr) && read(dir, 'hltb-v105-research.js') === before && read(dir, 'audit-out/hltb-research-decisions.json') === beforeDec, `${name}: refused, nothing written`);
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// 9. Explicit decisions must name a real census identity. The identity map is the runtime census, so
//    the check still holds when the QA audit and candidates are stale or missing.
const UNKNOWN_ID = 999999;
{
  const unknownCases = [
    ['CHANGE_VERIFIED for an unknown census id', [{ id: UNKNOWN_ID, title: victim.title, action: 'CHANGE_VERIFIED', evidence: ev, main: 9 }]],
    ['REJECT_VERIFIED for an unknown census id', [{ id: UNKNOWN_ID, title: 'Nonexistent Game', action: 'REJECT_VERIFIED', evidence: ev }]],
  ];
  for (const [name, extra] of unknownCases) {
    for (const stale of [false, true]) {
      const dir = sandbox((d) => {
        writeJson(d, 'audit-out/hltb-research-decisions.json', { ...originalDecisions, decisions: [...originalDecisions.decisions, ...extra] });
        if (stale) { writeJson(d, 'audit-out/hltb-runtime-qa.pre-v105.json', { rows: [] }); fs.rmSync(path.join(d, 'audit-out/gameye-hltb-candidates.json')); }
      });
      const before = read(dir, 'hltb-v105-research.js'), beforeDec = read(dir, 'audit-out/hltb-research-decisions.json');
      const r = run(dir);
      const intact = read(dir, 'hltb-v105-research.js') === before && read(dir, 'audit-out/hltb-research-decisions.json') === beforeDec;
      check(r.status === 1 && /unknown census id 999999/.test(r.stderr) && intact, `${name}${stale ? ' (empty audit, no candidates)' : ''}: refused, nothing written`);
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
}
{
  // A valid decision is still accepted when the audit is empty: validation does not depend on it.
  const reject = { id: victim.id, title: victim.title, action: 'REJECT_VERIFIED', evidence: ev };
  const dir = sandbox((d) => {
    writeJson(d, 'audit-out/hltb-research-decisions.json', { ...originalDecisions, decisions: [...originalDecisions.decisions, reject] });
    writeJson(d, 'audit-out/hltb-runtime-qa.pre-v105.json', { rows: [] });
  });
  const r = run(dir);
  const rows = rowsOf(read(dir, 'hltb-v105-research.js'));
  check(r.status === 0 && rows.length === originalRows.length - 1 && !rows.some((x) => x[1] === victim.title), 'a valid REJECT_VERIFIED is validated by the census even with an empty audit');
  fs.rmSync(dir, { recursive: true, force: true });
}
{
  // If the census cannot be loaded, explicit decisions authorize nothing.
  const reject = { id: victim.id, title: victim.title, action: 'REJECT_VERIFIED', evidence: ev };
  const dir = sandbox((d) => writeJson(d, 'audit-out/hltb-research-decisions.json', { ...originalDecisions, decisions: [...originalDecisions.decisions, reject] }));
  const before = read(dir, 'hltb-v105-research.js');
  const r = runWithCensus(dir, dir); // the sandbox has no census files
  check(r.status === 1 && /cannot load the runtime census/.test(r.stderr) && read(dir, 'hltb-v105-research.js') === before, 'without a loadable census, an explicit decision is refused and nothing is written');
  fs.rmSync(dir, { recursive: true, force: true });
}

console.log(failed ? `FAIL: ${failed} check(s) failed` : 'PASS: HLTB rebuild guard holds; verified timings cannot be silently lost.');
process.exit(failed ? 1 : 0);
