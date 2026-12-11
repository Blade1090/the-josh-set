// ShelfCheck — Data physical-omissions handoff, Batch C: held candidates approved on re-review (2026-12-11).
// The first pass held 12 identities that lacked an opened PS4 product page. This batch re-checks 9 of them
// against Data's original evidence URLs (Redump disc records, Play-Asia language listings, DoesItPlay disc test,
// Limited Run product pages) plus PriceCharting. Fuga: Melodies of Steel 1/2/3 remain held: publisher "Now
// Shipping" only, no independent fulfillment record. Decision ledger: audit-out/data-handoff-2026-12-11-ledger.json.
// Loader and guards are identical to census-data-handoff-b-v001.js (fails closed on ambiguity or ID collision).
(()=>{
  const TAG='Data handoff C';
  const ADD=[
    {"id":3194,"title":"FATAL FRAME: Maiden of Black Water","aliases":["Project Zero: Maiden of Black Water","Fatal Frame Maiden of Black Water"],"evidence":"Data omissions handoff 2026-12-11 (held in first pass; re-reviewed 2026-12-11 against Data's original evidence URLs per curator follow-up). Redump 97290 (Verified dump): Asian PS4 BD-25, PLAS-11044 / CUSA-28987, barcodes 4710782158481 and 4710782158504, dump languages En,Zh, voices English/Japanese; full 12.2 GB game image on disc. English text is on the disc itself, so no download-code dependency. PriceCharting playstation-4/fatal-frame-maiden-of-black-water: 1 game disc, released November 30, 2021, Koei Tecmo, \"Unrated, multi-region game\". Sources: https://redump.info/disc/97290 | https://www.pricecharting.com/game/playstation-4/fatal-frame-maiden-of-black-water"},
    {"id":3195,"title":"Felix the Cat","aliases":[],"evidence":"Data omissions handoff 2026-12-11 (held in first pass; re-reviewed 2026-12-11 against Data's original evidence URLs per curator follow-up). Limited Run Games #526 PS4 disc. DoesItPlay PS4 Pro test of the ESRB Limited Run Games disc: offline play yes, download required no, v1.01 on disc, disc includes NA NES, Japanese Famicom and Game Boy versions (counted as one identity under the port rule; no wrapper identity). PriceCharting playstation-4/felix-the-cat: 1 game disc, Limited Run Games, released October 1, 2024. Sources: https://www.doesitplay.org/game/Felix%20The%20Cat/ps4/PS4%20Pro?region=ESRB&version=Limited+Run+Games | https://limitedrungames.com/products/limited-run-526-felix-the-cat-ps4 | https://www.pricecharting.com/game/playstation-4/felix-the-cat"},
    {"id":3196,"title":"Manifold Garden","aliases":[],"evidence":"Data omissions handoff 2026-12-11 (held in first pass; re-reviewed 2026-12-11 against Data's original evidence URLs per curator follow-up). Redump 123944 (Verified dump): Japanese PS4 BD-25, PLJM-16835 / CUSA-27129, barcode 4589794580166. Play-Asia product \"Manifold Garden (English)\" for this Japanese PS4 SKU lists languages including English; official release 20 May 2021. PriceCharting jp-playstation-4/manifold-garden: 1 game disc, Playism, #PLJM-16835. Sources: https://redump.info/disc/123944 | https://www.play-asia.com/en/manifold-garden-english/13/70e7j5 | https://www.pricecharting.com/game/jp-playstation-4/manifold-garden"},
    {"id":3197,"title":"Mantis Burn Racing","aliases":[],"evidence":"Data omissions handoff 2026-12-11 (held in first pass; re-reviewed 2026-12-11 against Data's original evidence URLs per curator follow-up). Redump 112672: Japanese PS4 BD-25, PLJM-16321 / CUSA-12166, barcode 4589886950075, dump title \"Mantis Burn Racing (Japan) (En,Ja,Fr,De,Es,It,Nl,Pt,Ru)\" (English listed as a disc language); full 25 GB image. Non-annual racer. Battle Cars DLC not counted; cancelled NA physical run not used. PriceCharting jp-playstation-4/mantis-burn-racing: 1 game disc, Flyhigh Works, released December 6, 2018. Sources: https://redump.info/disc/112672 | https://www.pricecharting.com/game/jp-playstation-4/mantis-burn-racing"},
    {"id":3198,"title":"My Girlfriend is a Mermaid!? Refine","aliases":["Boku no Kanojo wa Ningyohime!? Refine","My Girlfriend is a Mermaid Refine"],"evidence":"Data omissions handoff 2026-12-11 (held in first pass; re-reviewed 2026-12-11 against Data's original evidence URLs per curator follow-up). Redump 131103: Japanese PS4 BD-25, PLJM-16915 / CUSA-28944, barcode 4580567440403, 8.0 GB game image. Play-Asia (1 June 2022): the Japanese PS4 physical release has English, Japanese, Korean and Traditional Chinese language options, released July 7 2022. Full visual novel, not DLC. PriceCharting jp-playstation-4/my-girlfriend-is-a-mermaid-refine: 1 game disc. Sources: https://redump.info/disc/131103 | https://play.asia/blog/2022/06/01/my-girlfriend-is-a-mermaid-refine-for-ps4-with-english-support-launches-on-july-7-pre-order-now/ | https://www.pricecharting.com/game/jp-playstation-4/my-girlfriend-is-a-mermaid-refine"},
    {"id":3199,"title":"PowerWash Simulator","aliases":[],"evidence":"Data omissions handoff 2026-12-11 (held in first pass; re-reviewed 2026-12-11 against Data's original evidence URLs per curator follow-up). Redump 135072: European PS4 BD-25, CUSA-29984, barcode 5021290096370 (Square Enix cover PPOWS4FE01, disc MPOWS4MB01), 4.1 GB game image on the disc. The boxed-release download-code wording applies to Switch per curator note (Square Enix German announcement); this EU PS4 SKU carries the game on disc. Only this disc SKU is relied on. PriceCharting pal-playstation-4/powerwash-simulator: 1 game disc, released June 13, 2023. Sources: https://redump.info/disc/135072 | https://www.consollection.com/comparateur-jeu-video/5021290096370.php | https://www.pricecharting.com/game/pal-playstation-4/powerwash-simulator"},
    {"id":3200,"title":"Quake","aliases":[],"evidence":"Data omissions handoff 2026-12-11 (held in first pass; re-reviewed 2026-12-11 against Data's original evidence URLs per curator follow-up). Limited Run Games #419. Redump 106550 (Verified dump): USA PS4 BD-25, CUSA-24593, barcode 819976027160, additional serials MRLR-0419-DSC / MRLR-0419-CVR, languages En,Fr,De,Es,It,Ru; full 25 GB image. Original enhanced Quake, not Quake II; expansions not counted. PriceCharting playstation-4/quake: 1 game disc, Limited Run Games, UPC 819976027160, released August 19, 2021. Sources: https://redump.info/disc/106550 | https://limitedrungames.com/products/limited-run-419-quake-ps4 | https://www.pricecharting.com/game/playstation-4/quake"},
    {"id":3201,"title":"Silence","aliases":[],"evidence":"Data omissions handoff 2026-12-11 (held in first pass; re-reviewed 2026-12-11 against Data's original evidence URLs per curator follow-up). Redump 132120: European PS4 BD-25, CUSA-03174, barcode 4260252080519, 5.6 GB game image (Daedalic Entertainment). English: same EU CUSA on PS Store lists English. Not Fade to Silence. PriceCharting pal-playstation-4/silence: 1 game disc, Daedalic Entertainment, EAN 4260252080519, released May 12, 2017. Sources: https://redump.info/disc/132120 | https://www.pricecharting.com/game/pal-playstation-4/silence | https://store.playstation.com/en-gb/product/EP8923-CUSA03174_00-DAEDASILENCE0001"},
    {"id":3202,"title":"World of Warriors","aliases":[],"evidence":"Data omissions handoff 2026-12-11 (held in first pass; re-reviewed 2026-12-11 against Data's original evidence URLs per curator follow-up). Redump 76149: European PS4 BD-25, CUSA-04098, 3.7 GB game image (Redump barcode 711719863854; Data cited 711719864059 and PriceCharting 711719864950 — barcode varies by pressing). PS Store: 1-4 players, local co-op and 2v2 local versus; online play optional, so the disc is playable offline. PriceCharting pal-playstation-4/world-of-warriors: 1 game disc, Sony Interactive Entertainment, released March 21, 2018. Sources: https://redump.info/disc/76149 | https://store.playstation.com/en-gb/concept/220257 | https://www.pricecharting.com/game/pal-playstation-4/world-of-warriors"}
  ];
  const PRODUCTS=[];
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
      if(!DATA.p.some(p=>norm(p?.[0])===key||norm(p?.[1])===key))DATA.p.push([s.title,s.title,[x.id]]);
      if(!productMap.has(key))productMap.set(key,{key,title:s.title,ids:[x.id]});
      if(!reverseProducts.has(x.id))reverseProducts.set(x.id,[s.title]);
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
    window.SHELFCHECK_DATA_HANDOFF_C=results;
    const bad=results.filter(r=>!['ADDED','PACKAGE_MAPPED'].includes(r.status));
    if(bad.length)console.info('ShelfCheck '+TAG+' integration',bad);
  });
})();
