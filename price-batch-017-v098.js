// ShelfCheck pricing — batch 017 (Data Batches 015-019, 2026-12-14).
//
// Single-identity packages from census-data-batches-015-019-v001.js, priced from the PriceCharting PS4 / PAL product pages matched to each
// package (CIB / complete price, retrieved 2026-12-14; barcode-matched where PriceCharting's search resolves the barcode, otherwise an
// exact package-title match, recorded per package in the ledger). Every CIB is within 1.5x of the new price (no thin-sales outliers held).
// Guarded exactly like every prior batch file: only fills a title with no existing price (so the Neptunia VS Titan Dogoo row is a no-op
// if 2661 is already priced). Multi-game packages are priced product-level only (price-product-inherited-v086.js, Model A).
(()=>{
  const DIRECT=[
    ["Neptunia VS Titan Dogoo", 13.47, "Neptunia Riders VS Dogoos", "Playstation 4"],
    ["Dead Synchronicity: Tomorrow Comes Today", 15.03, "Dead Synchronicity Tomorrow Comes Today", "PAL Playstation 4"],
    ["Elden Ring Nightreign", 24.85, "Elden Ring Nightreign", "PAL Playstation 4"],
    ["Crown Trick", 31.92, "Crown Trick [Special Edition]", "PAL Playstation 4"],
    ["Fashion Police Squad", 37.49, "Fashion Police Squad", "Playstation 4"],
    ["Flynn: Son of Crimson", 64.26, "Flynn: Son of Crimson", "PAL Playstation 4"],
    ["Forgive Me Father", 37.2, "Forgive Me Father", "PAL Playstation 4"],
    ["Curse of the Dead Gods", 55.0, "Curse of the Dead Gods", "Playstation 4"],
    ["Earthion", 37.67, "Earthion", "Playstation 4"],
    ["CATAN: Console Edition", 5.58, "Catan: Console Edition [Super Deluxe]", "PAL Playstation 4"],
    ["Colossus Down", 15.32, "Colossus Down", "PAL Playstation 4"],
    ["DARQ", 27.04, "Darq Complete Edition", "Playstation 4"],
    ["TramSim: Console Edition", 39.23, "Tram Sim: Console Edition [Deluxe Edition]", "PAL Playstation 4"],
    ["Liftoff: Drone Racing", 13.45, "Liftoff: Drone Racing [Deluxe Edition]", "PAL Playstation 4"]
  ];
  let tries=0;
  const apply=()=>{
    tries++;
    if(typeof byId==='undefined'||typeof stateCache==='undefined'||!stateCache||typeof saveState!=='function'||typeof pcNormTitle!=='function'){if(tries<120)setTimeout(apply,100);return;}
    const map=new Map((stateCache.prices||[]).map(p=>[pcNormTitle(p.t),p]));let added=0;
    const titleMap=new Map();for(const x of byId.values())if(x&&x.title)titleMap.set(pcNormTitle(x.title),x);
    for(const [t,m,pc,c] of DIRECT){const x=titleMap.get(pcNormTitle(t));if(!x||x.set!=='INCLUDED')continue;const k=pcNormTitle(x.title);if(map.has(k))continue;map.set(k,{t:x.title,m,s:+(m*.70).toFixed(2),g:+(m*.85).toFixed(2),x:+(m*1.10).toFixed(2),pc,c,source:'PriceCharting verified — Data batches 015-019 (price batch 017)'});added++;}
    if(added){stateCache={...stateCache,version:19,prices:[...map.values()].sort((a,b)=>a.t.localeCompare(b.t)),priceSupplement:'2026-12-14-batch-017'};saveState(stateCache);if(typeof resetBrowse==='function')resetBrowse();}
    window.SHELFCHECK_PRICE_BATCH_017={verifiedIdentityPrices:DIRECT.length,added,total:(stateCache.prices||[]).length};
  };
  apply();
})();
