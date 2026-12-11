// ShelfCheck pricing — batch 012 (Data physical-omissions handoff Batch B, 2026-12-11).
//
// Single-identity packages from census-data-handoff-b-v001.js, priced from the same opened PriceCharting
// PS4 / PAL / JP / Asian-English product pages used as their physical evidence (CIB / complete price).
// Multi-identity packages are priced once at product level in price-product-inherited-v086.js (Model A), never
// copied onto each game. Guarded exactly like every prior batch file: only fills a title with no existing price.
(()=>{
  const DIRECT=[
    ["Autobahn Police Simulator 2",14.19,"Autobahn Police Simulator 2","PAL Playstation 4"],
    ["Autobahn Police Simulator 3",21.91,"Autobahn Police Simulator 3","PAL Playstation 4"],
    ["Bus Driver Simulator",24.08,"Bus Driver Simulator","PAL Playstation 4"],
    ["Carto",19.99,"Carto","Playstation 4"],
    ["Chaos on Deponia",13.7,"Chaos on Deponia","PAL Playstation 4"],
    ["Damascus Gear: Operation Tokyo HD Edition",19.8,"Damascus Gear Operation Tokyo HD Edition","Playstation 4"],
    ["Dead or School",39.81,"Dead or School","PAL Playstation 4"],
    ["Death end re;Quest: Code Z",36.21,"Death End Re;Quest Code Z","Playstation 4"],
    ["Doraemon Story of Seasons",11.99,"Doraemon: Story Of Seasons","PAL Playstation 4"],
    ["Dragon Fantasy: The Volumes of Westeria",23.06,"Dragon Fantasy: The Volumes of Westeria","Playstation 4"],
    ["Dungeons II",11.59,"Dungeons 2","PAL Playstation 4"],
    ["Dungreed",23.95,"Dungreed","Playstation 4"],
    ["Far Cry 3: Blood Dragon: Classic Edition",49.99,"Far Cry 3: Blood Dragon: Classic Edition","Playstation 4"],
    ["Get Even",16.53,"Get Even","PAL Playstation 4"],
    ["Graven",34.99,"Graven","Playstation 4"],
    ["Gunvolt Chronicles: Luminous Avenger iX 2",37.86,"Gunvolt Chronicles: Luminous Avenger iX 2","Playstation 4"],
    ["Leisure Suit Larry: Wet Dreams Dry Twice",34.89,"Leisure Suit Larry: Wet Dreams Dry Twice","PAL Playstation 4"],
    ["Little Witch Nobeta",40.45,"Little Witch Nobeta","Playstation 4"],
    ["Might & Magic: Clash of Heroes – Definitive Edition",24.44,"Might & Magic: Clash Of Heroes Definitive Edition","Playstation 4"],
    ["Monochrome Mobius: Rights and Wrongs Forgotten",31.57,"Monochrome Mobius: Rights and Wrongs Forgotten: Deluxe Edition","PAL Playstation 4"],
    ["Monster Jam Steel Titans",10.26,"Monster Jam Steel Titans","Playstation 4"],
    ["Nickelodeon Kart Racers 3: Slime Speedway",12.99,"Nickelodeon Kart Racers 3: Slime Speedway","Playstation 4"],
    ["Oninaki",20.17,"Oninaki","PAL Playstation 4"],
    ["Paperman: Adventure Delivered",8.99,"Paperman: Adventure Delivered","PAL Playstation 4"],
    ["Pilot Sports",15.72,"Pilot Sports","PAL Playstation 4"],
    ["PONG Quest",20.67,"Pong Quest","Playstation 4"],
    ["Road to Guangdong",7.82,"Road to Guangdong","PAL Playstation 4"],
    ["Shadow Man Remastered",55.17,"Shadow Man Remastered","Playstation 4"],
    ["Shadow Warrior 3: Definitive Edition",21.42,"Shadow Warrior 3: Definitive Edition","PAL Playstation 4"],
    ["Sonic Racing: CrossWorlds",56.17,"Sonic Racing: CrossWorlds","Playstation 4"],
    ["State of Mind",17.9,"State of Mind","PAL Playstation 4"],
    ["Super Robot Wars T",32,"Super Robot Wars T","Asian English Playstation 4"],
    ["Super Robot Wars V",44.5,"Super Robot Wars V","Asian English Playstation 4"],
    ["Super Robot Wars X",40.76,"Super Robot Wars X","Asian English Playstation 4"],
    ["The King of Fighters 2002 Unlimited Match",47.43,"King of Fighters 2002 Unlimited Match","Playstation 4"],
    ["The Legend of Tianding",32.63,"The Legend of Tianding","Playstation 4"],
    ["Treasures of the Aegean",9.22,"Treasures of the Aegean","Playstation 4"],
    ["TSUKIHIME -A piece of blue glass moon-",190.47,"Tsukihime: A Piece Of Blue Glass Moon [Limited Edition]","Playstation 4"],
    ["Windjammers 2",32.99,"Windjammers 2","Playstation 4"],
    ["Wonder Boy: Asha in Monster World",14.16,"Wonder Boy: Asha in Monster World","Playstation 4"]
  ];
  let tries=0;
  const apply=()=>{
    tries++;
    if(typeof byId==='undefined'||typeof stateCache==='undefined'||!stateCache||typeof saveState!=='function'||typeof pcNormTitle!=='function'){if(tries<120)setTimeout(apply,100);return;}
    const map=new Map((stateCache.prices||[]).map(p=>[pcNormTitle(p.t),p]));let added=0;
    const titleMap=new Map();for(const x of byId.values())if(x&&x.title)titleMap.set(pcNormTitle(x.title),x);
    for(const [t,m,pc,c] of DIRECT){const x=titleMap.get(pcNormTitle(t));if(!x||x.set!=='INCLUDED')continue;const k=pcNormTitle(x.title);if(map.has(k))continue;map.set(k,{t:x.title,m,s:+(m*.70).toFixed(2),g:+(m*.85).toFixed(2),x:+(m*1.10).toFixed(2),pc,c,source:'PriceCharting verified — Data handoff batch 012'});added++;}
    if(added){stateCache={...stateCache,version:19,prices:[...map.values()].sort((a,b)=>a.t.localeCompare(b.t)),priceSupplement:'2026-12-11-batch-012'};saveState(stateCache);if(typeof resetBrowse==='function')resetBrowse();}
    window.SHELFCHECK_PRICE_BATCH_012={verifiedIdentityPrices:DIRECT.length,added,total:(stateCache.prices||[]).length};
  };
  apply();
})();
