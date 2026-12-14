// Regression for exact PS4 edition mapping and old backups.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read=p=>fs.readFileSync(path.join(root,p),'utf8');

async function runRegression(app,model,importer,patch,base){
  const check=(v,msg)=>{if(!v)throw Error(msg)};
  const names=['const norm=','const suffixes=','function candidates(','function parseCSV('];
  const lines=app.split('\n');
  const declarations=names.map(n=>{const l=lines.find(x=>x.startsWith(n));if(!l)throw Error('Missing '+n);return l}).join('\n');
  const prefix=model.slice(0,model.indexOf('function findProduct('));
  const setup= new Function('initial','base','fixtureConsole',declarations+'\n'+prefix+'\n'+
    "const console=fixtureConsole,window={},$=()=>({textContent:''});let DATA=JSON.parse(JSON.stringify(base)),items=DATA.i.map(r=>({id:r[0],title:r[1],set:r[2],search:norm(r[1])})),byId=new Map(items.map(x=>[x.id,x])),aliasesById=new Map(),productMap=new Map(),reverseProducts=new Map();for(const [a,id] of DATA.a){const list=aliasesById.get(id)||[];list.push(norm(a));aliasesById.set(id,list)}let stateCache=structuredCloneFixture(initial),ownedSet=new Set(stateCache.owned),excludedOwnedSet=new Set(stateCache.excludedOwned),productSet=new Set(stateCache.products);function structuredCloneFixture(x){return JSON.parse(JSON.stringify(x))}let queued=[];function registerCensusMutation(kind,fn){queued.push(fn)}function progress(){}function resetBrowse(){}function saveState(s){stateCache=s;ownedSet=new Set(s.owned);excludedOwnedSet=new Set(s.excludedOwned);productSet=new Set(s.products)}function importCSV(){};\n"+patch+'\n'+importer+'\n'+
    "for(const fn of queued)fn();return {state:()=>stateCache,items,product:()=>ensureMergedProducts().get(norm('Velocity 2X: Critical Mass Edition')),importCSV:f=>importCSV(f),restore:s=>saveState(s),audit:()=>window.SHELFCHECK_OWNERSHIP_AUDIT};");
  const logger={warn(){},log(){},group(){},groupEnd(){},table(){}};
  const legacy=1401,target=1780,unrelated=99999;
  const data={i:[...base.i.filter(x=>[legacy,target].includes(x[0])),[unrelated,'Fixture Excluded Game','EXCLUDED','EXCLUDED']],a:base.a.filter(x=>[legacy,target].includes(x[1])),p:base.p.filter(x=>x[2].some(id=>[legacy,target].includes(id)))};
  check(data.i.some(x=>x[0]===legacy&&x[1]==='Velocity 2X: Critical Mass Edition'&&x[2]==='EXCLUDED'),'actual historical ID');
  check(data.i.some(x=>x[0]===target&&x[1]==='Velocity 2X'&&x[2]==='INCLUDED'),'actual canonical ID');
  const empty={owned:[],excludedOwned:[],products:[],prices:[{t:'Custom',m:3}],wishlist:[22],rejected:[44],gameEyeCollectionStats:{total:1212}};
  const old={...empty,excludedOwned:[legacy,unrelated],ownershipAudit:{ps4Rows:2,matchedRows:0,excluded:2,excludedOwned:[legacy,unrelated],excludedOwnedTitles:['Velocity 2X: Critical Mass Edition','Fixture Excluded Game'],unresolved:0,satisfied:0,netCompilationGain:0}};
  let h=setup(old,data,logger),s=h.state();
  check(s.owned.length===1&&s.owned[0]===target,'startup backfills exactly one identity');
  check(s.excludedOwned.length===1&&s.excludedOwned[0]===unrelated,'unrelated exclusion preserved');
  check(s.ownershipAudit.matchedRows===1&&s.ownershipAudit.excluded===1&&s.ownershipAudit.rowAccountingOK,'audit totals repaired');
  check(JSON.stringify(s.wishlist)===JSON.stringify(old.wishlist)&&JSON.stringify(s.prices)===JSON.stringify(old.prices)&&JSON.stringify(s.rejected)===JSON.stringify(old.rejected)&&JSON.stringify(s.gameEyeCollectionStats)===JSON.stringify(old.gameEyeCollectionStats),'personal data preserved');
  check(h.items.filter(x=>x.set==='INCLUDED').length===1,'denominator unchanged');
  check(h.product().ids.length===1&&h.product().ids[0]===target,'physical mapping resolves to canonical identity only');
  const again=setup(s,data,logger).state();
  check(JSON.stringify(again)===JSON.stringify(s),'migration idempotent across launches');
  h=setup(empty,data,logger);check(h.state().owned.length===0,'does not award unowned games');
  h.restore(old);check(h.state().owned.includes(target)&&!h.state().excludedOwned.includes(legacy),'old backup restored safely');
  h=setup(empty,data,logger);
  const csv='Title,Platform,Category,UserRecordType\nVelocity 2X: Critical Mass Edition,PlayStation 4,Games,Owned\nVelocity 2X,PlayStation 4,Games,Owned\nFixture Excluded Game,PlayStation 4,Games,Owned';
  await h.importCSV({name:'velocity-test.csv',text:async()=>csv});
  s=h.state();
  check(s.owned.length===1&&s.owned[0]===target,'fresh CSV awards one credit even if both editions present');
  check(s.excludedOwned.length===1&&s.excludedOwned[0]===unrelated,'fresh import preserves true exclusion');
  check(h.audit().rowAccountingOK&&h.audit().identityAccountingOK&&h.audit().bonusAccountingOK,'actual importer accounting passes');
  check(h.audit().ledger[0].matchType==='PRODUCT','actual importer matches physical package first');
  return '12 ownership regression checks passed';
}

const raw=['data0.txt','data1.txt','data2.txt','data3a.txt','data3b.txt'].map(read).join('').trim();
const data=JSON.parse(gunzipSync(Buffer.from(raw,'base64')).toString('utf8'));
console.log(await runRegression(read('app.js'),read('model-fix.js'),read('ownership-audit-v068.js'),read('ownership-velocity-2x-v001.js'),data));
