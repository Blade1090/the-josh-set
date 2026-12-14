// ShelfCheck — Data Batch 002 physical-omission additions (2026-12-11).
// 5 playable identities across 4 physical PS4 packages from shelf-check-batch-002-2026-12-11.csv. Evidence was
// independently corroborated by ChatGPT and re-verified against Redump, CDJapan, PriceCharting and release coverage.
// The Great Ace Attorney Chronicles counts as two identities (Adventures, Resolve) on one Japanese disc. Kizuna AI:
// PSVR optional. Super Stardust Ultra: complete non-VR base game on disc; VR content not counted separately.
// Decision ledger: audit-out/data-batch-002-2026-12-11-ledger.json. Loader and guards are identical to
// census-data-handoff-c-v001.js (fails closed on ambiguity, ID collision or package conflict).
(()=>{
  const TAG='Data batch 002';
  const ADD=[
    {"id": 3203, "title": "Kizuna AI - Touch the Beat!", "aliases": ["Kizuna AI: Touch the Beat!"], "evidence": "Data Batch 002 (shelf-check-batch-002-2026-12-11.csv; physical-release and English evidence independently corroborated by ChatGPT; re-verified 2026-12-11). Japanese PS4 disc PLJM-17176 / CUSA-33094, Gemdrops. Redump 121689: BD-25, 4.1 GB full game image; barcodes 4570045990094 and 4570045990100 (Redump labels 4570045990094 the Genteiban barcode, GDGP-00004; CDJapan lists 4570045990094 for catalog no. PLJM-17176). Release May 25, 2023 (CDJapan PLJM-17176; Gemdrops PS4 version release note); PriceCharting shows June 1, 2023. English: Play-Asia multi-language listing and FHound boxed listing; JP PlayStation Store documents a non-VR mode, so PSVR is optional and the game is playable without it. Sources: https://redump.info/disc/121689 | https://www.cdjapan.co.jp/product/PLJM-17176 | https://www.gemdrops.co.jp/games.html | https://www.play-asia.com/en/kizuna-ai-touch-the-beat-multi-language/13/70hikt | https://www.pricecharting.com/game/jp-playstation-4/kizuna-ai-touch-the-beat"},
    {"id": 3204, "title": "Super Stardust Ultra", "aliases": ["Super Stardust Ultra VR"], "evidence": "Data Batch 002 (shelf-check-batch-002-2026-12-11.csv; physical-release and English evidence independently corroborated by ChatGPT; re-verified 2026-12-11). European PS4 disc Super Stardust Ultra VR, CUSA-05951, EAN 711719857952, Sony Interactive Entertainment. Redump 100101: BD-25, dump languages En,Fr,De,Es,It,Nl,Pt,Sv,No,Da,Fi,Pl,Ru. DoesItPlay PEGI PS4 Pro test: the complete non-VR base game loads offline from the disc without PSVR. Only the base game counts; the VR content on the same disc earns no separate identity. Release date: PlayStation Store lists 13/10/2016 (another region lists 24/1/2017); the boxed disc date is not independently confirmed. Sources: https://redump.info/disc/100101 | https://www.doesitplay.org/game/Super%20Stardust%20Ultra%20VR/ps4/PS4%20Pro?region=PEGI&version=Standard | https://www.pricecharting.com/game/pal-playstation-4/super-stardust-ultra-vr"},
    {"id": 3205, "title": "The Great Ace Attorney: Adventures", "aliases": ["Dai Gyakuten Saiban: Naruhodou Ryuunosuke no Bouken"], "evidence": "Data Batch 002 (shelf-check-batch-002-2026-12-11.csv; physical-release and English evidence independently corroborated by ChatGPT; re-verified 2026-12-11). On the Japanese PS4 disc The Great Ace Attorney Chronicles (Dai Gyakuten Saiban 1 & 2: Naruhodou Ryuunosuke no Bouken to Kakugo), PLJM-16855 / CUSA-17886, JAN 4976219118460, Capcom, released July 29, 2021 (CDJapan, PriceCharting). Redump 128675: BD-25 full game image; a second barcode 4976219118477 belongs to the separate Naruhodo Legends Collection bundle SKU (CPCS-01172), which is not mapped here. English: Play-Asia multi-language listing and CDJapan list English and Japanese. One of two full games on the disc; the Chronicles wrapper is not an identity. Sources: https://redump.info/disc/128675 | https://www.cdjapan.co.jp/product/PLJM-16855 | https://www.play-asia.com/en/the-great-ace-attorney-chronicles-multi-language/13/70eed1 | https://www.pricecharting.com/game/jp-playstation-4/the-great-ace-attorney-chronicles"},
    {"id": 3206, "title": "The Great Ace Attorney 2: Resolve", "aliases": ["Dai Gyakuten Saiban 2: Naruhodou Ryuunosuke no Kakugo"], "evidence": "Data Batch 002 (shelf-check-batch-002-2026-12-11.csv; physical-release and English evidence independently corroborated by ChatGPT; re-verified 2026-12-11). On the Japanese PS4 disc The Great Ace Attorney Chronicles (Dai Gyakuten Saiban 1 & 2: Naruhodou Ryuunosuke no Bouken to Kakugo), PLJM-16855 / CUSA-17886, JAN 4976219118460, Capcom, released July 29, 2021 (CDJapan, PriceCharting). Redump 128675: BD-25 full game image; a second barcode 4976219118477 belongs to the separate Naruhodo Legends Collection bundle SKU (CPCS-01172), which is not mapped here. English: Play-Asia multi-language listing and CDJapan list English and Japanese. One of two full games on the disc; the Chronicles wrapper is not an identity. Sources: https://redump.info/disc/128675 | https://www.cdjapan.co.jp/product/PLJM-16855 | https://www.play-asia.com/en/the-great-ace-attorney-chronicles-multi-language/13/70eed1 | https://www.pricecharting.com/game/jp-playstation-4/the-great-ace-attorney-chronicles"},
    {"id": 3207, "title": "ZOMBI", "aliases": ["Zombi"], "evidence": "Data Batch 002 (shelf-check-batch-002-2026-12-11.csv; physical-release and English evidence independently corroborated by ChatGPT; re-verified 2026-12-11). European PS4 disc Zombi, CUSA-03535, EAN 3307215937303, Ubisoft; PS4 port of the Wii U game ZombiU. Redump 112127 (Verified dump): BD-25, dump languages En,Ja,Fr,De,Es,It,Nl,Pt,Ru, full 25 GB image. Boxed European release January 21, 2016 (Push Square and PlayStation LifeStyle coverage of Ubisoft's announcement); the August 18, 2015 date on PriceCharting is the digital launch. DoesItPlay PS5 back-compat test of CUSA-03535: the online prompt can be dismissed. Not Zombie Army or Zombieland. Sources: https://redump.info/disc/112127 | https://www.doesitplay.org/game/Zombi/ps4/PS5%20BC?region=PEGI&version=Standard | https://pushsquare.com/news/2015/11/weirdness_zombi_rises_again_for_retail_on_ps4 | https://www.pricecharting.com/game/pal-playstation-4/zombi"},
  ];
  const PRODUCTS=[
    {"title": "The Great Ace Attorney Chronicles", "ids": [3205, 3206]},
    {"title": "Super Stardust Ultra VR", "ids": [3204]},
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
      // would list a standalone disc that does not exist (fixed 2026-12-12 with Data batch 003).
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
    window.SHELFCHECK_DATA_BATCH_002=results;
    const bad=results.filter(r=>!['ADDED','PACKAGE_MAPPED'].includes(r.status));
    if(bad.length)console.info('ShelfCheck '+TAG+' integration',bad);
  });
})();
