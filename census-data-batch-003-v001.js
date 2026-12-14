// ShelfCheck — Data Batch 003 physical-omission additions (2026-12-12).
// 6 playable identities across 2 physical PS4 packages (Fuga 1-3 held; see HELD) from shelf-check-batch-003-2026-12-11.csv, re-verified
// 2026-12-12 (Limited Run Games product pages, Redump, Konami EU, DoesItPlay, Funbox Media, PriceCharting).
// Fuga: Melodies of Steel 1-3 were held in Batch 001; Data's correction (independent photos of sealed North American
// PS4 standard cases) is corroborated by Limited Run Games, whose three PS4 standard-edition pages read
// "Production Status: Now Shipping". Metal Gear Solid: Master Collection Vol. 1 (EMEA PS4 disc) counts as five
// identities on one package; Snake's Revenge is held out by Data pending on-disc verification. Super Kickers League
// qualifies through its Ultimate package (one identity; Ultimate is not a second title).
// Decision ledger: audit-out/data-batch-003-2026-12-12-ledger.json. Loader and guards are identical to
// census-data-batch-002-v001.js (fails closed on ambiguity, ID collision or package conflict).
(()=>{
  const TAG='Data batch 003';
  const FUGA_EV=(n,url)=>`Data Batch 003 (shelf-check-batch-003-2026-12-11.csv; correction to the Batch 001 hold; re-verified 2026-12-12). North American Limited Run Games standard-edition PS4 case (one disc), CyberConnect2. Limited Run Games product page lists the PS4 standard edition with "Production Status: Now Shipping" (pre-orders closed June 14, 2026); Data inspected two photographs from a seller independent of the publisher of this exact sealed PS4 standard case (held stock, not a preorder). English: Limited Run FAQ and the US PlayStation Store release. Exact first shipment date and disc playback not established. Sources: ${url} | https://support.limitedrungames.com/hc/en-us/articles/49340301187981-Product-Questions-FAQ | ${n}`;
  const MGS_EV=(app)=>`Data Batch 003 (shelf-check-batch-003-2026-12-11.csv; re-verified 2026-12-12). On the European PS4 disc Metal Gear Solid: Master Collection Vol. 1, CUSA-44991, EAN 4012927105771 / 4012927105788, Konami, released March 7, 2024 (Konami EU: physical PS4 version "Released only in EMEA regions"; PriceCharting). Redump 116492 (Verified dump, BD-50, En/Ja/Fr/De/Es/It) lists the on-disc apps CUSA41300 (Metal Gear Solid), CUSA41303 (MGS2), CUSA41305 (MGS3), CUSA41307 (Metal Gear 1 & 2) and CUSA43222 (bonus content); this game is ${app}. DoesItPlay (PS4 Pro, PEGI UK standard): download required "No"; each game installs individually from the disc. One of five full games on one package; the collection wrapper is not an identity. Sources: https://redump.info/disc/116492 | https://www.konami.com/games/eu/en/topics/17788/ | https://www.doesitplay.org/game/Metal%20Gear%20Solid%203%3A%20Snake%20Eater%20-%20Master%20Collection/ps4/PS4%20Pro?region=PEGI+UK&version=Standard | https://www.pricecharting.com/game/pal-playstation-4/metal-gear-solid-master-collection-vol-1`;
  // HELD (2026-12-13 reconciliation): Fuga 1-3 keep reserved IDs 3208-3210 but are NOT added. Limited Run Games lists
  // the PS4 standard editions as "Now Shipping", but every PS4 fulfillment photo/listing found comes from one seller
  // (Data's source); no independent per-title PS4 fulfillment evidence was found, and Data still holds them.
  // Re-add only with independent evidence per title. Never reuse 3208-3210.
  const HELD=[
    {"id": 3208, "title": "Fuga: Melodies of Steel", "aliases": [], "evidence": FUGA_EV('https://store.playstation.com/en-us/concept/10001520/','https://limitedrungames.com/products/fuga-melodies-of-steel-standard-edition-switch-ps5-ps4-xbox')},
    {"id": 3209, "title": "Fuga: Melodies of Steel 2", "aliases": [], "evidence": FUGA_EV('https://store.playstation.com/en-us/concept/10005777/','https://limitedrungames.com/products/fuga-melodies-of-steel-2-standard-edition-switch-ps5-ps4-xbox')},
    {"id": 3210, "title": "Fuga: Melodies of Steel 3", "aliases": [], "evidence": FUGA_EV('https://store.playstation.com/en-us/concept/10012099/','https://limitedrungames.com/products/fuga-melodies-of-steel-3-standard-edition-switch-ps5-ps4-xbox')},
  ];
  const ADD=[
    {"id": 3211, "title": "Metal Gear", "aliases": [], "evidence": MGS_EV('the MSX2 Metal Gear in the shared CUSA41307 Metal Gear 1 & 2 app (the NES/Famicom version is treated as an alternate version, not a separate identity)')},
    {"id": 3212, "title": "Metal Gear 2: Solid Snake", "aliases": [], "evidence": MGS_EV('Metal Gear 2: Solid Snake in the shared CUSA41307 Metal Gear 1 & 2 app')},
    {"id": 3213, "title": "Metal Gear Solid", "aliases": [], "evidence": MGS_EV('the CUSA41300 app')},
    {"id": 3214, "title": "Metal Gear Solid 2: Sons of Liberty", "aliases": ["Metal Gear Solid 2"], "evidence": MGS_EV('the CUSA41303 app (HD Collection version)')},
    {"id": 3215, "title": "Metal Gear Solid 3: Snake Eater", "aliases": ["Metal Gear Solid 3"], "evidence": MGS_EV('the CUSA41305 app (HD Collection version)')},
    {"id": 3216, "title": "Super Kickers League", "aliases": ["Super Kickers League Ultimate"], "evidence": "Data Batch 003 (shelf-check-batch-003-2026-12-11.csv; re-verified 2026-12-12). European PS4 disc Super Kickers League Ultimate, CUSA-19422, EAN 3700664526911, Funbox Media / Just For Games (developer Xaloc Studios), released May 15, 2020 (Funbox Media; PriceCharting). Redump 139933 (unverified dump, BD-25, En/Ja/Fr/De/Es/It/Nl/Pt/Ru): its single game app is CUSA13945, the base game. The Ultimate package holds the base game with extra content, so it is one identity. Non-annual fictional arcade football, not an annual sports series. Sources: https://redump.info/disc/139933 | https://funboxmedia.co.uk/super-kickers-league-ultimate-2/ | https://www.pricecharting.com/game/pal-playstation-4/super-kickers-league-ultimate"},
  ];
  const PRODUCTS=[
    {"title": "Metal Gear Solid: Master Collection Vol. 1", "ids": [3211, 3212, 3213, 3214, 3215]},
    {"title": "Super Kickers League Ultimate", "ids": [3216]},
  ];
  registerCensusMutation('add',()=>{
    const results=[];
    for(const s of ADD){
      const key=norm(s.title),keys=[key,...(s.aliases||[]).map(norm)];
      const matching=items.filter(x=>keys.includes(norm(x.title)));
      if(matching.length>1){results.push({id:s.id,title:s.title,status:'AMBIGUOUS_TITLE'});continue;}
      let x=matching[0];
      if(x){results.push({id:s.id,title:s.title,status:x.set==='INCLUDED'?'EXISTING_INCLUDED':'EXISTING_'+x.set,existingId:x.id});continue;}
      if(byId.has(s.id)){console.error('ShelfCheck '+TAG+': reserved identity ID occupied',s.id,s.title);results.push({id:s.id,title:s.title,status:'ID_COLLISION'});continue;}
      x={id:s.id,title:s.title,set:'INCLUDED',baseline:'NEEDED',strong:null,target:null,max:null,search:key,auditSource:s.evidence};
      items.push(x);byId.set(x.id,x);
      if(s.aliases?.length){
        if(!aliasesById.has(x.id))aliasesById.set(x.id,[]);
        const bucket=aliasesById.get(x.id);
        for(const a of s.aliases){const k=norm(a);if(!bucket.includes(k))bucket.push(k);if(Array.isArray(DATA.a)&&!DATA.a.some(r=>r?.[1]===x.id&&norm(r?.[0])===k))DATA.a.push([a,x.id]);}
        x.search=key+' '+bucket.join(' ');
      }
      // A game that exists physically only inside a multi-game package gets no own-title product row: such a row
      // would list a standalone disc that does not exist ("Physical ways to satisfy it" / PHYSICAL OPTIONS).
      const packageOnly=PRODUCTS.some(p=>p.ids.length>1&&p.ids.includes(x.id));
      if(!packageOnly){
        if(!DATA.p.some(p=>norm(p?.[0])===key||norm(p?.[1])===key))DATA.p.push([s.title,s.title,[x.id]]);
        if(!productMap.has(key))productMap.set(key,{key,title:s.title,ids:[x.id]});
        if(!reverseProducts.has(x.id))reverseProducts.set(x.id,[s.title]);
      }
      results.push({id:s.id,title:s.title,status:'ADDED'});
    }
    for(const pkg of PRODUCTS){
      const key=norm(pkg.title),ids=pkg.ids.filter(id=>byId.get(id)?.set==='INCLUDED');
      if(ids.length!==pkg.ids.length){console.error('ShelfCheck '+TAG+': package member missing',pkg.title,pkg.ids);results.push({title:pkg.title,status:'PACKAGE_MEMBER_MISSING'});continue;}
      const row=DATA.p.find(p=>norm(p?.[0])===key||norm(p?.[1])===key);
      if(row){if((row[2]||[]).some(id=>!ids.includes(id))){results.push({title:pkg.title,status:'PACKAGE_CONFLICT'});continue;}row[2]=[...ids];}
      else DATA.p.push([pkg.title,pkg.title,[...ids]]);
      productMap.set(key,{key,title:pkg.title,ids:[...ids]});
      for(const id of ids){if(!reverseProducts.has(id))reverseProducts.set(id,[]);if(!reverseProducts.get(id).includes(pkg.title))reverseProducts.get(id).push(pkg.title);}
      if(typeof mergedProductIndex!=='undefined')mergedProductIndex=null;
      results.push({title:pkg.title,status:'PACKAGE_MAPPED',ids});
    }
    for(const h of HELD)results.push({id:h.id,title:h.title,status:'HELD'});
    window.SHELFCHECK_DATA_BATCH_003=results;
    const bad=results.filter(r=>!['ADDED','PACKAGE_MAPPED'].includes(r.status));
    if(bad.length)console.info('ShelfCheck '+TAG+' integration',bad);
  });
})();
