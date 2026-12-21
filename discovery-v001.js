// ShelfCheck Discover (v251 screen): find games to play or hunt, not just count.
// Combines existing runtime data only: census + scope, ownership/rejections (read-only), HLTB, prices, regional
// availability (SHELFCHECK_REGIONS), derived dossier tags and curator verdicts (SHELFCHECK_DISCOVERY_TAGS), the
// limited-print registry (SHELFCHECK_LIMITED_PRINT) and the edition/region summary (SHELFCHECK_EDITION_INFO). It never
// writes ownership, wishlist or Josh Set state; its own filter choices and "already dealt" memory live under separate
// localStorage keys.
// v251: a dedicated full-screen view (own scroll, browser/phone Back returns to the homepage) replaces the modal
// prototype. Filters sit in compact collapsible categories, results stay on top as the existing ShelfCheck game cards,
// with a result count, an active-filter summary and Clear all. Defaults are unrestricted (all games, no curator-picks
// filter). Every v1 filter is kept with the same semantics; readable labels replace raw tags.
(()=>{
  const FKEY='shelfcheck.discover.filters.v2',SEEN='shelfcheck.discover.seen.v1',PAGE=40;
  const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const load=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}};
  const save=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}};
  const DEF={own:'any',genres:[],mechs:[],hMin:'',hMax:'',pMax:'',regionHas:[],noNA:false,regionUnknown:false,eng:'any',lp:'any',pick:false,similar:'',sort:'shuffle'};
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

  // Readable labels for the derived tags (the tag keys themselves stay as they are in the data).
  const LABEL={'action-rpg':'Action RPG','beat-em-up':"Beat 'em up",'hack-and-slash':'Hack and slash',jrpg:'JRPG',rpg:'RPG','open-world':'Open world',
    shmup:"Shoot 'em up",soulslike:'Soulslike','visual-novel':'Visual novel','walking-sim':'Narrative exploration',card:'Card game',party:'Party game',
    compilation:'Compilation','co-op':'Co-op','local-multiplayer':'Local multiplayer','pixel-art':'Pixel art','story-heavy':'Story-driven',
    'time-loop':'Time loop','turn-based':'Turn-based','vr-optional':'PS VR optional (playable without)',difficult:'Challenging',short:'Short',
    relaxing:'Relaxing',physics:'Physics-based',crafting:'Crafting'};
  const label=t=>LABEL[t]||t.replace(/-/g,' ').replace(/^./,c=>c.toUpperCase());
  const REGION={US:'United States',NA:'North America',EU:'Europe',JP:'Japan',ASIA:'Asia'};
  const OWN={any:'All games',not:'Not owned',owned:'Owned'};
  const ENG={any:'Any',likely:'Confirmed or likely (PAL)',stated:'Confirmed only'};
  const LPL={any:'Any','any-lp':'Has a limited-print edition','only-lp':'Limited print only (no verified standard retail)',numbered:'Numbered limited print',none:'No limited-print edition on record'};
  const SORT={shuffle:'Shuffle (unseen first)',shortest:'Shortest first',cheapest:'Cheapest first',verdict:'Curator verdict',title:'Title A–Z'};

  // Pure filter, exported for tests: every active filter must hold (AND); within genres/regions any-of, mechanics all-of.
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
    if(f.noNA&&(!r||(r&(RB.US|RB.NA|RB.CA))))return false;
    if(f.regionUnknown&&r)return false;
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

  const st=document.createElement('style');
  st.textContent=`.discover-entry-btn{display:block;width:100%;margin:10px 0;padding:14px;border:0;border-radius:14px;background:linear-gradient(135deg,#43e0b4,#3b82f6 60%,#8b5cf6);color:#04121f;font-weight:950;font-size:1rem;letter-spacing:.02em;cursor:pointer}
.disc-screen{position:fixed;inset:0;z-index:50;overflow-y:auto;overscroll-behavior:contain;background:radial-gradient(circle at 50% -15%,#15243c 0,#0d1016 34%) fixed,#0d1016;color:#f4f6fa}
.disc-screen[hidden]{display:none}
.dz-top{position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:10px;padding:10px 14px;padding-top:max(10px,env(safe-area-inset-top));background:#0d1016f2;backdrop-filter:blur(12px);border-bottom:1px solid #2b3340}
.dz-back{flex:0 0 auto;padding:9px 12px;border:1px solid #3a4558;border-radius:12px;background:#171c25;color:#e1e9f7;font-weight:900;font-size:.85rem;cursor:pointer}
.dz-top h2{margin:0;font-size:1.15rem;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.dz-count{flex:0 0 auto;padding:5px 10px;border-radius:999px;background:#1f3150;color:#cfe3ff;font-size:.78rem;font-weight:900;font-variant-numeric:tabular-nums}
.dz-wrap{max-width:720px;margin:0 auto;padding:12px 14px 80px}
.dz-cats{display:flex;gap:8px;overflow-x:auto;padding:2px 0 8px;scrollbar-width:none}.dz-cats::-webkit-scrollbar{display:none}
.dz-cat{flex:0 0 auto;display:flex;align-items:center;gap:6px;padding:8px 12px;border:1px solid #3a4558;border-radius:999px;background:#171c25;color:#dfe7f5;font-size:.82rem;font-weight:850;cursor:pointer;white-space:nowrap}
.dz-cat[aria-expanded="true"]{background:#28415d;border-color:#80b2ff;color:#fff}.dz-cat .n{min-width:18px;padding:1px 6px;border-radius:999px;background:#68a7ff;color:#04162e;font-size:.7rem;font-weight:950;text-align:center}
.dz-cat .caret{font-size:.7rem;opacity:.7}
.dz-panel{margin:2px 0 10px;padding:12px;border:1px solid #2f3a4b;border-radius:14px;background:#141a24}
.dz-panel[hidden]{display:none}.dz-panel h4{margin:10px 0 7px;font-size:.68rem;letter-spacing:.12em;color:#8dbaff;text-transform:uppercase}.dz-panel h4:first-child{margin-top:0}
.dz-panel .hint{margin:8px 0 0;color:#8e9aad;font-size:.74rem;line-height:1.4}
.disc .chips{display:flex;flex-wrap:wrap;gap:6px}.disc .chip{padding:7px 11px;border:1px solid #46556d;border-radius:999px;background:#171e2b;color:#dfe7f5;font-size:.8rem;font-weight:750;cursor:pointer}
.disc .chip[aria-pressed="true"]{background:#28415d;border-color:#80b2ff;color:#fff}
.disc .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:.84rem}
.disc input[type=number]{width:76px;padding:8px;border-radius:9px;border:1px solid #46556d;background:#0f141d;color:#e1e9f7;font:inherit}
.disc select,.disc input[type=search]{padding:8px;border-radius:9px;border:1px solid #46556d;background:#0f141d;color:#e1e9f7;max-width:100%;font:inherit;font-size:.84rem}
.disc input[type=search]{width:100%;box-sizing:border-box}
.dz-active{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:4px 0 10px}
.dz-active .on{display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:999px;border:1px solid #80b2ff55;background:#1c2d45;color:#e6efff;font-size:.78rem;font-weight:800;cursor:pointer}
.dz-active .on b{font-size:.9rem;line-height:1;color:#9fc3ff}.dz-active .none{color:#8e9aad;font-size:.8rem}
.dz-clear{padding:6px 10px;border:0;border-radius:999px;background:none;color:#ff9b9b;font-weight:900;font-size:.78rem;cursor:pointer;text-decoration:underline}
.dz-bar{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:6px 0 8px}
.disc .sum{margin:0;font-weight:900;font-size:1rem}
.disc .acts{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:6px 0 4px}.disc .acts button{padding:11px;border-radius:12px;border:1px solid #46556d;background:#1b2230;color:#e1e9f7;font-weight:900;cursor:pointer}
.disc .acts button[aria-pressed="true"]{background:#28415d;border-color:#80b2ff}
.disc .res .card{cursor:pointer}.disc .res .card .sub{display:flex;flex-direction:column;gap:4px;color:#aab6c8;font-size:.8rem;line-height:1.3}
.disc .res .card .ln{display:block}.disc .res .card .tg{color:#8bdcca}.disc .res .card .lp{color:#e9c98a}
.disc .res .card .fl{display:inline-block;margin:0 4px 0 0;padding:2px 7px;border-radius:6px;font-size:.7rem;font-weight:800;border:1px dashed #46556d;color:#c9d4e5}
.disc .res .card .fl{margin-bottom:3px}.disc .res .card .fl.nona{border-style:solid;border-color:#7a6a2a;color:#ffe08a}.disc .res .card .fl.eng{border-style:solid;border-color:#2d6344;color:#87efaa}
.disc .empty{padding:24px 8px;text-align:center;color:#8e9aad}
.disc .more{width:100%;margin:12px 0;padding:13px;border-radius:12px;border:1px solid #46556d;background:#1b2230;color:#e1e9f7;font-weight:900;cursor:pointer}
@media(min-width:900px){.dz-wrap{max-width:1100px}.dz-cats{flex-wrap:wrap;overflow:visible}.disc .res{display:grid;grid-template-columns:1fr 1fr;column-gap:14px}.disc .res .card{margin:7px 0}}`;
  document.head.appendChild(st);

  let screen=null,openCat=null,hand=null,shown=PAGE,lastList=[];
  const CATS=[['own','Collection'],['genre','Genre'],['play','Gameplay'],['len','Length & price'],['region','Region & language'],['lp','Limited print'],['sim','Similar to']];
  const chip=(group,val,text,on)=>`<button type="button" class="chip" data-g="${group}" data-v="${E(val)}" aria-pressed="${on}">${E(text)}</button>`;
  const catCount=k=>({own:(F.own!=='any'?1:0)+(F.pick?1:0),genre:F.genres.length,play:F.mechs.length,len:(F.hMin!==''||F.hMax!==''?1:0)+(F.pMax!==''?1:0),
    region:F.regionHas.length+(F.noNA?1:0)+(F.regionUnknown?1:0)+(F.eng!=='any'?1:0),lp:F.lp!=='any'?1:0,sim:F.similar?1:0}[k]);
  function panels(){
    const kinds=T().kinds,byLabel=(a,b)=>label(a).localeCompare(label(b));
    const genres=Object.keys(kinds).filter(k=>kinds[k]==='genre').sort(byLabel),mechs=Object.keys(kinds).filter(k=>kinds[k]==='mechanic').sort(byLabel);
    return {
      own:`<h4>Show</h4><div class="chips">${Object.entries(OWN).map(([v,l])=>chip('own',v,l,F.own===v)).join('')}</div><h4>Curator</h4><div class="chips">${chip('pick','1','Curator picks only',F.pick)}</div>`,
      genre:`<h4>Any of these genres</h4><div class="chips">${genres.map(g=>chip('genres',g,label(g),F.genres.includes(g))).join('')}</div><p class="hint">Genres come from each game's dossier text, not a researched genre database.</p>`,
      play:`<h4>All of these</h4><div class="chips">${mechs.map(g=>chip('mechs',g,label(g),F.mechs.includes(g))).join('')}</div>`,
      len:`<h4>Main story length (hours)</h4><div class="row"><input type="number" min="0" id="dHMin" value="${E(F.hMin)}" placeholder="min" aria-label="Minimum hours"> to <input type="number" min="0" id="dHMax" value="${E(F.hMax)}" placeholder="max" aria-label="Maximum hours"></div>
<h4>Price</h4><div class="row">Under $<input type="number" min="0" id="dPMax" value="${E(F.pMax)}" placeholder="any" aria-label="Maximum price"></div><p class="hint">Games without a known length or price are left out while these are set.</p>`,
      region:`<h4>Confirmed physical release in</h4><div class="chips">${Object.entries(REGION).map(([k,l])=>chip('regionHas',k,l,F.regionHas.includes(k))).join('')}</div>
<h4>Evidence</h4><div class="chips">${chip('noNA','1','No verified North American physical release',F.noNA)}${chip('regionUnknown','1','Regional information unknown',F.regionUnknown)}</div>
<h4>English on the import edition</h4><div class="chips">${Object.entries(ENG).map(([v,l])=>chip('eng',v,l,F.eng===v)).join('')}</div>
<p class="hint">Regions list confirmed physical PS4 releases only. A missing region means it is not verified yet, not that the game was never released there, and no filter here means “exclusive”.</p>`,
      lp:`<h4>Limited-print editions</h4><div class="chips">${Object.entries(LPL).map(([v,l])=>chip('lp',v,l,F.lp===v)).join('')}</div><p class="hint">“Limited print only” means no standard retail edition has been verified yet.</p>`,
      sim:`<h4>Games similar to</h4><input type="search" id="dSim" list="dSimList" value="${E(F.similar)}" placeholder="Type a game title"><datalist id="dSimList">${items.filter(x=>x.set==='INCLUDED').map(x=>`<option value="${E(x.title)}">`).join('')}</datalist><p class="hint" id="dSimWhy"></p>`
    };
  }
  function activeChips(base){
    const a=[];const add=(text,undo)=>a.push([text,undo]);
    if(F.own!=='any')add(OWN[F.own],()=>F.own='any');
    if(F.pick)add('Curator picks',()=>F.pick=false);
    for(const g of F.genres)add(label(g),()=>F.genres=F.genres.filter(x=>x!==g));
    for(const m of F.mechs)add(label(m),()=>F.mechs=F.mechs.filter(x=>x!==m));
    if(F.hMin!==''||F.hMax!=='')add(F.hMin!==''&&F.hMax!==''?`${F.hMin}–${F.hMax} h`:F.hMax!==''?`Up to ${F.hMax} h`:`At least ${F.hMin} h`,()=>{F.hMin='';F.hMax=''});
    if(F.pMax!=='')add(`Under $${F.pMax}`,()=>F.pMax='');
    for(const k of F.regionHas)add(`Physical in ${REGION[k]}`,()=>F.regionHas=F.regionHas.filter(x=>x!==k));
    if(F.noNA)add('No verified N. American release',()=>F.noNA=false);
    if(F.regionUnknown)add('Region unknown',()=>F.regionUnknown=false);
    if(F.eng!=='any')add(`English: ${ENG[F.eng].toLowerCase()}`,()=>F.eng='any');
    if(F.lp!=='any')add(LPL[F.lp],()=>F.lp='any');
    if(F.similar)add(`Similar to ${base?base.title:F.similar}`,()=>F.similar='');
    return a;
  }
  function card(x){
    const c=window.SHELFCHECK_COVER_POLICY?.displayCoverFor?window.SHELFCHECK_COVER_POLICY.displayCoverFor(x).url:window.SHELFCHECK_COVER_ART?.coverFor?.(x);
    const h=hours(x),p=price(x),o=owned(x),I=window.SHELFCHECK_EDITION_INFO?.info?.(x);
    const facts=[h?`~${h.toFixed(h<10?1:0)}h main story`:'Length unknown',p?`CIB $${p.toFixed(2)}`:'Price unknown'].join(' · ');
    const reg=I?.regions?.length?'Physical: '+I.regions.map(g=>g.name+(g.via?' (bundle/edition)':'')).join(', '):'Physical release regions: unknown';
    const flags=(I?.status||[]).filter(s=>s.k!=='englikely'||!(I?.regions||[]).some(g=>g.k==='US'||g.k==='NA')).map(s=>`<span class="fl ${s.k}">${E(s.text)}</span>`).join('');
    const L=I?.limited;const lp=L?`Limited print: ${L.publishers.join(' / ')}${L.numbered?' (numbered)':''} · ${L.retail?'standard retail edition also verified':L.onlyLimited?(L.otherRegions.length?`other physical releases confirmed in ${L.otherRegions.join(', ')}`:'no standard retail edition verified'):'retail status unknown'}`:'';
    const tg=tagsOf(x).slice(0,4).map(label).join(' · ');
    return `<article class="card dcard${o?' cover-owned':''}" data-id="${x.id}" tabindex="0" role="button" aria-label="${E(x.title)}"><div class="cover-shell">${c?`<img src="${E(c)}" alt="" loading="lazy">`:'<div class="cover-fallback">COVER<br>NEEDED</div>'}</div>
<div class="top"><b>${E(x.title)}</b><span class="badge ${o?'OWNED':'NEEDED'}">${o?'OWNED':'NEEDED'}</span></div>
<div class="sub"><span class="ln">${E(facts)}</span><span class="ln">${E(reg)}</span>${flags?`<span class="ln">${flags}</span>`:''}${lp?`<span class="ln lp">${E(lp)}</span>`:''}${tg?`<span class="ln tg">${E(tg)}</span>`:''}</div></article>`;
  }
  function build(){
    screen=document.createElement('section');screen.id='discoverScreen';screen.className='disc disc-screen';screen.hidden=true;
    screen.setAttribute('aria-label','Discover games');
    document.body.appendChild(screen);
    screen.addEventListener('click',onClick);screen.addEventListener('change',onChange);
    screen.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.classList?.contains('dcard')){e.preventDefault();openGame(e.target)}});
  }
  function drawShell(){
    const P=panels();
    screen.innerHTML=`<header class="dz-top"><button type="button" class="dz-back" id="dBack" aria-label="Back to the homepage">‹ Home</button><h2>Discover games</h2><span class="dz-count" id="dCount"></span></header>
<div class="dz-wrap"><nav class="dz-cats" aria-label="Filter categories">${CATS.map(([k,l])=>`<button type="button" class="dz-cat" data-cat="${k}" aria-expanded="${openCat===k}" aria-controls="dzp-${k}">${E(l)}<span class="n" data-n="${k}" hidden></span><span class="caret">${openCat===k?'▴':'▾'}</span></button>`).join('')}</nav>
${CATS.map(([k])=>`<div class="dz-panel" id="dzp-${k}" ${openCat===k?'':'hidden'}>${P[k]}</div>`).join('')}
<div class="dz-active" id="dActive"></div>
<div class="dz-bar"><div class="sum" id="dSum" aria-live="polite"></div><label class="row">Sort <select id="dSort">${Object.entries(SORT).map(([v,l])=>`<option value="${v}"${F.sort===v?' selected':''}>${l}</option>`).join('')}</select></label></div>
<div class="acts"><button type="button" id="dAll" aria-pressed="${!hand}">Show all</button><button type="button" id="dDeal" aria-pressed="${!!hand}">🎲 Deal 3</button></div>
<div class="res" id="dRes"></div></div>`;
  }
  function update(){
    save(FKEY,F);
    const {list,base}=results();lastList=list;
    for(const b of screen.querySelectorAll('.chip[data-g]')){const g=b.dataset.g,v=b.dataset.v;
      const on=g==='own'?F.own===v:g==='eng'?F.eng===v:g==='lp'?F.lp===v:g==='pick'?F.pick:g==='noNA'?F.noNA:g==='regionUnknown'?F.regionUnknown:F[g].includes(v);
      b.setAttribute('aria-pressed',String(on))}
    for(const s of screen.querySelectorAll('[data-n]')){const n=catCount(s.dataset.n);s.hidden=!n;s.textContent=n||''}
    const set=(id,v)=>{const el=screen.querySelector(id);if(el&&document.activeElement!==el)el.value=v};
    set('#dHMin',F.hMin);set('#dHMax',F.hMax);set('#dPMax',F.pMax);set('#dSim',F.similar);set('#dSort',F.sort);
    const why=screen.querySelector('#dSimWhy');if(why)why.textContent=base?`Ranked by shared tags with ${base.title}: ${tagsOf(base).map(label).join(', ')||'no tags'}`:F.similar?'No matching game title.':'';
    const act=activeChips(base);
    screen.querySelector('#dActive').innerHTML=act.length?act.map(([t],i)=>`<button type="button" class="on" data-undo="${i}" aria-label="Remove filter ${E(t)}">${E(t)} <b aria-hidden="true">×</b></button>`).join('')+`<button type="button" class="dz-clear" id="dReset">Clear all</button>`:'<span class="none">No filters: showing every game in your collection scope.</span>';
    screen._undo=act.map(a=>a[1]);
    const n=list.length.toLocaleString();
    screen.querySelector('#dCount').textContent=n;
    screen.querySelector('#dSum').textContent=`${n} game${list.length===1?'':'s'} match${list.length===1?'es':''}${hand?' · dealt 3':''}`;
    screen.querySelector('#dAll').setAttribute('aria-pressed',String(!hand));screen.querySelector('#dDeal').setAttribute('aria-pressed',String(!!hand));
    const show=hand||list.slice(0,shown);
    screen.querySelector('#dRes').innerHTML=show.length?show.map(card).join('')+(!hand&&list.length>shown?`<button type="button" class="more" id="dMore">Show ${Math.min(PAGE,list.length-shown)} more · ${shown} of ${n}</button>`:''):'<div class="empty">Nothing matches. Remove a filter above or use Clear all.</div>';
  }
  const changed=()=>{hand=null;shown=PAGE;setTimeout(update,0)};
  function openGame(el){if(typeof detail==='function')detail(Number(el.dataset.id))}
  function onClick(e){
    const t=e.target.closest('button,.dcard');if(!t||!screen.contains(t))return;
    if(t.id==='dBack')return close();
    if(t.classList.contains('dz-cat')){const k=t.dataset.cat;openCat=openCat===k?null:k;
      for(const b of screen.querySelectorAll('.dz-cat')){const on=b.dataset.cat===openCat;b.setAttribute('aria-expanded',String(on));b.querySelector('.caret').textContent=on?'▴':'▾'}
      for(const p of screen.querySelectorAll('.dz-panel'))p.hidden=p.id!=='dzp-'+openCat;return}
    if(t.dataset.g){const g=t.dataset.g,v=t.dataset.v;
      if(g==='own')F.own=v;else if(g==='eng')F.eng=v;else if(g==='lp')F.lp=v;else if(g==='pick')F.pick=!F.pick;else if(g==='noNA')F.noNA=!F.noNA;else if(g==='regionUnknown')F.regionUnknown=!F.regionUnknown;
      else{const a=new Set(F[g]);a.has(v)?a.delete(v):a.add(v);F[g]=[...a]}return changed()}
    if(t.dataset.undo!=null){screen._undo[Number(t.dataset.undo)]?.();return changed()}
    if(t.id==='dReset'){F={...DEF,sort:F.sort};return changed()}
    if(t.id==='dDeal'){hand=deal(results().list);return setTimeout(update,0)}
    if(t.id==='dAll'){hand=null;return setTimeout(update,0)}
    if(t.id==='dMore'){shown+=PAGE;return update()}
    if(t.classList.contains('dcard'))openGame(t);
  }
  function onChange(e){
    const el=e.target,num=k=>{F[k]=el.value===''?'':String(Math.max(0,Number(el.value)));changed()};
    if(el.id==='dHMin')num('hMin');else if(el.id==='dHMax')num('hMax');else if(el.id==='dPMax')num('pMax');
    else if(el.id==='dSort'){F.sort=el.value;changed()}else if(el.id==='dSim'){F.similar=el.value;changed()}
  }
  // Browser / phone Back closes Discover and returns to the homepage exactly where it was. If a game's detail dialog
  // is open on top, Back closes that dialog first and Discover stays.
  let pushed=false;
  function show(){
    if(!screen)build();
    hand=null;shown=PAGE;drawShell();update();
    screen.hidden=false;screen.scrollTop=0;document.documentElement.style.overflow='hidden';
    if(location.hash!=='#discover'){history.pushState({shelfcheck:'discover'},'','#discover');pushed=true}
    screen.querySelector('#dBack')?.focus({preventScroll:true});
  }
  function hide(){if(!screen||screen.hidden)return;screen.hidden=true;document.documentElement.style.overflow='';document.getElementById('discoverBtn')?.focus({preventScroll:true})}
  function close(){if(pushed&&location.hash==='#discover'){pushed=false;history.back()}else{hide();if(location.hash==='#discover')history.replaceState(history.state,'',location.pathname+location.search)}}
  addEventListener('popstate',()=>{
    if(!screen||screen.hidden)return;
    const d=document.getElementById('dlg');
    if(d?.open){d.close();history.pushState({shelfcheck:'discover'},'','#discover');pushed=true;return}
    if(location.hash!=='#discover'){pushed=false;hide()}
  });
  addEventListener('keydown',e=>{if(e.key==='Escape'&&screen&&!screen.hidden&&!document.getElementById('dlg')?.open)close()});
  function open(){const d=document.getElementById('dlg');if(d?.open)d.close();show()}
  window.SHELFCHECK_DISCOVER={open,close,isOpen:()=>!!screen&&!screen.hidden,matches:(x,f)=>matches(x,{...DEF,...f},f?.similar?similarBase():null),count:f=>items.filter(x=>matches(x,{...DEF,...f},null)).length,defaults:DEF,label};
  function install(){
    const bar=document.querySelector('.shelf-actions');if(!bar||document.getElementById('discoverBtn'))return;
    const b=document.createElement('button');b.id='discoverBtn';b.type='button';b.className='discover-entry-btn';b.textContent='🧭 DISCOVER';b.onclick=open;bar.prepend(b);
    if(location.hash==='#discover')history.replaceState(history.state,'',location.pathname+location.search);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();
})();
