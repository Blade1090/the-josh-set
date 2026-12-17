// ShelfCheck shared collection scope v1 (World / North America).
//
// One predicate for "does this identity count toward MY collection goal": completion, filters,
// statistics, remaining count/value and roulette all ask SHELFCHECK_SCOPE.inScope(x).
//
//   world (default): every identity in the curation profile, i.e. x.set==='INCLUDED'. This is
//                    exactly the pre-scope behaviour: every number is unchanged.
//   na:              profile identities with North American release evidence: a US-verified
//                    edition OR a North American (NTSC-U/C) listing in regional-scope-data-v001.js.
//                    This is NOT a verified-US goal and is never labelled as one; usVerified is
//                    reported separately. A strict US-only mode is deliberately not offered until
//                    the owner decides between a strict US goal and North America coverage.
//
// Rules:
//   - Scope is a VIEW over the finalized census. It never changes x.set, DATA.n (which stays the
//     profile size that census-integrity.js checks), ownership, prices or curation.
//   - Curation and regional availability stay independent: regional data never includes or
//     excludes a game from the Josh Set; the Josh Set never edits regional data.
//   - An identity with unknown North American availability is OUTSIDE the North America scope and
//     is shown as "North American release unverified", never as import-only or not released.
//   - Ownership always wins: an owned identity is never reported OUTSIDE (owning any regional copy
//     satisfies the identity). Owned identities outside the scope still do not count toward
//     its denominator.
//   - The mode is a per-device view preference (localStorage), not part of the BACKUP state.
(()=>{
  const KEY='shelfcheck.collectionScope.v1';
  const R=window.SHELFCHECK_REGIONS&&window.SHELFCHECK_REGIONS.bits&&Array.isArray(window.SHELFCHECK_REGIONS.map)?window.SHELFCHECK_REGIONS:null;
  const BITS=R?R.bits:{};
  const MAP=new Map(R?R.map:[]);
  const NA_MASK=(BITS.US||0)|(BITS.NA||0);
  const MODES={world:{label:'WORLD',title:'Every Josh Set game, any region'},na:{label:'NORTH AMERICA',title:'Josh Set games with North American release evidence (US-verified editions plus North American listings). Not a verified-US count.'}};
  const listeners=new Set();

  function stored(){try{return localStorage.getItem(KEY)}catch{return null}}
  function valid(m){return m==='world'||(m==='na'&&!!R)}
  const initial=stored()==='us'?'na':stored(); // pre-release 'us' value from the earlier prototype
  let mode=valid(initial)?initial:'world';

  const bitsOf=id=>MAP.get(+id)||0;
  const regionsOf=id=>{const b=bitsOf(id);return Object.keys(BITS).filter(k=>b&BITS[k])};
  const northAmerican=id=>(bitsOf(id)&NA_MASK)!==0;
  const usVerified=id=>(bitsOf(id)&(BITS.US||0))!==0;
  const inProfile=x=>!!x&&x.set==='INCLUDED';
  const inScope=x=>inProfile(x)&&(mode==='world'||northAmerican(x.id));
  const outside=x=>inProfile(x)&&!inScope(x);
  const allItems=list=>list||(typeof items!=='undefined'?items:[]);
  const pool=list=>allItems(list).filter(inScope);

  function priceOf(x){
    try{const p=typeof priceFor==='function'?priceFor(x):null;const n=Number(p?.m??p?.x??x.max);return Number.isFinite(n)&&n>0?n:null}catch{return null}
  }
  // Satisfied identities in scope: owned identities plus every identity on an owned physical product.
  function satisfiedIds(list){
    const ids=new Set();
    const get=id=>typeof byId!=='undefined'?byId.get(+id):null;
    for(const id of (typeof ownedSet!=='undefined'?ownedSet:[])||[]){const x=get(id);if(inScope(x))ids.add(+id)}
    if(typeof productMap!=='undefined'&&typeof productSet!=='undefined')for(const p of productMap?.values?.()||[]){
      if(!p?.key||!productSet?.has?.(p.key))continue;
      for(const id of p.ids||[]){const x=get(id);if(inScope(x))ids.add(+id)}
    }
    return ids;
  }
  function summary(list){
    const all=allItems(list),inScopeItems=all.filter(inScope),satisfied=satisfiedIds(all);
    const profile=all.filter(inProfile).length;
    const missing=inScopeItems.filter(x=>!satisfied.has(x.id));
    let value=0,priced=0;for(const x of missing){const v=priceOf(x);if(v!=null){value+=v;priced++}}
    const unverified=all.filter(x=>outside(x));
    return {mode,profile,denominator:inScopeItems.length,usVerified:inScopeItems.filter(x=>usVerified(x.id)).length,satisfied:satisfied.size,
      percent:inScopeItems.length?satisfied.size/inScopeItems.length*100:0,
      remaining:missing.length,remainingValue:Math.round(value*100)/100,remainingPriced:priced,
      outside:unverified.length,outsideOwned:unverified.filter(x=>satisfiedRaw(x)).length};
  }
  function satisfiedRaw(x){
    if(typeof ownedSet!=='undefined'&&ownedSet.has(x.id))return true;
    if(typeof productMap!=='undefined'&&typeof productSet!=='undefined')for(const p of productMap?.values?.()||[])if(productSet?.has?.(p.key)&&(p.ids||[]).includes(x.id))return true;
    return false;
  }

  function set(next){
    if(!valid(next)||next===mode)return mode;
    mode=next;
    try{localStorage.setItem(KEY,mode)}catch{}
    for(const fn of listeners){try{fn(mode)}catch(err){console.warn('Scope listener failed',err)}}
    try{document.dispatchEvent(new CustomEvent('shelfcheck:scope',{detail:{mode}}))}catch{}
    if(typeof progress==='function')progress();
    if(typeof render==='function')render();
    paintToggle();
    return mode;
  }
  const onChange=fn=>{listeners.add(fn);return()=>listeners.delete(fn)};

  window.SHELFCHECK_SCOPE={
    get mode(){return mode},modes:MODES,available:!!R,dataVersion:R?.v||null,
    inProfile,inScope,outside,northAmerican,usVerified,regionsOf,pool,summary,
    denominator:list=>pool(list).length,set,onChange,
  };

  // status(): an included, unowned identity outside the scope reads OUTSIDE instead of NEEDED, so
  // NEEDED tabs, wishlist, random picks and collection "missing" lists follow the scope. app.js
  // declares status() once and nothing later redeclares it, so it is wrapped at load.
  if(typeof status==='function'){
    const baseStatus=status;
    status=function(x){const s=baseStatus(x);return s==='NEEDED'&&outside(x)?'OUTSIDE':s};
  }
  // advice() is redeclared by later price scripts, so wrap it once every script has run.
  function wrapAdvice(){
    if(typeof advice!=='function'||advice.__scoped)return;
    const baseAdvice=advice;
    const wrapped=function(x,p){
      if(outside(x)&&!satisfiedRaw(x))return['OUTSIDE','Not counted in your North America scope: no North American physical release on record yet (unverified, not import-only).'];
      return baseAdvice(x,p);
    };
    wrapped.__scoped=true;advice=wrapped;
  }

  const css='.scope-toggle{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:8px 0 4px;font-size:.72rem;font-weight:850;letter-spacing:.08em;color:#9fb0cc}.scope-toggle button{padding:6px 12px;border-radius:999px;border:1px solid #33415c;background:#151b28;color:#c9d5ea;font-weight:850;letter-spacing:.08em;font-size:.72rem}.scope-toggle button[aria-pressed="true"]{background:#2d5bd7;border-color:#2d5bd7;color:#fff}.scope-toggle small{font-weight:700;letter-spacing:0;color:#8091ad}.badge.OUTSIDE{background:#2b2f3a;color:#aab4c8}';
  function paintToggle(){
    const host=document.getElementById?.('scopeToggle');if(!host)return;
    const s=summary();
    host.innerHTML='<span>SCOPE</span>'+Object.entries(MODES).map(([k,m])=>`<button type="button" data-scope="${k}" aria-pressed="${k===mode}" title="${m.title}">${m.label}</button>`).join('')+
      (mode==='na'?`<small>${s.denominator.toLocaleString()} with North American release evidence (${s.usVerified.toLocaleString()} US-verified) · ${s.outside.toLocaleString()} unverified not counted</small>`:'');
    host.querySelectorAll('button').forEach(b=>b.onclick=()=>set(b.dataset.scope));
  }
  function install(){
    wrapAdvice();
    if(!R||document.getElementById('scopeToggle'))return;
    const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
    const nav=document.querySelector('main nav');if(!nav)return;
    const host=document.createElement('div');host.id='scopeToggle';host.className='scope-toggle';host.setAttribute('role','group');host.setAttribute('aria-label','Collection scope');
    nav.parentNode.insertBefore(host,nav);
    paintToggle();
    document.addEventListener('shelfcheck:progress',paintToggle);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();
})();
