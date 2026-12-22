// ShelfCheck curation — Josh Set pass #17 (2026-12-22).
// Josh's curator decisions 1-6 of 2026-12-21/22.
//
//   Excluded: Budget Cuts (210). The PS4 version requires PlayStation VR.
//   Merged (the same playable game listed twice; one physical PS4 disc each):
//     Mighty Gunvolt Burst (1670)                 -> Gal Gunvolt Burst (514)
//     Earthlock (1610)                            -> Earthlock: Festival of Magic (430)
//     Maldita Castilla EX: Cursed Castilla (1665) -> Cursed Castilla EX (1956)
//     The Swords of Ditto (1761)                  -> The Swords of Ditto: Mormo's Curse (1299)
//   Product mapping: "Wonder Boy Anniversary Collection" is its own identity (2255), not Wonder Boy Collection (1445).
//
// Personal data. The removed entry's title and aliases move to the keeper. Owned, wishlist, played and beaten marks and
// price targets move to the keeper when the app loads and whenever state is saved, so a backup made before this pass
// restores correctly. The keeper's own mark or target wins a conflict. A rejection stays on the entry it was made on: it
// never rejects the keeper, and a rejected keeper stays rejected while gaining the ownership mark. Every moved mark is
// recorded in joshSetState.identityMerges, which travels in backups; state with nothing to move is left untouched. An owned
// Budget Cuts stays owned and is listed as owned but excluded.
//
// Expected denominator after this pass: 2,982 - 1 - 4 = 2,977.
(()=>{
  const PSVR={id:210,title:'Budget Cuts'};
  const merges=[
    {drop:1670,keep:514,dropTitle:'Mighty Gunvolt Burst',keepTitle:'Gal Gunvolt Burst'},
    {drop:1610,keep:430,dropTitle:'Earthlock',keepTitle:'Earthlock: Festival of Magic'},
    {drop:1665,keep:1956,dropTitle:'Maldita Castilla EX: Cursed Castilla',keepTitle:'Cursed Castilla EX'},
    {drop:1761,keep:1299,dropTitle:'The Swords of Ditto',keepTitle:"The Swords of Ditto: Mormo's Curse"}
  ];
  const keepOf=new Map(merges.map(m=>[m.drop,m.keep]));
  const canonicalId=id=>keepOf.get(Number(id))??Number(id);
  const TARGETS='shelfcheck.wishlist.alerts.v1';

  // Returns the same object when nothing refers to a merged entry.
  function canonicalState(s){
    if(!s||typeof s!=='object')return s;
    const next={},moved=[];
    for(const k of ['owned','wishlist','played','beaten']){
      const list=s[k];if(!Array.isArray(list)||!list.some(id=>keepOf.has(id)))continue;
      const set=new Set(list);
      for(const m of merges)if(set.has(m.drop)){
        // One status per game: the keeper's own played/beaten status wins.
        const other=k==='played'?'beaten':k==='beaten'?'played':null;
        const clash=other&&Array.isArray(s[other])&&s[other].includes(m.keep);
        moved.push({drop:m.drop,keep:m.keep,mark:k,...(set.has(m.keep)?{keeperHadIt:true}:{}),...(clash?{keptKeeperStatus:other}:{})});
        set.delete(m.drop);
        // An owned game leaves the wishlist, as everywhere else in the app.
        const ownedKeeper=k==='wishlist'&&(next.owned||(Array.isArray(s.owned)?s.owned:[])).includes(m.keep);
        if(!clash&&!ownedKeeper)set.add(m.keep);
      }
      next[k]=[...set];
    }
    const eo=Array.isArray(s.excludedOwned)?s.excludedOwned:[];
    if(Array.isArray(s.owned)&&s.owned.includes(PSVR.id)&&!eo.includes(PSVR.id))next.excludedOwned=[...eo,PSVR.id];
    if(moved.length){
      const log=Array.isArray(s.identityMerges)?s.identityMerges:[],key=e=>e.drop+':'+e.mark,have=new Set(log.map(key));
      next.identityMerges=[...log,...moved.filter(e=>!have.has(key(e)))];
    }
    return Object.keys(next).length?{...s,...next}:s;
  }
  function canonicalTargets(t){
    if(!t||typeof t!=='object'||Array.isArray(t)||!merges.some(m=>t[m.drop]!=null))return t;
    const out={...t};
    for(const m of merges)if(out[m.drop]!=null){if(out[m.keep]==null)out[m.keep]=out[m.drop];delete out[m.drop]}
    return out;
  }
  const rawSave=saveState;
  saveState=function(next){return rawSave(canonicalState(next))};
  window.SHELFCHECK_IDENTITY_MERGE_V003={merges:merges.map(m=>({drop:m.drop,keep:m.keep})),canonicalId,canonicalState,canonicalTargets};

  const addAlias=(alias,id)=>{
    const a=norm(alias);if(!a)return;
    if(!aliasesById.has(id))aliasesById.set(id,[]);
    const list=aliasesById.get(id);if(!list.includes(a))list.push(a);
    if(Array.isArray(DATA?.a)&&!DATA.a.some(r=>r?.[1]===id&&norm(r?.[0])===a))DATA.a.push([alias,id]);
    const x=byId.get(id);if(x&&!x.search.includes(a))x.search+=' '+a;
  };
  const refreshProducts=()=>{
    productMap.clear();reverseProducts.clear();
    for(const [n,title,ids] of DATA.p){
      const key=norm(n),p={key,title,ids};
      productMap.set(key,p);productMap.set(key.startsWith('the ')?key.slice(4):key,p);
      for(const id of ids){if(!reverseProducts.has(id))reverseProducts.set(id,[]);reverseProducts.get(id).push(title)}
    }
    if(typeof mergedProductIndex!=='undefined')mergedProductIndex=null;
  };

  registerCensusMutation('add',()=>{
    for(const m of merges){
      if(!byId.has(m.drop)||!byId.has(m.keep)){console.warn(`ShelfCheck curation pass #17: ${m.drop} -> ${m.keep}: an identity is missing.`);continue}
      addAlias(m.dropTitle,m.keep);
      for(const a of aliasesById.get(m.drop)||[])addAlias(a,m.keep);
    }
    let remapped=false;
    for(const row of DATA.p){
      if(!Array.isArray(row?.[2]))continue;
      const ids=norm(row[1])==='wonder boy anniversary collection'?[2255]:[...new Set(row[2].map(canonicalId))];
      if(ids.length!==row[2].length||ids.some((id,i)=>id!==row[2][i])){row[2]=ids;remapped=true}
    }
    if(remapped)refreshProducts();
    if(stateCache){const s=canonicalState(stateCache);if(s!==stateCache)saveState(s)}
    try{
      const raw=typeof localStorage!=='undefined'&&localStorage.getItem(TARGETS);
      if(raw){const t=JSON.parse(raw),n=canonicalTargets(t);if(n!==t)localStorage.setItem(TARGETS,JSON.stringify(n))}
    }catch{}
  });

  registerCensusMutation('exclude',()=>{
    const excluded=[],drop=(id,title,reason)=>{
      const x=byId.get(id);
      if(!x||norm(x.title)!==norm(title)){console.warn(`ShelfCheck curation pass #17: expected id ${id} (${title}) not found; skipped.`);return}
      x.set='EXCLUDED';x.cleanupReason=reason;excluded.push(x.title);
    };
    drop(PSVR.id,PSVR.title,'PSVR_REQUIRED — the PlayStation Store states that PlayStation VR and PlayStation Camera are required to play the PS4 version. Curator decision 2026-12-22.');
    for(const m of merges)drop(m.drop,m.dropTitle,`DUPLICATE_IDENTITY — same playable game as canonical identity ${m.keep} (${m.keepTitle}), which has the same physical PS4 disc. Folded in by Josh Set curation pass #17 (2026-12-22); the title remains searchable as an alias of the keeper.`);
    if(typeof auditDossiers==='function'&&typeof dossiersReady!=='undefined'&&dossiersReady)auditDossiers();
    window.SHELFCHECK_CURATION_JOSH_SET_PASS_V017={excluded,expectedIncluded:2977};
    console.info(`ShelfCheck Josh Set curation pass #17 applied: ${excluded.length} entries. Expected denominator 2977.`,excluded);
  });
})();
