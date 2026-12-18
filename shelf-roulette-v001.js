// ShelfCheck Shelf Roulette v4 -- deal three owned, unplayed games.
// Played/beaten state is lightweight local ShelfCheck state and survives backup/restore.
(()=>{
  const style=document.createElement('style');
  style.textContent=`.roulette-entry-btn{display:block;width:100%;margin:10px 0;padding:14px;border:0;border-radius:14px;background:linear-gradient(135deg,#ffb648,#ff5f6d 55%,#8b5cf6);color:#1a0f00;font-weight:950;font-size:1rem;letter-spacing:.02em;box-shadow:0 8px 24px #ff5f6d33;cursor:pointer}.roulette{padding-top:2px}.roulette-head{margin-bottom:10px}.roulette-head small{display:block;color:var(--blue);font-size:.62rem;font-weight:900;letter-spacing:.16em}.roulette-head h2{margin:3px 0 0;font-size:1.4rem}.roulette-toggle{display:flex;align-items:center;gap:8px;margin:2px 0 8px;font-weight:850;font-size:.85rem}.roulette-toggle input{width:18px;height:18px}.roulette-toggle small{color:#8e9aad;font-weight:600}.roulette-hand{display:flex;flex-direction:column;gap:12px}.roulette-card{display:grid;grid-template-columns:76px minmax(0,1fr);gap:10px 12px;align-items:start;background:linear-gradient(145deg,#1b2230,#141a24);border:1px solid #344154;border-radius:16px;padding:11px;box-shadow:0 10px 26px #0006;cursor:pointer;opacity:0;animation:rouletteDeal .38s ease-out forwards;transition:transform .12s ease,box-shadow .12s ease,border-color .12s ease}.roulette-cover{grid-column:1;grid-row:1;flex:0 0 auto;width:76px;height:102px;border-radius:9px;overflow:hidden;background:linear-gradient(160deg,#283343,#151b25);border:1px solid #344154;display:flex;align-items:center;justify-content:center}.roulette-cover img{width:100%;height:100%;object-fit:contain}.roulette-cover .cover-fallback{font-size:.6rem;font-weight:950;letter-spacing:.08em;color:#7790b1;text-align:center;padding:5px;line-height:1.3}.roulette-info{grid-column:2;grid-row:1;min-width:0}.roulette-info b{display:block;font-size:1.02rem;line-height:1.22;overflow-wrap:break-word}.roulette-time{display:inline-block;margin-top:5px;color:#8dbaff;font-weight:900;font-size:.68rem;letter-spacing:.05em}.roulette-hook{margin:6px 0 0;font-size:.8rem;line-height:1.35;color:#c3ccd9;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.roulette-hook.muted{color:#6f7c90;font-style:italic}.roulette-actions{grid-column:1/-1;grid-row:2;display:flex;gap:7px;margin-top:0}.roulette-played,.roulette-beaten{flex:1;min-width:0;padding:9px 6px;border:1px solid #46556d;border-radius:9px;background:#111824;color:#d7e3f5;font-size:.78rem;font-weight:900;white-space:nowrap;cursor:pointer}.roulette-beaten{border-color:#7b5cff}.roulette-deal{width:100%;margin:14px 0 6px;padding:14px;border:0;border-radius:12px;background:linear-gradient(135deg,#7b5cff,#4e8cff);color:white;font-weight:950;box-shadow:0 5px 18px #315cff33;cursor:pointer}.roulette-pick-btn{display:block;width:100%;margin:14px 0 0;padding:15px;border:0;border-radius:12px;background:linear-gradient(135deg,#ffb648,#ff5f6d 55%,#8b5cf6);color:#1a0f00;font-weight:950;font-size:1rem;letter-spacing:.02em;box-shadow:0 8px 24px #ff5f6d33;cursor:pointer}.roulette-pick-btn[disabled]{opacity:.7;cursor:default}.roulette-role{display:block;color:#8dbaff;font-size:.62rem;font-weight:900;letter-spacing:.08em;margin-bottom:2px}.roulette-winner-badge{display:block;margin:0 0 6px;padding:6px 10px;border-radius:8px;background:linear-gradient(135deg,#ffd76b,#ffb648);color:#2a1600;font-weight:950;font-size:.72rem;letter-spacing:.04em;text-align:center}.roulette-winner-badge[hidden]{display:none}.roulette-card-cycling{transform:scale(1.02);border-color:#ffb648;box-shadow:0 0 0 3px #ffb64866}.roulette-card-winner{border-color:#ffb648;box-shadow:0 10px 30px #ffb64840}.roulette-pool-note{text-align:center;font-size:.75rem}@keyframes rouletteDeal{from{opacity:0;transform:translateY(14px) scale(.97)}to{opacity:1;transform:none}}@media(min-width:700px){.roulette-hand{flex-direction:row}.roulette-card{display:flex;flex-direction:column;flex:1;min-width:0;padding:13px}.roulette-cover{width:100%;height:190px}.roulette-actions{width:100%;margin-top:10px}.roulette-hook{display:block;overflow:visible}.roulette-played,.roulette-beaten{font-size:.82rem}}@media(prefers-reduced-motion:reduce){.roulette-card{animation:none;opacity:1;transition:none}}`;
  style.textContent+='.roulette-mode-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:12px 0 16px}.roulette-mode{min-width:0;padding:10px;background:#171e2b;border:1px solid #344154;border-radius:12px;text-align:left;color:#e1e9f7;cursor:pointer;display:flex;flex-direction:column;gap:4px}.roulette-mode span{font-size:1.15rem}.roulette-mode b{font-size:.86rem;line-height:1.2}.roulette-mode small{font-size:.69rem;color:#a7b5ca;line-height:1.25;font-weight:500}.roulette-mode[aria-pressed="true"]{background:#28415d;border-color:#80b2ff;box-shadow:inset 0 0 0 1px #80b2ff}.roulette-mode:focus-visible{outline:2px solid #a7ceff;outline-offset:2px}.roulette-evidence{display:block;color:#8bdcca;font-size:.72rem;font-weight:800;margin-top:4px}';
  document.head.appendChild(style);

  // Every game dealt this Roulette session (any hand, whether later rejected via NOPE or just
  // replaced by DEAL AGAIN) goes in here and is never redealt until the eligible pool is actually
  // exhausted, at which point the bag resets and starts over -- same shuffle-bag/no-repeat
  // philosophy fun-features-v103.js's Random Game already uses, just tracked across whole hands
  // instead of single picks. Reset only on open/reopen (openShelfRoulette); toggling a filter or
  // marking a game played/beaten does not clear it.
  let sessionSeenIds=new Set();
  const modeBags=new Map();
  const MODES=[
    {id:'classic',icon:'🎲',name:'Classic',rule:'Existing random selection'},
    {id:'dumpster',icon:'🗑️',name:'Dumpster Dive',rule:'Critic score below 60',stats:true},
    {id:'critical',icon:'🏆',name:'Critical Darlings',rule:'Critic score 90+',stats:true},
    {id:'gems',icon:'💎',name:'Hidden Gems',rule:'80+ rating, value under $20',stats:true},
    {id:'quick',icon:'⚡',name:'Quick Hit',rule:'5h or less · main story'},
    {id:'commitment',icon:'⛰️',name:'The Commitment',rule:'Over 40h · main story'},
    {id:'expensive',icon:'💰',name:'Expensive Taste',rule:'Value $50+',stats:true},
    {id:'dust',icon:'🕸️',name:'Shelf Dust',rule:'Oldest 10% of dated games',stats:true},
    {id:'cheap',icon:'🪙',name:'Cheap Thrills',rule:'Value under $10',stats:true},
    {id:'blind',icon:'❓',name:'Blind Date',rule:'Unplayed, no known critic score',stats:true}
  ];
  let mode='classic',currentMeta={ready:false,records:new Map()};
  const knownHours=x=>{const n=Number(typeof hltbFor==='function'?hltbFor(x)?.a:null);return Number.isFinite(n)&&n>0?n:null};
  function filterMode(id,pool,allOwned,records,hours,isUnplayed,ready){
    const rating=x=>records.get(x.id)?.rating,value=x=>records.get(x.id)?.value;
    const rated=x=>Number.isFinite(rating(x))&&rating(x)>=0&&rating(x)<=100;
    const priced=x=>Number.isFinite(value(x))&&value(x)>0;
    if(MODES.find(m=>m.id===id)?.stats&&!ready)return[];
    switch(id){
      case 'dumpster':return pool.filter(x=>rated(x)&&rating(x)<60);
      case 'critical':return pool.filter(x=>rated(x)&&rating(x)>=90);
      case 'gems':return pool.filter(x=>rated(x)&&rating(x)>=80&&priced(x)&&value(x)<20);
      case 'quick':return pool.filter(x=>{const h=hours(x);return Number.isFinite(h)&&h>0&&h<=5});
      case 'commitment':return pool.filter(x=>{const h=hours(x);return Number.isFinite(h)&&h>40});
      case 'expensive':return pool.filter(x=>priced(x)&&value(x)>=50);
      case 'cheap':return pool.filter(x=>priced(x)&&value(x)<10);
      case 'blind':return pool.filter(x=>!rated(x)&&isUnplayed(x));
      case 'dust':{
        const ds=allOwned.map(x=>records.get(x.id)?.date).filter(d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)).sort();
        const cutoff=ds[Math.ceil(ds.length/10)-1];return cutoff?pool.filter(x=>{const d=records.get(x.id)?.date;return typeof d==='string'&&d<=cutoff}):[];
      }
      default:return pool;
    }
  }
  function selectMode(id){
    if(!MODES.some(m=>m.id===id)||id===mode)return;
    modeBags.set(mode,sessionSeenIds);
    mode=id;sessionSeenIds=modeBags.get(mode)||new Set();
    renderHand();scrollRouletteTop();
  }
  let shortNight=false;
  let includePlayed=false;
  let includeBeaten=false;
  let currentHand=[];
  let winnerId=null;
  let picking=false;
  let pickTimer=null;

  function idsFor(key){return new Set(Array.isArray(stateCache?.[key])?stateCache[key]:[])}
  function playedIds(){return idsFor('played')}
  function beatenIds(){return idsFor('beaten')}
  function isPlayed(x){return playedIds().has(x.id)}
  function isBeaten(x){return beatenIds().has(x.id)}
  function setStatus(id,status){
    const played=playedIds(),beaten=beatenIds();
    played.delete(id);beaten.delete(id);
    if(status==='PLAYED')played.add(id);
    if(status==='BEATEN')beaten.add(id);
    saveState({...stateCache,played:[...played],beaten:[...beaten]});
  }
  function eligiblePool(){
    const played=playedIds(),beaten=beatenIds();
    const allOwned=items.filter(x=>(window.SHELFCHECK_SCOPE?window.SHELFCHECK_SCOPE.inScope(x):x.set==='INCLUDED')&&effectiveStatus(x)==='OWNED');
    const pool=allOwned.filter(x=>(includePlayed||!played.has(x.id))&&(includeBeaten||!beaten.has(x.id))&&(mode!=='classic'||!shortNight||isShortNight(x)));
    if(mode==='classic')return pool;
    currentMeta=window.SHELFCHECK_STATS?.rouletteRecords?.()||{ready:false,records:new Map()};
    return filterMode(mode,pool,allOwned,currentMeta.records,knownHours,x=>!played.has(x.id)&&!beaten.has(x.id),currentMeta.ready);
  }
  function isShortNight(x){const h=typeof hltbFor==='function'?hltbFor(x):null;const main=Number(h?.a);return Number.isFinite(main)&&main>0&&main<=8}
  // Roles are derived purely from existing runtime HLTB data -- no new metadata. QUICK HIT/DEEP
  // DIVE reuse already-established thresholds (isShortNight's own <=8h "short night" cutoff, and
  // the 15h boundary the OWNED length-band filter in fun-features-v103.js already uses to
  // separate "15-30H"/"30H+" from shorter bands). Anything without a strong known-time signal --
  // or simply in the middle -- gets WILDCARD rather than a manufactured distinction.
  function roleFor(x){
    if(isShortNight(x))return{icon:'⚡',label:'QUICK HIT'};
    const h=typeof hltbFor==='function'?hltbFor(x):null,main=Number(h?.a);
    if(Number.isFinite(main)&&main>15)return{icon:'🏔️',label:'DEEP DIVE'};
    return{icon:'🎲',label:'WILDCARD'};
  }
  function prefersReducedMotion(){return typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches}
  function shuffle(arr){for(let i=arr.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]]}return arr}
  function dealHand(){const pool=eligiblePool();let candidates=pool.filter(x=>!sessionSeenIds.has(x.id));if((mode==='classic'&&candidates.length<Math.min(3,pool.length))||(!candidates.length&&pool.length)){sessionSeenIds=new Set();candidates=pool}const recent=recentDealt(),fresh=candidates.filter(x=>!recent.has(x.id));const from=fresh.length>=Math.min(3,candidates.length)?fresh:candidates;const hand=shuffle(from.slice()).slice(0,Math.min(3,from.length));hand.forEach(x=>sessionSeenIds.add(x.id));rememberDealt(hand);return{hand,poolSize:pool.length}}
  // Across sessions (the session bag above still resets on open): games dealt in the last 7 days are dealt only when
  // too few others remain. Kept under its own localStorage key, never in Josh Set state.
  const RECENT_KEY='shelfcheck.roulette.recent.v1',RECENT_MS=7*864e5;
  function recentDealt(){try{const m=JSON.parse(localStorage.getItem(RECENT_KEY)||'{}'),now=Date.now();return new Set(Object.entries(m).filter(([,t])=>now-t<RECENT_MS).map(([id])=>Number(id)))}catch{return new Set()}}
  function rememberDealt(hand){try{const m=JSON.parse(localStorage.getItem(RECENT_KEY)||'{}'),now=Date.now();for(const [id,t] of Object.entries(m))if(now-t>=RECENT_MS)delete m[id];for(const x of hand)m[x.id]=now;localStorage.setItem(RECENT_KEY,JSON.stringify(m))}catch{}}
  function timeLabel(x){const h=typeof hltbFor==='function'?hltbFor(x):null;if(!h)return'TIME UNKNOWN';const t=fmtHours(h.a)||fmtHours(h.e)||fmtHours(h.c);return t?`~${t} main`:'TIME UNKNOWN'}
  function hookText(x){const d=typeof dossierFor==='function'?dossierFor(x):null;if(!d||(typeof summaryLooksWrong==='function'&&summaryLooksWrong(d,x)))return'';const s=typeof usefulText==='function'?usefulText(d.s):'';if(!s)return'';return s.length>140?s.slice(0,137).trimEnd()+'…':s}
  function modeLabel(x){const m=MODES.find(m=>m.id===mode);return mode==='classic'?roleFor(x):{icon:m.icon,label:m.name.toUpperCase()}}
  function evidence(x){
    const v=currentMeta.records.get(x.id)||{},parts=[];
    if(['dumpster','critical','gems','blind'].includes(mode))parts.push(Number.isFinite(v.rating)?'Metacritic '+v.rating+'/100':'No matched critic score');
    if(['expensive','cheap','gems'].includes(mode)&&Number.isFinite(v.value))parts.push('GameEye estimate $'+v.value.toFixed(2));
    if(mode==='dust'&&v.date)parts.push('Recorded '+v.date);
    return parts.length?'<span class="roulette-evidence">'+esc(parts.join(' · '))+'</span>':'';
  }
  function selectorHtml(){return '<div class="roulette-mode-grid" aria-label="Roulette modes">'+MODES.map(m=>'<button type="button" class="roulette-mode" data-mode="'+m.id+'" aria-pressed="'+(m.id===mode)+'"><span>'+m.icon+'</span><b>'+esc(m.name)+'</b><small>'+esc(m.rule)+'</small></button>').join('')+'</div>'}
  function cardHtml(x,i){const cover=(window.SHELFCHECK_COVER_POLICY?.displayCoverFor?window.SHELFCHECK_COVER_POLICY.displayCoverFor(x).url:window.SHELFCHECK_COVER_ART?.coverFor?.(x));const coverHtml=cover?`<img src="${esc(cover)}" alt="" loading="lazy" decoding="async" onerror="__rouletteCoverError(this)">`:'<div class="cover-fallback">PS4<br>COVER</div>';const hook=hookText(x);const role=modeLabel(x);return `<article class="roulette-card" data-id="${x.id}" style="animation-delay:${i*90}ms"><div class="roulette-cover" onclick="detail(${x.id})">${coverHtml}</div><div class="roulette-info" onclick="detail(${x.id})"><div class="roulette-winner-badge" hidden>${mode==='dumpster'?'🗑️ YOU PAID MONEY FOR THIS.':"🏆 TONIGHT'S PICK"}</div><span class="roulette-role">${role.icon} ${esc(role.label)}</span><b>${esc(x.title)}</b><small class="roulette-time">${esc(timeLabel(x))}</small>${mode==='classic'?'':evidence(x)}${hook?`<p class="roulette-hook">${esc(hook)}</p>`:'<p class="roulette-hook muted">No dossier hook yet.</p>'}</div><div class="roulette-actions"><button class="roulette-played" onclick="event.stopPropagation();shelfRouletteMarkPlayed(${x.id})">✓ PLAYED THIS</button><button class="roulette-beaten" onclick="event.stopPropagation();shelfRouletteMarkBeaten(${x.id})">🏆 BEAT THIS</button></div></article>`}
  window.__rouletteCoverError=function(img){const shell=img.closest('.roulette-cover');if(shell)shell.innerHTML='<div class="cover-fallback">PS4<br>COVER</div>'};
  function paintHand(hand,poolSize){const host=$('#detail');const p=playedIds().size,b=beatenIds().size;const toggleHtml=`${mode==='classic'?`<label class="roulette-toggle"><input type="checkbox" id="rouletteShortNight"${shortNight?' checked':''}> SHORT NIGHT <small>(known ≤8h main story)</small></label>`:''}<label class="roulette-toggle"><input type="checkbox" id="rouletteIncludePlayed"${includePlayed?' checked':''}> INCLUDE PLAYED <small>(${p} marked)</small></label><label class="roulette-toggle"><input type="checkbox" id="rouletteIncludeBeaten"${includeBeaten?' checked':''}> INCLUDE BEATEN <small>(${b} marked)</small></label>`;const bodyHtml=hand.length?`<div class="roulette-hand">${hand.map(cardHtml).join('')}</div>${(hand.length>1||mode!=='classic')?`<button id="roulettePickBtn" type="button" class="roulette-pick-btn">🎰 PICK FOR ME</button>`:''}<button class="roulette-deal" onclick="shelfRouletteDeal()">🎲 DEAL AGAIN</button>`:`<p class="muted">${MODES.find(m=>m.id===mode)?.stats&&!currentMeta.ready?'Import your GameEye CSV through Collection Stats to unlock this mode.':'No owned games match this mode and your current filters.'}</p>`;host.innerHTML=`<section class="roulette"><div class="roulette-head"><small>SHELF ROULETTE</small><h2>🎰 What should I play?</h2></div>${selectorHtml()}${toggleHtml}${bodyHtml}<p class="muted roulette-pool-note">${poolSize} owned ${poolSize===1?'game':'games'} eligible · played/beaten excluded by default${mode==='blind'?' · always unplayed':''}</p></section>`;host.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>selectMode(b.dataset.mode));const shortToggle=host.querySelector('#rouletteShortNight');if(shortToggle)shortToggle.onchange=()=>{shortNight=shortToggle.checked;renderHand()};const playedToggle=host.querySelector('#rouletteIncludePlayed');if(playedToggle)playedToggle.onchange=()=>{includePlayed=playedToggle.checked;renderHand()};const beatenToggle=host.querySelector('#rouletteIncludeBeaten');if(beatenToggle)beatenToggle.onchange=()=>{includeBeaten=beatenToggle.checked;renderHand()};const pickBtn=host.querySelector('#roulettePickBtn');if(pickBtn)pickBtn.onclick=pickForMe}
  function renderHand(){clearInterval(pickTimer);pickTimer=null;picking=false;winnerId=null;const {hand,poolSize}=dealHand();currentHand=hand;paintHand(hand,poolSize)}
  // Pick For Me / Nope-Pick-Again share this one path: it never re-deals (currentHand is
  // untouched), only randomly marks one of the already-dealt cards as the winner, so it can
  // never change which games are on the table and never touches PLAYED/BEATEN/wishlist/ownership.
  function pickForMe(){
    if(picking||currentHand.length<1)return;
    const host=$('#detail'),cards=[...host.querySelectorAll('.roulette-card')],btn=host.querySelector('#roulettePickBtn');
    if(!cards.length)return;
    picking=true;if(btn)btn.disabled=true;
    for(const card of cards){card.classList.remove('roulette-card-winner','roulette-card-cycling');const badge=card.querySelector('.roulette-winner-badge');if(badge)badge.hidden=true}
    const finalId=currentHand[Math.floor(Math.random()*currentHand.length)].id;
    const settle=()=>{
      winnerId=finalId;
      for(const card of cards){const isWinner=Number(card.dataset.id)===finalId;card.classList.toggle('roulette-card-winner',isWinner);const badge=card.querySelector('.roulette-winner-badge');if(badge)badge.hidden=!isWinner}
      // Once a winner is showing, the SAME button becomes the reject-the-whole-hand action --
      // pressing it again must not just re-pick among these same three (that was the bug: you
      // could cycle the identical hand forever). See nopeRejectHand().
      if(btn){btn.textContent='❌ NOPE — PICK AGAIN';btn.disabled=false;btn.onclick=nopeRejectHand}
      picking=false;pickTimer=null;
    };
    if(prefersReducedMotion()||cards.length<2){settle();return}
    let step=0;const totalSteps=10+Math.floor(Math.random()*4);
    clearInterval(pickTimer);
    pickTimer=setInterval(()=>{
      cards.forEach(c=>c.classList.remove('roulette-card-cycling'));
      cards[step%cards.length].classList.add('roulette-card-cycling');
      step++;
      if(step>=totalSteps){clearInterval(pickTimer);cards.forEach(c=>c.classList.remove('roulette-card-cycling'));settle()}
    },110);
  }
  function scrollRouletteTop(){requestAnimationFrame(()=>{const hand=$('#detail')?.querySelector('.roulette-hand');if(hand?.scrollIntoView)hand.scrollIntoView({block:'start',behavior:prefersReducedMotion()?'auto':'smooth'});else if(typeof dlg?.scrollTo==='function')dlg.scrollTo({top:0,behavior:'smooth'});else dlg.scrollTop=0})}
  function dealAgain(){renderHand();scrollRouletteTop()}
  // NOPE -- PICK AGAIN: rejects the entire currently-shown hand (already permanently recorded in
  // sessionSeenIds the moment it was dealt -- dealHand() itself is what enforces "never redeal an
  // already-seen game this session"), deals a fresh eligible hand, and immediately offers a new
  // recommendation on it so repeated presses keep walking forward through new games instead of
  // re-picking among the same stale three.
  function nopeRejectHand(){
    if(picking)return;
    renderHand();
    scrollRouletteTop();
    pickForMe();
  }
  function markPlayed(id){setStatus(id,'PLAYED');sessionSeenIds.delete(id);renderHand()}
  function markBeaten(id){setStatus(id,'BEATEN');sessionSeenIds.delete(id);renderHand()}
  function openShelfRoulette(){mode='classic';modeBags.clear();sessionSeenIds=new Set();renderHand();dlg.showModal();dlg.scrollTop=0}
  shelfRouletteDeal=dealAgain;shelfRouletteOpen=openShelfRoulette;shelfRouletteMarkPlayed=markPlayed;shelfRouletteMarkBeaten=markBeaten;
  function install(){const btn=document.getElementById('shelfRouletteBtn');if(!btn)return;btn.onclick=openShelfRoulette}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();
  window.SHELFCHECK_ROULETTE={version:7,openShelfRoulette,eligiblePool,filterMode,selectMode,get mode(){return mode},get modes(){return MODES.map(m=>({...m}))},isShortNight,isPlayed,isBeaten,setStatus,roleFor,pickForMe,nopeRejectHand,get currentHandIds(){return currentHand.map(x=>x.id)},get winnerId(){return winnerId},get picking(){return picking},get sessionSeenIds(){return[...sessionSeenIds]}};
})();
