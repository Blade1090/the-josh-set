// ShelfCheck pricing — batch 018 (Data Batches 020-037, 2026-12-17).
//
// Single-identity packages from census-data-batches-020-037-v001.js. CIB / complete prices as shown on each package's PriceCharting
// PS4 / PAL product page when read by the independent verification pass on 2026-12-17 (Claude itself cannot fetch PriceCharting from
// this machine: Cloudflare challenge). Not re-fetched; a PriceCharting refresh is recommended before deploy. Values that looked like
// listing prices (x.99) and search-snippet-only values were NOT used and stay PRICE PENDING (see the ledger). Guarded exactly like
// every prior batch file: only fills a title with no existing price. Multi-game packages are priced product-level (Model A).
(()=>{
  const DIRECT=[
    ["Save Me Mr. Tako",23.04,"Save Me Mr. Tako [Definitive Edition]","Playstation 4"],
    ["River City Girls Zero",26.09,"River City Girls Zero","Playstation 4"],
    ["Terminal Velocity: Boosted Edition",56.3,"Terminal Velocity: Boosted Edition","Playstation 4"],
    ["Shantae Advance: Risky Revolution",48.45,"Shantae Advance: Risky Revolution","Playstation 4"],
    ["Phantom Breaker: Omnia",53.37,"Phantom Breaker: Omnia","Playstation 4"],
    ["Steel Assault",43,"Steel Assault","Playstation 4"],
    ["Sword of Elpisia",27.84,"Sword of Elpisia","Playstation 4"],
    ["Skinny & Franko: Fists of Violence",41,"Skinny & Franko: Fists of Violence","Playstation 4"],
    ["Trip World DX",16.6,"Trip World DX","Playstation 4"],
    ["Going Under",30.67,"Going Under","Playstation 4"],
    ["Midnight Fight Express",44.51,"Midnight Fight Express","Playstation 4"],
    ["Nightmare Reaper",41.5,"Nightmare Reaper","Playstation 4"],
    ["Ninja Five-O",30.32,"Ninja Five-O","Playstation 4"],
    ["Liege Dragon",23.78,"Liege Dragon","Playstation 4"],
    ["Knights of Pen & Paper +1 Deluxier Edition",35.17,"Knights of Pen & Paper +1 Deluxier Edition","PAL Playstation 4"],
    ["UnMetal",41.27,"UnMetal","PAL Playstation 4"],
    ["Emergency Call - The Attack Squad",23.4,"Emergency Call - The Attack Squad","PAL Playstation 4"],
    ["Morbid: The Seven Acolytes",73.46,"Morbid: The Seven Acolytes","PAL Playstation 4"]
  ];
  let tries=0;
  const apply=()=>{
    tries++;
    if(typeof byId==='undefined'||typeof stateCache==='undefined'||!stateCache||typeof saveState!=='function'||typeof pcNormTitle!=='function'){if(tries<120)setTimeout(apply,100);return;}
    const map=new Map((stateCache.prices||[]).map(p=>[pcNormTitle(p.t),p]));let added=0;
    const titleMap=new Map();for(const x of byId.values())if(x&&x.title)titleMap.set(pcNormTitle(x.title),x);
    for(const [t,m,pc,c] of DIRECT){const x=titleMap.get(pcNormTitle(t));if(!x||x.set!=='INCLUDED')continue;const k=pcNormTitle(x.title);if(map.has(k))continue;map.set(k,{t:x.title,m,s:+(m*.70).toFixed(2),g:+(m*.85).toFixed(2),x:+(m*1.10).toFixed(2),pc,c,source:'PriceCharting verified — Data batches 020-037 (price batch 018)'});added++;}
    if(added){stateCache={...stateCache,version:19,prices:[...map.values()].sort((a,b)=>a.t.localeCompare(b.t)),priceSupplement:'2026-12-17-batch-018'};saveState(stateCache);if(typeof resetBrowse==='function')resetBrowse();}
    window.SHELFCHECK_PRICE_BATCH_018={verifiedIdentityPrices:DIRECT.length,added,total:(stateCache.prices||[]).length};
  };
  apply();
})();
