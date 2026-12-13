// Regression tests for Operation Perfect Shelf approval integrity (issue #147).
//   node tools/perfect-shelf-integrity-test.mjs
// Offline except the final check of the committed queue against the app's runtime cover choice,
// which needs the pinned GameEye layer (skipped with a notice if it cannot be fetched).
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { DECISIONS, DECISION_STATE, accountCensus, coverInputsHash, decisionProblem, runtimeCoverResolver, sha256 } from './lib/perfect-shelf.mjs';

const ROOT = process.cwd();
let passed = 0;
const test = async (name, fn) => { try { await fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n    ', e.message); process.exitCode = 1; } };

// ---- decision rules -------------------------------------------------------------------------------
const cur = { url: 'https://x/a.jpg', sha256: 'aa', bucket: 'routine', unit: 'sha:aa' };
const ok = { sha256: 'aa' };
await test('APPROVE with matching fingerprint and fresh download is accepted', () => assert.equal(decisionProblem({ decision: 'APPROVE', sha256: 'aa' }, cur, ok), null));
await test('APPROVE without a fingerprint is rejected', () => assert.match(decisionProblem({ decision: 'APPROVE', url: cur.url }, cur, ok), /fingerprinted/));
await test('APPROVE of an unfingerprinted current image is rejected', () => assert.match(decisionProblem({ decision: 'APPROVE', url: cur.url }, { ...cur, sha256: null }, ok), /fingerprinted/));
await test('APPROVE that never loaded in the review browser is rejected', () => assert.match(decisionProblem({ decision: 'APPROVE', sha256: 'aa', browserLoaded: false }, cur, ok), /loaded/));
await test('APPROVE for an outdated queue fingerprint is rejected', () => assert.match(decisionProblem({ decision: 'APPROVE', sha256: 'old' }, cur, ok), /stale/));
await test('APPROVE when the URL now serves other bytes is rejected', () => assert.match(decisionProblem({ decision: 'APPROVE', sha256: 'aa' }, cur, { sha256: 'bb' }), /different bytes/));
await test('APPROVE when the image cannot be re-downloaded is rejected', () => assert.match(decisionProblem({ decision: 'APPROVE', sha256: 'aa' }, cur, { error: 'HTTP 403' }), /re-verify/));
await test('APPROVE without any download attempt is rejected', () => assert.match(decisionProblem({ decision: 'APPROVE', sha256: 'aa' }, cur, null), /re-verify/));
await test('no decision of any kind is accepted for a quarantined unit', () => {
  for (const decision of ['APPROVE', 'REPLACE', 'DEFER']) assert.match(decisionProblem({ decision, sha256: 'aa' }, { ...cur, bucket: 'quarantined' }, ok), /quarantined/);
});
await test('REPLACE/DEFER need the same art but no download', () => {
  assert.equal(decisionProblem({ decision: 'REPLACE', sha256: 'aa' }, cur, null), null);
  assert.match(decisionProblem({ decision: 'DEFER', sha256: 'zz' }, cur, null), /stale/);
});
await test('TWEAK_CURRENT needs a fingerprinted current image; REPLACE_SOURCE and legacy REPLACE do not', () => {
  assert.equal(decisionProblem({ decision: 'TWEAK_CURRENT', sha256: 'aa' }, cur, null), null);
  assert.match(decisionProblem({ decision: 'TWEAK_CURRENT', url: null }, { ...cur, url: null, sha256: null }, null), /TWEAK_CURRENT needs/);
  assert.equal(decisionProblem({ decision: 'REPLACE_SOURCE', url: null }, { ...cur, url: null, sha256: null }, null), null);
  assert.equal(decisionProblem({ decision: 'REPLACE', sha256: 'aa' }, cur, null), null);
});
await test('decision vocabulary: four owner paths plus legacy REPLACE, each mapped to a ledger state', () => {
  assert.deepEqual(DECISIONS, ['APPROVE', 'TWEAK_CURRENT', 'REPLACE_SOURCE', 'DEFER', 'REPLACE']);
  assert.deepEqual(DECISION_STATE, { APPROVE: 'APPROVED', TWEAK_CURRENT: 'TWEAK_PENDING', REPLACE_SOURCE: 'REPLACE_PENDING', REPLACE: 'REPLACE_PENDING', DEFER: 'DEFERRED' });
});
await test('gallery: Tweak is offered only for a fingerprinted image, by button and by key T', () => {
  const g = fs.readFileSync('tools/cover-review-gallery.html', 'utf8');
  assert.match(g, /data-act="TWEAK_CURRENT"[^>]*\$\{u\.url&&u\.sha256\?'':'disabled'\}/);
  assert.match(g, /if\(act==='TWEAK_CURRENT'&&!\(u\.url&&u\.sha256\)&&decisionFor\(u\)\?\.decision!=='TWEAK_CURRENT'\)return;/);
  assert.match(g, /k==='t'\)decide\(u,'TWEAK_CURRENT',cur\)/);
});
await test('APPROVE of a missing cover is rejected', () => assert.match(decisionProblem({ decision: 'APPROVE', url: null }, { ...cur, url: null, sha256: null }, null), /nothing to approve/));

// ---- accounting against the complete census --------------------------------------------------------
const unit = (ids, bucket = 'routine') => ({ bucket, identities: ids.map((id) => ({ id })) });
const B = ['missing', 'routine', 'approved'];
await test('accounting passes when every included identity is audited and in exactly one unit', () =>
  assert.equal(accountCensus({ includedIds: [1, 2, 3], rowIds: [1, 2, 3], units: [unit([1, 2]), unit([3])], buckets: B }).ok, true));
await test('accounting fails when the audit input lacks an included identity', () => {
  const a = accountCensus({ includedIds: [1, 2, 3], rowIds: [1, 2], units: [unit([1, 2]), unit([3])], buckets: B });
  assert.equal(a.ok, false); assert.deepEqual(a.includedMissingFromAudit, [3]);
});
await test('accounting fails when the audit input has an identity that is no longer included', () =>
  assert.equal(accountCensus({ includedIds: [1, 2], rowIds: [1, 2, 9], units: [unit([1, 2])], buckets: B }).ok, false));
await test('accounting fails when an included identity is in no unit or in two units', () => {
  assert.equal(accountCensus({ includedIds: [1, 2], rowIds: [1, 2], units: [unit([1])], buckets: B }).ok, false);
  assert.equal(accountCensus({ includedIds: [1, 2], rowIds: [1, 2], units: [unit([1, 2]), unit([2])], buckets: B }).ok, false);
});
await test('accounting fails on an unknown bucket or an unaccounted ledger entry', () => {
  assert.equal(accountCensus({ includedIds: [1], rowIds: [1], units: [unit([1], 'weird')], buckets: B }).ok, false);
  assert.equal(accountCensus({ includedIds: [1], rowIds: [1], units: [unit([1])], buckets: B, ledgerEntries: [{ id: 1 }], approvalById: new Map([[1, 'UNREVIEWED']]) }).ok, false);
});

// ---- input freshness hash ----------------------------------------------------------------------------
function tempRepo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'perfect-shelf-test-'));
  fs.writeFileSync(path.join(dir, 'index.html'), '<script src="app.js?v=1"></script><script src="census-finalize.js?v=1"></script>');
  fs.writeFileSync(path.join(dir, 'census-finalize.js'), '// finalize\n');
  fs.writeFileSync(path.join(dir, 'cover-title-overrides.js'), 'window.SHELFCHECK_TITLE_COVERS={};\n');
  return dir;
}
await test('cover input hash ignores line endings but changes with cover data', () => {
  const dir = tempRepo();
  try {
    const h1 = coverInputsHash(dir);
    fs.writeFileSync(path.join(dir, 'cover-title-overrides.js'), 'window.SHELFCHECK_TITLE_COVERS={};\r\n');
    assert.equal(coverInputsHash(dir), h1);
    fs.writeFileSync(path.join(dir, 'cover-title-overrides.js'), 'window.SHELFCHECK_TITLE_COVERS={"x":"y"};\n');
    assert.notEqual(coverInputsHash(dir), h1);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// ---- ledger CLI end to end (temp repo + local image server) -----------------------------------------
let bytes = Buffer.from('image-v1');
const server = http.createServer((req, res) => { if (req.url === '/gone.jpg') { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': 'image/jpeg' }); res.end(bytes); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const LEDGER_TOOL = path.join(ROOT, 'tools', 'cover-approval-ledger.mjs');
// Async child process: a synchronous one would block this event loop and the image server with it.
async function cli(dir, decisionsObj) {
  const f = path.join(dir, 'decisions.json');
  fs.writeFileSync(f, JSON.stringify(decisionsObj));
  try { return JSON.parse((await promisify(execFile)(process.execPath, [LEDGER_TOOL, 'apply', f], { cwd: dir, encoding: 'utf8' })).stdout); }
  catch (e) { return JSON.parse(e.stdout); }
}
function setupLedgerRepo() {
  const dir = tempRepo();
  const sha = sha256(Buffer.from('image-v1'));
  fs.mkdirSync(path.join(dir, 'audit-out', 'perfect-shelf'), { recursive: true });
  const queue = {
    baselineId: 't', coverInputsHash: coverInputsHash(dir), buckets: ['quarantined', 'routine'], units: [
      { unit: `sha:${sha}`, bucket: 'routine', url: `${base}/a.jpg`, sha256: sha, identities: [{ id: 1, title: 'One', url: `${base}/a.jpg` }, { id: 2, title: 'Two', url: `${base}/a2.jpg` }] },
      { unit: 'sha:gone', bucket: 'routine', url: `${base}/gone.jpg`, sha256: 'gone', identities: [{ id: 3, title: 'Gone', url: `${base}/gone.jpg` }] },
      { unit: 'quarantine:4', bucket: 'quarantined', quarantine: 'audit image differs', url: `${base}/a.jpg`, sha256: sha, identities: [{ id: 4, title: 'Four', url: `${base}/a.jpg` }] },
    ],
  };
  fs.writeFileSync(path.join(dir, 'audit-out', 'perfect-shelf', 'review-queue.json'), JSON.stringify(queue));
  return { dir, sha };
}
await test('ledger: gallery APPROVE that loaded and still matches is recorded for every identity in the unit', async () => {
  const { dir, sha } = setupLedgerRepo();
  try {
    bytes = Buffer.from('image-v1');
    const r = await cli(dir, { tool: 'tools/cover-review-gallery.html#review', decisions: [{ unit: `sha:${sha}`, decision: 'APPROVE', ids: [1, 2], sha256: sha }], browserProbe: { [`sha:${sha}`]: 'ok' } });
    assert.equal(r.applied, 2, JSON.stringify(r));
    const led = JSON.parse(fs.readFileSync(path.join(dir, 'audit-out', 'cover-approval-ledger.json'), 'utf8'));
    assert.deepEqual(led.entries.map((e) => [e.id, e.url, e.sha256]), [[1, `${base}/a.jpg`, sha], [2, `${base}/a2.jpg`, sha]]);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
await test('ledger: gallery APPROVE whose image failed to load is rejected', async () => {
  const { dir, sha } = setupLedgerRepo();
  try {
    bytes = Buffer.from('image-v1');
    const r = await cli(dir, { tool: 'tools/cover-review-gallery.html#review', decisions: [{ unit: `sha:${sha}`, decision: 'APPROVE', ids: [1], sha256: sha }], browserProbe: { [`sha:${sha}`]: 'failed' } });
    assert.equal(r.applied, 0); assert.match(r.rejectedDetail[0].why, /loaded/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
await test('ledger: APPROVE is rejected when the URL now serves different bytes than the queue fingerprint', async () => {
  const { dir, sha } = setupLedgerRepo();
  try {
    bytes = Buffer.from('image-v2');
    const r = await cli(dir, { decisions: [{ decision: 'APPROVE', ids: [1], sha256: sha }] });
    assert.equal(r.applied, 0); assert.match(r.rejectedDetail[0].why, /different bytes/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); bytes = Buffer.from('image-v1'); }
});
await test('ledger: APPROVE is rejected when the image cannot be downloaded', async () => {
  const { dir } = setupLedgerRepo();
  try { const r = await cli(dir, { decisions: [{ decision: 'APPROVE', ids: [3], sha256: 'gone' }] }); assert.match(r.rejectedDetail[0].why, /HTTP 404/); }
  finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
await test('ledger: quarantined identities cannot be approved', async () => {
  const { dir, sha } = setupLedgerRepo();
  try { const r = await cli(dir, { decisions: [{ decision: 'APPROVE', ids: [4], sha256: sha }] }); assert.match(r.rejectedDetail[0].why, /quarantined/); }
  finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
await test('ledger: every decision is rejected when cover inputs changed after the baseline', async () => {
  const { dir, sha } = setupLedgerRepo();
  try {
    fs.writeFileSync(path.join(dir, 'cover-title-overrides.js'), 'window.SHELFCHECK_TITLE_COVERS={"one":"elsewhere"};\n');
    const r = await cli(dir, { decisions: [{ decision: 'APPROVE', ids: [1], sha256: sha }, { decision: 'DEFER', ids: [2], sha256: sha }] });
    assert.equal(r.applied, 0); assert.equal(r.rejected, 2); assert.match(r.rejectedDetail[0].why, /stale queue/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
server.close();

// ---- review gallery guards -----------------------------------------------------------------------------
const gallery = fs.readFileSync(path.join(ROOT, 'tools', 'cover-review-gallery.html'), 'utf8');
const approvable = vm.runInNewContext(gallery.match(/const approvable=(.*?);\s*\/\/ @test approvable/)[1]);
await test('gallery: Approve needs a loaded, fingerprinted, non-quarantined image', () => {
  const u = { url: 'u', sha256: 's', bucket: 'routine' };
  assert.equal(approvable(u, true), true);
  assert.equal(approvable(u, false), false);
  assert.equal(approvable({ ...u, sha256: null }, true), false);
  assert.equal(approvable({ ...u, url: null }, true), false);
  assert.equal(approvable({ ...u, bucket: 'quarantined' }, true), false);
});
await test('gallery: button, keyboard and import paths all use the approval guard', () => {
  assert.match(gallery, /const canApprove=approvable\(u,loadedNow\.has\(u\.unit\)\)/); // rendered button
  assert.match(gallery, /if\(act==='APPROVE'&&!approvable\(u,loadedNow\.has\(u\.unit\)\)/); // decide(): click and keyboard A
  assert.match(gallery, /d\.decision==='APPROVE'&&!\(u&&d\.sha256&&d\.sha256===u\.sha256&&u\.bucket!=='quarantined'&&\(j\.browserProbe\|\|\{\}\)\[d\.unit\]==='ok'\)/); // import
});

// ---- committed queue vs the app's runtime cover choice ----------------------------------------------------
const queue = JSON.parse(fs.readFileSync(path.join(ROOT, 'audit-out', 'perfect-shelf', 'review-queue.json'), 'utf8'));
await test('committed queue: full-census accounting passed and nothing is in two units', () => {
  const summary = JSON.parse(fs.readFileSync(path.join(ROOT, 'audit-out', 'perfect-shelf', 'baseline-summary.json'), 'utf8'));
  assert.equal(summary.accounting.ok, true);
  assert.equal(summary.accounting.includedIdentities, summary.includedIdentities);
});
await test('committed queue: NINJA GAIDEN identities carry their own displayed URLs in the shared Master Collection unit', () => {
  const ids = new Map(queue.units.flatMap((u) => u.identities.map((x) => [x.id, { ...x, unit: u }])));
  assert.match(ids.get(2091).url, /e287d1b4/);
  assert.match(ids.get(2092).url, /22c22f80/);
  assert.match(ids.get(2093).url, /aa8338ac/);
  assert.equal(ids.get(2091).unit, ids.get(2093).unit); // identical bytes, one physical package
  assert.equal(ids.get(2091).unit.intentionalCompilation, true);
});
let gameye = null;
try {
  const src = fs.readFileSync(path.join(ROOT, 'tools', 'cover-source-audit.mjs'), 'utf8').match(/https:\/\/raw\.githubusercontent\.com[^']+cover-gameye-retail\.js/)[0];
  const res = await fetch(src, { signal: AbortSignal.timeout(20000) });
  if (res.ok) { const c = { window: {} }; vm.runInNewContext(await res.text(), c); gameye = c.window.SHELFCHECK_GAMEYE_RETAIL || {}; }
} catch { /* offline */ }
if (!gameye) console.log('skip  committed queue vs runtime cover choice (pinned GameEye layer unreachable)');
else await test('committed queue: every identity URL is the image the app displays, or the unit is quarantined', () => {
  const resolve = runtimeCoverResolver(ROOT, gameye);
  const bad = [];
  for (const u of queue.units) for (const x of u.identities) {
    if ((resolve({ id: x.id, title: x.title }) || null) !== (x.url || null) && u.bucket !== 'quarantined') bad.push(x.id);
  }
  assert.deepEqual(bad, []);
});

console.log(`${passed} passed${process.exitCode ? ', some FAILED' : ''}`);
