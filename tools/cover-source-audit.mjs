import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

import { loadRuntimeCensus, norm } from './lib/runtime-census.mjs';
// Finalized runtime census (index.html mutator order + census-finalize.js), shared with the HLTB audit.
const census=await loadRuntimeCensus();
let items=census.items,byId=census.byId;
function evalText(text,file,seed={}){const c={window:{...seed},console};vm.createContext(c);vm.runInContext(text,c,{filename:file});return c.window}
function evalFile(file,seed={}){return evalText(fs.readFileSync(file,'utf8'),file,seed)}
const manifest=evalFile('covers-manifest.js');
const afterOverrides=evalFile('cover-overrides.js',{SHELFCHECK_COVERS:manifest.SHELFCHECK_COVERS||{},SHELFCHECK_PRODUCT_COVERS:manifest.SHELFCHECK_PRODUCT_COVERS||{}});
let gameye={};
if(fs.existsSync('cover-gameye-retail.js')) gameye=evalFile('cover-gameye-retail.js').SHELFCHECK_GAMEYE_RETAIL||{};
else {const retailUrl='https://raw.githubusercontent.com/Blade1090/the-josh-set/e8d33ecbe32f8ad22ad8431a6c14491e91d6dabe/cover-gameye-retail.js';const res=await fetch(retailUrl);if(!res.ok)throw new Error(`Unable to fetch production GameEye retail layer: ${res.status}`);gameye=evalText(await res.text(),'cover-gameye-retail.remote.js').SHELFCHECK_GAMEYE_RETAIL||{}}
let perfectShelf={};
if(fs.existsSync('cover-perfect-shelf.js')) perfectShelf=evalFile('cover-perfect-shelf.js').SHELFCHECK_PERFECT_SHELF_COVERS||{};
let launchbox={},launchboxTitles={};
if(fs.existsSync('cover-launchbox-retail.js')){const lb=evalFile('cover-launchbox-retail.js');launchbox=lb.SHELFCHECK_LAUNCHBOX_COVERS||{};launchboxTitles=lb.SHELFCHECK_LAUNCHBOX_TITLES||{}}
let pricecharting={};
if(fs.existsSync('cover-pricecharting-retail.js')) pricecharting=evalFile('cover-pricecharting-retail.js').SHELFCHECK_PRICECHARTING_COVERS||{};
let productInherit={};
if(fs.existsSync('cover-product-inherit.js')) productInherit=evalFile('cover-product-inherit.js').SHELFCHECK_PRODUCT_INHERIT_COVERS||{};
const titleMap=fs.existsSync('cover-title-overrides.js')?evalFile('cover-title-overrides.js').SHELFCHECK_TITLE_COVERS||{}:{};
const base=manifest.SHELFCHECK_COVERS||{},final=afterOverrides.SHELFCHECK_COVERS||base;
const rows=[];
for(const x of items.filter(v=>v.set==='INCLUDED').sort((a,b)=>a.title.localeCompare(b.title))){
  const key=norm(x.title);let source,url;
  if(Object.hasOwn(perfectShelf,key)){source='OWNER_APPROVED';url=perfectShelf[key]}
  else if(launchbox[x.id]||launchboxTitles[key]){source='LAUNCHBOX_BOX_FRONT';url=launchbox[x.id]||launchboxTitles[key]}
  else if(pricecharting[key]){source='PRICECHARTING_BOX_FRONT';url=pricecharting[key]}
  else if(productInherit[key]){source='PRODUCT_BOX_FRONT';url=productInherit[key]}
  else if(titleMap[key]){source='CURATED_TITLE';url=titleMap[key]}
  else if(gameye[x.id]){source='GAMEYE';url=gameye[x.id]}
  else if(final[x.id]&&final[x.id]!==base[x.id]){source=/image\.api\.playstation\.com/.test(final[x.id])?'PS_STORE_OVERRIDE':'CURATED_ID';url=final[x.id]}
  else if(base[x.id]){source='LEGACY_IGDB';url=base[x.id]}
  else{source='MISSING';url=null}
  rows.push({id:x.id,title:x.title,source,url});
}
const counts=Object.fromEntries([...new Set(rows.map(r=>r.source))].sort().map(s=>[s,rows.filter(r=>r.source===s).length]));
const out={generatedAt:new Date().toISOString(),included:rows.length,counts,rows};
// Optional output path (default: the production audit file). Read-only baselines pass a scratch path.
const outPath=process.argv[2]||'audit-out/cover-source-audit.json';
fs.mkdirSync(path.dirname(outPath),{recursive:true});fs.writeFileSync(outPath,JSON.stringify(out,null,2));
console.log(JSON.stringify({included:out.included,counts},null,2));