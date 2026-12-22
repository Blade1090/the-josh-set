// ShelfCheck pricing — batch 020 (Data Scout batches 038-062, 2026-12-21).
//
// Single-identity packages from census-data-batches-038-062-v001.js. CIB / complete prices read on each package's exact PriceCharting
// PS4 / PAL / JP / Asian English product page on 2026-12-21 (edition, console and, where the page shows one, barcode matched). A price is
// used only when the page shows real CIB sales. NOT used, left PRICE PENDING (see scout/price-cover-results.json): pages with no prices,
// barcode/edition/console mismatches, algorithmic CIB estimates with 0 CIB sales, and identities with no PriceCharting page. Rows marked
// thin rest on 1-2 CIB sales. Guarded exactly like every prior batch file: only fills a title with no existing price. Multi-game
// packages are priced product-level (Model A, price-product-inherited-v086.js). Numbered 020 because batch 019 is on the
// collector-features development branch.
(()=>{
  const DIRECT=[
    ["Kowloon High-School Chronicle",19.65,"Kowloon High-School Chronicle","PAL Playstation 4"], // thin: 2 CIB sales
    ["TheNightfall",30.9,"The Truth Is Out There: Mystery Adventure Pack","PAL Playstation 4"],
    ["The Jackbox Party Pack 7",9.97,"The Jackbox Party Pack 7","Playstation 4"],
    ["Space Blaze",48.84,"Space Blaze","PAL Playstation 4"], // added 2026-12-22 (curator item 36): PEGI box (EAN 4020636136238) of the same disc code CUSA-13708; 7 CIB sales
    ["Starsand",12.76,"Starsand","Playstation 4"], // added 2026-12-22: US edition (UPC 850047777096, sold by GameStop US), 7 CIB sales
    ["Numantia",13.65,"Numantia","PAL Playstation 4"],
    ["Reverie Knights Tactics",4.73,"Reverie Knights Tactics","PAL Playstation 4"],
    ["Road Maintenance Simulator",22.93,"Road Maintenance Simulator","PAL Playstation 4"],
    ["Silver Chains",89.66,"Silver Chains","PAL Playstation 4"],
    ["Sublevel Zero Redux",23.09,"Sublevel Zero Redux","PAL Playstation 4"],
    ["The Long Journey Home",15.13,"The Long Journey Home","PAL Playstation 4"],
    ["Steredenn: Binary Stars",34.56,"Steredenn: Binary Stars","PAL Playstation 4"],
    ["Super Crazy Rhythm Castle",7.39,"Super Crazy Rhythm Castle","PAL Playstation 4"], // thin: 1 CIB sale
    ["The Long Reach",25.57,"The Long Reach","PAL Playstation 4"],
    ["Fairy Tail 2",34.99,"Fairy Tail 2","Playstation 4"],
    ["Syberia: The World Before",28.97,"Syberia: The World Before [20 Years Edition]","PAL Playstation 4"],
    ["The Smurfs: Dreams",33.26,"The Smurfs: Dreams [Reverie Edition]","PAL Playstation 4"], // thin: 1 CIB sale
    ["Train Sim World 4",29.37,"Train Sim World 4 [Flying Scotsman Centenary Edition]","PAL Playstation 4"],
    ["Truck & Logistics Simulator",19.9,"Truck & Logistics Simulator","PAL Playstation 4"],
    ["Leisure Suit Larry: Wet Dreams Don't Dry",29.99,"Leisure Suit Larry: Wet Dreams Don't Dry","PAL Playstation 4"],
    ["Professional Construction: The Simulation",23.78,"Professional Construction The Simulation","Playstation 4"],
    ["Farmers vs. Zombies",10.25,"Farmers vs Zombies","PAL Playstation 4"],
    ["Speaking Simulator",14.14,"Speaking Simulator","Playstation 4"],
    ["The Addams Family: Mansion Mayhem",18.12,"The Addams Family: Mansion Mayhem","PAL Playstation 4"],
    ["The Walking Dead: Destinies",16.11,"The Walking Dead: Destinies","PAL Playstation 4"],
    ["Legendary Eleven",15.29,"Legendary Eleven","PAL Playstation 4"],
    ["FINAL FANTASY TACTICS - The Ivalice Chronicles",63.5,"Final Fantasy Tactics: The Ivalice Chronicles: Deluxe Edition","JP Playstation 4"], // thin: 2 CIB sales
    ["The Bluecoats: North & South",4.41,"The Bluecoats: North & South","PAL Playstation 4"],
    ["Story of a Gladiator",14.99,"Story of a Gladiator","Playstation 4"],
    ["Taxi Driver: The Simulation",15.76,"Taxi Driver The Simulation","PAL Playstation 4"],
    ["Pixel Heroes: Byte & Magic",34.08,"Pixel Heroes: Byte & Magic","PAL Playstation 4"], // thin: 2 CIB sales
    ["Siralim 3",19.99,"Siralim 3","Playstation 4"],
    ["The Eternal Castle [REMASTERED]",15.5,"The Eternal Castle Remastered","Playstation 4"], // thin: 1 CIB sale
    ["Trulon: The Shadow Engine",26.72,"Trulon: The Shadow Engine","PAL Playstation 4"], // thin: 1 CIB sale
    ["Speed Limit",24.65,"Speed Limit","PAL Playstation 4"],
    ["Super Toy Cars 2",15.07,"Super Toy Cars 2: Ultimate Racing","PAL Playstation 4"],
    ["Takotan",30.65,"Takotan","PAL Playstation 4"],
    ["Pig Eat Ball",8.98,"Pig Eat Ball","Playstation 4"],
    ["Summer in Mara",23.29,"Summer in Mara","PAL Playstation 4"], // thin: 1 CIB sale
    ["Super Meat Boy Forever",27.11,"Super Meat Boy Forever","Playstation 4"],
    ["Tunche",45.99,"Tunche","Playstation 4"],
    ["Restless Night",14.99,"Restless Night","Playstation 4"], // thin: 1 CIB sale
    ["Police Chase",16.36,"Police Chase","PAL Playstation 4"],
    ["Stardust Galaxy Warriors: Stellar Climax",31.96,"Stardust Galaxy Warriors","PAL Playstation 4"],
    ["The Inner World",9.3,"The Inner World","PAL Playstation 4"],
    ["Realms of Arkania: Star Trail",33.87,"Realms of Arkania: Star Trail","PAL Playstation 4"],
    ["Mount & Blade: Warband",13.56,"Mount & Blade Warband","PAL Playstation 4"],
    ["WRATH: Aeon of Ruin",21.3,"Wrath: Aeon Of Ruin","PAL Playstation 4"]
  ];
  let tries=0;
  const apply=()=>{
    tries++;
    if(typeof byId==='undefined'||typeof stateCache==='undefined'||!stateCache||typeof saveState!=='function'||typeof pcNormTitle!=='function'){if(tries<120)setTimeout(apply,100);return;}
    const map=new Map((stateCache.prices||[]).map(p=>[pcNormTitle(p.t),p]));let added=0;
    const titleMap=new Map();for(const x of byId.values())if(x&&x.title)titleMap.set(pcNormTitle(x.title),x);
    for(const [t,m,pc,c] of DIRECT){const x=titleMap.get(pcNormTitle(t));if(!x||x.set!=='INCLUDED')continue;const k=pcNormTitle(x.title);if(map.has(k))continue;map.set(k,{t:x.title,m,s:+(m*.70).toFixed(2),g:+(m*.85).toFixed(2),x:+(m*1.10).toFixed(2),pc,c,source:'PriceCharting verified — Data Scout 038-062 (price batch 020)'});added++;}
    if(added){stateCache={...stateCache,version:19,prices:[...map.values()].sort((a,b)=>a.t.localeCompare(b.t)),priceSupplement:'2026-12-21-batch-020'};saveState(stateCache);if(typeof resetBrowse==='function')resetBrowse();}
    window.SHELFCHECK_PRICE_BATCH_020={verifiedIdentityPrices:DIRECT.length,added,total:(stateCache.prices||[]).length};
  };
  apply();
})();
