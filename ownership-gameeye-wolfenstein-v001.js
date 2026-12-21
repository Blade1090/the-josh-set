// GameEye import alias: Wolfenstein combo title -> Wolfenstein: The Two Pack.
//
// GameEye exports the physical two-game PS4 package as "Wolfenstein: The New Order / The Old Blood
// combo" (the exact, unmodified export title; v250 hotfix). v249 shipped only the spelling without
// "combo", which is kept. Neither string matched anything, so the row fell into the import's
// unmatched list. Map both onto the EXISTING product "Wolfenstein: The Two Pack" (identities 1442
// The New Order and 1443 The Old Blood). Lookup aliases only: no new product row, no census
// change. Ownership is a set of identity ids, so a separately owned The New Order counts once.
// Registered after curation-josh-set-pass-v008.js, which rebuilds productMap from DATA.p.
(()=>{registerCensusMutation('exclude',()=>{
  const sources=['Wolfenstein: The New Order / The Old Blood combo','Wolfenstein: The New Order / The Old Blood'];
  const product=productMap.get(norm('Wolfenstein: The Two Pack'));
  const ids=[1442,1443];
  const ok=product&&product.ids.length===2&&ids.every(id=>product.ids.includes(id)&&byId.get(id)?.set==='INCLUDED');
  // Fail closed: if the product or its identities ever change, leave the row unmatched for review.
  if(!ok){window.SHELFCHECK_GAMEEYE_WOLFENSTEIN_V001={applied:false};return;}
  for(const source of sources)productMap.set(norm(source),product);
  if(typeof mergedProductIndex!=='undefined')mergedProductIndex=null;
  window.SHELFCHECK_GAMEEYE_WOLFENSTEIN_V001={applied:true,sources,product:product.title,ids:[...product.ids]};
});})();
