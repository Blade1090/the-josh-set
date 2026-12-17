// ShelfCheck pricing — batch 018 (Data Batches 020-037, 2026-12-17).
//
// Single-identity packages from census-data-batches-020-037-v001.js. CIB / complete prices read on each package's exact PriceCharting
// PS4 / PAL / JP product page on 2026-12-17 by the price-refresh verification pass (edition, console and, where the page shows one,
// barcode matched). A price is used only when the page shows real CIB sales. NOT used, left PRICE PENDING (see the ledger): pages
// with no prices, ambiguous matches, PriceCharting's algorithmic CIB estimates with 0 CIB sales ("rare"), and CIB-above-New figures
// resting on one old sale. Rows marked thin rest on 1-2 CIB sales. Guarded exactly like every prior batch file: only fills a title
// with no existing price. Multi-game packages are priced product-level (Model A, price-product-inherited-v086.js).
(()=>{
  const DIRECT=[
    ["Fishing: North Atlantic",20.66,"Fishing North Atlantic: Complete Edition","PAL Playstation 4"],
    ["Red Wings: Aces of the Sky",36.32,"Red Wings: Aces of the Sky [Baron Edition]","PAL Playstation 4"],
    ["Expeditions: A MudRunner Game",25.65,"Expeditions: A MudRunner Game","PAL Playstation 4"],
    ["Shady Part of Me",49.99,"Shady Part of Me","Playstation 4"],
    ["Plumbers Don't Wear Ties",29.99,"Plumbers Don't Wear Ties: Definitive Edition","Playstation 4"], // thin: 1-2 CIB sales
    ["River City Girls Zero",26.09,"River City Girls Zero","Playstation 4"],
    ["Terminal Velocity: Boosted Edition",56.3,"Terminal Velocity: Boosted Edition","Playstation 4"], // thin: 1-2 CIB sales
    ["Willy Jetman: Astromonkey's Revenge",17.27,"Willy Jetman: Astromonkey's Revenge [Sweeper Edition]","PAL Playstation 4"],
    ["Formula Retro Racing: World Tour",20.17,"Formula Retro Racing: World Tour [Special Edition]","PAL Playstation 4"], // thin: 1-2 CIB sales
    ["Phantom Brave: The Lost Hero",28,"Phantom Brave: The Lost Hero: Deluxe Edition","Playstation 4"],
    ["Front Mission 1st: Remake",52.75,"Front Mission 1st Remake","JP Playstation 4"],
    ["Gnosia",28.02,"Gnosia","JP Playstation 4"], // thin: 1-2 CIB sales
    ["Phantom Breaker: Omnia",53.37,"Phantom Breaker: Omnia","Playstation 4"],
    ["UnMetal",41.27,"Unmetal","PAL Playstation 4"], // thin: 1-2 CIB sales
    ["The Tartarus Key",43.6,"The Tartarus Key","PAL Playstation 4"],
    ["Steel Assault",43,"Steel Assault","Playstation 4"],
    ["Skinny & Franko: Fists of Violence",41,"Skinny And Franko: Fists Of Violence","Playstation 4"],
    ["Trip World DX",16.6,"Trip World DX","Playstation 4"], // thin: 1-2 CIB sales
    ["Going Under",30.67,"Going Under","Playstation 4"],
    ["Midnight Fight Express",44.51,"Midnight Fight Express","Playstation 4"],
    ["Nightmare Reaper",41.5,"Nightmare Reaper","Playstation 4"],
    ["Liege Dragon",23.78,"Liege Dragon","Playstation 4"], // thin: 1-2 CIB sales
    ["Monster Viator",17.99,"Monster Viator","Playstation 4"],
    ["Jupiter & Mars",24.99,"Jupiter & Mars","Playstation 4"],
    ["Emergency Call - The Attack Squad",23.4,"Emergency Call - The Attack Squad","PAL Playstation 4"],
    ["Jagged Alliance 3",11.2,"Jagged Alliance 3","PAL Playstation 4"], // thin: 1-2 CIB sales
    ["Morbid: The Seven Acolytes",90.37,"Morbid: The Seven Acolytes","PAL Playstation 4"],
    ["Tokyo Psychodemic",27,"Tokyo Psychodemic","JP Playstation 4"], // thin: 1-2 CIB sales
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
