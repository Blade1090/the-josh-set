// ShelfCheck v0.61 — stable, compilation-aware progress display.
// Prevents the header from flashing the old denominator before late census layers finish.
(()=>{
  let timer=null;
  const renderStable=()=>{
    if(!DATA||!Array.isArray(items)||!byId)return;
    // Collection scope (collection-scope-v001.js): World == INCLUDED, so the default is unchanged.
    const inScope=x=>window.SHELFCHECK_SCOPE?window.SHELFCHECK_SCOPE.inScope(x):x?.set==='INCLUDED';
    const satisfied=new Set();
    for(const id of ownedSet||[])if(inScope(byId.get(id)))satisfied.add(+id);
    // A physical compilation/product on the shelf satisfies every included identity on its disc(s).
    for(const p of productMap?.values?.()||[]){
      if(!p?.key||!productSet?.has?.(p.key))continue;
      for(const id of p.ids||[])if(inScope(byId.get(id)))satisfied.add(+id);
    }
    // DATA.n stays the curation-profile size (census-integrity.js checks it); scope only changes the display.
    DATA.n=items.filter(x=>x.set==='INCLUDED').length;
    const denominator=items.filter(inScope).length,mode=window.SHELFCHECK_SCOPE?.mode||'world';
    const el=document.querySelector('#progress');
    if(el)el.textContent=`${satisfied.size} / ${denominator} · ${(satisfied.size/denominator*100).toFixed(2)}%${mode==='world'?'':' · '+mode.toUpperCase()}`;
    window.SHELFCHECK_PROGRESS={satisfied:satisfied.size,denominator,percent:satisfied.size/denominator*100,scope:mode,profile:DATA.n};
    try{document.dispatchEvent(new CustomEvent('shelfcheck:progress',{detail:window.SHELFCHECK_PROGRESS}))}catch{}
  };
  progress=()=>{
    clearTimeout(timer);
    timer=setTimeout(renderStable,350);
  };
})();
