// ShelfCheck pricing — batch 014 (Data Batch 002, 2026-12-11).
//
// Single-identity packages from census-data-batch-002-v001.js, priced from the opened PriceCharting
// PS4 / PAL / JP product pages cited in their evidence (CIB / complete price, retrieved 2026-12-11).
// Guarded exactly like every prior batch file: only fills a title with no existing price.
// The Great Ace Attorney Chronicles is a two-game disc, so its price is product-level only
// (price-product-inherited-v086.js, Model A) and is never copied per game here.
(()=>{
  const DIRECT=[
    ["Kizuna AI - Touch the Beat!",52.80,"Kizuna AI: Touch the Beat","JP Playstation 4"],
    ["Super Stardust Ultra",10.31,"Super Stardust Ultra VR","PAL Playstation 4"],
    ["ZOMBI",12.90,"Zombi","PAL Playstation 4"]
  ];
  let tries=0;
  const apply=()=>{
    tries++;
    if(typeof byId==='undefined'||typeof stateCache==='undefined'||!stateCache||typeof saveState!=='function'||typeof pcNormTitle!=='function'){if(tries<120)setTimeout(apply,100);return;}
    const map=new Map((stateCache.prices||[]).map(p=>[pcNormTitle(p.t),p]));let added=0;
    const titleMap=new Map();for(const x of byId.values())if(x&&x.title)titleMap.set(pcNormTitle(x.title),x);
    for(const [t,m,pc,c] of DIRECT){const x=titleMap.get(pcNormTitle(t));if(!x||x.set!=='INCLUDED')continue;const k=pcNormTitle(x.title);if(map.has(k))continue;map.set(k,{t:x.title,m,s:+(m*.70).toFixed(2),g:+(m*.85).toFixed(2),x:+(m*1.10).toFixed(2),pc,c,source:'PriceCharting verified — Data batch 002 (price batch 014)'});added++;}
    if(added){stateCache={...stateCache,version:19,prices:[...map.values()].sort((a,b)=>a.t.localeCompare(b.t)),priceSupplement:'2026-12-11-batch-014'};saveState(stateCache);if(typeof resetBrowse==='function')resetBrowse();}
    window.SHELFCHECK_PRICE_BATCH_014={verifiedIdentityPrices:DIRECT.length,added,total:(stateCache.prices||[]).length};
  };
  apply();
})();
