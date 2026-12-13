// ShelfCheck pricing — batch 015 (Data Batch 003, 2026-12-12).
//
// Single-identity packages from census-data-batch-003-v001.js, priced from the opened PriceCharting
// PS4 / PAL / JP product pages cited in their evidence (CIB / complete price, retrieved 2026-12-12).
// Guarded exactly like every prior batch file: only fills a title with no existing price.
// Metal Gear Solid: Master Collection Vol. 1 is a five-game disc, so its price is product-level only
// (price-product-inherited-v086.js, Model A) and is never copied per game here.
(()=>{
  // Fuga: Melodies of Steel 1-3 have no PriceCharting PS4 page yet (newly shipped Limited Run Games release); they stay
  // PRICE PENDING rather than borrowing the publisher's retail price.
  const DIRECT=[
    ["Super Kickers League",9.91,"Super Kickers League Ultimate","PAL Playstation 4"]
  ];
  let tries=0;
  const apply=()=>{
    tries++;
    if(typeof byId==='undefined'||typeof stateCache==='undefined'||!stateCache||typeof saveState!=='function'||typeof pcNormTitle!=='function'){if(tries<120)setTimeout(apply,100);return;}
    const map=new Map((stateCache.prices||[]).map(p=>[pcNormTitle(p.t),p]));let added=0;
    const titleMap=new Map();for(const x of byId.values())if(x&&x.title)titleMap.set(pcNormTitle(x.title),x);
    for(const [t,m,pc,c] of DIRECT){const x=titleMap.get(pcNormTitle(t));if(!x||x.set!=='INCLUDED')continue;const k=pcNormTitle(x.title);if(map.has(k))continue;map.set(k,{t:x.title,m,s:+(m*.70).toFixed(2),g:+(m*.85).toFixed(2),x:+(m*1.10).toFixed(2),pc,c,source:'PriceCharting verified — Data batch 003 (price batch 015)'});added++;}
    if(added){stateCache={...stateCache,version:19,prices:[...map.values()].sort((a,b)=>a.t.localeCompare(b.t)),priceSupplement:'2026-12-12-batch-015'};saveState(stateCache);if(typeof resetBrowse==='function')resetBrowse();}
    window.SHELFCHECK_PRICE_BATCH_015={verifiedIdentityPrices:DIRECT.length,added,total:(stateCache.prices||[]).length};
  };
  apply();
})();
