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
import { coverInputsHash, COVER_INPUT_FILES, sha256 } from './lib/perfect-shelf.mjs';
import { censusMutators } from './lib/runtime-census.mjs';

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
  fs.writeFileSync(path.join(dir, 'index.html'), '<script src="census-finalize.js"></script>');
  const H = coverInputsHash(dir);
  fs.writeFileSync(path.join(dir, 'audit-out/cover-approval-ledger.json'), JSON.stringify({ entries: [
    { id: 1, title: 'One', decision: 'REPLACE' }, { id: 2, title: 'Two', decision: 'APPROVE' }, { id: 3, title: 'Three', decision: 'REPLACE' }] }));
  const c = (u) => ({ imageUrl: `${base}${u}`, sha256: SHA, source: 'estarland', screen: 'PASS', width: 600, height: 750 });
  fs.writeFileSync(path.join(dir, 'audit-out/perfect-shelf/recovery/replace-901-candidates.json'), JSON.stringify({ summary: { campaign: 'replace-901' }, coverInputsHash: H, units: [
    { id: 1, title: 'One', current: { url: 'https://old/1.jpg', sha256: 'a1' }, candidates: [c('/a.jpg')] }, { id: 2, title: 'Two', candidates: [c('/a.jpg')] }, { id: 3, title: 'Three', candidates: [c('/gone.jpg')] }] }));
  return dir;
}
const batchHash = (dir, b = 'replace-901') => JSON.parse(fs.readFileSync(path.join(dir, `audit-out/perfect-shelf/recovery/${b}-candidates.json`), 'utf8')).coverInputsHash;
async function accept(dir, decisions, probe = { [SHA]: 'ok' }, tool = 'tools/cover-candidate-gallery.html', hash = batchHash(dir)) {
  const f = path.join(dir, 'export.json');
  fs.writeFileSync(f, JSON.stringify({ tool, batch: 'replace-901', coverInputsHash: hash, exportedAt: '2026-12-11T00:00:00Z', decisions, browserProbe: probe }));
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
await test('accept: a refinement may replace only the exact approved image it names', async () => {
  const set = (sha) => { const dir = repo(), f = path.join(dir, 'audit-out/perfect-shelf/recovery/replace-901-candidates.json'), j = JSON.parse(fs.readFileSync(f, 'utf8'));
    const l = path.join(dir, 'audit-out/cover-approval-ledger.json'), L = JSON.parse(fs.readFileSync(l, 'utf8')); L.entries[1].sha256 = 'b'.repeat(64); fs.writeFileSync(l, JSON.stringify(L));
    j.units[1].refinesApproved = { sha256: sha, batch: 'rectify-900' }; fs.writeFileSync(f, JSON.stringify(j)); return dir; };
  let r = await accept(set('b'.repeat(64)), [A(2)]); assert.equal(r.code, 0); assert.equal(r.applied, 1);
  r = await accept(set('c'.repeat(64)), [A(2)]); assert.equal(r.code, 1); assert.match(r.rejectedDetail[0].why, /not the approved image this unit refines/);
});
await test('accept: an audit correction of the displayed image needs no prior owner decision, and may refine only the exact approved image', async () => {
  const set = ({ ledger, derived = 'd'.repeat(64), current = 'd'.repeat(64) }) => { const dir = repo(), f = path.join(dir, 'audit-out/perfect-shelf/recovery/replace-901-candidates.json'), j = JSON.parse(fs.readFileSync(f, 'utf8'));
    const l = path.join(dir, 'audit-out/cover-approval-ledger.json'), L = JSON.parse(fs.readFileSync(l, 'utf8'));
    L.entries = L.entries.filter((e) => e.id !== 2); if (ledger) L.entries.push({ id: 2, title: 'Two', ...ledger }); fs.writeFileSync(l, JSON.stringify(L));
    j.units[1].current = { url: 'https://old/2.jpg', sha256: current }; Object.assign(j.units[1].candidates[0], { source: 'corrected_current', derivedFrom: { sha256: derived } });
    fs.writeFileSync(f, JSON.stringify(j)); return dir; };
  let r = await accept(set({}), [A(2)]); assert.equal(r.code, 0); assert.equal(r.applied, 1);
  r = await accept(set({ ledger: { decision: 'APPROVE', sha256: 'd'.repeat(64) } }), [A(2)]); assert.equal(r.code, 0); assert.equal(r.applied, 1);
  r = await accept(set({ ledger: { decision: 'APPROVE', sha256: 'e'.repeat(64) } }), [A(2)]); assert.equal(r.code, 1); assert.match(r.rejectedDetail[0].why, /APPROVE, not a REPLACE-type/);
  r = await accept(set({ derived: 'f'.repeat(64) }), [A(2)]); assert.equal(r.code, 1); assert.match(r.rejectedDetail[0].why, /none, not a REPLACE-type/);
  r = await accept(set({ ledger: { decision: 'KEEP_CURRENT' } }), [A(2)]); assert.equal(r.code, 1);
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
  assert.equal(r.code, 1); assert.equal(r.written, false, 'one rejected decision means nothing is written');
  assert.equal(fs.existsSync(path.join(dir, 'audit-out/perfect-shelf/recovery/replace-901-owner-decisions.json')), false);
  const r2 = await accept(dir, [{ id: 1, decision: 'NONE_SUITABLE', rejected: [SHA, 'not-offered'] }]);
  assert.equal(r2.code, 0); assert.deepEqual(out(dir).entries[0].rejectedSha256, [SHA]);
});
await test('accept: an export of a different batch state is refused whole, nothing written', async () => {
  const dir = repo(); const r = await accept(dir, [A(1)], undefined, undefined, 'f'.repeat(64));
  assert.equal(r.code, 1); assert.match(r.baseline, /different batch state/);
  assert.equal(fs.existsSync(path.join(dir, 'audit-out/perfect-shelf/recovery/replace-901-owner-decisions.json')), false);
});
await test('accept: when cover inputs moved on, a stale baseline is refused and each identity must still show its batch image', async () => {
  const dir = repo();
  fs.writeFileSync(path.join(dir, 'covers-manifest.js'), '// changed after the batch was built');
  let r = await accept(dir, [A(1)]);
  assert.equal(r.code, 1); assert.match(r.baseline, /baseline is not fresh/);
  const q = (sha) => fs.writeFileSync(path.join(dir, 'audit-out/perfect-shelf/review-queue.json'), JSON.stringify({ coverInputsHash: coverInputsHash(dir), units: [{ sha256: sha, identities: [{ id: 1, url: 'https://old/1.jpg' }] }] }));
  q('b2'); r = await accept(dir, [A(1)]);
  assert.equal(r.code, 1); assert.match(r.rejectedDetail[0].why, /displayed art changed/);
  q('a1'); r = await accept(dir, [A(1)]);
  assert.equal(r.code, 0); assert.equal(r.identityLevelBaseline, true);
  const e = out(dir).entries[0]; assert.equal(e.coverInputsHash, coverInputsHash(dir)); assert.equal(e.batchCoverInputsHash, batchHash(dir));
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
  fs.writeFileSync(path.join(dir, 'audit-out/perfect-shelf/recovery/tweak-901-candidates.json'), JSON.stringify({ summary: { campaign: 'tweak-901' }, coverInputsHash: batchHash(dir), units: [
    { id: 1, title: 'One', candidates: [tc(SRC)] }, { id: 3, title: 'Three', candidates: [tc('0'.repeat(64))] }] }));
  const f = path.join(dir, 'export.json'), d = (id) => ({ id, decision: 'ACCEPT', imageUrl: 'preview.jpg', sha256: sha256(other) });
  const go = async (ds) => { fs.writeFileSync(f, JSON.stringify({ tool: 'tools/cover-candidate-gallery.html', batch: 'tweak-901', coverInputsHash: batchHash(dir), decisions: ds, browserProbe: { [sha256(other)]: 'ok' } }));
    try { return JSON.parse((await run(process.execPath, [path.join(ROOT, 'tools/perfect-shelf-recovery-accept.mjs'), f], { cwd: dir })).stdout); } catch (e) { return JSON.parse(e.stdout); } };
  let r = await go([d(1), d(3)]);
  assert.equal(r.written, false); assert.equal(r.rejectedDetail[0].id, 3); assert.match(r.rejectedDetail[0].why, /tweak source image changed/);
  r = await go([d(1)]); assert.equal(r.written, true);
  const e = JSON.parse(fs.readFileSync(path.join(dir, 'audit-out/perfect-shelf/recovery/tweak-901-owner-decisions.json'), 'utf8')).entries[0];
  assert.deepEqual(e.recipe.box, [0, 0, 400, 500]);
});
server.close();

// ---- image fetching: octet-stream image hosts and repository covers ---------------------------------------
await test('fetch: octet-stream images and repository covers are read; non-images and paths outside the repo are refused', async () => {
  const py = `
import importlib.util,json,os,tempfile,http.server,threading
s=importlib.util.spec_from_file_location('r','tools/perfect-shelf-recovery.py');m=importlib.util.module_from_spec(s);s.loader.exec_module(m)
cover=next(os.path.join('covers/ps4',f) for f in sorted(os.listdir('covers/ps4')) if f.endswith('.jpg'))
body={'/img':(open(cover,'rb').read(),'application/octet-stream'),'/html':(b'<html>challenge</html>','application/octet-stream'),'/page':(b'<html></html>','text/html')}
class H(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        b,t=body[self.path];self.send_response(200);self.send_header('Content-Type',t);self.end_headers();self.wfile.write(b)
    def log_message(self,*a):pass
srv=http.server.HTTPServer(('127.0.0.1',0),H);threading.Thread(target=srv.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{srv.server_port}'
def ok(u):
    try: m.fetch(u); return True
    except Exception: return False
print(json.dumps({'octet':ok(base+'/img'),'octetHtml':ok(base+'/html'),'html':ok(base+'/page'),'local':ok(cover),
 'outside':ok('../'+os.path.basename(os.getcwd())+'/'+cover),'abs':ok(os.path.abspath(cover)),'notImage':ok('README.md')}))
srv.shutdown()`;
  const r = JSON.parse((await run('python', ['-c', py], { cwd: ROOT, timeout: 60000 })).stdout);
  assert.deepEqual(r, { octet: true, octetHtml: false, html: false, local: true, outside: false, abs: false, notImage: false });
});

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
const LEDGER = JSON.parse(fs.readFileSync('audit-out/cover-approval-ledger.json', 'utf8'));
// The batches were built from the owner's REPLACE decisions. A promoted ACCEPT later supersedes that
// decision with an APPROVE (the REPLACE moves to history), so the batch checks read the decision the
// batch was built from.
const PROMOTED_EVIDENCE = /owner ACCEPT .*promoted by tools\/perfect-shelf-promote\.mjs/;
const ledger = new Map(LEDGER.entries.map((e) => {
  if (e.decision !== 'APPROVE' || !PROMOTED_EVIDENCE.test(e.evidence || '')) return [e.id, e];
  // skip earlier promoted APPROVEs (an approval later refined and superseded) back to the owner decision
  const prior = (LEDGER.history || []).filter((h) => h.id === e.id && !(h.decision === 'APPROVE' && PROMOTED_EVIDENCE.test(h.evidence || ''))).at(-1);
  return [e.id, prior || e];
}));
const TW = JSON.parse(fs.readFileSync('audit-out/perfect-shelf/recovery/tweak-001-candidates.json', 'utf8'));
const CL = new Map(JSON.parse(fs.readFileSync('audit-out/perfect-shelf/recovery/replace-classification.json', 'utf8')).entries.map((e) => [e.id, e]));
const REPLACE_TYPES = ['REPLACE', 'REPLACE_SOURCE', 'TWEAK_CURRENT'];
await test('batch 001: tweak and replacement batches partition every REPLACE-type owner decision', () => {
  const owner = [...ledger.values()].filter((e) => REPLACE_TYPES.includes(e.decision) && e.decidedAt <= '2026-12-11' /* batch 001's own decisions; later ones belong to later batches */).map((e) => e.id).sort((a, b) => a - b);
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

// ---- promotion of owner-ACCEPTed candidates (tools/perfect-shelf-promote.mjs) ------------------------
const layerSrc = fs.readFileSync('cover-perfect-shelf.js', 'utf8');
const layerWin = {}; vm.runInNewContext(layerSrc, { window: layerWin });
// Identity that displays each approval: itself, the keeper of a curator duplicate merge when the owner moved the front there
// (displayAs), or none (merged away; its record is kept but nothing displays it).
const shownIds = async () => {
  const { loadRuntimeCensus } = await import('./lib/runtime-census.mjs'); const { byId } = await loadRuntimeCensus({ repo: process.cwd() }); const out = new Map();
  for (const [id, m] of Object.entries(META)) {
    const x = byId.get(Number(id)); if (x?.set === 'INCLUDED') { out.set(Number(id), m); continue; }
    const k = /^DUPLICATE_IDENTITY — same playable game as canonical identity (\d+)/.exec(x?.cleanupReason || '');
    assert.ok(k && byId.get(Number(k[1]))?.set === 'INCLUDED', `${id} left the census without a duplicate merge`);
    if (m.displayAs) { assert.equal(m.displayAs.id, Number(k[1])); out.set(m.displayAs.id, m); }
  }
  return out;
};
const META = JSON.parse(JSON.stringify(layerWin.SHELFCHECK_PERFECT_SHELF_META)), LCOVERS = JSON.parse(JSON.stringify(layerWin.SHELFCHECK_PERFECT_SHELF_COVERS));
const ownerList = (f) => { const e = JSON.parse(fs.readFileSync(f, 'utf8')).entries; return Array.isArray(e) ? e : Object.values(e); };
const DECISION_BATCHES = fs.readdirSync('audit-out/perfect-shelf/recovery').filter((f) => /^(tweak|replace|rectify)-\d+(?:-\d+)?-owner-decisions\.json$/.test(f))
  .map((f) => ({ batch: f.replace('-owner-decisions.json', ''), entries: ownerList(`audit-out/perfect-shelf/recovery/${f}`) }));
const batchOrder = (b) => { const [k, n] = b.split('-'); return Number(n) * 10 + (k === 'rectify' ? 1 : 0); };
DECISION_BATCHES.sort((a, b) => batchOrder(a.batch) - batchOrder(b.batch));
// A batch is promoted once tools/perfect-shelf-promote.mjs has put it in the layer (every layer entry names its batch).
// Owner ACCEPTs recorded by the accept tool but not yet promoted are STAGED: none of their images may be in the layer.
const PROMOTED = new Set(Object.values(META).map((m) => m.batch));
const STAGED = DECISION_BATCHES.filter((b) => !PROMOTED.has(b.batch));
// The latest owner ACCEPT (of a promoted batch) for an identity is the one in force (a later refinement supersedes an earlier approval).
// Owner precedence rulings (recovery/owner-precedence.json): when one identity was decided in two galleries of a campaign,
// only the named batch's decision is promoted; the overruled ACCEPT stays in the decision history.
const PRECEDENCE_FILE = 'audit-out/perfect-shelf/recovery/owner-precedence.json';
const PRECEDENCE = fs.existsSync(PRECEDENCE_FILE) ? JSON.parse(fs.readFileSync(PRECEDENCE_FILE, 'utf8')).entries : [];
const OVERRULED = new Set(PRECEDENCE.map((r) => `${r.notPromoted.batch}:${r.id}`));
const ACCEPTS = [...new Map(DECISION_BATCHES.filter((b) => PROMOTED.has(b.batch)).flatMap((b) => b.entries.filter((d) => d.decision === 'ACCEPT' && !OVERRULED.has(`${b.batch}:${d.id}`)).map((d) => [d.id, { ...d, batch: b.batch }]))).values()];
// A card offered because the art shown is detector-flagged (bucket "newly flagged by the detectors"), missing, synthetic,
// or failed the overnight visual inspection may carry the first owner decision on an identity (no earlier ledger
// decision); same rule as tools/perfect-shelf-recovery-accept.mjs. Read from the batch file itself.
const FIRST_DECISION_BUCKETS = ['missing artwork', 'synthetic recreation / hidden key art',
  'detector-verified but below the owner standard on visual inspection (overnight 2026-12-14)', 'overnight', 'owner approval page'];
const FLAGGED_FIRST = new Set();
for (const f of fs.readdirSync('audit-out/perfect-shelf/recovery').filter((x) => /^(replace|rectify)-\d+-candidates\.json$/.test(x))) {
  const b = f.replace('-candidates.json', '');
  for (const u of JSON.parse(fs.readFileSync(`audit-out/perfect-shelf/recovery/${f}`, 'utf8')).units || [])
    if (u.bucket === 'newly flagged by the detectors' && (u.current?.detectorFlags || []).length || FIRST_DECISION_BUCKETS.includes(u.bucket)) FLAGGED_FIRST.add(`${b}:${u.id}`);
}
await test('promotion: owner precedence rulings name real decisions, and only the named decision is promoted', () => {
  for (const r of PRECEDENCE) {
    const find = (x) => DECISION_BATCHES.find((b) => b.batch === x.batch)?.entries.find((d) => d.id === r.id && d.decision === x.decision && (d.sha256 || null) === (x.sha256 || null));
    assert.ok(find(r.promote) && find(r.notPromoted), `${r.id} ruling matches the recorded decisions`);
    assert.equal(r.authorizedBy, 'owner');
    if (PROMOTED.has(r.promote.batch)) { assert.equal(META[r.id].sha256, r.promote.sha256, `${r.id} promotes the ruled image`); assert.equal(META[r.id].batch, r.promote.batch); }
  }
});
await test('promotion: a staged (accepted, not yet promoted) batch has no image in the layer', () => {
  for (const b of STAGED) for (const d of b.entries.filter((x) => x.decision === 'ACCEPT')) assert.notEqual(META[d.id]?.sha256, d.sha256, `${b.batch} ${d.id} is partly promoted`);
});
await test('promotion: the layer holds exactly the owner ACCEPTs, each bound to the reviewed sha256', () => {
  assert.deepEqual(Object.keys(META).map(Number).sort((a, b) => a - b), ACCEPTS.map((d) => d.id).sort((a, b) => a - b));
  for (const d of ACCEPTS) assert.equal(META[d.id].sha256, d.sha256, `${d.id}`);
  assert.deepEqual(Object.values(LCOVERS).sort(), Object.values(META).map((m) => m.url).sort(), 'title map and meta agree');
});
await test('promotion: stored derived images (crops and perspective corrections) are the reviewed bytes, with provenance', () => {
  const src = JSON.parse(fs.readFileSync('covers/ps4/SOURCES.json', 'utf8')).covers;
  for (const [id, m] of Object.entries(META)) {
    if (!m.url.startsWith('covers/')) { assert.match(m.url, /^https:\/\//); continue; }
    if (src[id].storedExact) { // the exact approved remote file, kept here because its host serves browsers other bytes
      assert.equal(m.url, src[id].file); assert.match(m.url, new RegExp(`^covers/ps4/${id}\\.(png|jpg)$`)); assert.equal(m.derivedFrom, undefined); assert.match(src[id].original, /^https:\/\//);
      for (const h of [sha256(fs.readFileSync(m.url)), src[id].sha256, src[id].originalSha256]) assert.equal(h, m.sha256, `${id} exact approved bytes`);
      continue;
    }
    assert.equal(m.url, src[id].file || `covers/ps4/${id}.jpg`); assert.equal(sha256(fs.readFileSync(m.url)), m.sha256, `${id} bytes`);
    if (src[id].file) { // a correction of a curated original is stored beside it; the original is kept byte-for-byte
      assert.equal(src[id].file, `covers/ps4/${id}-perfect-shelf.jpg`); assert.equal(src[id].keptOriginal, `covers/ps4/${id}.jpg`);
      // The kept file is the correction's source, or (keptOriginalSource) an unrelated earlier curated cover whose bytes
      // are pinned as keptOriginalSha256; either way it is never overwritten.
      assert.equal(sha256(fs.readFileSync(src[id].keptOriginal)), src[id].keptOriginalSource ? src[id].keptOriginalSha256 : src[id].originalSha256, `${id} curated original kept unchanged`);
    }
    assert.equal(src[id].sha256, m.sha256); assert.equal(src[id].originalSha256, m.derivedFrom.sha256);
    if (m.derivedFrom.quad) assert.deepEqual(src[id].quad, m.derivedFrom.quad); else assert.deepEqual(src[id].cropBox, m.derivedFrom.box);
    if (!/^https?:\/\//.test(src[id].original)) { // a correction of a curated local file: that file is the source, kept unchanged
      assert.match(src[id].original, /^covers\/ps4\/\d+\.jpg$/, `${id} names its source`);
      assert.equal(sha256(fs.readFileSync(src[id].original)), src[id].originalSha256, `${id} local source kept unchanged`);
    }
  }
});
await test('promotion: the owner layer loads last in the app and wins in every audit and resolver', () => {
  const menu = fs.readFileSync('maint-menu-v001.js', 'utf8');
  assert.ok(menu.indexOf("'cover-perfect-shelf.js") > menu.indexOf("'cover-launchbox-retail.js"), 'loaded after LaunchBox');
  const v = menu.match(/s\.src='cover-perfect-shelf\.js\?v=(\d+)';/); assert.ok(v, 'layer loaded with a cache-busting version');
  assert.ok(fs.readFileSync('sw.js', 'utf8').includes(`"cover-perfect-shelf.js?v=${v[1]}"`), 'service worker precaches the same layer version');
  const sa = fs.readFileSync('tools/cover-source-audit.mjs', 'utf8');
  assert.ok(sa.indexOf("Object.hasOwn(perfectShelf,key)") < sa.indexOf("source='LAUNCHBOX_BOX_FRONT'"), 'first source, own keys only');
  assert.match(fs.readFileSync('tools/lib/perfect-shelf.mjs', 'utf8'), /'cover-perfect-shelf\.js', 'cover-quality-v001\.js'/);
});
await test('promotion: a title like "Constructor" never matches an inherited object property', async () => {
  const rows = JSON.parse(fs.readFileSync('audit-out/cover-source-audit.json', 'utf8')).rows;
  const owner = rows.filter((r) => r.source === 'OWNER_APPROVED');
  const shown = await shownIds();
  assert.deepEqual(owner.map((r) => r.id).sort((a, b) => a - b), [...shown.keys()].sort((a, b) => a - b));
  for (const r of owner) assert.equal(r.url, shown.get(r.id).url);
});
await test('promotion: every promoted identity is GOOD as owner-approved, displayed, and never replaced by a recreated cover', async () => {
  const rows = new Map(JSON.parse(fs.readFileSync('audit-out/cover-visual-audit.json', 'utf8')).rows.map((r) => [r.id, r]));
  for (const [id, m] of await shownIds()) {
    const r = rows.get(id); assert.equal(r.qualityState, 'GOOD', `${id}`); assert.equal(r.reasonCode, 'owner_approved_front'); assert.equal(r.sha256, m.sha256); assert.equal(r.displayTier, 'GOOD');
  }
  const py = fs.readFileSync('tools/cover-visual-audit.py', 'utf8');
  assert.match(py, /if got and got==OWNER_SHA\.get\(url\):/, 'owner approval only holds for the reviewed bytes');
  assert.match(py, /reason='owner_approval_stale'/);
});
await test('promotion: the ledger records each ACCEPT as an APPROVE of the promoted bytes and keeps the REPLACE in history', () => {
  const cur = new Map(LEDGER.entries.map((e) => [e.id, e]));
  for (const [id, m] of Object.entries(META)) {
    const e = cur.get(Number(id)); assert.equal(e.decision, 'APPROVE', id); assert.equal(e.sha256, m.sha256); assert.equal(e.url, m.url); assert.match(e.evidence, PROMOTED_EVIDENCE);
    const hist = (LEDGER.history || []).filter((h) => h.id === Number(id));
    // An owner DEFER may be superseded only through an explicit owner reconsideration for this batch and exact image
    // (recovery/owner-reconsiderations.json); the DEFER stays in history and the APPROVE's evidence names it.
    const reconFile = 'audit-out/perfect-shelf/recovery/owner-reconsiderations.json';
    const recon = (fs.existsSync(reconFile) ? JSON.parse(fs.readFileSync(reconFile, 'utf8')).entries : [])
      .find((r) => r.id === Number(id) && r.authorizes === 'supersede' && r.batch === m.batch && r.acceptSha256 === m.sha256);
    const defers = hist.filter((h) => h.decision === 'DEFER');
    if (defers.length) {
      assert.ok(recon && defers.every((h) => h.sha256 === recon.supersedes.sha256 && h.decidedAt === recon.supersedes.decidedAt), `${id} DEFER superseded without an owner reconsideration`);
      assert.match(e.evidence, /supersedes owner DEFER/, `${id} APPROVE evidence names the superseded DEFER`);
      continue;
    }
    if (/^rectify-(00[89]|01\d)/.test(m.batch)) {
      // Census-wide perspective audit (2026-12-14): corrections of the displayed front. The identity had either no ledger decision,
      // a REPLACE, or an APPROVE of exactly the image the correction derives from (tools/perfect-shelf-recovery-accept.mjs auditOk).
      for (const h of hist.filter((x) => x.decision === 'APPROVE' && x.sha256 !== m.sha256)) assert.equal(h.sha256, m.derivedFrom.sha256, `${id} earlier APPROVE was of the corrected source`);
      assert.ok(hist.every((h) => ['APPROVE', 'REPLACE', 'REPLACE_SOURCE'].includes(h.decision)), `${id} history kept`);
    } else if (!hist.length && FLAGGED_FIRST.has(`${m.batch}:${id}`)) continue;   // first owner decision on a detector-flagged card
    else assert.ok(hist.some((h) => ['REPLACE', 'REPLACE_SOURCE'].includes(h.decision)), `${id} original decision kept`);
  }
});
await test('promotion: DEFER and NONE_SUITABLE decisions are not promoted and keep their original ledger decision', () => {
  const accepted = new Map(ACCEPTS.map((d) => [d.id, d]));
  for (const b of DECISION_BATCHES) for (const d of b.entries.filter((x) => x.decision !== 'ACCEPT')) {
    const later = accepted.get(d.id);
    if (later) {   // e.g. a rejected original whose corrected version the owner accepted in another batch
      assert.notEqual(later.batch, b.batch); assert.equal(META[d.id].batch, later.batch, `${d.id}`);
      assert.ok(!(d.rejectedSha256 || []).includes(META[d.id].sha256), `${d.id}: a rejected image is never promoted`);
      continue;
    }
    assert.equal(META[d.id], undefined, `${d.id}`);
    const led = LEDGER.entries.find((e) => e.id === d.id);
    if (!led && FLAGGED_FIRST.has(`${b.batch}:${d.id}`)) continue;   // detector-flagged card with no earlier owner decision: nothing to keep
    assert.ok(REPLACE_TYPES.includes(led?.decision), `${d.id}`);
  }
});
await test('promotion: shared artwork only within one verified physical package', async () => {
  const bySha = {}; for (const [id, m] of Object.entries(META)) (bySha[m.sha256] ||= []).push(Number(id));
  const shared = Object.values(bySha).filter((ids) => ids.length > 1);
  const { loadRuntimeCensus } = await import('./lib/runtime-census.mjs');
  const census = await loadRuntimeCensus({ repo: process.cwd() });
  assert.ok(shared.some((ids) => JSON.stringify(ids) === '[2105,2106,2107]'), 'the Spyro Reignited Trilogy front is shared');
  // A census product containing them all, or one PriceCharting physical product recorded as every identity's census
  // audit source (a compilation the product map does not list, e.g. Shadowrun Trilogy).
  const src = (id) => census.byId.get(id)?.auditSource || '';
  const samePhysical = (ids) => /^PriceCharting product \d+ · Playstation 4 · /.test(src(ids[0])) && ids.every((id) => src(id) === src(ids[0]));
  for (const ids of shared) assert.ok(census.DATA.p.some((p) => ids.every((id) => (p[2] || []).includes(id))) || samePhysical(ids), `${ids} share art without one physical package containing them all`);
});

// ---- correction pilot (python tools/perfect-shelf-tweak.py 001 --rectify ...) ---------------------------
const RX = JSON.parse(fs.readFileSync('audit-out/perfect-shelf/recovery/rectify-001-candidates.json', 'utf8'));
const RC = new Map(C.units.map((u) => [u.id, u]));
const RDEC = new Map(ownerList('audit-out/perfect-shelf/recovery/replace-001-owner-decisions.json').map((d) => [d.id, d]));
await test('pilot: covers the six tweak-noted None suitable decisions plus PONG Quest and Shadow Man Remastered', () => {
  const tweakNoted = [...RDEC.values()].filter((d) => d.decision === 'NONE_SUITABLE' && /tweak/i.test(d.note || '')).map((d) => d.id);
  assert.equal(tweakNoted.length, 6);
  assert.deepEqual(RX.summary.pilotIds, [...tweakNoted, 3175, 3177].sort((a, b) => a - b));
});
await test('pilot: every corrected version names its exact source image and the owner verdict on it, and is a new image', () => {
  for (const u of RX.units) {
    const d = RDEC.get(u.id), offered = new Set(RC.get(u.id).candidates.map((c) => c.sha256));
    for (const c of u.candidates) {
      const f = c.derivedFrom; assert.ok(offered.has(f.sha256), `${u.id} source was a screened candidate (no new research)`);
      assert.notEqual(c.sha256, f.sha256); assert.equal(c.recipe.sourceSha256, f.sha256); assert.equal(c.attribution.sourceSha256, f.sha256);
      if (d?.decision === 'NONE_SUITABLE') { assert.ok(d.rejectedSha256.includes(f.sha256), `${u.id}`); assert.equal(f.ownerVerdict, 'rejected by owner'); }
      if (d?.decision === 'DEFER') assert.equal(f.ownerVerdict, 'deferred by owner');
      assert.match(c.note, /Derived from an image (rejected|deferred) by owner|not yet reviewed/);
    }
  }
});
await test('pilot: perspective outputs are PS4-front shaped with the banner edge to edge; only owner ACCEPTs are promoted', () => {
  for (const u of RX.units) for (const c of u.candidates) {
    if (c.recipe.method !== 'perspective') continue;
    assert.ok(Math.abs(c.width / c.height - 0.794) < 0.01, `${u.id} aspect`); assert.ok(c.shape.bannerFullWidth >= 0.95, `${u.id} banner`);
    assert.equal(c.recipe.quad.length, 4); assert.match(c.imageUrl, /^audit-out\/perfect-shelf\/work\/rectify-001\//);
  }
  const RACC = new Map(ownerList('audit-out/perfect-shelf/recovery/rectify-001-owner-decisions.json').filter((d) => d.decision === 'ACCEPT').map((d) => [d.id, d]));
  assert.equal(RACC.size, 7);
  for (const id of RX.summary.pilotIds) {
    const a = RACC.get(id);
    if (!a) { assert.ok(META[id] === undefined || META[id].batch !== 'rectify-001', `${id} was not accepted in the pilot`); continue; }
    if (META[id].batch !== 'rectify-001') { assert.equal(META[id].supersedes.sha256, a.sha256, `${id} pilot approval superseded only by a later owner ACCEPT`); continue; }
    const c = RX.units.find((u) => u.id === id).candidates.find((x) => x.sha256 === a.sha256);
    assert.ok(c, `${id} accepted version was offered`); assert.equal(META[id].sha256, a.sha256); assert.equal(META[id].url, `covers/ps4/${id}.jpg`);
    assert.equal(sha256(fs.readFileSync(`covers/ps4/${id}.jpg`)), a.sha256, `${id} stored bytes are the reviewed preview`);
    const src = JSON.parse(fs.readFileSync("covers/ps4/SOURCES.json", "utf8")).covers[id]; assert.deepEqual(src.quad, c.recipe.quad); assert.equal(src.originalSha256, c.derivedFrom.sha256); assert.equal(src.original, c.derivedFrom.imageUrl);
  }
});
await test('pilot: perspective correction recovers a known tilted case on transparent and on plain backgrounds', async () => {
  const py = `
import importlib.util,json,sys
sys.argv=['x'];s=importlib.util.spec_from_file_location('t','tools/perfect-shelf-tweak.py');T=importlib.util.module_from_spec(s);s.loader.exec_module(T)
from PIL import Image,ImageDraw
out=[]
for bg in ((0,0,0,0),(255,255,255,255)):
    im=Image.new('RGBA',(900,1000),bg);d=ImageDraw.Draw(im)
    TL,TR,BR,BL=(160,120),(760,160),(760,880),(160,930)
    d.polygon([(110,110),TL,BL,(110,920)],fill=(20,40,160,255))        # spine
    d.polygon([TL,TR,BR,BL],fill=(200,60,40,255))                        # front face
    d.polygon([TL,TR,(760,240),(160,205)],fill=(0,90,200,255))           # PS4 banner band
    q,p,m=T.rectify_front(im); out.append([q,p])
print(json.dumps(out))`;
  const r = JSON.parse((await run('python', ['-c', py], { cwd: ROOT })).stdout);
  const want = [[160, 120], [760, 160], [760, 880], [160, 930]];
  for (const [q, probs] of r) {
    assert.deepEqual(probs, []);
    q.forEach(([x, y], i) => assert.ok(Math.abs(x - want[i][0]) <= 6 && Math.abs(y - want[i][1]) <= 6, `corner ${i}: ${x},${y}`));
  }
});
await test('pilot: corrected previews regenerate byte-for-byte from their recipes (network)', async () => {
  const py = `
import importlib.util,json,hashlib,sys
sys.argv=['x'];s=importlib.util.spec_from_file_location('t','tools/perfect-shelf-tweak.py');T=importlib.util.module_from_spec(s);s.loader.exec_module(T)
d=json.load(open('audit-out/perfect-shelf/recovery/rectify-001-candidates.json',encoding='utf-8'));out=[]
for u in d['units']:
    for c in u['candidates'][:1]:
        if c['recipe']['method']!='perspective': continue
        raw=T.R.fetch(c['recipe']['sourceUrl'])
        out.append([u['id'],hashlib.sha256(raw).hexdigest()==c['recipe']['sourceSha256'],hashlib.sha256(T.render_rectified(raw,[tuple(p) for p in c['recipe']['quad']],c['attribution']['embedded'])[0]).hexdigest()==c['sha256']])
    if len(out)>=3: break
print(json.dumps(out))`;
  let r; try { r = JSON.parse((await run('python', ['-c', py], { cwd: ROOT, timeout: 120000 })).stdout); } catch (e) { console.log('     (skipped: sources unreachable)'); return; }
  assert.ok(r.length >= 1);
  for (const [id, srcOk, outOk] of r) { assert.ok(srcOk, `${id} source changed`); assert.ok(outOk, `${id} preview not reproducible`); }
});
await test('pilot: gallery labels corrected versions and the accept tool takes rectify batches', () => {
  assert.match(html, /Corrected version of \$\{esc\(c\.derivedFrom\.source\)\}/);
  assert.match(html, /'Accept this corrected version'/);
  assert.match(fs.readFileSync('tools/perfect-shelf-recovery-accept.mjs', 'utf8'), /\^\(tweak\|replace\|rectify\)-/);
});

// ---- expanded correction batch (python tools/perfect-shelf-tweak.py 002 --rectify auto --from 001 --perspective-only)
{
  const R2 = JSON.parse(fs.readFileSync('audit-out/perfect-shelf/recovery/rectify-002-candidates.json', 'utf8'));
  const tweakSrc = fs.readFileSync('tools/perfect-shelf-tweak.py', 'utf8');
  const exBlock = tweakSrc.slice(tweakSrc.indexOf('EXCLUDED_SOURCES = {'), tweakSrc.indexOf('\n}', tweakSrc.indexOf('EXCLUDED_SOURCES = {')));
  const excluded = [...exBlock.matchAll(/'([0-9a-f]{16})':/g)].map((m) => m[1]);
  await test('rectify-002: built on the live baseline, perspective corrections only, nothing excluded is offered', () => {
    assert.equal(R2.coverInputsHash, JSON.parse(fs.readFileSync('audit-out/perfect-shelf/decisions/2026-12-11-candidates-rectify-002.json', 'utf8')).coverInputsHash, 'owner reviewed exactly this batch state');
    assert.ok(excluded.length >= 6);
    for (const u of R2.units) {
      assert.ok(u.candidates.length, `${u.id} only units with a corrected candidate`);
      for (const c of u.candidates) {
        assert.equal(c.recipe.method, 'perspective'); assert.equal(c.recipe.quad.length, 4); assert.match(c.imageUrl, /^audit-out\/perfect-shelf\/work\/rectify-002\//);
        assert.ok(!excluded.some((k) => c.derivedFrom.sha256.startsWith(k)), `${u.id} offers an excluded source`);
        assert.ok(Math.abs(c.width / c.height - 0.794) < 0.01); assert.ok(c.shape.bannerFullWidth >= 0.95);
        if (c.recipe.boundary === 'manual') assert.ok(c.recipe.boundaryWhy.length > 20, 'manual boundary records its reason');
      }
    }
    const order = R2.units.filter((u) => !u.refinesApproved).map((u) => ['missing artwork', 'key-art replacement', 'no PS4 banner', 'other'].indexOf(u.correctionPriority));
    assert.deepEqual(order, [...order].sort((a, b) => a - b), 'missing artwork first, then key art');
  });
  await test('rectify-002: approved covers are offered only as labelled refinements of the exact approved image', () => {
    for (const u of R2.units) {
      const m = META[u.id];   // promoted from this batch only by an owner ACCEPT of one of its candidates
      if (m?.batch === 'rectify-002') assert.ok(u.candidates.some((c) => c.sha256 === m.sha256), `${u.id} promoted image was offered`);
      if (!u.refinesApproved) { assert.ok(!m || m.batch === 'rectify-002', `${u.id} had no owner-approved art when offered`); continue; }
      const was = m.batch === 'rectify-002' ? m.supersedes : m;
      assert.equal(u.refinesApproved.sha256, was.sha256);
      for (const c of u.candidates) { assert.equal(c.derivedFrom.sha256, m.derivedFrom.sha256); assert.match(c.note, /^Refines the image you approved/); assert.notEqual(c.sha256, was.sha256); }
    }
    assert.equal(R2.units.filter((u) => u.refinesApproved).length, R2.summary.refinementsOfApproved);
    assert.ok(R2.summary.refinementsOfApproved >= 6);
    const rr = R2.units.find((u) => u.id === 970); assert.equal(rr.candidates[0].recipe.boundary, 'manual');
  });
}

// ---- campaign galleries: numbered, incremental, no image offered twice ---------------------------------------
await test('campaign: no image (sha256) is offered in two galleries, and new galleries never offer the image shown now', () => {
  const dir = 'audit-out/perfect-shelf/recovery', seen = new Map();
  // identity -> galleries whose owner decisions cover it (a gallery's own decisions never block its carried-forward offers)
  const decided = new Map();
  for (const f of fs.readdirSync(dir).filter((f) => /-owner-decisions\.json$/.test(f))) {
    const es = JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8')).entries;
    for (const e of Array.isArray(es) ? es : Object.values(es)) decided.set(e.id, [...(decided.get(e.id) || []), f.replace('-owner-decisions.json', '')]);
  }
  const queue = JSON.parse(fs.readFileSync('audit-out/perfect-shelf/review-queue.json', 'utf8'));
  const shown = new Map(queue.units.flatMap((u) => u.identities.map((x) => [x.id, x.url ? u.sha256 : null])));
  const num = (f) => Number(f.match(/-(\d+)-/)[1]);
  for (const f of fs.readdirSync(dir).filter((f) => /^(tweak|replace|rectify)-\d+-candidates\.json$/.test(f)).sort((a, b) => num(a) - num(b) || a.localeCompare(b))) {
    const n = Number(f.match(/-(\d+)-/)[1]);
    for (const u of JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8')).units) for (const c of u.candidates) {
      const key = `${u.id}:${c.sha256}`;
      // A consolidated gallery may carry forward an image from an earlier gallery the owner never decided on
      // (unit or candidate names its sourceGallery). Anything the owner already decided is never offered again.
      const carried = (u.sourceGallery || c.sourceGallery) && !(decided.get(u.id) || []).some((g) => g !== f.replace('-candidates.json', ''));
      assert.ok(!seen.has(key) || carried, `${f} re-offers ${u.id} ${c.sha256.slice(0, 10)} first offered in ${seen.get(key)}`);
      seen.set(key, f);
      // An earlier offer the owner later approved (it is shown now because of that approval) is history, not a re-offer.
      const approvedNow = META[u.id]?.sha256 === c.sha256 || u.bucket === 'owner approval page';   // that page asks for a first decision on the current cover
      if (n >= 2 && f.startsWith('replace') && !approvedNow) assert.notEqual(c.sha256, shown.get(u.id), `${f} offers the image already shown for ${u.id}`);
    }
  }
});

await test('campaign: from rectify-019 on, a gallery never re-offers an owner-deferred identity without an explicit reconsideration for that batch', () => {
  const dir = 'audit-out/perfect-shelf/recovery', led = JSON.parse(fs.readFileSync('audit-out/cover-approval-ledger.json', 'utf8'));
  const rf = `${dir}/owner-reconsiderations.json`, recon = fs.existsSync(rf) ? JSON.parse(fs.readFileSync(rf, 'utf8')).entries : [];
  const defers = [...led.entries, ...(led.history || [])].filter((e) => e.decision === 'DEFER' && (e.decidedBy || 'owner') === 'owner');
  for (const f of fs.readdirSync(dir).filter((f) => /^(replace|rectify)-\d+-candidates\.json$/.test(f) && Number(f.match(/-(\d+)-/)[1]) >= 19)) {
    const g = JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8')), batch = f.replace('-candidates.json', ''), built = (g.summary?.generatedAt || '9999').slice(0, 10);
    for (const u of g.units) {
      const d = defers.find((e) => e.id === u.id && e.decidedAt <= built);
      if (d) assert.ok(recon.some((r) => r.id === u.id && r.batch === batch), `${f} re-offers ${u.id} ${u.title}, deferred by the owner on ${d.decidedAt}, with no reconsideration request`);
    }
  }
});

await test('campaign: no gallery offers an image that a campaign log excluded after visual review', () => {
  const logs = fs.existsSync('audit-out/perfect-shelf/campaign') ? fs.readdirSync('audit-out/perfect-shelf/campaign').filter((f) => /^research-log-\d+\.json$/.test(f)) : [];
  const bad = new Set(logs.flatMap((f) => JSON.parse(fs.readFileSync(`audit-out/perfect-shelf/campaign/${f}`, 'utf8')).entries)
    .filter((e) => e.result === 'excluded_after_visual_review' && !/^corrected /.test(e.detail || '')).flatMap((e) => [...(e.detail || '').matchAll(/\(([0-9a-f]{12})\)/g)].map((m) => `${e.id}:${m[1]}`)));
  // Salvage campaign (owner request 2026-12-14): an image excluded only by Claude's visual QC may be re-offered once the
  // log records why (result 'reoffered_on_owner_request', naming the gallery). Owner decisions are never re-offered (test above).
  const reoffered = new Set(logs.flatMap((f) => JSON.parse(fs.readFileSync(`audit-out/perfect-shelf/campaign/${f}`, 'utf8')).entries)
    .filter((e) => e.result === 'reoffered_on_owner_request').flatMap((e) => [...(e.detail || '').matchAll(/\(([0-9a-f]{12})\)/g)].map((m) => `${e.gallery}:${e.id}:${m[1]}`)));
  const dir = 'audit-out/perfect-shelf/recovery';
  for (const f of fs.readdirSync(dir).filter((f) => /^(replace|rectify)-\d+-candidates\.json$/.test(f)))
    for (const u of JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8')).units) for (const c of u.candidates)
      assert.ok(!bad.has(`${u.id}:${c.sha256.slice(0, 12)}`) || reoffered.has(`${f.replace('-candidates.json', '')}:${u.id}:${c.sha256.slice(0, 12)}`), `${f} offers ${u.id} ${c.sha256.slice(0, 12)}, excluded after visual review`);
});

// ---- promotion engine end to end: sequential campaigns on a temp copy of the real census ----------------
{
  const IMG = { '/r1.jpg': Buffer.from('replacement-one'), '/r2.jpg': Buffer.from('replacement-two'), '/r3.jpg': Buffer.from('replacement-three') };
  const srv = http.createServer((req, res) => { const b = IMG[req.url]; if (!b) { res.writeHead(404); return res.end(); } res.writeHead(200, { 'content-type': 'image/jpeg' }); res.end(b); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const B = `http://127.0.0.1:${srv.address().port}`;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'perfect-shelf-promote-test-'));
  for (const f of new Set(['index.html', 'census-finalize.js', 'data0.txt', 'data1.txt', 'data2.txt', 'data3a.txt', 'data3b.txt', ...censusMutators(ROOT), ...COVER_INPUT_FILES]))
    if (f !== 'cover-perfect-shelf.js' && fs.existsSync(f)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.copyFileSync(f, path.join(dir, f)); }
  fs.mkdirSync(path.join(dir, 'covers/ps4'), { recursive: true }); fs.writeFileSync(path.join(dir, 'covers/ps4/SOURCES.json'), JSON.stringify({ note: 'test', covers: {} }));
  fs.mkdirSync(path.join(dir, 'audit-out/perfect-shelf/recovery'), { recursive: true }); fs.mkdirSync(path.join(dir, 'work'), { recursive: true });
  const CROP = Buffer.from('crop-bytes'); fs.writeFileSync(path.join(dir, 'work/65.jpg'), CROP);
  const T = (id) => META[id].title;
  const write = (f, o) => fs.writeFileSync(path.join(dir, 'audit-out/perfect-shelf/recovery', f), JSON.stringify(o));
  const batch = (kind, n, items) => {   // items: [{id, url, bytes, recipe?}]
    const h = coverInputsHash(dir);
    write(`${kind}-${n}-candidates.json`, { coverInputsHash: h, units: items.map((i) => ({ id: i.id, title: T(i.id), candidates: [{ source: kind, imageUrl: i.url, sha256: sha256(i.bytes), ...(i.recipe ? { recipe: i.recipe } : {}) }] })) });
    write(`${kind}-${n}-owner-decisions.json`, { entries: items.map((i) => ({ id: i.id, title: T(i.id), decision: 'ACCEPT', imageUrl: i.url, sha256: i.hash || sha256(i.bytes), source: kind, decidedAt: '2026-12-11', export: `test-${kind}-${n}.json`, coverInputsHash: i.stale ? 'e'.repeat(64) : h, ...(i.recipe ? { recipe: i.recipe } : {}) })) });
  };
  const promote = async (n) => { try { return { code: 0, ...JSON.parse((await run(process.execPath, [path.join(ROOT, 'tools/perfect-shelf-promote.mjs'), n], { cwd: dir, timeout: 120000 })).stdout) }; } catch (e) { return { code: e.code, ...JSON.parse(e.stdout) }; } };
  const layer = () => { const w = {}; vm.runInNewContext(fs.readFileSync(path.join(dir, 'cover-perfect-shelf.js'), 'utf8'), { window: w }); return JSON.parse(JSON.stringify(w)); };
  const ids = [65, 429, 996, 1102];

  await test('promotion: campaign 901 promotes a crop and a replacement, verified against the live baseline', async () => {
    batch('tweak', '901', [{ id: ids[0], url: 'work/65.jpg', bytes: CROP, recipe: { sourceUrl: 'https://example.com/src.jpg', sourceSha256: 'c'.repeat(64), box: [0, 0, 10, 12], steps: ['trim'] } }]);
    batch('replace', '901', [{ id: ids[1], url: `${B}/r1.jpg`, bytes: IMG['/r1.jpg'] }]);
    const r = await promote('901'); assert.equal(r.code, 0, JSON.stringify(r.problems)); assert.equal(r.layerTotal, 2);
    const L = layer(); assert.deepEqual(Object.keys(L.SHELFCHECK_PERFECT_SHELF_META).map(Number), ids.slice(0, 2));
    assert.deepEqual(fs.readFileSync(path.join(dir, 'covers/ps4/65.jpg')), CROP);
    assert.ok(fs.existsSync(path.join(dir, 'audit-out/perfect-shelf/decisions/promote-replace-901+tweak-901-ledger-approvals.json')));
  });
  await test('promotion: re-running a promoted campaign writes nothing', async () => {
    const before = fs.readFileSync(path.join(dir, 'cover-perfect-shelf.js'));
    const r = await promote('901'); assert.equal(r.code, 0); assert.equal(r.newAccepts, 0);
    assert.deepEqual(fs.readFileSync(path.join(dir, 'cover-perfect-shelf.js')), before);
  });
  await test('promotion: a later campaign keeps every earlier approval and supersedes only re-decided identities', async () => {
    const before = layer().SHELFCHECK_PERFECT_SHELF_META;
    batch('replace', '902', [{ id: ids[2], url: `${B}/r2.jpg`, bytes: IMG['/r2.jpg'] }, { id: ids[1], url: `${B}/r3.jpg`, bytes: IMG['/r3.jpg'] }]);
    const r = await promote('902'); assert.equal(r.code, 0, JSON.stringify(r.problems));
    assert.equal(r.carriedForward, 1); assert.deepEqual(r.supersededPrior, [ids[1]]);
    const M = layer().SHELFCHECK_PERFECT_SHELF_META;
    assert.deepEqual(Object.keys(M).map(Number), ids.slice(0, 3));
    assert.deepEqual(M[ids[0]], before[ids[0]], 'earlier crop carried forward unchanged');
    assert.equal(M[ids[1]].url, `${B}/r3.jpg`); assert.equal(M[ids[1]].supersedes.sha256, before[ids[1]].sha256);
    assert.equal(Object.keys(layer().SHELFCHECK_PERFECT_SHELF_COVERS).length, 3);
  });
  await test('promotion: everything is verified before writing; one bad ACCEPT or a stale baseline writes nothing', async () => {
    const before = fs.readFileSync(path.join(dir, 'cover-perfect-shelf.js'));
    batch('replace', '903', [{ id: ids[3], url: `${B}/r1.jpg`, bytes: IMG['/r1.jpg'] }, { id: ids[2], url: `${B}/r2.jpg`, bytes: IMG['/r2.jpg'], hash: 'd'.repeat(64) }]);
    let r = await promote('903'); assert.equal(r.code, 1); assert.ok(r.problems.length >= 1);
    batch('replace', '904', [{ id: ids[3], url: `${B}/r1.jpg`, bytes: IMG['/r1.jpg'], stale: true }]);
    r = await promote('904'); assert.equal(r.code, 1); assert.match(r.problems[0].why, /verified against cover inputs/);
    assert.deepEqual(fs.readFileSync(path.join(dir, 'cover-perfect-shelf.js')), before);
    assert.ok(!fs.existsSync(path.join(dir, 'audit-out/perfect-shelf/decisions/promote-replace-903-ledger-approvals.json')));
    assert.ok(!fs.existsSync(path.join(dir, 'audit-out/perfect-shelf/decisions/promote-replace-904-ledger-approvals.json')));
  });
  await test('promotion: a carried-forward stored file that changed on disk blocks the next promotion', async () => {
    fs.writeFileSync(path.join(dir, 'covers/ps4/65.jpg'), Buffer.from('tampered'));
    batch('replace', '905', [{ id: ids[3], url: `${B}/r1.jpg`, bytes: IMG['/r1.jpg'] }]);
    const r = await promote('905'); assert.equal(r.code, 1); assert.match(r.problems[0].why, /stored approved file/);
  });
  srv.close();
}

// ---- stale approved image: visual audit + the real runtime gate script -----------------------------------
await test('stale approval: changed bytes become REVIEW owner_approval_stale, and the app shows the recreated cover or nothing', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'perfect-shelf-stale-test-'));
  for (const f of ['covers/ps4/65.jpg', 'covers/ps4/76.jpg', 'covers/ps4/92.jpg']) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.copyFileSync(f, path.join(dir, f)); }
  fs.mkdirSync(path.join(dir, 'covers/ps4-synthetic'), { recursive: true }); fs.copyFileSync('covers/ps4/76.jpg', path.join(dir, 'covers/ps4-synthetic/65.jpg'));
  fs.writeFileSync(path.join(dir, 'covers/ps4-synthetic/manifest.json'), JSON.stringify({ covers: { 65: { url: 'covers/ps4-synthetic/65.jpg' } } }));
  fs.mkdirSync(path.join(dir, 'audit-out'), { recursive: true }); fs.writeFileSync(path.join(dir, 'audit-out/cover-manual-qa.json'), '{}');
  const real = (f) => sha256(fs.readFileSync(f));
  const meta = { 65: { title: META[65].title, url: 'covers/ps4/65.jpg', sha256: 'f'.repeat(64) },        // approved bytes differ: stale, has a recreated cover
    76: { title: META[76].title, url: 'covers/ps4/76.jpg', sha256: real('covers/ps4/76.jpg') },             // unchanged
    92: { title: META[92].title, url: 'covers/ps4/92.jpg', sha256: 'f'.repeat(64) } };                       // stale, no recreated cover
  fs.writeFileSync(path.join(dir, 'cover-perfect-shelf.js'), `window.SHELFCHECK_PERFECT_SHELF_COVERS={};\nwindow.SHELFCHECK_PERFECT_SHELF_META=${JSON.stringify(meta)};\n`);
  fs.writeFileSync(path.join(dir, 'src.json'), JSON.stringify({ generatedAt: 't', rows: Object.entries(meta).map(([id, m]) => ({ id: Number(id), title: m.title, source: 'OWNER_APPROVED', url: m.url })) }));
  await run('python', [path.join(ROOT, 'tools/cover-visual-audit.py')], { cwd: dir, env: { ...process.env, COVER_AUDIT_SRC: 'src.json', COVER_AUDIT_OUTDIR: 'out' } });
  const rows = new Map(JSON.parse(fs.readFileSync(path.join(dir, 'out/cover-visual-audit.json'), 'utf8')).rows.map((r) => [r.id, r]));
  assert.deepEqual([rows.get(65).qualityState, rows.get(65).reasonCode, rows.get(65).displayTier], ['REVIEW', 'owner_approval_stale', 'SYNTHETIC']);
  assert.deepEqual([rows.get(76).qualityState, rows.get(76).reasonCode], ['GOOD', 'owner_approved_front']);
  assert.deepEqual([rows.get(92).qualityState, rows.get(92).displayTier], ['REVIEW', 'BLANK']);
  // The production gate (cover-quality-v001.js) reads the runtime QA file the audit wrote.
  const runtime = JSON.parse(fs.readFileSync(path.join(dir, 'out/cover-runtime-qa.json'), 'utf8'));
  const doc = { readyState: 'complete', body: {}, querySelectorAll: () => [], querySelector: () => null, addEventListener() {} };
  const win = { SHELFCHECK_COVER_ART: { coverFor: (x) => meta[x.id]?.url || null } };
  const ctx = { window: win, document: doc, console, MutationObserver: class { observe() {} }, requestAnimationFrame: () => 0,
    fetch: async (u) => ({ ok: true, json: async () => (/manual/.test(u) ? {} : runtime) }) };
  vm.runInNewContext(fs.readFileSync('cover-quality-v001.js', 'utf8'), ctx);
  for (let i = 0; i < 50 && !win.SHELFCHECK_COVER_POLICY?.state.ready; i++) await new Promise((r) => setTimeout(r, 10));
  const show = (id) => JSON.parse(JSON.stringify(win.SHELFCHECK_COVER_POLICY.displayCoverFor({ id, title: meta[id].title })));
  assert.deepEqual(show(65), { url: 'covers/ps4-synthetic/65.jpg', tier: 'SYNTHETIC' }, 'stale approved image hidden; recreated cover shown');
  assert.deepEqual(show(92), { url: null, tier: 'NONE' }, 'stale approved image hidden; COVER NEEDED');
  assert.equal(show(76).url, 'covers/ps4/76.jpg', 'unchanged approved image shown');
});

console.log(`\n${passed} passed${process.exitCode ? ', some FAILED' : ''}`);
