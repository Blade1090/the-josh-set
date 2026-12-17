// Operation Perfect Shelf (issue #147): CDN drift retry for owner-approved covers.
// On 2026-12-17, 36 approved now.estarland.com covers were flagged owner_approval_stale. The audit had hit cold
// Cloudflare edges, which serve the origin JPEG; the approved, Polish-optimised bytes arrive ~2 s later. Both
// tools/cover-visual-audit.py and fetchFingerprint() (tools/lib/perfect-shelf.mjs) now re-fetch once after a pause.
// Approval is still bound to the exact sha256. A local server covers both cases:
//   settle  - first response is other bytes (same pixels + a trailing byte), later responses are the approved bytes
//             -> stays approved
//   changed - always serves a different cover -> stays owner_approval_stale / mismatched
// Run: node tools/perfect-shelf-drift-retry-test.mjs   (needs python with Pillow, like the audit itself)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fetchFingerprint, sha256 } from './lib/perfect-shelf.mjs';

const repo = process.cwd();
const jpgs = fs.readdirSync('covers/ps4').filter((f) => /^\d+\.jpg$/.test(f)).sort().slice(0, 2);
assert.equal(jpgs.length, 2, 'needs two committed covers under covers/ps4 as test images');
const APPROVED = fs.readFileSync(path.join('covers/ps4', jpgs[0]));
const COLD = Buffer.concat([APPROVED, Buffer.from([0])]); // different sha256, identical decoded pixels
const OTHER = fs.readFileSync(path.join('covers/ps4', jpgs[1])); // genuinely different artwork
assert.notEqual(sha256(COLD), sha256(APPROVED));
assert.notEqual(sha256(OTHER), sha256(APPROVED));

const hits = { settle: 0, changed: 0 };
const server = http.createServer((req, res) => {
  const name = req.url.slice(1).split('.')[0];
  if (!(name in hits)) { res.writeHead(404); return res.end(); }
  hits[name]++;
  const body = name === 'settle' ? (hits.settle === 1 ? COLD : APPROVED) : OTHER;
  res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Content-Length': body.length });
  res.end(body);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const reset = () => { hits.settle = 0; hits.changed = 0; };
let failed = 0;
const check = async (label, fn) => {
  try { await fn(); console.log(`ok   ${label}`); } catch (e) { failed++; console.log(`FAIL ${label}\n     ${e.message}`); }
};

try {
  // fetchFingerprint (ledger apply/check, promote, recovery-accept)
  await check('fetchFingerprint: temporary cache mismatch settles to the approved sha after one re-fetch', async () => {
    reset();
    const f = await fetchFingerprint(`${base}/settle.jpg`, repo, { expect: sha256(APPROVED), retryDelayMs: 100 });
    assert.equal(f.sha256, sha256(APPROVED)); assert.equal(hits.settle, 2);
  });
  await check('fetchFingerprint: genuinely changed artwork still mismatches (one retry, then reported)', async () => {
    reset();
    const f = await fetchFingerprint(`${base}/changed.jpg`, repo, { expect: sha256(APPROVED), retryDelayMs: 100 });
    assert.equal(f.sha256, sha256(OTHER)); assert.notEqual(f.sha256, sha256(APPROVED)); assert.equal(hits.changed, 2);
  });
  await check('fetchFingerprint: without an expected sha there is no retry', async () => {
    reset();
    const f = await fetchFingerprint(`${base}/settle.jpg`, repo);
    assert.equal(f.sha256, sha256(COLD)); assert.equal(hits.settle, 1);
  });

  // cover-visual-audit.py, run end to end in a scratch folder against a two-row source
  await check('cover-visual-audit.py: cache mismatch stays owner_approved_front; changed art is owner_approval_stale', async () => {
    reset();
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ps-drift-'));
    try {
      const out = path.join(tmp, 'out'); fs.mkdirSync(out);
      const rows = [
        { id: 1, title: 'Drift Settle', source: 'OWNER_APPROVED', url: `${base}/settle.jpg` },
        { id: 2, title: 'Drift Changed', source: 'OWNER_APPROVED', url: `${base}/changed.jpg` },
      ];
      const meta = Object.fromEntries(rows.map((r) => [r.id, { url: r.url, sha256: sha256(APPROVED) }]));
      fs.writeFileSync(path.join(tmp, 'cover-perfect-shelf.js'), `window.SHELFCHECK_PERFECT_SHELF_META=${JSON.stringify(meta)};\n`);
      fs.writeFileSync(path.join(tmp, 'src.json'), JSON.stringify({ generatedAt: 'test', rows }));
      await promisify(execFile)(process.env.PYTHON || 'python', [path.join(repo, 'tools/cover-visual-audit.py')], {
        cwd: tmp, env: { ...process.env, COVER_AUDIT_SRC: 'src.json', COVER_AUDIT_OUTDIR: out, COVER_AUDIT_OWNER_RETRY_DELAY: '0.2', COVER_AUDIT_WORKERS: '4' },
      });
      const audit = JSON.parse(fs.readFileSync(path.join(out, 'cover-visual-audit.json'), 'utf8'));
      const byId = Object.fromEntries(audit.rows.map((r) => [r.id, r]));
      assert.equal(byId[1].reasonCode, 'owner_approved_front'); assert.equal(byId[1].qualityState, 'GOOD');
      assert.equal(byId[1].sha256, sha256(APPROVED)); assert.equal(byId[1].verified, 'OWNER_APPROVED');
      assert.equal(byId[2].reasonCode, 'owner_approval_stale'); assert.equal(byId[2].qualityState, 'REVIEW');
      assert.equal(byId[2].sha256, sha256(OTHER)); assert.notEqual(byId[2].verified, 'OWNER_APPROVED');
      assert.equal(hits.settle, 2); assert.equal(hits.changed, 2);
      const runtime = JSON.parse(fs.readFileSync(path.join(out, 'cover-runtime-qa.json'), 'utf8'));
      assert.deepEqual(runtime.review.map((r) => r.id), [2]);
    } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
  });
} finally { server.close(); }

console.log(failed ? `DRIFT_RETRY_FAILED ${failed}` : 'DRIFT_RETRY_OK');
process.exit(failed ? 1 : 0);
