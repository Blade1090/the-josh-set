// ShelfCheck GameEye ownership-import regression test.
//
// Runs the REAL app.js + current census-mutating scripts + census-finalize.js + model-fix.js +
// ownership-audit-v068.js (the actual importCSV) in a Node vm, then feeds a synthetic GameEye
// CSV through the real importer. This breaks if runtime reconciliation regresses rather than
// merely testing a duplicate implementation of the matcher.
//
// Usage: node tools/gameeye-import-test.mjs (exits 1 on failure)
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { censusMutators } from './lib/runtime-census.mjs';

const REPO = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

// Derived from index.html (the list the page runs), so this test replays the current census.
const CENSUS_MUTATORS = censusMutators(REPO);

function readFile(name) { return fs.readFileSync(path.join(REPO, name), 'utf8'); }

async function buildContext() {
  const fakeEl = { textContent: '', dataset: {}, querySelectorAll: () => [], querySelector: () => null, addEventListener: () => {}, appendChild: () => {}, style: {}, value: '' };
  const fakeDocument = {
    querySelector: () => fakeEl, querySelectorAll: () => [], createElement: () => ({ ...fakeEl }),
    addEventListener: () => {}, readyState: 'complete', head: { appendChild: () => {} }, body: { appendChild: () => {} },
  };
  const ctx = {
    window: { addEventListener: () => {} }, console,
    document: fakeDocument,
    navigator: {},
    localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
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
  run(readFile('ownership-audit-v068.js'), 'ownership-audit-v068.js');

  return { ctx, run };
}

function csvOf(entries) {
  const quote=(v)=>`"${String(v??'').replace(/"/g, '""')}"`;
  const rows=entries.map((entry)=>{
    const x=typeof entry==='string'?{title:entry}:entry;
    return [x.title,'PlayStation 4','Games','Owned',x.publisher||'',x.developer||'',x.createdAt||''].map(quote).join(',');
  }).join('\n');
  return `Title,Platform,Category,UserRecordType,Publisher,Developer,CreatedAt\n${rows}\n`;
}

async function main() {
  // Syntax-gate UI layers touched by ownership-status changes even though this importer
  // regression does not execute their DOM-heavy runtime paths.
  new vm.Script(readFile('dossiers.js'), { filename:'dossiers.js' });
  new vm.Script(readFile('fun-features-v103.js'), { filename:'fun-features-v103.js' });

  const { ctx, run } = await buildContext();

  run(readFile('cover-title-overrides.js'), 'cover-title-overrides.js');
  const ownedExcludedCoverKeys = run(`['overwatch','firewall zero hour','wwe 2k24'].filter(k=>!window.SHELFCHECK_TITLE_COVERS?.[k])`);
  if (ownedExcludedCoverKeys.length) {
    console.error('FAIL: missing owned-excluded cover mappings:', ownedExcludedCoverKeys);
    process.exit(1);
  }
  const wweCover = run("window.SHELFCHECK_TITLE_COVERS['wwe 2k24']");
  if (wweCover !== "https://i5.walmartimages.com/seo/WWE-2K24-PlayStation-4_bba8c53f-357e-4b43-8ea7-51f221b9bb10.f8ec44380398639a76bd870afa162f6a.png") {
    console.error('FAIL: WWE 2K24 cover mapping regressed:', wweCover);
    process.exit(1);
  }

  const included = run('items.filter(x=>x.set==="INCLUDED").length');
  console.log(`INCLUDED: ${included}`);

  const guardiansSource="Marvel's Guardians of the Galaxy";
  const oct3Entries = [
    'Hollow Knight',
    'Omen of Sorrow',
    'Made in Abyss: Binary Star Falling into Darkness',
    'Iris.Fall',
    'Demon Slayer -Kimetsu no Yaiba- The Hinokami Chronicles',
    'Jump Force',
    'Days Gone',
    'RayStorm x RayCrisis HD Collection',
    'Last of Us Part II',
    'Aliens: Dark Descent',
    'Mortal Shell',
    "Sid Meier's Civilization VI",
    'Human: Fall Flat',
    'Destiny 2: Limited Edition',
    'Diablo IV [Cross-Gen Bundle]',
    'Minecraft: Story Mode - A Telltale Games Series - The Complete Adventure',
    'Firewall Zero Hour',
    'Overwatch: Legendary Edition',
    'WWE 2K24',
    'Persona 5 Strikers',
    'Riders Republic',
  ];

  const oct11Entries = [
    'Roman Rumble in Las Vegum - Asterix & Obelix XXL 2',
    'Zombie Vikings: Ragnarök Edition',
  ];
  const entries = [
    ...oct3Entries,
    ...oct11Entries,
    'G.I. Joe: Operation Blackout',
    "Dragon Quest Heroes: The World Tree's Woe and the Blight Below (Day One Edition)",
    "Dragon Quest Heroes II [Explorer's Edition]",
    'Shenmue I & II',
    'Yakuza Remastered Collection',
    "Made in Abyss: Binary Star Falling into Darkness (Collector's Edition)",
    'Double Dragon Gaiden: Rise of the Dragons',
    {title:guardiansSource,publisher:'Square Enix',developer:'Eidos Montreal',createdAt:'Sep 19, 2026'},
    'Streets of Rage 4: Anniversary Edition',
    "Streets of Red: Devil's Dare Deluxe",
    'Tearaway Unfolded: Crafted Edition',
  ];
  ctx.__testFile = { name: 'gameeye-import-test.csv', text: () => Promise.resolve(csvOf(entries)) };
  run('stateCache={version:11,owned:[],products:[],prices:[]};ownedSet=new Set();productSet=new Set();');
  await run('importCSV(__testFile)');
  const audit = run('window.SHELFCHECK_OWNERSHIP_AUDIT');

  console.log('OCT3_LEDGER_START');
  for (const source of oct3Entries) {
    const row = audit.ledger.find((r) => r.gameEye === source);
    console.log(JSON.stringify(row));
  }
  console.log('OCT3_LEDGER_END');
  console.log('OCT3_NEARBY_CENSUS_START');
  for (const needle of ['demon slayer','hinokami','raystorm','raycrisis']) {
    const nearby = run(`items.filter(x=>norm(x.title).includes(${JSON.stringify(needle)}) || (aliasesById.get(x.id)||[]).some(a=>a.includes(${JSON.stringify(needle)}))).map(x=>({id:x.id,title:x.title,set:x.set,aliases:aliasesById.get(x.id)||[]}))`);
    console.log(needle+': '+JSON.stringify(nearby));
  }
  console.log('OCT3_NEARBY_CENSUS_END');

  const byTitle = (t) => audit.ledger.find((r) => r.gameEye === t);
  const giJoe = byTitle('G.I. Joe: Operation Blackout');
  const dqh1 = byTitle("Dragon Quest Heroes: The World Tree's Woe and the Blight Below (Day One Edition)");
  const dqh2 = byTitle("Dragon Quest Heroes II [Explorer's Edition]");
  const shenmue = byTitle('Shenmue I & II');
  const yakuza = byTitle('Yakuza Remastered Collection');
  const madeInAbyss = byTitle("Made in Abyss: Binary Star Falling into Darkness (Collector's Edition)");
  const doubleDragon = byTitle('Double Dragon Gaiden: Rise of the Dragons');
  const guardians = byTitle(guardiansSource);
  const rage4 = byTitle('Streets of Rage 4: Anniversary Edition');
  const streetsRed = byTitle("Streets of Red: Devil's Dare Deluxe");
  const tearaway = byTitle('Tearaway Unfolded: Crafted Edition');
  const demonSlayer = byTitle('Demon Slayer -Kimetsu no Yaiba- The Hinokami Chronicles');
  const rayCollection = byTitle('RayStorm x RayCrisis HD Collection');
  const minecraftComplete = byTitle('Minecraft: Story Mode - A Telltale Games Series - The Complete Adventure');
  const firewall = byTitle('Firewall Zero Hour');
  const overwatch = byTitle('Overwatch: Legendary Edition');
  const wwe2k24 = byTitle('WWE 2K24');
  const persona5Strikers = byTitle('Persona 5 Strikers');
  const ridersRepublic = byTitle('Riders Republic');

  let failed = false;
  const fail = (msg) => { console.error(`FAIL: ${msg}`); failed = true; };
  const requireIdentity=(row,source,target)=>{
    if(!row||row.matchType==='UNRESOLVED')fail(`${source} did not match (got ${JSON.stringify(row)})`);
    else if(!row.identities.includes(target))fail(`${source} matched the wrong identity: ${JSON.stringify(row)}`);
  };

  requireIdentity(giJoe,'G.I. Joe: Operation Blackout','G.I. Joe: Operation Blackout');
  requireIdentity(dqh1,'Dragon Quest Heroes (Day One Edition)',"Dragon Quest Heroes: The World Tree's Woe and the Blight Below");
  requireIdentity(dqh2,'Dragon Quest Heroes II [Explorer\'s Edition]','Dragon Quest Heroes II');

  if (dqh1 && dqh2 && dqh1.ids.some((id) => dqh2.ids.includes(id))) {
    fail(`Dragon Quest Heroes rows share an identity id -- cross-contamination between id 405/406: dqh1.ids=${JSON.stringify(dqh1.ids)} dqh2.ids=${JSON.stringify(dqh2.ids)}`);
  }

  if (!shenmue || shenmue.matchType !== 'MULTI_IDENTITY_PRODUCT') fail(`Shenmue I & II did not resolve as a multi-identity product (got ${JSON.stringify(shenmue)})`);
  else if (shenmue.identities.length !== 2 || !shenmue.identities.includes('Shenmue I') || !shenmue.identities.includes('Shenmue II')) fail(`Shenmue I & II did not cover exactly Shenmue I + Shenmue II: ${JSON.stringify(shenmue)}`);

  if (!yakuza || yakuza.matchType !== 'MULTI_IDENTITY_PRODUCT') fail(`Yakuza Remastered Collection did not resolve as a multi-identity product (got ${JSON.stringify(yakuza)})`);
  else if (yakuza.identities.length !== 3) fail(`Yakuza Remastered Collection did not cover all 3 identities: ${JSON.stringify(yakuza)}`);

  requireIdentity(madeInAbyss,"Made in Abyss (Collector's Edition)",'Made in Abyss: Binary Star Falling into Darkness');
  requireIdentity(doubleDragon,'Double Dragon Gaiden: Rise of the Dragons','Double Dragon Gaiden: Rise of the Dragons');
  requireIdentity(rage4,'Streets of Rage 4: Anniversary Edition','Streets of Rage 4');
  requireIdentity(streetsRed,"Streets of Red: Devil's Dare Deluxe",'Streets of Red');
  requireIdentity(tearaway,'Tearaway Unfolded: Crafted Edition','Tearaway Unfolded');
  requireIdentity(demonSlayer,'Demon Slayer -Kimetsu no Yaiba- The Hinokami Chronicles','Demon Slayer -Kimetsu no Yaiba- The Hinokami Chronicles');

  if (!rayCollection || rayCollection.matchType !== 'MULTI_IDENTITY_PRODUCT') fail(`RayStorm x RayCrisis HD Collection did not resolve as a multi-identity product (got ${JSON.stringify(rayCollection)})`);
  else if (rayCollection.identities.length !== 2 || !rayCollection.identities.includes('RayStorm') || !rayCollection.identities.includes('RayCrisis')) {
    fail(`RayStorm x RayCrisis HD Collection did not cover exactly RayStorm + RayCrisis: ${JSON.stringify(rayCollection)}`);
  }

  requireIdentity(minecraftComplete,'Minecraft Complete Adventure long GameEye title','Minecraft: Story Mode - A Telltale Games Series');
  if (minecraftComplete?.matchType === 'EXCLUDED') fail(`Minecraft Complete Adventure still fell through to the excluded wrapper row: ${JSON.stringify(minecraftComplete)}`);

  requireIdentity(persona5Strikers,'Persona 5 Strikers','Persona 5 Strikers');
  requireIdentity(ridersRepublic,'Riders Republic','Riders Republic');

  // The October 11 physical pickups must resolve to two distinct INCLUDED
  // playable identities, regardless of the longer GameEye packaging titles.
  const asterixOct11=byTitle(oct11Entries[0]);
  const zombieOct11=byTitle(oct11Entries[1]);
  for(const [source,row,required] of [
    [oct11Entries[0],asterixOct11,'asterix and obelix xxl 2'],
    [oct11Entries[1],zombieOct11,'zombie vikings'],
  ]){
    if(!row||!['PRODUCT','IDENTITY'].includes(row.matchType)||row.ids.length!==1){
      fail(`Oct 11 GameEye title unresolved or non-single-identity: ${source} → ${JSON.stringify(row)}`);
    }else if(!run(`byId.get(${row.ids[0]})?.set==='INCLUDED'`)){
      fail(`Oct 11 GameEye title did not cover an INCLUDED identity: ${source}`);
    }else if(!run(`norm(byId.get(${row.ids[0]}).title).includes(${JSON.stringify(required)})`)){
      fail(`Oct 11 GameEye title matched the wrong identity: ${source} → ${JSON.stringify(row)}`);
    }
  }
  if(asterixOct11?.ids.length&&zombieOct11?.ids.length&&asterixOct11.ids[0]===zombieOct11.ids[0])fail('Oct 11 pickups collided on one identity');

    for (const [label,row] of [['Firewall Zero Hour',firewall],['Overwatch: Legendary Edition',overwatch],['WWE 2K24',wwe2k24]]) {
    if (!row || row.matchType !== 'EXCLUDED' || !row.ownedExcluded || row.ids.length !== 1) {
      fail(`${label} should remain EXCLUDED while being recorded as physically owned: ${JSON.stringify(row)}`);
    }
  }
  const excludedOwnedState = run('stateCache.excludedOwned||[]');
  for (const row of [firewall,overwatch,wwe2k24]) {
    if (row?.ids?.[0] != null && !excludedOwnedState.includes(row.ids[0])) {
      fail(`Owned-excluded id ${row.ids[0]} was not persisted in stateCache.excludedOwned`);
    }
  }
  if (audit.ownedExcludedRows !== 3) fail(`Expected 3 owned-excluded rows, got ${audit.ownedExcludedRows}: ${JSON.stringify(audit.ownedExcludedTitles)}`);

  // Browse-layer regression: an owned canonical exclusion must be visible from ALL, OWNED,
  // and EXCLUDED searches with the combined label, while still remaining outside progress.
  const overwatchId = overwatch?.ids?.[0];
  if (overwatchId != null) {
    const browseHtml = (view) => run(`filter=${JSON.stringify(view)};document.querySelector('#q').value='Overwatch';render();document.querySelector('#results').innerHTML`);
    for (const view of ['ALL','OWNED','EXCLUDED']) {
      const html=browseHtml(view);
      if (!html.includes('Overwatch') || !html.includes('OWNED · EXCLUDED')) {
        fail(`Overwatch owned-excluded card missing from ${view} browse: ${html}`);
      }
    }
    const ownedBefore=run('ownedSet.size');
    run('progress()');
    const ownedAfter=run('ownedSet.size');
    if (ownedBefore!==ownedAfter || run(`ownedSet.has(${overwatchId})`)) {
      fail('Owned-excluded Overwatch leaked into included ownedSet/progress accounting');
    }
  }

  // Josh's Sep 19 GameEye row selected the 2021 Eidos game even though the physical pickup was
  // the 2017 Telltale disc. The metadata-qualified correction must fix this one row while the
  // newly-added 2021 game remains a separate INCLUDED identity and does not receive ownership.
  requireIdentity(guardians,guardiansSource,"Marvel's Guardians of the Galaxy: The Telltale Series");
  if (!guardians?.correction) fail(`Known Sep 19 Guardians row was not recorded as a correction: ${JSON.stringify(guardians)}`);
  const actionGuardiansId=run(`items.find(x=>norm(x.title)===norm(${JSON.stringify(guardiansSource)}))?.id`);
  if (!actionGuardiansId) fail('2021 Marvel\'s Guardians of the Galaxy identity is missing from the census');
  else if (run(`ownedSet.has(${actionGuardiansId})`)) fail('Known Sep 19 Telltale pickup incorrectly granted ownership to the separate 2021 Guardians game');

  if (audit.unresolvedRows !== 0) fail(`Expected 0 unresolved rows, got ${audit.unresolvedRows}: ${JSON.stringify(audit.unresolved)}`);
  if (!audit.rowAccountingOK || !audit.identityAccountingOK || !audit.bonusAccountingOK) {
    fail(`Ownership audit accounting failed: rowAccountingOK=${audit.rowAccountingOK} identityAccountingOK=${audit.identityAccountingOK} bonusAccountingOK=${audit.bonusAccountingOK}`);
  }

  // Exact GameEye compilation label, including overlap with a separately owned game.
  const wolfCombo='Wolfenstein: The New Order / The Old Blood combo';
  const wolfOrder='Wolfenstein: The New Order';
  const wolfBlood='Wolfenstein: The Old Blood';
  const wolfTotalBefore=run('items.filter(x=>x.set==="INCLUDED").length');
  ctx.__testFile={name:'wolfenstein-regression.csv',text:()=>Promise.resolve(csvOf([wolfOrder,wolfCombo]))};
  await run('importCSV(__testFile)');
  const wolfAudit=run('window.SHELFCHECK_OWNERSHIP_AUDIT');
  const wolfRow=wolfAudit.ledger.find(r=>r.gameEye===wolfCombo);
  if(wolfRow?.matchType!=='MULTI_IDENTITY_PRODUCT'||wolfRow.matched!=='Wolfenstein: The Two Pack'||
     wolfRow.identities.length!==2||!wolfRow.identities.includes(wolfOrder)||!wolfRow.identities.includes(wolfBlood)||
     wolfRow.addedUnique!==1||wolfRow.overlap!==1||wolfAudit.satisfiedIdentities!==2||wolfAudit.unresolvedRows!==0||
     !wolfAudit.rowAccountingOK||!wolfAudit.identityAccountingOK||!wolfAudit.bonusAccountingOK)
    fail('Wolfenstein combo import did not resolve and deduplicate correctly: '+JSON.stringify(wolfAudit));
  if(run('items.filter(x=>x.set==="INCLUDED").length')!==wolfTotalBefore)fail('Wolfenstein alias changed the denominator');
  if(!run('productSet.has(norm("Wolfenstein: The Two Pack"))'))fail('Wolfenstein canonical product not owned');
  if(run('ownedSet.has(items.find(x=>norm(x.title)===norm("Wolfenstein: Youngblood"))?.id)'))fail('Unrelated Youngblood ownership granted');

  if (!failed) {
    console.log('PASS: current GameEye reconciliation cases resolve correctly; owned excluded games are preserved separately without affecting completion; Oct 3 census/product repairs remain valid; 0 unresolved; accounting verified.');
  }
  process.exit(failed ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
