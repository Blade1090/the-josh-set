// Full GameEye inventory statistics. Counts CSV game records, NOT Josh Set identities.
// Each owned Games row counts once; hardware, accessories and wishlist rows are excluded.
(()=>{
  function platform(value){
    const raw=String(value||'').trim(),n=norm(raw);
    if(!n)return null;
    if(['sony playstation 4','playstation 4','ps4'].includes(n))return {key:'ps4',label:'PlayStation 4'};
    const xbox=n.replace(/^microsoft /,'');
    if(/^xbox series(?: x(?: s)?| s| xs)?$/.test(xbox))return {key:'xbox-series',label:'Xbox'};
    if(/^xbox one(?: x| s)?$/.test(xbox))return {key:'xbox-one',label:'Xbox'};
    if(n==='nintendo switch'||n==='switch')return {key:'switch',label:'Nintendo Switch'};
    return {key:n,label:raw};
  }
  function capture(rows,headers,previous){
    const ix=Object.fromEntries(headers.map((v,i)=>[norm(v).replace(/ /g,''),i]));
    if(ix.title==null||ix.platform==null||ix.category==null)return previous;
    const counts=new Map();
    for(const r of rows){
      const p=platform(r[ix.platform]);if(!p||norm(r[ix.category])!=='games')continue;
      if(!counts.has(p.key))counts.set(p.key,{...p,count:0});
      if(norm(r[ix.userrecordtype]||'Owned')==='owned'&&String(r[ix.title]||'').trim())counts.get(p.key).count++;
    }
    if(!counts.size)return previous;
    // Omitted platforms may be absent because the export was filtered. Keep the prior
    // per-platform snapshot; a new import refreshes only platforms represented in it.
    const merged=new Map((previous?.platforms||[]).map(p=>[p.key,p]));
    for(const p of counts.values())merged.set(p.key,p);
    return {platforms:[...merged.values()],hasMultiPlatformImport:!!previous?.hasMultiPlatformImport||counts.size>1,updated:new Date().toISOString()};
  }
  function summary(snapshot){
    if(!snapshot||!Array.isArray(snapshot.platforms))return null;
    const grouped=new Map();
    for(const p of snapshot.platforms){
      if(!Number.isSafeInteger(p.count)||p.count<0)continue;
      const k=p.key==='xbox-one'||p.key==='xbox-series'?'xbox':p.key;
      const entry=grouped.get(k)||{key:k,label:k==='xbox'?'Xbox':p.label,count:0};
      entry.count+=p.count;grouped.set(k,entry);
    }
    const platforms=[...grouped.values()].filter(p=>p.count>0).sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label));
    return {total:platforms.reduce((n,p)=>n+p.count,0),platforms,hasMultiPlatformImport:!!snapshot.hasMultiPlatformImport};
  }
  const fmt=n=>n.toLocaleString('en-US');
  const stats=()=>summary(stateCache?.gameEyeCollectionStats);
  const style=document.createElement('style');
  style.textContent=`
  #collectionOverview{margin:9px 0 5px}.collection-overview{display:grid;grid-template-columns:1fr 1fr;gap:8px}.collection-overview>div{min-width:0;background:linear-gradient(145deg,#1b2333,#151b27);border:1px solid #354257;border-radius:12px;padding:10px 12px}.collection-overview small{display:block;color:#9cafd0;font-size:.65rem;font-weight:850;letter-spacing:.03em}.collection-overview b{display:block;font-size:1.48rem;line-height:1.3;font-variant-numeric:tabular-nums}.collection-overview .collection-pct{color:#87efaa}.collection-overview span{display:block;color:#9ba7b8;font-size:.69rem}.collection-breakdown{background:#171d27;border:1px solid #283242;border-radius:12px;padding:10px 13px}.collection-breakdown-row{display:flex;justify-content:space-between;gap:12px;padding:9px 0;border-top:1px solid #283242;font-size:.84rem}.collection-breakdown-row b{font-variant-numeric:tabular-nums;white-space:nowrap}.collection-breakdown-total{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:4px 0 10px}.collection-breakdown-total b{font-size:1.65rem;color:#c1d4ff;font-variant-numeric:tabular-nums}.collection-breakdown small{font-size:.72rem;color:#9ba7b8}.collection-breakdown .collection-note{margin:8px 0 0;font-size:.72rem;color:#9ba7b8;line-height:1.4}
  .collection-platforms{margin-top:2px;border-top:1px solid #283242}.collection-platforms>summary{display:flex;align-items:center;justify-content:space-between;gap:12px;cursor:pointer;list-style:none;padding:10px 0 3px;font-size:.8rem;font-weight:850;color:#8dbaff;user-select:none}.collection-platforms>summary::-webkit-details-marker{display:none}.collection-platforms>summary::after{content:'▾';font-size:1rem;line-height:1;transition:transform .15s}.collection-platforms[open]>summary::after{transform:rotate(180deg)}.collection-platforms[open]>summary{padding-bottom:10px}.collection-platforms>summary:focus-visible{outline:2px solid var(--blue);outline-offset:3px;border-radius:4px}
  `;
  document.head.appendChild(style);
  function homeHtml(s,progressText){
    const match=String(progressText||'').match(/([\d,]+)\s*\/\s*([\d,]+)\s*·\s*([\d.]+%)/);
    const ready=s?.hasMultiPlatformImport;
    return `<div class="collection-overview"><div><small>TOTAL GAMES OWNED</small><b>${ready?fmt(s.total):'—'}</b><span>${ready?'All imported platforms':'Import full GameEye CSV'}</span></div><div><small>PS4 COMPLETION</small><b class="collection-pct">${match?match[3]:'—'}</b><span>${match?match[1]+' / '+match[2]:'Josh Set'}</span></div></div>`;
  }
  function paintHome(){
    const el=document.querySelector('#collectionOverview');if(!el)return;
    const html=homeHtml(stats(),document.querySelector('#progress')?.textContent);
    if(el.innerHTML!==html)el.innerHTML=html;
  }
  function shelfHtml(){
    const s=stats();
    if(!s?.hasMultiPlatformImport)return '<div class="my-shelf-section-head">ENTIRE COLLECTION</div><div class="collection-breakdown"><small>Import your full GameEye CSV to see total games and the platform breakdown.</small></div>';
    return `<div class="my-shelf-section-head">ENTIRE COLLECTION · GAMEEYE</div><div class="collection-breakdown"><div class="collection-breakdown-total"><div><strong>Total games owned</strong><br><small>Across all imported platforms</small></div><b>${fmt(s.total)}</b></div><details class="collection-platforms"><summary>View platform breakdown · ${s.platforms.length} systems</summary>${s.platforms.map(p=>`<div class="collection-breakdown-row"><span>${esc(p.label)}</span><b>${fmt(p.count)}</b></div>`).join('')}<p class="collection-note">Counts owned game entries, not PS4 identities. Filtered imports refresh represented platforms only; omitted platforms retain their last imported counts.</p></details></div>`;
  }
  const oldRender=render;render=function(){const r=oldRender.apply(this,arguments);paintHome();return r};
  const header=document.querySelector('#progress');
  if(header&&typeof MutationObserver==='function')new MutationObserver(paintHome).observe(header,{childList:true,characterData:true,subtree:true});
  window.SHELFCHECK_COLLECTION_TOTALS={version:2,capture,summary,homeHtml,shelfHtml,paintHome};
})();
