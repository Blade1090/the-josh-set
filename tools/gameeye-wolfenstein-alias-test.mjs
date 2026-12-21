// Regression test: GameEye's combined Wolfenstein title imports as Wolfenstein: The Two Pack.
//
// Runs the REAL app.js, every census mutator from index.html (including
// ownership-gameeye-wolfenstein-v001.js), census-finalize.js, model-fix.js and the in-effect
// importCSV (ownership-audit-v068.js) in a Node vm, then imports GameEye CSVs that use the
// original, unmodified GameEye export title (checked against Josh's real CSV) and proves:
//   1. the combo row is matched (not unresolved) and owns 1442 The New Order + 1443 The Old Blood,
//      through the existing product "Wolfenstein: The Two Pack";
//   2. owning The New Order separately as well still counts it once (2 identities, not 3);
//   3. a real Two Pack row plus the combo row records one product and the same 2 identities;
//   4. the v249 spelling without "combo" still imports the same way;
//   5. every spelling plus The New Order and The Two Pack together: 2 identities, 1 product.
// Usage: node tools/gameeye-wolfenstein-alias-test.mjs (exits 1 on failure)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { censusMutators } from './lib/runtime-census.mjs';

const REPO = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const GAMEEYE_TITLE = 'Wolfenstein: The New Order / The Old Blood combo'; // exact, unmodified GameEye export title
const V249_TITLE = 'Wolfenstein: The New Order / The Old Blood'; // spelling v249 shipped; kept
const NEW_ORDER = 1442, OLD_BLOOD = 1443;
const read = (n) => fs.readFileSync(path.join(REPO, n), 'utf8');

async function buildContext() {
  const el = { textContent: '', dataset: {}, className: '', querySelectorAll: () => [], querySelector: () => null, addEventListener: () => {}, appendChild: () => {}, style: {}, value: '' };
  const store = new Map();
  const ctx = {
    window: { addEventListener: () => {} }, console,
    document: { querySelector: () => el, querySelectorAll: () => [], createElement: () => ({ ...el }), getElementById: () => null, addEventListener: () => {}, readyState: 'complete', head: { appendChild: () => {} }, body: { appendChild: () => {} } },
    navigator: {},
    localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
    atob: (s) => Buffer.from(s, 'base64').toString('binary'), btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    DecompressionStream, Response, Blob, Uint8Array,
    fetch: (name) => { const p = path.join(REPO, name); return Promise.resolve({ ok: fs.existsSync(p), text: () => Promise.resolve(fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '') }); },
    setTimeout, clearTimeout, setInterval, clearInterval, dlg: { close() {} },
  };
  vm.createContext(ctx);
  const run = (code, filename) => vm.runInContext(code, ctx, { filename: filename || '<eval>', displayErrors: true });
  run(read('app.js'), 'app.js');
  await run('dataReady');
  await new Promise((r) => setTimeout(r, 20));
  for (const f of censusMutators(REPO)) run(read(f), f);
  run(read('census-finalize.js'), 'census-finalize.js');
  await new Promise((r) => setTimeout(r, 20));
  run(read('model-fix.js'), 'model-fix.js');
  run(read('ownership-audit-v068.js'), 'ownership-audit-v068.js');
  return { ctx, run };
}

const csvOf = (titles) => `Title,Platform,Category,UserRecordType\n${titles.map((t) => `"${t.replace(/"/g, '""')}",PlayStation 4,Games,Owned`).join('\n')}\n`;

