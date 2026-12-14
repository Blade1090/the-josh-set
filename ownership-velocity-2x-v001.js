// Velocity 2X: Critical Mass Edition is the retail PS4 release of Velocity 2X,
// with the base game and DLC; it is not another playable identity.
// Evidence: https://blog.playstation.com/archive/2017/08/10/the-story-of-futurlabs-magnificent-ps4-ps-vita-shooterplatformer-velocity-2x
// https://www.mobygames.com/game/98609/velocity-2x-critical-mass-edition/
// Preserve the historical excluded wrapper, but make its actual physical product
// satisfy the canonical identity. Repair existing local state and old backups too.
(()=>{
  registerCensusMutation('exclude',()=>{
    const legacy=byId.get(1401), target=byId.get(1780);
    const title='Velocity 2X: Critical Mass Edition', key=norm(title);
    if(!legacy||legacy.set!=='EXCLUDED'||norm(legacy.title)!==key||
       !target||target.set!=='INCLUDED'||norm(target.title)!==norm('Velocity 2X')){
      console.warn('Velocity 2X ownership repair: unexpected census identity; skipped.');
      return;
    }
    if(items.some(x=>x.id!==target.id&&x.set==='INCLUDED'&&
        (norm(x.title)===key||(aliasesById.get(x.id)||[]).includes(key))))return;
    const rows=DATA.p.filter(r=>norm(r[0])===key||norm(r[1])===key);
    if(rows.some(r=>(r[2]||[]).some(id=>id!==legacy.id&&id!==target.id)))return;
    if(rows.length)for(const r of rows){r[1]=title;r[2]=[target.id];}
    else DATA.p.push([title,title,[target.id]]);
    productMap.set(key,{key,title,ids:[target.id]});
    for(const r of rows)productMap.set(norm(r[0]),{key,title,ids:[target.id]});
    reverseProducts.set(target.id,[...new Set([...(reverseProducts.get(target.id)||[]),title])]);
    const aliases=aliasesById.get(target.id)||[];
    if(!aliases.includes(key))aliases.push(key);
    aliasesById.set(target.id,aliases);
    if(!DATA.a.some(r=>r[1]===target.id&&norm(r[0])===key))DATA.a.push([title,target.id]);
    if(!(target.search||'').includes(key))target.search=(target.search||norm(target.title))+' '+key;
    mergedProductIndex=null;

    const migrate=s=>{
      if(!s)return s;
      const owned=new Set(Array.isArray(s.owned)?s.owned:[]);
      const excluded=new Set(Array.isArray(s.excludedOwned)?s.excludedOwned:[]);
      const products=new Set(Array.isArray(s.products)?s.products:[]);
      if(!excluded.has(legacy.id)&&!owned.has(legacy.id)&&!products.has(key))return s;
      const changed=excluded.has(legacy.id)||owned.has(legacy.id)||!owned.has(target.id)||!products.has(key);
      if(!changed)return s;
      excluded.delete(legacy.id);
      owned.delete(legacy.id);owned.add(target.id);products.add(key);
      const next={...s,owned:[...owned],excludedOwned:[...excluded],products:[...products]};
      const a=s.ownershipAudit;
      if(a&&typeof a==='object'){
        const oldTitles=Array.isArray(a.excludedOwnedTitles)?a.excludedOwnedTitles:null;
        const count=oldTitles?oldTitles.filter(t=>norm(t)===key).length:0;
        const audit={...a,satisfied:owned.size};
        if(Array.isArray(a.excludedOwned))audit.excludedOwned=a.excludedOwned.filter(id=>id!==legacy.id);
        if(oldTitles)audit.excludedOwnedTitles=oldTitles.filter(t=>norm(t)!==key);
        if(count&&Number.isFinite(a.excluded)&&Number.isFinite(a.matchedRows)&&a.excluded>=count){
          audit.excluded=a.excluded-count;audit.matchedRows=a.matchedRows+count;
          if(Number.isFinite(a.ps4Rows)&&Number.isFinite(a.unresolved))
            audit.rowAccountingOK=a.ps4Rows===audit.matchedRows+audit.excluded+a.unresolved;
        }
        if(Number.isFinite(audit.matchedRows))audit.netCompilationGain=owned.size-audit.matchedRows;
        next.ownershipAudit=audit;
      }
      return next;
    };
    // The normal save pipeline still owns persistence and all other personal data.
    // Wrapping it also handles Restore of a backup made before this repair.
    const previous=saveState;
    saveState=function(next){return previous.call(this,migrate(next));};
    const migrated=migrate(stateCache);
    if(migrated!==stateCache)saveState(migrated);
    window.SHELFCHECK_VELOCITY_2X_REPAIR={id:target.id,legacyId:legacy.id,product:title};
  });
})();
