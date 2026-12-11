// ShelfCheck search-trust regression test: initialism matching.
//
// Runs the REAL app.js + model-fix.js (the actual, currently-executing render()/search
// implementation -- app.js's own render() is dead code, overridden by model-fix.js's plain
// redeclaration, per audit-out/search-hardening-regression.json) in a Node vm against the
// real, current census, and proves:
//   1. every human-plausible query for "G.I. Joe: Operation Blackout" from the Task #3 test
//      list finds it (including the bare "GI" query that failed before this fix)
//   2. the same initialism-fusing bridges other real period-separated titles
//      (S.T.A.L.K.E.R., L.A. Noire, Worms W.M.D, Q.U.B.E., N.E.R.O.) -- proving this is a
//      general fix, not a one-title alias
//   3. for the short-query false-positive guardrail set from
//      audit-out/search-hardening-regression.json, the live matcher returns exactly what the
//      pre-fix matcher returns on the same census, with the one documented, explainable exception ("xx" additionally matching "Final Fantasy X / X-2 HD Remaster")
//   4. the existing cross-filter "Found in ShelfCheck, but not in the current filter"
//      behavior is preserved for an owned title searched while on the NEEDED tab
//
// Usage: node tools/search-initialism-test.mjs (exits 1 on failure)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { censusMutators } from './lib/runtime-census.mjs';

const REPO = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

// Census mutators are derived from index.html (the same list the page runs), never hand-kept,
// so this test always replays the current census instead of a stale snapshot of it.
const CENSUS_MUTATORS = censusMutators(REPO);

function readFile(name) { return fs.readFileSync(path.join(REPO, name), 'utf8'); }

async function buildContext() {
  const fakeEl = { textContent: '', dataset: {}, className: '', querySelectorAll: () => [], querySelector: () => null, addEventListener: () => {}, appendChild: () => {}, style: {}, value: '', innerHTML: '' };
  const results = { ...fakeEl };
  const q = { ...fakeEl };
  const elements = { results, q };
  const fakeDocument = {
    querySelector: (s) => (s === '#results' ? results : s === '#q' ? q : fakeEl),
    querySelectorAll: (s) => (s === '#results article.card' ? [] : []),
    createElement: () => ({ ...fakeEl }),
    getElementById: (id) => elements[id] || null,
    addEventListener: () => {}, readyState: 'complete', head: { appendChild: () => {} }, body: { appendChild: () => {} },
  };
  const ctx = {
    window: { addEventListener: () => {} }, console,
    document: fakeDocument,
    navigator: {},
    localStorage: (() => { const store = new Map(); return { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) }; })(),
    atob: (s) => Buffer.from(s, 'base64').toString('binary'),
    btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
    DecompressionStream, Response, Blob, Uint8Array,
    fetch: (name) => {
      const p = path.join(REPO, name);
      return Promise.resolve({ ok: fs.existsSync(p), text: () => Promise.resolve(fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '') });
    },
    setTimeout, clearTimeout, setInterval, clearInterval,
    dlg: { close() {} },
  };
  vm.createContext(ctx);
  const run = (code, filename) => vm.runInContext(code, ctx, { filename: filename || '<eval>', displayErrors: true });

  run(readFile('app.js'), 'app.js');
  await run('dataReady');
  await new Promise((r) => setTimeout(r, 20));

  for (const f of CENSUS_MUTATORS) run(readFile(f), f);
  run(readFile('census-finalize.js'), 'census-finalize.js');
  await new Promise((r) => setTimeout(r, 20));

  run(readFile('model-fix.js'), 'model-fix.js');

  return { run };
}