async function main() {
  let failed = false;
  const fail = (m) => { console.error(`FAIL: ${m}`); failed = true; };
  const { ctx, run } = await buildContext();

  const status = run('window.SHELFCHECK_GAMEEYE_WOLFENSTEIN_V001');
  if (!status?.applied) fail(`alias script did not apply: ${JSON.stringify(status)}`);

  const importTitles = async (titles) => {
    run('stateCache={version:11,owned:[],products:[],prices:[]};ownedSet=new Set();productSet=new Set();');
    ctx.__csv = { name: 'gameeye.csv', text: () => Promise.resolve(csvOf(titles)) };
    await run('importCSV(__csv)');
    return JSON.parse(run('JSON.stringify({owned:stateCache.owned,products:stateCache.products,audit:stateCache.ownershipAudit})'));
  };
  const count = (arr, id) => arr.filter((x) => x === id).length;

  // 1) The original GameEye title alone.
  let r = await importTitles([GAMEEYE_TITLE]);
  if (r.audit.unresolvedTitles.includes(GAMEEYE_TITLE)) fail('GameEye combo title is still unresolved');
  if (!r.owned.includes(NEW_ORDER) || !r.owned.includes(OLD_BLOOD)) fail(`combo should own 1442 and 1443, owned=${JSON.stringify(r.owned)}`);
  if (r.owned.length !== 2) fail(`combo alone should own exactly 2 identities, got ${r.owned.length}`);
  if (!r.products.includes('wolfenstein the two pack')) fail(`combo should record the existing Two Pack product, products=${JSON.stringify(r.products)}`);
  if (r.products.length !== 1) fail(`combo should record exactly one product, got ${JSON.stringify(r.products)}`);

  // 2) Combo plus a separately owned The New Order: still counted once.
  r = await importTitles([GAMEEYE_TITLE, 'Wolfenstein: The New Order']);
  if (r.audit.unresolved !== 0) fail(`expected no unresolved rows, got ${JSON.stringify(r.audit.unresolvedTitles)}`);
  if (count(r.owned, NEW_ORDER) !== 1) fail(`The New Order counted ${count(r.owned, NEW_ORDER)} times`);
  if (r.owned.length !== 2 || r.audit.satisfied !== 2) fail(`expected 2 satisfied identities, owned=${r.owned.length} satisfied=${r.audit.satisfied}`);

  // 3) A real Two Pack row and the combo row: one product, same two identities.
  r = await importTitles(['Wolfenstein: The Two Pack', GAMEEYE_TITLE]);
  if (r.owned.length !== 2 || r.products.length !== 1) fail(`Two Pack + combo should give 2 identities / 1 product, got ${r.owned.length} / ${JSON.stringify(r.products)}`);

  // 4) The v249 spelling still works.
  r = await importTitles([V249_TITLE]);
  if (r.audit.unresolvedTitles.includes(V249_TITLE)) fail('v249 spelling is unresolved');
  if (r.owned.length !== 2 || !r.owned.includes(NEW_ORDER) || !r.owned.includes(OLD_BLOOD) || r.products.length !== 1) fail(`v249 spelling should own 1442 + 1443 via one product, got ${JSON.stringify(r)}`);

  // 5) Everything at once: still 2 identities, 1 product, nothing unresolved.
  r = await importTitles([GAMEEYE_TITLE, V249_TITLE, 'Wolfenstein: The New Order', 'Wolfenstein: The Two Pack']);
  if (r.audit.unresolved !== 0) fail(`expected no unresolved rows, got ${JSON.stringify(r.audit.unresolvedTitles)}`);
  if (count(r.owned, NEW_ORDER) !== 1 || count(r.owned, OLD_BLOOD) !== 1 || r.owned.length !== 2 || r.audit.satisfied !== 2) fail(`all rows together should satisfy exactly 1442 + 1443 once each, owned=${JSON.stringify(r.owned)} satisfied=${r.audit.satisfied}`);
  if (r.products.length !== 1) fail(`all rows together should record one product, got ${JSON.stringify(r.products)}`);

  if (!failed) console.log(`PASS: "${GAMEEYE_TITLE}" imports as Wolfenstein: The Two Pack (1442 + 1443); a separately owned The New Order counts once; Two Pack + combo stays one product; v249 spelling kept; all rows together give 2 identities / 1 product.`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
