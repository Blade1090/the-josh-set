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
const run = (dir, ...args) => spawnSync(process.execPath, ['tools/hltb-research-build.mjs', ...args], { cwd: dir, encoding: 'utf8' });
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
  const dir = sandbox((d) => writeJson(d, 'audit-out/hltb-research-decisions.json', { ...originalDecisions, decisions: originalDecisions.decisions.filter((x) => x !== victim && !(x.id === victim.id && x.action === 'ADD_GAMEYE')) }));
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

console.log(failed ? `FAIL: ${failed} check(s) failed` : 'PASS: HLTB rebuild guard holds; verified timings cannot be silently lost.');
process.exit(failed ? 1 : 0);
