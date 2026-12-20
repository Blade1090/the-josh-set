// ShelfCheck pricing — batch 019 (missing-price research, 2026-12-20).
//
// The QC audit listed 31 INCLUDED identities with no price. Research found each exact PriceCharting PS4 / PAL / JP /
// Asian English product page; tools re-fetched every page on 2026-12-20 and parsed the CIB price and CIB sales volume.
// Same rule as batch 018: a price is used only when the page shows real CIB sales. NOT used, left PRICE PENDING
// (research/sunday-2026-12-20/missing-price-cover-results.json): 16 pages whose CIB figure is PriceCharting's estimate
// ("rare", 0 CIB sales), 4 pages with no data, 2 with no page. Rows marked thin rest on 1-2 CIB sales. Guarded like every
// prior batch file: only fills a title with no existing price.
(()=>{
  const DIRECT=[
    ["We Love Katamari REROLL+ Royal Reverie",22.49,"We Love Katamari Reroll + Royal Reverie","Playstation 4"], // thin: 1-2 CIB sales
    ["Kamen Rider: Memory of Heroez",52.49,"Kamen Rider: Memory Of Heroez","Playstation 4"],
    ["Shiny",41.9,"Shiny","Playstation 4"],
    ["GRIME",58.77,"Grime","Asian English Playstation 4"], // thin: 1-2 CIB sales
    ["Kamen Rider: Climax Fighters",30.95,"Kamen Rider: Climax Fighters","JP Playstation 4"],
    ["Knights of Pen & Paper +1 Deluxier Edition",35.17,"Knights of Pen & Paper +1 Deluxier Edition","PAL Playstation 4"], // thin: 1-2 CIB sales
    ["Night Slashers: Remake",41.03,"Night Slashers: Remake","JP Playstation 4"], // thin: 1-2 CIB sales
    ["Stonefly",25.41,"Stonefly","PAL Playstation 4"], // thin: 1-2 CIB sales
    ["Lovecraft's Untold Stories",48.23,"Lovecraft's Untold Stories","PAL Playstation 4"],
  ];
  let tries=0;
  const apply=()=>{
    tries++;
    if(typeof byId==='undefined'||typeof stateCache==='undefined'||!stateCache||typeof saveState!=='function'||typeof pcNormTitle!=='function'){if(tries<120)setTimeout(apply,100);return;}
    const map=new Map((stateCache.prices||[]).map(p=>[pcNormTitle(p.t),p]));let added=0;
    const titleMap=new Map();for(const x of byId.values())if(x&&x.title)titleMap.set(pcNormTitle(x.title),x);
    for(const [t,m,pc,c] of DIRECT){const x=titleMap.get(pcNormTitle(t));if(!x||x.set!=='INCLUDED')continue;const k=pcNormTitle(x.title);if(map.has(k))continue;map.set(k,{t:x.title,m,s:+(m*.70).toFixed(2),g:+(m*.85).toFixed(2),x:+(m*1.10).toFixed(2),pc,c,source:'PriceCharting verified — missing-price research 2026-12-20'});added++;}
    if(added){stateCache={...stateCache,version:19,prices:[...map.values()].sort((a,b)=>a.t.localeCompare(b.t)),priceSupplement:'2026-12-20-batch-019'};saveState(stateCache);if(typeof resetBrowse==='function')resetBrowse();}
    window.SHELFCHECK_PRICE_BATCH_019={verifiedIdentityPrices:DIRECT.length,added,total:(stateCache.prices||[]).length};
  };
  apply();
})();
