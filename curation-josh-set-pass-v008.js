// ShelfCheck curation — Josh Set pass #16 (2026-12-18).
// Regional-name duplicate merge. Josh's curator decision, 2026-12-18.
//
// The regional availability research (census/regional-scope-2026-12-17, pass 006 and 007)
// found five pairs of INCLUDED identities that are the same playable game listed under a
// regional or original-language title. Each pair was counted twice in the denominator.
// Following the pass #8 pattern, the regional-title row is folded into the English /
// North American identity: its title and aliases move to the keeper, every product
// reference is remapped, and pre-existing local ownership and wishlist entries migrate so
// nothing owned vanishes. Personal rejections are deliberately NOT migrated: a rejection of
// one regional edition (for example a Japanese-only copy) must not silently reject the
// English identity. The duplicate rows are then EXCLUDED as DUPLICATE_IDENTITY.
//
//   Fahrenheit (2308)                      -> Indigo Prophecy (618)
//   Tantei Bokumetsu (2407)                -> Process of Elimination (3057)
//   Noob: Les Sans-Factions (2429)         -> NOOB: The Factionless (3051)
//   Nayuta no Kiseki: Kai (2658)           -> The Legend of Nayuta: Boundless Trails (2050)
//   Warui Ousama To Rippana Yuusha (2763)  -> The Cruel King and the Great Hero (3000)
//
// Expected denominator after this pass: 2,908 - 5 = 2,903.
(()=>{
  const merges=[
    {drop:2308,keep:618,dropTitle:'Fahrenheit',keepTitle:'Indigo Prophecy'},
    {drop:2407,keep:3057,dropTitle:'Tantei Bokumetsu',keepTitle:'Process of Elimination'},
    {drop:2429,keep:3051,dropTitle:'Noob: Les Sans-Factions',keepTitle:'NOOB: The Factionless'},
    {drop:2658,keep:2050,dropTitle:'Nayuta no Kiseki: Kai',keepTitle:'The Legend of Nayuta: Boundless Trails'},
    {drop:2763,keep:3000,dropTitle:'Warui Ousama To Rippana Yuusha',keepTitle:'The Cruel King and the Great Hero'}
  ];

  const addAlias=(alias,id)=>{
    const a=norm(alias);
    if(!a)return;
    if(!aliasesById.has(id))aliasesById.set(id,[]);
    const list=aliasesById.get(id);
    if(!list.includes(a))list.push(a);
    if(Array.isArray(DATA?.a)&&!DATA.a.some(r=>r?.[1]===id&&norm(r?.[0])===a))DATA.a.push([alias,id]);
    const x=byId.get(id);
    if(x&&!x.search.includes(a))x.search+=' '+a;
  };

  const rebuildRuntimeProducts=()=>{
    productMap.clear();
    reverseProducts.clear();
    for(const [n,title,ids] of DATA.p){
      const key=norm(n),p={key,title,ids};
      productMap.set(key,p);
      const noThe=key.startsWith('the ')?key.slice(4):key;
      productMap.set(noThe,p);
      for(const id of ids){
        if(!reverseProducts.has(id))reverseProducts.set(id,[]);
        reverseProducts.get(id).push(title);
      }
    }
    if(typeof mergedProductIndex!=='undefined')mergedProductIndex=null;
  };

  registerCensusMutation('add',()=>{
    const live=merges.filter(m=>byId.has(m.drop)&&byId.has(m.keep));
    for(const m of merges)if(!live.includes(m))console.warn(`ShelfCheck curation pass #16: skipped ${m.drop} -> ${m.keep}; an identity is missing.`);

    // Move the duplicate's title and aliases onto the canonical keeper.
    for(const m of live){
      addAlias(m.dropTitle,m.keep);
      for(const a of aliasesById.get(m.drop)||[])addAlias(a,m.keep);
    }

    // Remap every physical product reference from the duplicate onto the keeper.
    let remapped=false;
    for(const row of DATA.p){
      if(!Array.isArray(row?.[2]))continue;
      const ids=[...new Set(row[2].map(id=>live.find(m=>m.drop===id)?.keep??id))];
      if(ids.length!==row[2].length||ids.some((id,i)=>id!==row[2][i])){row[2]=ids;remapped=true;}
    }
    if(remapped)rebuildRuntimeProducts();

    // Migrate local ownership, wishlist and played/beaten entries; personal rejections stay where they are.
    if(stateCache){
      const migrate=list=>{
        if(!Array.isArray(list))return list;
        const s=new Set(list);
        for(const m of live)if(s.has(m.drop)){s.add(m.keep);s.delete(m.drop);}
        const next=[...s];
        return next.length===list.length&&next.every((id,i)=>id===list[i])?list:next;
      };
      const next={};for(const k of ['owned','wishlist','played','beaten'])if(Array.isArray(stateCache[k])){const v=migrate(stateCache[k]);if(v!==stateCache[k])next[k]=v;}
      if(Object.keys(next).length)saveState({...stateCache,...next});
    }

    window.SHELFCHECK_IDENTITY_DEDUP_V002={merges:live.map(m=>({drop:m.drop,keep:m.keep}))};
  });

  registerCensusMutation('exclude',()=>{
    const excluded=[];
    for(const m of merges){
      const x=byId.get(m.drop);
      if(!x){console.warn(`ShelfCheck curation pass #16: expected id ${m.drop} (${m.dropTitle}) not found; skipped.`);continue;}
      if(norm(x.title)!==norm(m.dropTitle))console.warn(`ShelfCheck curation pass #16: id ${m.drop} title changed; expected "${m.dropTitle}", found "${x.title}". Excluding by audited stable id.`);
      x.set='EXCLUDED';
      x.cleanupReason=`DUPLICATE_IDENTITY — same playable game as canonical identity ${m.keep} (${m.keepTitle}) under a regional or original-language title. Folded in by Josh Set curation pass #16 (2026-12-18); the regional title remains searchable as an alias of the keeper.`;
      excluded.push(x.title);
    }
    if(typeof auditDossiers==='function'&&typeof dossiersReady!=='undefined'&&dossiersReady)auditDossiers();
    window.SHELFCHECK_CURATION_JOSH_SET_PASS_V016={excluded,expectedIncluded:2903};
    console.info(`ShelfCheck Josh Set curation pass #16 applied: ${excluded.length} regional-name duplicate identities merged. Expected denominator 2903.`,excluded);
  });
})();