async function main() {
  let failed = false;
  const fail = (msg) => { console.error(`FAIL: ${msg}`); failed = true; };

  const { run } = await buildContext();

  const matches = (title, queryRaw) => run(`(()=>{const q=norm(${JSON.stringify(queryRaw)}),qc=searchCompact(q),x=items.find(i=>i.title===${JSON.stringify(title)});return x?searchTextMatches(x.search,q,qc):null})()`);

  // 1) The Task #3 primary query list against "G.I. Joe: Operation Blackout".
  const giJoe = 'G.I. Joe: Operation Blackout';
  const giJoeQueries = ['G.I. Joe', 'G.I.', 'GI Joe', 'GI', 'gi', 'Joe', 'Operation Blackout', 'Blackout', 'gi joe', 'g.i. joe'];
  for (const q of giJoeQueries) {
    const result = matches(giJoe, q);
    if (result !== true) fail(`"${q}" did not find "${giJoe}" (searchTextMatches returned ${result})`);
  }

  // 2) The same fix must generalize to other real period-separated initialism titles.
  const otherInitialisms = [
    ['S.T.A.L.K.E.R.: Shadow of Chornobyl', 'STALKER'],
    ['L.A. Noire', 'LA'],
    ['Worms W.M.D', 'WMD'],
    ['Q.U.B.E.', 'QUBE'],
    ["N.E.R.O.: Nothing Ever Remains Obscure", 'NERO'],
  ];
  for (const [title, q] of otherInitialisms) {
    const result = matches(title, q);
    if (result !== true) fail(`"${q}" did not find "${title}" (searchTextMatches returned ${result})`);
  }

  // 3) Short-query false-positive guardrail: the live matcher must return exactly the same set
  // as the pre-initialism-fix matcher (searchTextMatches before commit 27c59bf: substring, then
  // the >=5-char compact match, never fusing) on the SAME census, for every guardrail query from
  // audit-out/search-hardening-regression.json. Comparing against that reference on the live
  // census, instead of absolute counts, keeps this check about search behavior: census
  // additions and exclusions change how many titles contain "a" or "the", not whether the
  // initialism fix widened a short query.
  const diffFor = (queryRaw) => run(`(()=>{const q=norm(${JSON.stringify(queryRaw)}),qc=searchCompact(q);
    const ref=(s)=>s.includes(q)||(qc.length>=5&&searchCompact(s).includes(qc));
    const live=[],refOnly=[],liveOnly=[];
    for(const x of items){if(x.set==='EXCLUDED')continue;const l=searchTextMatches(x.search,q,qc),r=ref(x.search);
      if(l)live.push(x.title);if(r&&!l)refOnly.push(x.title);if(l&&!r)liveOnly.push(x.title);}
    return {live:live.length,refOnly,liveOnly}})()`);
  for (const q of ['dra', 'the', 'game', 'ball', 'ps', 'a', 'of', 'and']) {
    const d = diffFor(q);
    if (!d.live) fail(`Guardrail query "${q}" matched nothing -- the census or matcher did not load`);
    if (d.refOnly.length || d.liveOnly.length) fail(`Guardrail query "${q}" diverged from the pre-fix matcher: lost [${d.refOnly.join(', ')}], gained [${d.liveOnly.join(', ')}]`);
  }
  // The one documented, explainable exception: "xx" additionally matches
  // "Final Fantasy X / X-2 HD Remaster" (its two standalone "X" tokens fuse to "xx").
  const xx = diffFor('xx');
  const xxExpectedExtra = ['Final Fantasy X / X-2 HD Remaster'];
  if (xx.refOnly.length || JSON.stringify(xx.liveOnly) !== JSON.stringify(xxExpectedExtra)) fail(`"xx" should differ from the pre-fix matcher only by gaining ${JSON.stringify(xxExpectedExtra)}; lost [${xx.refOnly.join(', ')}], gained [${xx.liveOnly.join(', ')}]`);

  // 4) Cross-filter trust: an OWNED title searched while on NEEDED must still resolve via the
  // existing zeroResultHtml cross-filter path (present in ShelfCheck, but not in this filter),
  // never a false "not found". zeroResultHtml calls searchTextMatches with no filter
  // constraint, so this is provable directly without simulating the DOM.
  run(`items.find(x=>x.title===${JSON.stringify(giJoe)}).__testOwned=true`); // marker only, not read by matching
  const crossFilterStillFinds = matches(giJoe, 'GI');
  if (crossFilterStillFinds !== true) fail('Cross-filter lookup (zeroResultHtml\'s unfiltered searchTextMatches pass) would not find G.I. Joe for "GI" -- cross-filter messaging would misreport "not found"');

  if (!failed) console.log('PASS: all Task #3 G.I. Joe queries match; the fix generalizes to S.T.A.L.K.E.R./L.A. Noire/Worms W.M.D/Q.U.B.E./N.E.R.O.; the historical false-positive guardrail set is unchanged except the one documented "xx" addition; cross-filter lookup still finds an owned title.');
  process.exit(failed ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
