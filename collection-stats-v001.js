// Collection Stats & Wrapped: local-only, read-only with respect to the collection.
(()=>{
'use strict';
const KEY='shelfcheck.collection-stats.v1';
const str=v=>String(v??'').trim(),key=v=>str(v).toLowerCase().replace(/[\s_-]/g,'');
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ps4=v=>['sonyplaystation4','playstation4','ps4'].includes(key(v));
const num=n=>n.toLocaleString('en-US'),money=n=>n.toLocaleString('en-US',{style:'currency',currency:'USD'});
const day=()=>{const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
function date(v){
 const s=str(v),months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];let m=s.match(/^(\d{4})[-_](\d{2})[-_](\d{2})(?:$|T)/);
 if(!m){const a=s.match(/^([A-Za-z]{3}) (\d{1,2}), (\d{4})$/);if(!a||!months.includes(a[1]))return null;m=[s,a[3],String(months.indexOf(a[1])+1).padStart(2,'0'),a[2].padStart(2,'0')]}
 const d=m.slice(1,4).join('-'),t=new Date(d+'T00:00:00Z');return Number.isFinite(t.getTime())&&t.toISOString().slice(0,10)===d?d:null;
}
function price(v){const s=str(v).replace(/^\$/,'').replace(/,/g,'');return /^\d+(?:\.\d+)?$/.test(s)&&Number.isFinite(+s)&&+s>0?+s:null}
const field=v=>['','?','missing field','unknown','n/a'].includes(str(v).toLowerCase())?'':str(v);
function parse(raw,source,observed){
 const rows=parseCSV(String(raw).replace(/^\uFEFF/,'')),headers=rows.shift()||[],ix=Object.fromEntries(headers.map((x,i)=>[key(x),i]));
 if(['platform','category','title','userrecordtype'].some(k=>ix[k]==null))throw Error('Expected GameEye CSV: Platform, Category, Title and UserRecordType.');
 const get=(r,k)=>str(r[ix[k]]),out=[];
 for(const r of rows){if(key(get(r,'category'))!=='games'||key(get(r,'userrecordtype'))!=='owned'||!get(r,'title')||!get(r,'platform'))continue;
 out.push({title:get(r,'title'),platform:get(r,'platform'),date:date(get(r,'createdat')),region:field(get(r,'country')),publisher:field(get(r,'publisher')),genre:field(get(r,'genre')),condition:field(get(r,'ownership')),value:price(get(r,'yourprice')),paid:price(get(r,'pricepaid'))})}
 if(!out.length)throw Error('No owned game records found.');
 return {source:str(source),observed:date(observed)||day(),rows:out};
}
function aggregate(rows,year){
 const dated=rows.filter(r=>r.date?.slice(0,4)===String(year)),monthly=Array(12).fill(0);
 for(const r of dated)monthly[Number(r.date.slice(5,7))-1]++;
 const ranked=rows.filter(r=>r.value!=null).slice().sort((a,b)=>b.value-a.value||a.title.localeCompare(b.title));
 const groups=k=>{const m=new Map();for(const r of rows){const values=k==='genre'?r[k].split(',').map(field):[field(r[k])];for(const v of new Set(values.filter(Boolean)))m.set(v,(m.get(v)||0)+1)}return [...m].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))};
 const paid=dated.filter(r=>r.paid!=null),days=new Map();for(const r of dated)days.set(r.date,(days.get(r.date)||0)+1);
 return {count:rows.length,dated,monthly,unknown:rows.filter(r=>!r.date).length,prior:rows.filter(r=>r.date&&r.date.slice(0,4)<String(year)).length,ranked,valued:ranked.length,value:ranked.reduce((s,r)=>s+r.value,0),paid,spent:paid.reduce((s,r)=>s+r.paid,0),publisher:groups('publisher'),genre:groups('genre'),region:groups('region'),platform:groups('platform'),condition:groups('condition'),busy:[...days].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0]||null};
}
const empty=()=>({version:1,inventories:[],history:[]});
function read(){try{const s=JSON.parse(localStorage.getItem(KEY)||'null');return s?.version===1&&Array.isArray(s.inventories)&&Array.isArray(s.history)?s:empty()}catch{return empty()}}
function write(s){localStorage.setItem(KEY,JSON.stringify(s));return s}
function addInventory(s,inv){
 // Keep one snapshot per date and scope; never let a PS4-only export erase other platforms.
 const scope=[...new Set(inv.rows.map(r=>ps4(r.platform)?'ps4':key(r.platform)))].sort().join('|');
 const inventories=s.inventories.filter(x=>!(x.observed===inv.observed&&x.scope===scope));
 inventories.push({...inv,scope});inventories.sort((a,b)=>a.observed.localeCompare(b.observed));
 // Preserve most recent export for each scope, plus a compact snapshot history.
 const latest=new Map();for(const x of inventories)latest.set(x.scope,x);
 const history=s.history.slice();const count=inv.rows.filter(r=>ps4(r.platform)).length;
 if(count)upsert(history,{date:inv.observed,count,source:inv.source});
 return {version:1,inventories:[...latest.values()],history};
}
function upsert(h,r){const i=h.findIndex(x=>x.date===r.date);if(i<0)h.push(r);else h[i]=r;h.sort((a,b)=>a.date.localeCompare(b.date))}
function current(){
 if(typeof items==='undefined'||typeof byId==='undefined'||typeof ownedSet==='undefined'||(typeof censusFinalized!=='undefined'&&!censusFinalized))return null;
 const included=items.filter(x=>x.set==='INCLUDED');if(!included.length)return null;
 const ids=new Set([...ownedSet].filter(id=>byId.get(id)?.set==='INCLUDED'));
 if(typeof productMap!=='undefined'&&typeof productSet!=='undefined')for(const p of productMap.values())if(productSet.has(p.key))for(const id of p.ids||[])if(byId.get(id)?.set==='INCLUDED')ids.add(id);
 return {owned:ids.size,total:included.length,physical:Number.isSafeInteger(stateCache?.ownershipAudit?.ps4Rows)?stateCache.ownershipAudit.ps4Rows:null};
}
function recordLive(){
 try{if(typeof stateCache==='undefined')return;const a=stateCache?.ownershipAudit,d=date(a?.at);if(!d||!Number.isSafeInteger(a?.ps4Rows)||a.ps4Rows<0)return;
 const s=read(),existing=s.history.find(x=>x.date===d);if(existing)return;upsert(s.history,{date:d,count:a.ps4Rows,source:'GameEye ownership sync'});write(s)}catch(err){console.warn('Stats snapshot not saved',err)}
}
const css='.scstats h2{margin:4px 0}.scstats h3{font-size:.8rem;letter-spacing:.08em;color:#9ebcff;margin:22px 0 10px}.scstats-hero{background:linear-gradient(145deg,#24446d,#1a2035 65%,#302548);border:1px solid #42567e;border-radius:16px;padding:18px;margin:6px 0 12px}.scstats-hero small{color:#b7c7e5;font-weight:800;letter-spacing:.1em}.scstats-hero strong{display:block;font-size:2rem;margin:8px 0}.scstats-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.scstats-tile{padding:12px;border:1px solid #354257;background:#171d27;border-radius:12px;overflow-wrap:anywhere}.scstats-tile small{display:block;color:#9cafd0;font-size:.7rem}.scstats-tile b{display:block;font-size:1.3rem;margin:5px 0}.scstats p{line-height:1.45;font-size:.8rem}.scstats-bar{height:9px;background:#303848;border-radius:8px;overflow:hidden;margin:8px 0}.scstats-bar i{display:block;height:100%;background:linear-gradient(90deg,#4ee1c4,#4e8cff)}.scstats-row{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:10px;padding:8px 0;border-bottom:1px solid #303848;font-size:.85rem}.scstats-controls{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.scstats-controls button,.scstats-controls label,.scstats-controls select{padding:10px;border:1px solid #46556d;border-radius:9px;background:#273044;color:#fff;font-weight:800;cursor:pointer}.scstats-chart{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:3px;align-items:end;height:105px;margin-top:12px}.scstats-col{display:flex;flex-direction:column;justify-content:end;text-align:center;font-size:.61rem;gap:3px;height:100%}.scstats-col i{background:linear-gradient(#4ee1c4,#4e8cff);border-radius:4px 4px 0 0;display:block}.scstats-wall{display:grid;grid-template-columns:repeat(auto-fill,minmax(76px,1fr));gap:8px}.scstats-game{font-size:.7rem;overflow-wrap:anywhere}.scstats-game img{width:100%;aspect-ratio:3/4;object-fit:contain;background:#242c3b;border-radius:6px}.scstats-entry{width:100%;margin:8px 0;padding:13px;border:1px solid #46556d;border-radius:12px;background:#24344f;color:white;font-weight:850;cursor:pointer}';
let year=new Date().getFullYear(),scope='ps4',tab='stats',notice='';
const tile=(l,v)=>'<div class="scstats-tile"><small>'+esc(l)+'</small><b>'+esc(v)+'</b></div>';
const bar=p=>'<div class="scstats-bar"><i style="width:'+Math.min(100,Math.max(0,p))+'%"></i></div>';
const group=(label,rows)=>'<h3>'+esc(label)+'</h3>'+(rows.length?rows.slice(0,8).map(([v,n])=>'<div class="scstats-row"><span>'+esc(v)+'</span><b>'+num(n)+'</b></div>').join(''):'<p class="muted">No metadata in export.</p>');
const ranked=(rows)=>rows.length?rows.slice(0,10).map(r=>'<div class="scstats-row"><span>'+esc(r.title)+'</span><b>'+money(r.value)+'</b></div>').join(''):'<p class="muted">No recorded estimates.</p>';
const months=['J','F','M','A','M','J','J','A','S','O','N','D'];
function chart(a){const max=Math.max(1,...a);return '<div class="scstats-chart" role="img" aria-label="Monthly GameEye entries: '+a.map((n,i)=>new Date(2000,i,1).toLocaleString('en-US',{month:'long'})+' '+n).join(', ')+'">'+a.map((n,i)=>'<div class="scstats-col" title="'+esc(new Date(2000,i,1).toLocaleString('en-US',{month:'long'}))+': '+n+'"><b>'+n+'</b><i style="height:'+Math.round(n/max*75)+'%"></i><span>'+months[i]+'</span></div>').join('')+'</div>'}
function milestoneRows(rows){const ordered=rows.filter(r=>r.date).map(r=>r.date).sort(),out=[];for(let i=100;i<=ordered.length;i+=100)out.push([i,ordered[i-1]]);return out}
function cover(r){
 if(!ps4(r.platform)||typeof items==='undefined'||typeof norm!=='function')return '';
 const matches=items.filter(x=>x.set==='INCLUDED'&&norm(x.title)===norm(r.title));if(matches.length!==1)return '';
 const url=window.SHELFCHECK_COVER_POLICY?.displayCoverFor?.(matches[0])?.url;return url?'<img loading="lazy" decoding="async" alt="" src="'+esc(url)+'">':'';
}
function renderStats(){
 recordLive();const s=read(),c=current(),invs=s.inventories.filter(i=>scope==='ps4'?i.rows.some(r=>ps4(r.platform)):new Set(i.rows.map(r=>key(r.platform))).size>1).sort((a,b)=>b.observed.localeCompare(a.observed)),inv=invs[0],rows=inv?inv.rows.filter(r=>scope==='ps4'?ps4(r.platform):true):[],a=aggregate(rows,year),p=c?100*c.owned/c.total:0,m=c?.physical==null?null:(Math.floor(c.physical/100)+1)*100;
 const controls='<div class="scstats-controls"><button data-tab="stats" aria-pressed="'+(tab==='stats')+'">Collection Stats</button><button data-tab="wrapped" aria-pressed="'+(tab==='wrapped')+'">'+year+' Wrapped</button><select id="scstatsScope"><option value="ps4"'+(scope==='ps4'?' selected':'')+'>PS4</option><option value="all"'+(scope==='all'?' selected':'')+'>All imported platforms</option></select><select id="scstatsYear">'+Array.from(new Set([new Date().getFullYear(),2026,...rows.map(r=>Number(r.date?.slice(0,4))).filter(n=>n>=1900&&n<=new Date().getFullYear())])).sort((a,b)=>b-a).map(n=>'<option'+(n===year?' selected':'')+'>'+n+'</option>').join('')+'</select></div><div class="scstats-controls"><label>Import GameEye for stats<input id="scstatsFile" type="file" accept=".csv,text/csv" hidden></label><button id="scstatsExport">Export stats backup</button><label>Restore stats<input id="scstatsRestore" type="file" accept=".json" hidden></label><button id="scstatsBack">My Shelf</button></div>';
 let html='<section class="scstats"><h2>Collection Stats</h2>'+controls+'<p class="muted">Stats imports are local and do not alter ownership, wishlist or the census. CreatedAt means recorded in GameEye, not necessarily purchased.</p><p id="scstatsNotice" class="muted">'+esc(notice)+'</p>';
 if(tab==='stats'&&c){html+='<div class="scstats-hero"><small>THE JOSH SET · PERSONAL CENSUS</small><strong>'+p.toFixed(2)+'%</strong>'+num(c.owned)+' / '+num(c.total)+' playable identities'+bar(p)+'</div><div class="scstats-grid">'+tile('GameEye PS4 records',c.physical==null?'Unknown':num(c.physical))+tile('Identities remaining',num(c.total-c.owned))+'</div>';if(m)html+='<h3>Road to '+m+' PS4 records</h3>'+bar(c.physical/m*100)+'<p>'+num(m-c.physical)+' to go</p>'}
 if(!inv)html+='<p class="muted">Import your latest full GameEye CSV to unlock dated entries, value, publishers, regions and Wrapped.</p>';
 else{
 html+='<p class="muted">Inventory: '+esc(inv.source)+' · snapshot '+esc(inv.observed)+' · '+num(rows.length)+' owned game records in selected scope. Filtered exports may be incomplete.</p>';
 if(tab==='wrapped'){
 const best=Math.max(...a.monthly),month=best?new Date(year,a.monthly.indexOf(best),1).toLocaleString('en-US',{month:'long'}):'Unknown';
 html+='<div class="scstats-hero"><small>SHELFCHECK WRAPPED · '+year+'</small><strong>'+num(a.dated.length)+' games recorded</strong><p>Still in this exported collection · '+esc(scope==='ps4'?'PS4':'All imported platforms')+'</p></div><div class="scstats-grid">'+tile('Recorded before '+year,num(a.prior))+tile('Busiest month',best?month+' · '+best:'Unknown')+tile('Busiest date',a.busy?a.busy[0]+' · '+a.busy[1]:'Unknown')+tile('Active entry days',num(new Set(a.dated.map(r=>r.date)).size))+tile('Value of annual entries',a.ranked.some(r=>r.date?.slice(0,4)===String(year))?money(a.ranked.filter(r=>r.date?.slice(0,4)===String(year)).reduce((v,r)=>v+r.value,0)):'Unknown')+tile('Recorded purchase spend',a.paid.length?money(a.spent)+' ('+a.paid.length+'/'+a.dated.length+' records)':'Unknown')+'</div><h3>Monthly entries</h3>'+chart(a.monthly)+'<p class="muted">'+a.unknown+' undated records excluded from annual counts. Not net acquisition history; sold games may be absent.</p><h3>Most valuable '+year+' entries (export estimates)</h3>'+ranked(a.ranked.filter(r=>r.date?.slice(0,4)===String(year)))+'<h3>Every '+year+' entry</h3><div class="scstats-wall">'+a.dated.slice().sort((a,b)=>a.date.localeCompare(b.date)||a.title.localeCompare(b.title)).map(r=>'<div class="scstats-game">'+cover(r)+'<b>'+esc(r.title)+'</b><br>'+esc(r.date)+'</div>').join('')+'</div>';
 }else {const full=s.inventories.filter(i=>new Set(i.rows.map(r=>key(r.platform))).size>1).sort((a,b)=>b.observed.localeCompare(a.observed))[0];html+='<div class="scstats-grid">'+tile(scope==='ps4'?'PS4 GameEye records':'All imported game records',num(a.count))+tile('Estimated value',a.valued?money(a.value):'Unknown')+tile('Recorded in '+year,num(a.dated.length))+tile('Entire collection (last multi-platform export)',full?num(full.rows.length):'Unknown')+'</div><p class="muted">Value is the sum of GameEye YourPrice for '+a.valued+' / '+a.count+' records, not live market prices. The full collection figure uses its own latest multi-platform snapshot'+(full?' ('+esc(full.observed)+')':'')+'.</p><h3>Monthly entries · '+year+'</h3>'+chart(a.monthly)+'<p class="muted">'+a.unknown+' undated records excluded. Entry dates are not purchase dates.</p><h3>Collection milestones</h3>'+ (milestoneRows(rows).length?milestoneRows(rows).map(([n,d])=>'<div class="scstats-row"><span>'+num(n)+' games</span><b>'+esc(d)+'</b></div>').join(''):'<p class="muted">No 100-game milestone in dated records.</p>')+'<p class="muted">Reconstructed from still-owned records, not an exact historical inventory.</p><h3>Most valuable games</h3>'+ranked(a.ranked)+group('Publishers',a.publisher)+group('Genres (multiple tags may count)',a.genre)+group('Regions',a.region)+group('Condition / completeness',a.condition)+group('Platforms',a.platform);}
 }
 if(s.history.length)html+='<h3>Observed PS4 GameEye counts</h3>'+s.history.map(r=>'<div class="scstats-row"><span>'+esc(r.date)+'</span><b>'+num(r.count)+'</b></div>').join('');
 html+='</section>';const host=document.getElementById('detail');if(!host)return;host.innerHTML=html;
 host.querySelectorAll('.scstats-game img').forEach(img=>{img.onerror=()=>{img.hidden=true};if(img.complete&&!img.naturalWidth)img.hidden=true});
 host.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;renderStats()});
 host.querySelector('#scstatsScope').onchange=e=>{scope=e.target.value;renderStats()};host.querySelector('#scstatsYear').onchange=e=>{year=Number(e.target.value);renderStats()};
 host.querySelector('#scstatsFile').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;const d=date(f.name.match(/\d{4}[-_]\d{2}[-_]\d{2}/)?.[0])||day();write(addInventory(read(),parse(await f.text(),f.name,d)));notice='Stats inventory saved locally.'}catch(err){notice=String(err.message||err)}renderStats()};
 host.querySelector('#scstatsRestore').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;const v=JSON.parse(await f.text());if(v?.version!==1||!Array.isArray(v.inventories)||!Array.isArray(v.history)||v.inventories.length>50||v.history.length>10000)throw Error('Invalid stats backup.');let next=read();for(const i of v.inventories){if(!date(i.observed)||!Array.isArray(i.rows)||i.rows.length>30000||i.rows.some(r=>typeof r.title!=='string'||typeof r.platform!=='string'||typeof r.genre!=='string'||typeof r.publisher!=='string'||typeof r.region!=='string'||(r.date!==null&&!date(r.date))||[r.value,r.paid].some(n=>n!==null&&(!Number.isFinite(n)||n<=0))))throw Error('Invalid inventory.');next=addInventory(next,i)}for(const h of v.history)if(date(h.date)&&Number.isSafeInteger(h.count)&&h.count>=0&&!next.history.some(x=>x.date===h.date))upsert(next.history,{date:date(h.date),count:h.count,source:str(h.source)});write(next);notice='Stats backup merged.'}catch(err){notice=String(err.message||err)}renderStats()};
 host.querySelector('#scstatsExport').onclick=()=>{const u=URL.createObjectURL(new Blob([JSON.stringify(read(),null,2)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='shelfcheck-stats-'+day()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)};
 host.querySelector('#scstatsBack').onclick=()=>{if(dlg.open)dlg.close();myShelfOpen()};
 if(!dlg.open)dlg.showModal();host.scrollTop=0;
}
function install(){
 const style=document.createElement('style');style.textContent=css+'.scstats-controls button[aria-pressed="true"]{background:#345984;border-color:#7fb3ff}.scstats-game img{display:block}.scstats-game img[hidden]{display:none}.scstats-entry:focus-visible,.scstats-controls button:focus-visible{outline:2px solid #8dbaff;outline-offset:2px}';document.head.appendChild(style);
 const btn=document.createElement('button');btn.type='button';btn.className='scstats-entry';btn.textContent='📊 COLLECTION STATS · WRAPPED';btn.onclick=renderStats;document.querySelector('.shelf-actions')?.after(btn);
 // Capture the original file on normal imports, after a successful matching import.
 // The stats parse is independent; any error must not block or modify ownership.
 if(typeof importCSV==='function'){const original=importCSV;importCSV=async function(f){const before=stateCache?.ownershipAudit?.at;const result=await original.apply(this,arguments);try{if(stateCache?.ownershipAudit?.at&&stateCache.ownershipAudit.at!==before){const d=date(f.name.match(/\d{4}[-_]\d{2}[-_]\d{2}/)?.[0])||day();write(addInventory(read(),parse(await f.text(),f.name,d)))}}catch(err){console.warn('Stats capture skipped',err)}return result}}
}
window.SHELFCHECK_STATS={parse,aggregate,addInventory,date,price,current,recordLive,milestoneRows};
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();
})();