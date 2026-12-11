// ShelfCheck pricing — batch 011 (Data physical-omissions handoff Batch A, 2026-12-11).
//
// Single-identity packages from census-data-handoff-a-v001.js, priced from the same opened PriceCharting
// PS4 / PAL / JP / Asian-English product pages used as their physical evidence (CIB / complete price).
// Multi-identity packages are priced once at product level in price-product-inherited-v086.js (Model A), never
// copied onto each game. Guarded exactly like every prior batch file: only fills a title with no existing price.
(()=>{
  const DIRECT=[
    ["9 Monkeys of Shaolin",19.6,"9 Monkeys of Shaolin","PAL Playstation 4"],
    ["BQM: BlockQuest Maker – Complete Edition",21.1,"BQM Block Quest Maker: Complete Edition","JP Playstation 4"],
    ["Calamity Angels: Special Delivery",25.38,"Calamity Angels: Special Delivery","Playstation 4"],
    ["Death Come True",28.36,"Death Come True","JP Playstation 4"],
    ["Guilty Gear -Strive-",34.24,"Guilty Gear: Strive","Playstation 4"],
    ["Kyurinaga's Revenge",12.9,"Kyurinaga's Revenge","PAL Playstation 4"],
    ["Metal Slug Tactics",35.77,"Metal Slug Tactics","PAL Playstation 4"],
    ["Song of Horror",77.95,"Song of Horror [Deluxe Edition]","PAL Playstation 4"],
    ["Songbird Symphony",7.26,"Songbird Symphony","PAL Playstation 4"],
    ["Subnautica: Below Zero",17.54,"Subnautica: Below Zero","Playstation 4"]
  ];
  let tries=0;
  const apply=()=>{
    tries++;
    if(typeof byId==='undefined'||typeof stateCache==='undefined'||!stateCache||typeof saveState!=='function'||typeof pcNormTitle!=='function'){if(tries<120)setTimeout(apply,100);return;}
    const map=new Map((stateCache.prices||[]).map(p=>[pcNormTitle(p.t),p]));let added=0;
    const titleMap=new Map();for(const x of byId.values())if(x&&x.title)titleMap.set(pcNormTitle(x.title),x);
    for(const [t,m,pc,c] of DIRECT){const x=titleMap.get(pcNormTitle(t));if(!x||x.set!=='INCLUDED')continue;const k=pcNormTitle(x.title);if(map.has(k))continue;map.set(k,{t:x.title,m,s:+(m*.70).toFixed(2),g:+(m*.85).toFixed(2),x:+(m*1.10).toFixed(2),pc,c,source:'PriceCharting verified — Data handoff batch 011'});added++;}
    if(added){stateCache={...stateCache,version:19,prices:[...map.values()].sort((a,b)=>a.t.localeCompare(b.t)),priceSupplement:'2026-12-11-batch-011'};saveState(stateCache);if(typeof resetBrowse==='function')resetBrowse();}
    window.SHELFCHECK_PRICE_BATCH_011={verifiedIdentityPrices:DIRECT.length,added,total:(stateCache.prices||[]).length};
  };
  apply();
})();
