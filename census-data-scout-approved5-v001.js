// ShelfCheck — five held Data Scout games approved by Josh on 2026-12-22 (curator items 15-19), IDs 3438-3442.
// Built by tools/scout-approved5-build.mjs; loader and guards are those of census-data-batches-038-062-v001.js.
(()=>{
  const TAG='Data Scout approved holds';
  const ADD=[
    {"id":3438,"title":"Mountain Rescue Simulator","evidence":"Data Scout batches 038-062, held row (scout id sc-ps4-game-mountain-rescue-simulator); approved by Josh 2026-12-22, curator item 15. Package: Mountain Rescue Simulator (EAN 4020636153259). Independent evidence: https://wss2.cex.uk.webuy.io/v3/boxes/4020636153259/detail ; https://www.pricecharting.com/game/pal-playstation-4/mountain-rescue-simulator."},
    {"id":3439,"title":"The Escapists: The Walking Dead","evidence":"Data Scout batches 038-062, held row (scout id sc-ps4-game-the-escapists-the-walking-dead); approved by Josh 2026-12-22, curator item 16. Package: The Escapists: The Walking Dead Edition (EAN 5060236964120). Independent evidence: https://wss2.cex.uk.webuy.io/v3/boxes/5060236964120/detail ; https://www.seconddisc.fi/tuote/the-escapists-the-walking-dead-edition-ps4/."},
    {"id":3440,"title":"Transport Giant","evidence":"Data Scout batches 038-062, held row (scout id sc-ps4-game-transport-giant); approved by Josh 2026-12-22, curator item 17. Package: Transport Giant (EAN 4020636133244). European disc only; the North American UPC is unconfirmed. Independent evidence: https://www.gedistribuzione.com/items/detail/21966 ; https://wss2.cex.uk.webuy.io/v3/boxes/4020636133244/detail."},
    {"id":3441,"title":"The Wanderer: Frankenstein’s Creature","evidence":"Data Scout batches 038-062, held row (scout id sc-ps4-game-the-wanderer-frankensteins-creature); approved by Josh 2026-12-22, curator item 18. Package: The Wanderer: Frankenstein’s Creature (UPC 810105672411). Not the PSVR game The Wanderer. Independent evidence: https://www.pricecharting.com/game/playstation-4/the-wanderer-frankenstein's-creature."},
    {"id":3442,"title":"Strike Force 2: Terrorist Hunt","evidence":"Data Scout batches 038-062, held row (scout id sc-ps4-game-strike-force-2-terrorist-hunt); approved by Josh 2026-12-22, curator item 19. Package: Strike Force 2: Terrorist Hunt (EAN 5055377605186). Independent evidence: https://www.pricecharting.com/game/pal-playstation-4/strike-force-2-terrorist-hunt."}
  ];
  const EXISTING_ALIASES=[];
  const HELD=[];
  const PRODUCTS=[{"title":"The Escapists: The Walking Dead Edition","ids":[3439]}];
  registerCensusMutation('add',()=>{
    const results=[];
    for(const s of ADD){
      const key=norm(s.title),keys=[key,...(s.aliases||[]).map(norm)];
      const matching=items.filter(x=>keys.includes(norm(x.title)));
      if(matching.length>1){results.push({id:s.id,title:s.title,status:'AMBIGUOUS_TITLE'});continue;}
      let x=matching[0];
      if(x){results.push({id:s.id,title:s.title,status:x.set==='INCLUDED'?'EXISTING_INCLUDED':'EXISTING_'+x.set,existingId:x.id});continue;}
      if(byId.has(s.id)){console.error('ShelfCheck '+TAG+': reserved identity ID occupied',s.id,s.title);results.push({id:s.id,title:s.title,status:'ID_COLLISION'});continue;}
      x={id:s.id,title:s.title,set:'INCLUDED',baseline:'NEEDED',strong:null,target:null,max:null,search:key,auditSource:s.evidence};
      items.push(x);byId.set(x.id,x);
      if(s.aliases?.length){
        if(!aliasesById.has(x.id))aliasesById.set(x.id,[]);
        const bucket=aliasesById.get(x.id);
        for(const a of s.aliases){const k=norm(a);if(!bucket.includes(k))bucket.push(k);if(Array.isArray(DATA.a)&&!DATA.a.some(r=>r?.[1]===x.id&&norm(r?.[0])===k))DATA.a.push([a,x.id]);}
        x.search=key+' '+bucket.join(' ');
      }
      // A game that exists physically only inside a multi-game package gets no own-title product row: such a row
      // would list a standalone disc that does not exist ("Physical ways to satisfy it" / PHYSICAL OPTIONS).
      const packageOnly=s.packageOnly||PRODUCTS.some(p=>p.ids.length>1&&p.ids.includes(x.id)&&!s.standalone);
      if(!packageOnly){
        if(!DATA.p.some(p=>norm(p?.[0])===key||norm(p?.[1])===key))DATA.p.push([s.title,s.title,[x.id]]);
        if(!productMap.has(key))productMap.set(key,{key,title:s.title,ids:[x.id]});
        if(!reverseProducts.has(x.id))reverseProducts.set(x.id,[s.title]);
      }
      results.push({id:s.id,title:s.title,status:'ADDED'});
    }
    // Western-title aliases for existing identities (Data listed them as new; they are the same game).
    for(const a of EXISTING_ALIASES){
      const x=byId.get(a.id);
      if(!x||x.set!=='INCLUDED'||norm(x.title)!==norm(a.existingTitle)){results.push({id:a.id,title:a.alias,status:'ALIAS_TARGET_MISSING'});continue;}
      const k=norm(a.alias),clash=items.find(y=>y.id!==x.id&&(norm(y.title)===k||(aliasesById.get(y.id)||[]).includes(k)));
      if(clash){results.push({id:a.id,title:a.alias,status:'ALIAS_CONFLICT',existingId:clash.id});continue;}
      if(!aliasesById.has(x.id))aliasesById.set(x.id,[]);
      const bucket=aliasesById.get(x.id);if(!bucket.includes(k))bucket.push(k);
      if(Array.isArray(DATA.a)&&!DATA.a.some(r=>r?.[1]===x.id&&norm(r?.[0])===k))DATA.a.push([a.alias,x.id]);
      if(!String(x.search||'').includes(k))x.search=(x.search||norm(x.title))+' '+k;
      results.push({id:a.id,title:a.alias,status:'ALIAS_ADDED'});
    }
    for(const pkg of PRODUCTS){
      const key=norm(pkg.title),ids=pkg.ids.filter(id=>byId.get(id)?.set==='INCLUDED');
      if(ids.length!==pkg.ids.length){console.error('ShelfCheck '+TAG+': package member missing',pkg.title,pkg.ids);results.push({title:pkg.title,status:'PACKAGE_MEMBER_MISSING'});continue;}
      const row=DATA.p.find(p=>norm(p?.[0])===key||norm(p?.[1])===key);
      if(row){if((row[2]||[]).some(id=>!ids.includes(id))){results.push({title:pkg.title,status:'PACKAGE_CONFLICT'});continue;}row[2]=[...ids];}
      else DATA.p.push([pkg.title,pkg.title,[...ids]]);
      productMap.set(key,{key,title:pkg.title,ids:[...ids]});
      for(const id of ids){if(!reverseProducts.has(id))reverseProducts.set(id,[]);if(!reverseProducts.get(id).includes(pkg.title))reverseProducts.get(id).push(pkg.title);}
      if(typeof mergedProductIndex!=='undefined')mergedProductIndex=null;
      results.push({title:pkg.title,status:'PACKAGE_MAPPED',ids});
    }
    for(const h of HELD)results.push({title:h.title,status:'HELD'});
    window.SHELFCHECK_DATA_SCOUT_APPROVED5=results;
    const bad=results.filter(r=>!['ADDED','PACKAGE_MAPPED','ALIAS_ADDED','HELD'].includes(r.status));
    if(bad.length)console.info('ShelfCheck '+TAG+' integration',bad);
  });
})();
