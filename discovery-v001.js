// ShelfCheck Discover (prototype v1): find games to play or hunt, not just count.
// Combines existing runtime data only: census + scope, ownership/rejections (read-only), HLTB, prices, regional
// availability (SHELFCHECK_REGIONS), derived dossier tags and curator verdicts (SHELFCHECK_DISCOVERY_TAGS) and the
// limited-print registry (SHELFCHECK_LIMITED_PRINT). It never writes ownership, wishlist or Josh Set state; its own
// filter choices and "already dealt" memory live under separate localStorage keys.
(()=>{
  const FKEY='shelfcheck.discover.filters.v1',SEEN='shelfcheck.discover.seen.v1',SAVED='shelfcheck.discover.saved.v1',ALERTS='shelfcheck.wishlist.alerts.v1';
  const st=document.createElement('style');
  st.textContent=`.discover-entry-btn{display:block;width:100%;margin:10px 0;padding:14px;border:0;border-radius:14px;background:linear-gradient(135deg,#43e0b4,#3b82f6 60%,#8b5cf6);color:#04121f;font-weight:950;font-size:1rem;letter-spacing:.02em;cursor:pointer}
.disc h2{margin:2px 0 4px;font-size:1.35rem}.disc small.k{display:block;color:var(--blue,#8dbaff);font-size:.62rem;font-weight:900;letter-spacing:.16em}
.disc fieldset{border:1px solid #344154;border-radius:12px;margin:8px 0;padding:8px 10px}.disc legend{font-size:.72rem;font-weight:900;color:#a7b5ca;letter-spacing:.08em;padding:0 4px}
.disc .chips{display:flex;flex-wrap:wrap;gap:6px}.disc .chip{padding:6px 9px;border:1px solid #46556d;border-radius:999px;background:#171e2b;color:#dfe7f5;font-size:.78rem;font-weight:750;cursor:pointer}
.disc .chip[aria-pressed="true"]{background:#28415d;border-color:#80b2ff;color:#fff}.disc .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:.82rem}
.disc input[type=number]{width:72px;padding:6px;border-radius:8px;border:1px solid #46556d;background:#0f141d;color:#e1e9f7}.disc select,.disc input[type=search]{padding:7px;border-radius:8px;border:1px solid #46556d;background:#0f141d;color:#e1e9f7;max-width:100%}
.disc .sum{margin:10px 0 6px;font-weight:850;font-size:.9rem}.disc .why{color:#8e9aad;font-size:.72rem;margin:2px 0 8px}
.disc .res{display:flex;flex-direction:column;gap:8px}.disc .dcard{display:grid;grid-template-columns:54px minmax(0,1fr);gap:9px;padding:8px;border:1px solid #344154;border-radius:12px;background:#151b26;cursor:pointer}
.disc .dcard img,.disc .dcard .nc{width:54px;height:72px;object-fit:contain;border-radius:6px;background:#1d2533}.disc .dcard .nc{display:flex;align-items:center;justify-content:center;font-size:.55rem;color:#7790b1;font-weight:900}
.disc .dcard b{display:block;font-size:.92rem;line-height:1.2}.disc .meta{font-size:.72rem;color:#a7b5ca;margin-top:3px}.disc .tags{font-size:.68rem;color:#8bdcca;margin-top:3px}
.disc .acts{display:flex;gap:8px;margin:8px 0}.disc .chip.del{padding:6px 8px;color:#ff9b9b}.disc .chip.preset{border-style:dashed}.disc .al{display:grid;grid-template-columns:minmax(0,1fr) auto auto;gap:6px;align-items:center;font-size:.78rem;padding:4px 0;border-bottom:1px solid #263142}.disc .al.hit{color:#f5c542;font-weight:850}.disc details summary{cursor:pointer;font-weight:850;font-size:.8rem}.discover-entry-btn .bell{margin-left:6px;padding:1px 7px;border-radius:999px;background:#04121f;color:#f5c542;font-size:.8rem}
.disc .acts button{flex:1;padding:10px;border-radius:10px;border:1px solid #46556d;background:#1b2230;color:#e1e9f7;font-weight:900;cursor:pointer}`;
  document.head.appendChild(st);
  const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
  const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
  const DEF={own:'not',genres:[],mechs:[],hMin:'',hMax:'',pMax:'',regionHas:[],noNA:false,eng:'any',lp:'any',pick:false,similar:'',sort:'shuffle'};
  let F={...DEF,...load(FKEY,{})};
  const T=()=>window.SHELFCHECK_DISCOVERY_TAGS||{ids:{},kinds:{}};
  const LP=()=>window.SHELFCHECK_LIMITED_PRINT||{ids:{},publishers:{}};
  const RB=window.SHELFCHECK_REGIONS?.bits||{US:1,NA:2,CA:4,EU:8,JP:16,ASIA:32,OTHER:64};
  let regionMap=null;const regions=id=>{if(!regionMap){regionMap=new Map(window.SHELFCHECK_REGIONS?.map||[])}return regionMap.get(id)||0};
  const hours=x=>{const n=Number(typeof hltbFor==='function'?hltbFor(x)?.a:null);return Number.isFinite(n)&&n>0?n:null};
  const price=x=>{try{const p=typeof priceFor==='function'?priceFor(x):null;const n=Number(p?.m);return Number.isFinite(n)&&n>0?n:null}catch{return null}};
  const owned=x=>{try{return effectiveStatus(x)==='OWNED'}catch{return false}};
  const rejected=x=>!!window.SHELFCHECK_REJECT?.isRejected?.(x.id);
  const inScope=x=>window.SHELFCHECK_SCOPE?window.SHELFCHECK_SCOPE.inScope(x):x.set==='INCLUDED';
  const tagsOf=x=>T().ids[x.id]?.[0]||[];
  const jac=(a,b)=>{if(!a.length||!b.length)return 0;const B=new Set(b);let i=0;for(const t of a)if(B.has(t))i++;return i/(a.length+b.length-i)};
  function similarBase(){const q=String(F.similar||'').trim().toLowerCase();if(!q)return null;return items.find(x=>x.set==='INCLUDED'&&x.title.toLowerCase()===q)||items.find(x=>x.set==='INCLUDED'&&x.title.toLowerCase().includes(q))||null}
  // Pure filter, exported for tests: every active filter must hold (AND); within genres/mechanics/regions any-of.
  function matches(x,f=F,base=similarBase()){
    if(x.set!=='INCLUDED'||!inScope(x)||rejected(x))return false;
    if(f.own==='not'&&owned(x))return false; if(f.own==='owned'&&!owned(x))return false;
    const tg=tagsOf(x);
    if(f.genres.length&&!f.genres.some(g=>tg.includes(g)))return false;
    if(f.mechs.length&&!f.mechs.every(m=>tg.includes(m)))return false;
    if(f.hMin!==''||f.hMax!==''){const h=hours(x);if(h==null)return false;if(f.hMin!==''&&h<Number(f.hMin))return false;if(f.hMax!==''&&h>Number(f.hMax))return false}
    if(f.pMax!==''){const p=price(x);if(p==null||p>Number(f.pMax))return false}
    const r=regions(x.id);
    if(f.regionHas.length&&!f.regionHas.some(k=>r&RB[k]))return false;
    if(f.noNA&&(r&(RB.US|RB.NA|RB.CA)))return false;
    const eng=T().ids[x.id]?.[2]||0;
    if(f.eng==='stated'&&eng<2)return false; if(f.eng==='likely'&&eng<1)return false;
    const lp=LP().ids[x.id];
    if(f.lp==='any-lp'&&!lp)return false;
    if(f.lp==='only-lp'&&!(lp&&(lp[0]&1)&&!(lp[0]&2)))return false;
    if(f.lp==='numbered'&&!(lp&&lp[2]===1))return false;
    if(f.lp==='none'&&lp)return false;
    if(f.pick){const v=T().ids[x.id]?.[1];if(!(v>=2))return false}
    if(base&&(x.id===base.id||jac(tagsOf(base),tg)<0.34))return false;
    return true;
  }
  // Saved searches: built-in presets plus the collector's own, stored apart from Josh Set state.
  const PRESETS=[
    {name:'Import hunting',preset:true,f:{own:'not',noNA:true,eng:'likely',sort:'cheapest'}},
    {name:'Short & cheap, not owned',preset:true,f:{own:'not',hMax:'8',pMax:'20',sort:'shortest'}},
    {name:'Limited print, no retail alternative',preset:true,f:{own:'not',lp:'only-lp',sort:'cheapest'}}];
  const savedSearches=()=>{const v=load(SAVED,[]);return Array.isArray(v)?v.filter(x=>x&&typeof x.name==='string'&&x.f&&typeof x.f==='object'):[]};
  const clean=f=>Object.fromEntries(Object.keys(DEF).filter(k=>JSON.stringify(f[k])!==JSON.stringify(DEF[k])).map(k=>[k,f[k]]));
  function saveSearch(name,f=F){name=String(name||'').trim().slice(0,60);if(!name||PRESETS.some(p=>p.name===name))return false;const list=savedSearches().filter(x=>x.name!==name);list.unshift({name,f:clean(f),savedAt:new Date().toISOString()});save(SAVED,list.slice(0,30));return true}
  function deleteSearch(name){save(SAVED,savedSearches().filter(x=>x.name!==name))}
  function applySearch(name){const s=[...PRESETS,...savedSearches()].find(x=>x.name===name);if(!s)return false;F={...DEF,...s.f};return true}
  // Wishlist price alerts: a target price per wishlisted identity (the app's own price record), stored apart from
  // Josh Set state. A hit is a wishlisted game whose current price is at or under its target.
  const alerts=()=>{const v=load(ALERTS,{});return v&&typeof v==='object'&&!Array.isArray(v)?v:{}};
  function setAlert(id,usd){const a=alerts();const n=Number(usd);if(usd===''||usd==null||!Number.isFinite(n)||n<=0)delete a[id];else a[id]=Math.round(n*100)/100;save(ALERTS,a);badge()}
  const wished=()=>{try{return window.SHELFCHECK_WISHLIST?.wishlistedItems?.()||[]}catch{return[]}};
  function alertHits(){const a=alerts();return wished().filter(x=>a[x.id]!=null&&price(x)!=null&&price(x)<=a[x.id])}
  function badge(){const b=document.getElementById('discoverBtn');if(!b)return;const n=alertHits().length;let s=b.querySelector('.bell');if(!n){s?.remove();return}if(!s){s=document.createElement('span');s.className='bell';b.appendChild(s)}s.textContent='🔔 '+n;s.title=n+' wishlisted game'+(n>1?'s are':' is')+' at or under your alert price'}
  function results(){
    const base=similarBase(),list=items.filter(x=>matches(x,F,base));
    const by={shortest:(a,b)=>(hours(a)??1e9)-(hours(b)??1e9),cheapest:(a,b)=>(price(a)??1e9)-(price(b)??1e9),verdict:(a,b)=>(T().ids[b.id]?.[1]??-1)-(T().ids[a.id]?.[1]??-1),title:(a,b)=>a.title.localeCompare(b.title)};
    if(base)list.sort((a,b)=>jac(tagsOf(base),tagsOf(b))-jac(tagsOf(base),tagsOf(a)));
    else if(by[F.sort])list.sort(by[F.sort]);
    else{const seen=new Set(load(SEEN,[]));list.sort(()=>Math.random()-.5);list.sort((a,b)=>seen.has(a.id)-seen.has(b.id))}
    return {list,base};
  }
  // Deal three from the current results, never repeating a game until every match has been dealt (persists across
  // sessions, separate from Shelf Roulette and from Josh Set state).
  function deal(list){
    let seen=new Set(load(SEEN,[]));let fresh=list.filter(x=>!seen.has(x.id));
    if(fresh.length<3){for(const x of list)seen.delete(x.id);fresh=list.slice()}
    const hand=fresh.sort(()=>Math.random()-.5).slice(0,3);for(const x of hand)seen.add(x.id);
    save(SEEN,[...seen].slice(-4000));return hand;
  }
  const chip=(group,val,label,on)=>`<button type="button" class="chip" data-g="${group}" data-v="${E(val)}" aria-pressed="${on}">${E(label)}</button>`;
  function card(x){
    const c=window.SHELFCHECK_COVER_POLICY?.displayCoverFor?window.SHELFCHECK_COVER_POLICY.displayCoverFor(x).url:window.SHELFCHECK_COVER_ART?.coverFor?.(x);
    const h=hours(x),p=price(x),r=regions(x.id),lp=LP().ids[x.id];
    const reg=Object.entries(RB).filter(([k,b])=>r&b).map(([k])=>k).join(' ');
    const lpTxt=lp?` · ${lp[1].split(',').map(k=>LP().publishers[k]||k).join(' / ')}${lp[2]===1?' (numbered)':''}`:'';
    return `<article class="dcard" data-id="${x.id}">${c?`<img src="${E(c)}" alt="" loading="lazy">`:'<div class="nc">PS4</div>'}<div><b>${E(x.title)}</b><div class="meta">${owned(x)?'OWNED · ':''}${h?h.toFixed(h<10?1:0)+'h main':'length ?'} · ${p?'$'+p.toFixed(0):'price ?'} · ${reg||'region ?'}${E(lpTxt)}</div><div class="tags">${E(tagsOf(x).slice(0,6).join(' · '))}</div></div></article>`;
  }
  function alertsSection(){
    const w=wished();if(!w.length)return'';const a=alerts(),hits=new Set(alertHits().map(x=>x.id));
    const rows=w.slice().sort((x,y)=>hits.has(y.id)-hits.has(x.id)||x.title.localeCompare(y.title)).map(x=>{const p=price(x);return`<div class="al${hits.has(x.id)?' hit':''}" data-id="${x.id}"><span>${hits.has(x.id)?'🔔 ':''}${E(x.title)}</span><span>${p?'$'+p.toFixed(2):'price ?'}</span><span>≤ $<input type="number" min="0" step="1" class="dAlert" data-id="${x.id}" value="${E(a[x.id]??'')}" placeholder="alert" aria-label="Alert price for ${E(x.title)}"></span></div>`}).join('');
    return`<details class="alerts"${hits.size?' open':''}><summary>WISHLIST PRICE ALERTS · ${hits.size} at or under target · ${Object.keys(a).length} set</summary><div class="why">Prices are the app's own price records. Alerts live on this device only and never change your wishlist.</div>${rows}</details>`;
  }
  function render(hand){
    save(FKEY,F);
    const kinds=T().kinds,genres=Object.keys(kinds).filter(k=>kinds[k]==='genre').sort(),mechs=Object.keys(kinds).filter(k=>kinds[k]==='mechanic').sort();
    const {list,base}=results();const shown=hand||list.slice(0,60);
    const host=$('#detail');
    host.innerHTML=`<div class="disc"><small class="k">PROTOTYPE · DISCOVER</small><h2>Discover games</h2>
<div class="why">Tags are derived from each game's dossier text (keyword rules), not researched genres. Regions show confirmed physical releases only: a missing region means unknown, not unreleased.</div>
<fieldset><legend>SAVED SEARCHES</legend><div class="chips">${PRESETS.map(p=>`<button type="button" class="chip preset" data-apply="${E(p.name)}">${E(p.name)}</button>`).join('')}${savedSearches().map(p=>`<span><button type="button" class="chip" data-apply="${E(p.name)}">${E(p.name)}</button><button type="button" class="chip del" data-del="${E(p.name)}" aria-label="Delete saved search ${E(p.name)}">×</button></span>`).join('')}</div>
<div class="row" style="margin-top:6px"><input type="search" id="dSaveName" maxlength="60" placeholder="name this search"><button type="button" class="chip" id="dSave">Save current filters</button></div></fieldset>
<fieldset><legend>COLLECTION</legend><div class="chips">${chip('own','not','Not owned',F.own==='not')}${chip('own','owned','Owned',F.own==='owned')}${chip('own','any','Any',F.own==='any')}${chip('pick','1','Curator picks',F.pick)}</div></fieldset>
<fieldset><legend>GENRE (any)</legend><div class="chips">${genres.map(g=>chip('genres',g,g,F.genres.includes(g))).join('')}</div></fieldset>
<fieldset><legend>MECHANICS (all)</legend><div class="chips">${mechs.map(g=>chip('mechs',g,g,F.mechs.includes(g))).join('')}</div></fieldset>
<fieldset><legend>LENGTH · PRICE</legend><div class="row">Main story <input type="number" min="0" id="dHMin" value="${E(F.hMin)}" placeholder="min">–<input type="number" min="0" id="dHMax" value="${E(F.hMax)}" placeholder="max"> h · under $<input type="number" min="0" id="dPMax" value="${E(F.pMax)}" placeholder="any"></div></fieldset>
<fieldset><legend>REGION · LANGUAGE</legend><div class="chips">${['US','NA','EU','JP','ASIA'].map(k=>chip('regionHas',k,k==='NA'?'N. America':k,F.regionHas.includes(k))).join('')}${chip('noNA','1','No verified N. American physical',F.noNA)}</div>
<div class="row" style="margin-top:6px">Import English <select id="dEng"><option value="any">any</option><option value="likely"${F.eng==='likely'?' selected':''}>stated or likely (PAL)</option><option value="stated"${F.eng==='stated'?' selected':''}>stated only</option></select></div></fieldset>
<fieldset><legend>LIMITED PRINT</legend><select id="dLP"><option value="any">any</option><option value="any-lp"${F.lp==='any-lp'?' selected':''}>has a limited-print edition</option><option value="only-lp"${F.lp==='only-lp'?' selected':''}>no verified standard retail alternative</option><option value="numbered"${F.lp==='numbered'?' selected':''}>numbered release</option><option value="none"${F.lp==='none'?' selected':''}>no limited-print edition on record</option></select></fieldset>
<fieldset><legend>SIMILAR TO</legend><input type="search" id="dSim" list="dSimList" value="${E(F.similar)}" placeholder="a game title"><datalist id="dSimList">${items.filter(x=>x.set==='INCLUDED').slice(0,4000).map(x=>`<option value="${E(x.title)}">`).join('')}</datalist>${base?`<div class="why">Ranked by shared tags with ${E(base.title)}: ${E(tagsOf(base).join(', ')||'no tags')}</div>`:''}</fieldset>
<div class="row">Sort <select id="dSort">${[['shuffle','shuffle (unseen first)'],['shortest','shortest'],['cheapest','cheapest'],['verdict','curator verdict'],['title','title']].map(([v,l])=>`<option value="${v}"${F.sort===v?' selected':''}>${l}</option>`).join('')}</select><button type="button" class="chip" id="dReset">Reset filters</button></div>
${alertsSection()}
<div class="sum">${list.length.toLocaleString()} games match${hand?' · dealt 3':''}</div>
<div class="acts"><button type="button" id="dDeal">🎲 Deal 3</button><button type="button" id="dAll">Show list</button></div>
<div class="res">${shown.map(card).join('')||'<div class="why">Nothing matches. Loosen a filter.</div>'}</div></div>`;
    host.querySelectorAll('.chip[data-g]').forEach(b=>b.onclick=()=>{const g=b.dataset.g,v=b.dataset.v;
      if(g==='own')F.own=v;else if(g==='pick')F.pick=!F.pick;else if(g==='noNA')F.noNA=!F.noNA;
      else{const a=new Set(F[g]);a.has(v)?a.delete(v):a.add(v);F[g]=[...a]}later()});
    const num=(id,k)=>{const el=host.querySelector(id);el.onchange=()=>{F[k]=el.value===''?'':String(Math.max(0,Number(el.value)));later()}};
    num('#dHMin','hMin');num('#dHMax','hMax');num('#dPMax','pMax');
    host.querySelector('#dEng').onchange=e=>{F.eng=e.target.value;later()};host.querySelector('#dLP').onchange=e=>{F.lp=e.target.value;later()};
    host.querySelector('#dSort').onchange=e=>{F.sort=e.target.value;later()};host.querySelector('#dSim').onchange=e=>{F.similar=e.target.value;later()};
    host.querySelector('#dReset').onclick=()=>{F={...DEF};later()};
    host.querySelectorAll('[data-apply]').forEach(b=>b.onclick=()=>{if(applySearch(b.dataset.apply))later()});
    host.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{deleteSearch(b.dataset.del);later()});
    host.querySelector('#dSave').onclick=()=>{if(saveSearch(host.querySelector('#dSaveName').value))later()};
    host.querySelectorAll('.dAlert').forEach(el=>{el.onchange=()=>{setAlert(Number(el.dataset.id),el.value);later()}});
    host.querySelector('#dDeal').onclick=()=>later(deal(results().list));host.querySelector('#dAll').onclick=()=>later();
    host.querySelectorAll(".dcard").forEach(c=>c.onclick=()=>{if(typeof detail==='function')detail(Number(c.dataset.id))});
  }
  // Re-render after the event finishes: replacing the panel inside a change/blur handler removes the element being blurred.
  const later=hand=>setTimeout(()=>render(hand),0);
  function open(){render();const d=document.getElementById('dlg');if(d&&!d.open)d.showModal();if(d)d.scrollTop=0}
  window.SHELFCHECK_DISCOVER={open,saveSearch,applySearch,deleteSearch,savedSearches,presets:()=>PRESETS.map(p=>({...p,f:{...p.f}})),setAlert,alerts,alertHits,get filters(){return{...F}},matches:(x,f)=>matches(x,{...DEF,...f},f?.similar?similarBase():null),count:f=>items.filter(x=>matches(x,{...DEF,...f},null)).length,defaults:DEF};
  function install(){
    const bar=document.querySelector('.shelf-actions');if(!bar||document.getElementById('discoverBtn'))return;
    const b=document.createElement('button');b.id='discoverBtn';b.type='button';b.className='discover-entry-btn';b.textContent='🧭 DISCOVER';b.onclick=open;bar.prepend(b);setTimeout(badge,1500);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();
})();
