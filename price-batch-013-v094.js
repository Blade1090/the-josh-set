// ShelfCheck pricing — batch 013 (Data physical-omissions handoff Batch C re-review, 2026-12-11).
//
// Single-identity packages from census-data-handoff-c-v001.js, priced from the opened PriceCharting
// PS4 / PAL / JP product pages cited in their evidence (CIB / complete price). Guarded exactly like every
// prior batch file: only fills a title with no existing price.
(()=>{
  const DIRECT=[
    ["FATAL FRAME: Maiden of Black Water",49.99,"Fatal Frame: Maiden Of Black Water","Playstation 4"],
    ["Felix the Cat",34.52,"Felix the Cat","Playstation 4"],
    ["Manifold Garden",38.58,"Manifold Garden","JP Playstation 4"],
    ["Mantis Burn Racing",60.97,"Mantis Burn Racing","JP Playstation 4"],
    ["My Girlfriend is a Mermaid!? Refine",32.31,"My Girlfriend is a Mermaid!? Refine","JP Playstation 4"],
    ["PowerWash Simulator",14.88,"Powerwash Simulator","PAL Playstation 4"],
    ["Quake",29.99,"Quake","Playstation 4"],
    ["Silence",13.19,"Silence","PAL Playstation 4"],
    ["World of Warriors",4.76,"World of Warriors","PAL Playstation 4"]
  ];
  let tries=0;
  const apply=()=>{
    tries++;
    if(typeof byId==='undefined'||typeof stateCache==='undefined'||!stateCache||typeof saveState!=='function'||typeof pcNormTitle!=='function'){if(tries<120)setTimeout(apply,100);return;}
    const map=new Map((stateCache.prices||[]).map(p=>[pcNormTitle(p.t),p]));let added=0;
    const titleMap=new Map();for(const x of byId.values())if(x&&x.title)titleMap.set(pcNormTitle(x.title),x);
    for(const [t,m,pc,c] of DIRECT){const x=titleMap.get(pcNormTitle(t));if(!x||x.set!=='INCLUDED')continue;const k=pcNormTitle(x.title);if(map.has(k))continue;map.set(k,{t:x.title,m,s:+(m*.70).toFixed(2),g:+(m*.85).toFixed(2),x:+(m*1.10).toFixed(2),pc,c,source:'PriceCharting verified — Data handoff batch 013'});added++;}
    if(added){stateCache={...stateCache,version:19,prices:[...map.values()].sort((a,b)=>a.t.localeCompare(b.t)),priceSupplement:'2026-12-11-batch-013'};saveState(stateCache);if(typeof resetBrowse==='function')resetBrowse();}
    window.SHELFCHECK_PRICE_BATCH_013={verifiedIdentityPrices:DIRECT.length,added,total:(stateCache.prices||[]).length};
  };
  apply();
})();
