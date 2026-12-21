// Smoke test the actual app and stats on a local origin, with no personal inventory.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root=path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json','.txt':'text/plain','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp'};
const server=http.createServer(async(req,res)=>{
 try{const p=path.resolve(root,'.'+decodeURIComponent(new URL(req.url,'http://localhost').pathname));if(p!==root&&!p.startsWith(root+path.sep))throw Error('path');
 const f=p===root?path.join(root,'index.html'):p;
 const bytes=await fs.readFile(f);res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'});res.end(bytes);
 }catch{if(!res.headersSent)res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
let browser;
try{
 browser=await chromium.launch({headless:true});
 const ctx=await browser.newContext({viewport:{width:390,height:844}});
 const page=await ctx.newPage();
 // External artwork/price hosts are not necessary for local stats calculations.
 const base='http://127.0.0.1:'+server.address().port;
 await ctx.route('**/*',route=>route.request().url().startsWith(base)?route.continue():route.abort());
 await page.goto(base+'/',{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.SHELFCHECK_STATS?.current()?.total>2000,{},{timeout:60000});
 await page.waitForTimeout(1500);
 const personal=()=>{const s=JSON.parse(localStorage.getItem('joshSetState')||'{}');return JSON.stringify(Object.fromEntries(['owned','excludedOwned','products','wishlist','rejected','played','beaten','ownershipAudit'].map(k=>[k,s[k]])))};
 const before=await page.evaluate(personal);
 await page.getByRole('button',{name:'📊 COLLECTION STATS',exact:true}).click();
 await page.getByRole('heading',{name:'Collection Stats',exact:true}).waitFor();
 await page.getByRole('heading',{name:'Collection records · PS4 playtime',exact:true}).waitFor();
 await page.locator('.scstats-tile').filter({hasText:'Longest game'}).waitFor();
 await page.getByRole('heading',{name:'Completion by limited-print publisher',exact:true}).waitFor();
 await page.getByRole('heading',{name:'Completion by confirmed region',exact:true}).waitFor();
 const lrgRow=await page.locator('.scstats-row').filter({hasText:'Limited Run Games'}).first().innerText();
 if(!/\d[\d,]* \/ \d[\d,]* · \d+\.\d%/.test(lrgRow))throw Error('publisher completion row malformed: '+lrgRow);
 await page.locator('#scstatsYear').selectOption('2026');
 const csv=['Platform,Category,UserRecordType,Title,Country,Publisher,Genre,CreatedAt,Ownership,YourPrice,PricePaid','Sony PlayStation 4,Games,Owned,Game A,USA,Publisher,Action,"Jun 3, 2026",CIB,20,10','Sony PlayStation 4,Games,Owned,Game B,USA,Publisher,Action,"Nov 3, 2025",New,30,0','Nintendo Switch,Games,Owned,Game C,USA,Publisher,RPG,"Jun 4, 2026",CIB,40,?','Sony PlayStation 4,Games,Wishlist,Wish,USA,Publisher,Action,"Jun 3, 2026",CIB,50,?'].join('\r\n');
 await page.locator('#scstatsFile').setInputFiles({name:'2026_12_14_ge_collection.csv',mimeType:'text/csv',buffer:Buffer.from(csv)});
 await page.getByText('Stats inventory saved locally.').waitFor();
 await page.locator('.scstats-tile').filter({hasText:'Most valuable'}).getByText('$30.00',{exact:true}).waitFor();
 await page.locator('.scstats-tile').filter({hasText:'Least valuable'}).getByText('$20.00',{exact:true}).waitFor();
 await page.locator('.scstats-tile').filter({hasText:'Average game value'}).getByText('$25.00',{exact:true}).waitFor();
 assert.equal(await page.getByRole('heading',{name:'Purchase records · actual amounts entered',exact:true}).count(),0,'Single price must not show extrema');
 assert.equal(await page.getByRole('heading',{name:'Critical acclaim',exact:true}).count(),0,'No empty score cards');
 await page.locator('.scstats-tile').filter({hasText:'Estimated value'}).getByText('$50.00',{exact:true}).waitFor();
 await page.locator('.scstats-tile').filter({hasText:'Recorded in 2026'}).getByText('1',{exact:true}).waitFor();
 const ratedCsv=csv.split('\r\n').map((l,i)=>l+(i===0?',metacritic':i===1?',97':i===2?',33':',Missing Field')).join('\r\n');
 await page.locator('#scstatsFile').setInputFiles({name:'2026_12_14_ge_collection.csv',mimeType:'text/csv',buffer:Buffer.from(ratedCsv)});
 await page.getByRole('heading',{name:'Critical acclaim',exact:true}).waitFor();
 await page.locator('.scstats-tile').filter({hasText:'Highest rated'}).getByText('97/100',{exact:true}).waitFor();
 await page.locator('.scstats-tile').filter({hasText:'Lowest rated'}).getByText('33/100',{exact:true}).waitFor();
 // Use actual unplayed owned identities, excluding multi-game product names.
 const owned=await page.evaluate(()=>items.filter(x=>x.set==='INCLUDED'&&effectiveStatus(x)==='OWNED'&&!window.SHELFCHECK_ROULETTE.isPlayed(x)&&!window.SHELFCHECK_ROULETTE.isBeaten(x)&&!(productMap.get(norm(x.title))?.ids?.length>1)).slice(0,4).map(x=>({id:x.id,title:x.title})));
 assert.ok(owned.length>=3,'test needs at least 3 baseline owned games');
 const quote=v=>'"'+String(v).replaceAll('"','""')+'"';
 const rouletteCsv=['Platform,Category,UserRecordType,Title,CreatedAt,YourPrice,PricePaid,metacritic',...owned.map((x,i)=>['PS4','Games','Owned',quote(x.title),'2026-01-01',i===0?5:15,'?',i===0?33:i===1?97:i===2?85:'?'].join(',')),'Nintendo Switch,Games,Owned,Game C,2026-06-04,40,?,?'].join('\r\n');
 await page.locator('#scstatsFile').setInputFiles({name:'2026_12_14_ge_collection.csv',mimeType:'text/csv',buffer:Buffer.from(rouletteCsv)});
 await page.locator('.scstats-tile').filter({hasText:'Highest rated'}).getByText(owned[1].title,{exact:true}).waitFor();
 await page.evaluate(()=>dlg.close());
 await page.locator('#shelfRouletteBtn').click();
 assert.equal(await page.locator('.roulette-mode-grid button').count(),10);
 await page.locator('[data-mode="dumpster"]').click();
 await page.locator('.roulette-card').filter({hasText:owned[0].title}).getByText('Metacritic 33/100',{exact:true}).waitFor();
 assert.equal(await page.locator('.roulette-card').count(),1);
 await page.locator('[data-mode="critical"]').click();
 await page.locator('.roulette-card').filter({hasText:owned[1].title}).getByText('Metacritic 97/100',{exact:true}).waitFor();
 await page.locator('[data-mode="classic"]').click();
 assert.equal(await page.locator('[data-mode="classic"]').getAttribute('aria-pressed'),'true');
 await page.evaluate(()=>dlg.close());
 await page.getByRole('button',{name:'📊 COLLECTION STATS',exact:true}).click();
 await page.locator('#scstatsFile').setInputFiles({name:'2026_12_14_ge_collection.csv',mimeType:'text/csv',buffer:Buffer.from(ratedCsv)});
 await page.locator('.scstats-tile').filter({hasText:'Lowest rated'}).getByText('Game B',{exact:true}).waitFor();

 await page.getByRole('button',{name:'2026 Wrapped'}).click();
 await page.getByText('1 games recorded',{exact:true}).waitFor();
 assert.equal(await page.locator('.scstats-wall,.scstats-game').count(),0,'Wrapped must not render a full game gallery');
 assert.equal(await page.getByRole('heading',{name:'Every 2026 entry',exact:true}).count(),0);
 await page.getByRole('heading',{name:'Monthly entries',exact:true}).waitFor();
 await page.locator('#scstatsScope').selectOption('all');
 await page.getByText('2 games recorded',{exact:true}).waitFor();
 assert.equal(await page.evaluate(personal),before,'Stats import must not change ownership state');
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.SHELFCHECK_STATS?.current()?.total>2000,{},{timeout:60000});
 await page.getByRole('button',{name:'📊 COLLECTION STATS',exact:true}).click();
 await page.locator('.scstats-tile').filter({hasText:'Estimated value'}).getByText('$50.00',{exact:true}).waitFor();
 // Confirm the local app can precache and enter the stats page while offline.
 await page.waitForFunction(()=>navigator.serviceWorker.controller!==null,{},{timeout:90000});
 const build=await page.evaluate(()=>window.SHELFCHECK_UPDATE.workerBuild());
 assert.equal(build,JSON.parse(await fs.readFile(path.join(root,'version.json'),'utf8')).build); // the release being tested, not a hard-coded name
 await ctx.setOffline(true);
 await page.reload({waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.SHELFCHECK_STATS?.current()?.total>2000,{},{timeout:60000});
 await page.getByRole('button',{name:'📊 COLLECTION STATS',exact:true}).click();
 await page.locator('.scstats-tile').filter({hasText:'Estimated value'}).getByText('$50.00',{exact:true}).waitFor();
 console.log('PASS: actual app mobile viewport, stats-only CSV, annual view, scope, persistence, personal state isolation, offline stats.');
}finally{await browser?.close();server.close()}
