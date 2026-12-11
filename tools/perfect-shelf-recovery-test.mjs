// Regression tests for Operation Perfect Shelf recovery campaigns (issue #147).
//   node tools/perfect-shelf-recovery-test.mjs
// Offline: uses a temp repo and a local HTTP server; the last group checks the committed campaign files.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { sha256 } from './lib/perfect-shelf.mjs';

const ROOT = process.cwd();
const run = promisify(execFile);
let passed = 0;
const test = async (name, fn) => { try { await fn(); passed++; console.log('ok  ', name); } catch (e) { console.error('FAIL', name, '\n    ', e.message); process.exitCode = 1; } };

// ---- candidate gallery: Accept needs a fingerprinted image that loaded here ---------------------------
const html = fs.readFileSync('tools/cover-candidate-gallery.html', 'utf8');
const acceptable = vm.runInNewContext(html.match(/const acceptable=(.*?); \/\/ @test acceptable/)[1]);
await test('gallery: Accept requires a loaded, fingerprinted candidate', () => {
  const c = { sha256: 'aa', imageUrl: 'https://x/a.jpg' };
  assert.equal(acceptable(c, true), true);
  assert.equal(acceptable(c, false), false);
  assert.equal(acceptable({ ...c, sha256: null }, true), false);
  assert.equal(acceptable(null, true), false);
});
await test('gallery: decisions are stored per batch, so a tweak rejection never leaks into the replacement batch', () => {
  assert.match(html, /const KEY=`\$\{STORE\}:\$\{batch\}`;/);
  assert.equal((html.match(/localStorage\.(get|set)Item\(KEY/g) || []).length, 2);
  assert.doesNotMatch(html, /localStorage\.(get|set)Item\(STORE/);
});
await test('gallery: Passing / Flagged only / Unresolved filters, combinable with priority and kept in the URL', () => {
  assert.match(html, /const STATUS=\{candidate_ready:'Passing candidate',flagged_only:'Flagged only',no_candidate:'Unresolved'\};/);
  assert.match(html, /SLUG=\{candidate_ready:'passing',flagged_only:'flagged',no_candidate:'unresolved'\}/);
  assert.match(html, /s:UNSLUG\[params\.get\('status'\)\]/);
  assert.match(html, /history\.replaceState\(null,'','#'\+h\)/, 'filter changes rewrite the hash without reloading');
  assert.match(html, /t\.candidates\.filter\(c=>!view\.hideFlagged\|\|c\.screen==='PASS'\)/);
});
await test('gallery: the click handler and import both enforce the guard', () => {
  assert.match(html, /b\.onclick=\(\)=>\{if\(!acceptable\(c,loadedNow\.has\(c\.sha256\)\)\)return;/);
  assert.match(html, /d\.decision==='ACCEPT'&&!\(t\.candidates\.some\(c=>c\.sha256===d\.sha256\)&&\(j\.browserProbe\|\|\{\}\)\[d\.sha256\]==='ok'\)/);
});

// ---- accept tool end to end -------------------------------------------------------------------------
const bytes = Buffer.from('candidate-image-bytes'), other = Buffer.from('changed-bytes');
let serveOther = false;
const server = http.createServer((req, res) => { if (req.url === '/gone.jpg') { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': 'image/jpeg' }); res.end(serveOther ? other : bytes); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const SHA = sha256(bytes);
function repo() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'perfect-shelf-recovery-test-'));
  fs.mkdirSync(path.join(dir, 'audit-out/perfect-shelf/recovery'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'audit-out/cover-approval-ledger.json'), JSON.stringify({ entries: [
    { id: 1, title: 'One', decision: 'REPLACE' }, { id: 2, title: 'Two', decision: 'APPROVE' }, { id: 3, title: 'Three', decision: 'REPLACE' }] }));
  const c = (u) => ({ imageUrl: `${base}${u}`, sha256: SHA, source: 'estarland', screen: 'PASS', width: 600, height: 750 });
  fs.writeFileSync(path.join(dir, 'audit-out/perfect-shelf/recovery/replace-901-candidates.json'), JSON.stringify({ summary: { campaign: 'replace-901' }, units: [
    { id: 1, title: 'One', candidates: [c('/a.jpg')] }, { id: 2, title: 'Two', candidates: [c('/a.jpg')] }, { id: 3, title: 'Three', candidates: [c('/gone.jpg')] }] }));
  return dir;
}
async function accept(dir, decisions, probe = { [SHA]: 'ok' }, tool = 'tools/cover-candidate-gallery.html') {
  const f = path.join(dir, 'export.json');
  fs.writeFileSync(f, JSON.stringify({ tool, batch: 'replace-901', exportedAt: '2026-12-11T00:00:00Z', decisions, browserProbe: probe }));
  try { return { code: 0, ...JSON.parse((await run(process.execPath, [path.join(ROOT, 'tools/perfect-shelf-recovery-accept.mjs'), f], { cwd: dir })).stdout) }; }
  catch (e) { return { code: e.code, ...JSON.parse(e.stdout) }; }
}
const out = (dir) => JSON.parse(fs.readFileSync(path.join(dir, 'audit-out/perfect-shelf/recovery/replace-901-owner-decisions.json'), 'utf8'));
const A = (id, u = '/a.jpg') => ({ id, decision: 'ACCEPT', imageUrl: `${base}${u}`, sha256: SHA });

await test('accept: a loaded, offered, re-verified image is staged', async () => {
  const dir = repo(); const r = await accept(dir, [A(1)]);
  assert.equal(r.code, 0); assert.equal(r.applied, 1);
  const e = out(dir).entries[0]; assert.equal(e.sha256, SHA); assert.equal(e.decidedBy, 'owner'); assert.ok(e.verifiedAt);
});
await test('accept: an owner APPROVE in the ledger is never overridden', async () => {
  const r = await accept(repo(), [A(2)]); assert.equal(r.code, 1); assert.match(r.rejectedDetail[0].why, /APPROVE, not a REPLACE-type/);
});
await test('accept: an image that never loaded in the browser is rejected', async () => {
  const r = await accept(repo(), [A(1)], {}); assert.equal(r.code, 1); assert.match(r.rejectedDetail[0].why, /never loaded/);
});
await test('accept: an export from another tool is rejected', async () => {
  const r = await accept(repo(), [A(1)], undefined, 'something-else'); assert.equal(r.code, 1); assert.match(r.rejectedDetail[0].why, /never loaded/);
});
await test('accept: an image not offered with that fingerprint is rejected', async () => {
  const r = await accept(repo(), [{ ...A(1), sha256: 'ff' }]); assert.equal(r.code, 1); assert.match(r.rejectedDetail[0].why, /not offered/);
});
await test('accept: changed bytes since screening are rejected', async () => {
  serveOther = true; const r = await accept(repo(), [A(1)]); serveOther = false;
  assert.equal(r.code, 1); assert.match(r.rejectedDetail[0].why, /changed since screening/);
});
await test('accept: an image that no longer downloads is rejected', async () => {
  const r = await accept(repo(), [A(3, '/gone.jpg')]); assert.equal(r.code, 1); assert.match(r.rejectedDetail[0].why, /cannot be downloaded/);
});
await test('accept: NONE_SUITABLE stores the rejected fingerprints; SUGGEST needs https', async () => {
  const dir = repo();
  const r = await accept(dir, [{ id: 1, decision: 'NONE_SUITABLE', rejected: [SHA, 'not-offered'] }, { id: 3, decision: 'SUGGEST', suggestedUrl: 'http://insecure/x.jpg' }]);
  assert.equal(r.code, 1); assert.equal(r.applied, 1);
  assert.deepEqual(out(dir).entries[0].rejectedSha256, [SHA]);
});
await test('accept: decisions merge by identity across exports', async () => {
  const dir = repo();
  await accept(dir, [{ id: 1, decision: 'DEFER' }, { id: 3, decision: 'SUGGEST', suggestedUrl: 'https://example.com/x.jpg' }]);
  await accept(dir, [A(1)]);
  const e = out(dir).entries; assert.equal(e.length, 2); assert.equal(e[0].decision, 'ACCEPT'); assert.equal(e[1].suggestedUrl, 'https://example.com/x.jpg');
});
await test('accept: a tweak whose source image changed is rejected; an unchanged one is staged', async () => {
  const dir = repo();
  const SRC = sha256(bytes);
  fs.writeFileSync(path.join(dir, 'preview.jpg'), other);
  const tc = (srcSha) => ({ source: 'tweak', imageUrl: 'preview.jpg', sha256: sha256(other), screen: 'PASS', width: 400, height: 500, recipe: { sourceUrl: `${base}/a.jpg`, sourceSha256: srcSha, box: [0, 0, 400, 500] } });
  fs.writeFileSync(path.join(dir, 'audit-out/perfect-shelf/recovery/tweak-901-candidates.json'), JSON.stringify({ summary: { campaign: 'tweak-901' }, units: [
    { id: 1, title: 'One', candidates: [tc(SRC)] }, { id: 3, title: 'Three', candidates: [tc('0'.repeat(64))] }] }));
  const f = path.join(dir, 'export.json'), d = (id) => ({ id, decision: 'ACCEPT', imageUrl: 'preview.jpg', sha256: sha256(other) });
  fs.writeFileSync(f, JSON.stringify({ tool: 'tools/cover-candidate-gallery.html', batch: 'tweak-901', decisions: [d(1), d(3)], browserProbe: { [sha256(other)]: 'ok' } }));
  let r; try { r = JSON.parse((await run(process.execPath, [path.join(ROOT, 'tools/perfect-shelf-recovery-accept.mjs'), f], { cwd: dir })).stdout); } catch (e) { r = JSON.parse(e.stdout); }
  assert.equal(r.applied, 1); assert.equal(r.rejectedDetail[0].id, 3); assert.match(r.rejectedDetail[0].why, /tweak source image changed/);
  const e = JSON.parse(fs.readFileSync(path.join(dir, 'audit-out/perfect-shelf/recovery/tweak-901-owner-decisions.json'), 'utf8')).entries[0];
  assert.deepEqual(e.recipe.box, [0, 0, 400, 500]);
});
server.close();

// ---- research matching (python helpers) --------------------------------------------------------------
await test('research: title normalisation and eStarland/Limited Run matching', async () => {
  const py = `
import importlib.util,json
s=importlib.util.spec_from_file_location('r','tools/perfect-shelf-recovery.py');m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
idx=[(m.norm(x.replace('-',' ')),{'slug':x,'id':i}) for i,x in enumerate(['Diablo-IV','Diablo-IV-Steelbook-Edition','Diablo-IV-Strategy-Guide','Outbound-Ghost-The','Dead-Alliance-Multiplayer-Edition'],1)]
idx=[(('the '+n[:-4]) if n.endswith(' the') else n,p) for n,p in idx if not m.SKIP_SLUG.search(p['slug'])]
r=lambda t:sorted((p['slug'],k) for p,k in m.estarland_matches(m.variants(t),idx))
print(json.dumps({'diablo':r('Diablo IV'),'ghost':r('The Outbound Ghost'),'dead':r('Dead Alliance'),
 'lrg':m.lrg_norm('Limited Run #371: Fatal Fury: Battle Archives Volume 2 (PS4)'),'roman':sorted(m.variants('Sniper Elite 5')),
 'url':m.estarland_image_urls({'slug':'Outbound-Ghost-The','id':74512}),
 'base':[m.norm('Lone Survivor: The Director\\'s Cut').startswith(m.lrg_norm('Limited Run #30: Lone Survivor (PS4)')+' '), set(m.norm('Lone Survivor: The Director\\'s Cut')[len('lone survivor')+1:].split())<=m.EDITION_WORDS|m.BASE_TITLE_EXTRA]}))`;
  const r = JSON.parse((await run('python', ['-c', py], { cwd: ROOT })).stdout);
  assert.deepEqual(r.diablo, [['Diablo-IV', 'exact'], ['Diablo-IV-Steelbook-Edition', 'edition_variant']]);
  assert.deepEqual(r.ghost, [['Outbound-Ghost-The', 'exact']]);
  assert.deepEqual(r.dead, [], 'a different edition word ("multiplayer") is not an edition variant');
  assert.equal(r.lrg, 'fatal fury battle archives volume 2');
  assert.ok(r.roman.includes('sniper elite v'));
  assert.deepEqual(r.base, [true, true], 'a store base title matches a census edition name');
  assert.equal(r.url[0], 'https://now.estarland.com/images/products/12/74512/PS4-Outbound-Ghost-The-large-image.jpg');
});

// ---- committed campaign files ------------------------------------------------------------------------
const C = JSON.parse(fs.readFileSync('audit-out/perfect-shelf/recovery/replace-001-candidates.json', 'utf8'));
const ledger = new Map(JSON.parse(fs.readFileSync('audit-out/cover-approval-ledger.json', 'utf8')).entries.map((e) => [e.id, e]));
const TW = JSON.parse(fs.readFileSync('audit-out/perfect-shelf/recovery/tweak-001-candidates.json', 'utf8'));
const CL = new Map(JSON.parse(fs.readFileSync('audit-out/perfect-shelf/recovery/replace-classification.json', 'utf8')).entries.map((e) => [e.id, e]));
const REPLACE_TYPES = ['REPLACE', 'REPLACE_SOURCE', 'TWEAK_CURRENT'];
await test('batch 001: tweak and replacement batches partition every REPLACE-type owner decision', () => {
  const owner = [...ledger.values()].filter((e) => REPLACE_TYPES.includes(e.decision)).map((e) => e.id).sort((a, b) => a - b);
  assert.deepEqual([...CL.keys()].sort((a, b) => a - b), owner, 'every REPLACE-type decision is classified');
  const tw = TW.units.map((u) => u.id), rp = C.units.map((u) => u.id);
  assert.equal(tw.filter((id) => rp.includes(id)).length, 0, 'no identity is in both batches');
  for (const id of tw) assert.equal(CL.get(id).path, 'TWEAK_CURRENT', `${id}`);
  for (const id of rp) assert.equal(CL.get(id).path, 'REPLACE_SOURCE', `${id}`);
  assert.equal(tw.length + rp.length, owner.length);
  for (const id of [...tw, ...rp]) assert.ok(REPLACE_TYPES.includes(ledger.get(id)?.decision), `${id} is never an approved or deferred identity`);
});
await test('batch 001: a pre-split REPLACE with a source-type owner reason is never read as a tweak', () => {
  const SOURCE = ['missing_cover', 'image_fetch_failed', 'key_art_only', 'missing_ps4_banner', 'mockup_or_promo', 'photo_of_case', 'angled_product_shot', 'blurry_or_low_res'];
  for (const e of CL.values()) if (e.ownerDecision === 'REPLACE' && SOURCE.includes(e.ownerReason)) assert.equal(e.path, 'REPLACE_SOURCE', `${e.id} ${e.title}`);
});
await test('batch 001: every tweak is a recipe on the exact current image (same source sha256, crop box inside it)', () => {
  for (const u of TW.units) {
    const c = u.candidates[0];
    assert.equal(c.source, 'tweak'); assert.equal(c.recipe.sourceSha256, u.current.sha256); assert.equal(c.recipe.sourceUrl, u.current.url);
    const [x0, y0, x1, y1] = c.recipe.box; assert.ok(x0 >= 0 && y0 >= 0 && x1 > x0 && y1 > y0 && x1 <= u.current.width && y1 <= u.current.height, `${u.id} box`);
    assert.ok(c.width / c.height >= 0.72 && c.width / c.height <= 0.86, `${u.id} aspect`);
  }
});
await test('batch 001: tweak crops keep the whole banner, never cut the bottom, trim at most thin case edges, and name their source', () => {
  for (const u of TW.units) {
    const c = u.candidates[0], sh = c.shape;
    assert.ok(sh.bannerOutside <= 0.10, `${u.id} banner left outside the crop`);
    const cut = sh.trimBeyondBackground;
    assert.equal(cut.bottom, 0, `${u.id} bottom cut`); assert.ok(cut.left <= 0.06 && cut.right <= 0.06 && cut.top <= 0.05, `${u.id} trims artwork`);
    const [x0, y0, x1, y1] = c.recipe.box; assert.deepEqual([c.width, c.height], [x1 - x0, y1 - y0], `${u.id} resized`);
    assert.equal(c.attribution.sourceUrl, u.current.url); assert.equal(c.attribution.sourceSha256, u.current.sha256);
    assert.ok(c.attribution.embedded.includes(u.current.url) && c.attribution.embedded.includes(u.current.sha256));
  }
});
await test('batch 001: tweak previews are gitignored scratch, never committed beside their originals', async () => {
  const r = await run('git', ['check-ignore', '-q', 'audit-out/perfect-shelf/work/tweak-001/x.jpg'], { cwd: ROOT }).then(() => 0, (e) => e.code);
  assert.equal(r, 0, 'work folder must be ignored');
  const tracked = (await run('git', ['ls-files', 'audit-out/perfect-shelf'], { cwd: ROOT })).stdout.split('\n').filter((f) => /\.(jpe?g|png|webp)$/i.test(f));
  assert.deepEqual(tracked, []);
});
await test('batch 001: tweak previews regenerate byte-for-byte from their recipes (network)', async () => {
  const py = `
import importlib.util,json,hashlib,sys
s=importlib.util.spec_from_file_location('t','tools/perfect-shelf-tweak.py');T=importlib.util.module_from_spec(s);s.loader.exec_module(T)
d=json.load(open('audit-out/perfect-shelf/recovery/tweak-001-candidates.json',encoding='utf-8'));out=[]
for u in d['units'][:4]:
    c=u['candidates'][0];raw=T.R.fetch(c['recipe']['sourceUrl'])
    out.append([u['id'],hashlib.sha256(raw).hexdigest()==c['recipe']['sourceSha256'],hashlib.sha256(T.render(raw,tuple(c['recipe']['box']),c['attribution']['embedded'])[0]).hexdigest()==c['sha256']])
print(json.dumps(out))`;
  let r; try { r = JSON.parse((await run('python', ['-c', py], { cwd: ROOT, timeout: 90000 })).stdout); } catch (e) { console.log('     (skipped: sources unreachable)'); return; }
  for (const [id, srcOk, outOk] of r) { assert.ok(srcOk, `${id} source changed`); assert.ok(outOk, `${id} preview not reproducible`); }
});
await test('batch 001: every replacement target is an owner REPLACE-type decision', () => {
  for (const u of C.units) assert.ok(REPLACE_TYPES.includes(ledger.get(u.id)?.decision), `${u.id} ${u.title}`);
});
await test('batch 001: replacement candidates are fingerprinted, distinct and never the image already shown', () => {
  for (const u of C.units) {
    const shas = u.candidates.map((c) => c.sha256);
    assert.equal(new Set(shas).size, shas.length, `${u.id} duplicate candidate`);
    for (const c of u.candidates) { assert.match(c.sha256, /^[0-9a-f]{64}$/); assert.notEqual(c.sha256, u.current.sha256); assert.match(c.imageUrl, /^https:\/\//); }
  }
});
await test('batch 001: research log records an outcome for every target and source tried', () => {
  const L = JSON.parse(fs.readFileSync('audit-out/perfect-shelf/recovery/research-log.json', 'utf8')).entries;
  const have = new Set(L.map((e) => `${e.id}|${e.source}`));
  for (const u of C.units) for (const s of ['estarland', 'limitedrun', 'pricecharting', 'gameye'])
    assert.ok(have.has(`${u.id}|${s}`) || u.candidates.some((c) => c.source === s), `${u.id} ${s}`);
});

console.log(`\n${passed} passed${process.exitCode ? ', some FAILED' : ''}`);
