// ShelfCheck pricing — batch 016 (Data Batches 004-014, 2026-12-13).
//
// Single-identity packages from census-data-batches-004-014-v001.js, priced from the PriceCharting PS4 / PAL / JP / Asian English
// product pages matched to each package (CIB / complete price, retrieved 2026-12-13; barcode-matched where PriceCharting lists one).
// Guarded exactly like every prior batch file: only fills a title with no existing price.
// Multi-game packages are priced product-level only (price-product-inherited-v086.js, Model A) and never copied per game here.
(()=>{
  // PRICE PENDING (documented, not invented):
  //   Earth Defense Force 6: No CIB price on the PriceCharting product.
  //   Kamen Rider: Memory of Heroez: PriceCharting product is not barcode-matched to the Asian PLAS-10736 SKU (no UPC on the page), so it is not used.
  //   Arcade Spirits: The New Challengers: CIB $60.27 is more than 1.5x the new price $33.11 (thin-sales outlier); held for review rather than published.
  //   Ankora: Lost Days & Deiland: Pocket Planet (Collector's Edition): No CIB price on the PriceCharting product.
  //   Shiny: CIB $41.90 is more than 1.5x the new price $9.48 (thin-sales outlier); held for review rather than published.
  //   GRIME: CIB $58.77 is more than 1.5x the new price $29.99 (thin-sales outlier); held for review rather than published.
  //   Kamen Rider: Climax Fighters: PriceCharting has only the Japanese SKU; the Asian English PLAS-10066 SKU is not priced, so no regional substitute is used.
  //   Nobunaga's Ambition: Awakening: No CIB price on the PriceCharting product.
  const DIRECT=[
    ["Monster Hunter Stories", 14.84, "Monster Hunter Stories Collection", "PAL Playstation 4"],
    ["Two Point Campus", 13.81, "Two Point Campus [Enrollment Edition]", "PAL Playstation 4"],
    ["Yakuza Kiwami 3", 65.22, "Yakuza Kiwami 3 & Dark Ties", "JP Playstation 4"],
    ["A Space for the Unbound", 23.77, "A Space For The Unbound", "PAL Playstation 4"],
    ["Axiom Verge 2", 35.99, "Axiom Verge 2", "Playstation 4"],
    ["Classic Racers Elite", 28.93, "Classic Racers Elite", "PAL Playstation 4"],
    ["DreadOut 2", 67.24, "Dreadout 2", "Asian English Playstation 4"],
    ["Full Metal Panic! Fight! Who Dares Wins", 140.0, "Full Metal Panic! Fight! Who Dares Wins", "Asian English Playstation 4"],
    ["River City Saga: Three Kingdoms", 22.5, "River City Saga: Three Kingdoms", "Asian English Playstation 4"],
    ["Super Robot Wars 30", 36.41, "Super Robot Wars 30", "Asian English Playstation 4"],
    ["Super Robot Wars OG: The Moon Dwellers", 119.99, "Super Robot Wars OG: The Moon Dwellers", "Asian English Playstation 4"],
    ["Hyperdimension Neptunia Re;Birth1", 34.99, "Hyperdimension Neptunia Re;Birth1", "Playstation 4"],
    ["Hyperdimension Neptunia Re;Birth2: Sisters Generation", 25.5, "Hyperdimension Neptunia Re;Birth2: Sisters Generation", "Playstation 4"],
    ["Hyperdimension Neptunia Re;Birth3: V Generation", 31.6, "Hyperdimension Neptunia Re;Birth3: V Generation", "Playstation 4"],
    ["God of Rock", 8.21, "God of Rock", "PAL Playstation 4"],
    ["Library of Ruina", 51.15, "Library Of Ruina", "JP Playstation 4"],
    ["The Legend of Heroes: Trails into Reverie", 75.0, "Legend of Heroes: Trails Into Reverie", "Playstation 4"],
    ["The Legend of Heroes: Trails through Daybreak", 79.99, "Legend Of Heroes: Trails Through Daybreak [Deluxe Edition]", "Playstation 4"],
    ["The Last Spell", 9.48, "The Last Spell", "PAL Playstation 4"],
    ["Touhou Luna Nights", 23.65, "Touhou Luna Nights", "JP Playstation 4"],
    ["Touhou Spell Carnival", 27.75, "Touhou Spell Carnival", "Playstation 4"],
    ["Trine 5: A Clockwork Conspiracy", 8.43, "Trine 5: A Clockwork Conspiracy", "PAL Playstation 4"],
    ["Astral Ascent", 22.8, "Astral Ascent", "Playstation 4"],
    ["Gravity Circuit", 28.84, "Gravity Circuit", "PAL Playstation 4"],
    ["Richman 11", 12.51, "Richman 11", "PAL Playstation 4"],
    ["Alpine - The Simulation Game", 5.95, "Alpine The Simulation Game", "PAL Playstation 4"],
    ["Fishing Sim World", 15.3, "Fishing Sim World", "PAL Playstation 4"],
    ["Hot Wheels Unleashed 2: Turbocharged", 21.37, "Hot Wheels Unleashed 2 Turbocharged", "PAL Playstation 4"],
    ["Motorcycle Club", 7.23, "Motorcycle Club", "PAL Playstation 4"],
    ["Rapala Fishing: Pro Series", 9.99, "Rapala Fishing Pro Series", "Playstation 4"],
    ["Super Bomberman R 2", 15.0, "Super Bomberman R 2", "Playstation 4"],
    ["Asterix & Obelix: Slap Them All! 2", 14.05, "Asterix & Obelix: Slap Them All! 2", "PAL Playstation 4"],
    ["Baboon!", 62.17, "Baboon", "PAL Playstation 4"],
    ["BloodRayne 2: ReVamped", 40.0, "BloodRayne 2: ReVamped", "Playstation 4"],
    ["Ken Follett's The Pillars of the Earth", 10.34, "The Pillars of the Earth", "Playstation 4"],
    ["The Karate Kid: Street Rumble", 11.66, "The Karate Kid: Street Rumble", "Playstation 4"],
    ["Train Life: A Railway Simulator", 15.43, "Train Life: A Railway Simulator", "Playstation 4"],
    ["Motor Strike: Immortal Legends", 44.62, "Motor Strike: Immortal Legends", "PAL Playstation 4"],
    ["The World of Nubla", 30.11, "World of Nubla", "PAL Playstation 4"],
    ["Asterix & Obelix XXL: Romastered", 15.49, "Asterix & Obelix XXL: Romastered", "PAL Playstation 4"],
    ["Yuoni", 10.0, "Yuoni", "Asian English Playstation 4"],
    ["Pinkman+", 22.94, "Pinkman Plus", "PAL Playstation 4"],
    ["Survivor: Castaway Island", 16.95, "Survivor: Castaway Island", "PAL Playstation 4"],
    ["Crystal Ortha", 21.48, "Crystal Ortha", "Playstation 4"],
    ["Demons of Asteborg", 23.17, "Demons Of Asteborg", "PAL Playstation 4"],
    ["The Falconeer", 10.02, "The Falconeer [Warrior Edition]", "Playstation 4"]
  ];
  let tries=0;
  const apply=()=>{
    tries++;
    if(typeof byId==='undefined'||typeof stateCache==='undefined'||!stateCache||typeof saveState!=='function'||typeof pcNormTitle!=='function'){if(tries<120)setTimeout(apply,100);return;}
    const map=new Map((stateCache.prices||[]).map(p=>[pcNormTitle(p.t),p]));let added=0;
    const titleMap=new Map();for(const x of byId.values())if(x&&x.title)titleMap.set(pcNormTitle(x.title),x);
    for(const [t,m,pc,c] of DIRECT){const x=titleMap.get(pcNormTitle(t));if(!x||x.set!=='INCLUDED')continue;const k=pcNormTitle(x.title);if(map.has(k))continue;map.set(k,{t:x.title,m,s:+(m*.70).toFixed(2),g:+(m*.85).toFixed(2),x:+(m*1.10).toFixed(2),pc,c,source:'PriceCharting verified — Data batches 004-014 (price batch 016)'});added++;}
    if(added){stateCache={...stateCache,version:19,prices:[...map.values()].sort((a,b)=>a.t.localeCompare(b.t)),priceSupplement:'2026-12-13-batch-016'};saveState(stateCache);if(typeof resetBrowse==='function')resetBrowse();}
    window.SHELFCHECK_PRICE_BATCH_016={verifiedIdentityPrices:DIRECT.length,added,total:(stateCache.prices||[]).length};
  };
  apply();
})();
