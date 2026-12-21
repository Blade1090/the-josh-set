// GameEye import alias: Wolfenstein: The New Order / The Old Blood -> Wolfenstein: The Two Pack.
//
// GameEye exports the physical two-game PS4 package under a combined title that matched
// nothing, so the row fell into the import's unmatched list. Map that exact string onto the
// EXISTING product "Wolfenstein: The Two Pack" (identities 1442 The New Order and 1443 The Old
// Blood). It is a lookup alias only: no new product row, no census change. Ownership is a set of
// identity ids, so a separately owned copy of The New Order is still counted once.
// Registered after curation-josh-set-pass-v008.js, which rebuilds productMap from DATA.p.
(()=>{registerCensusMutation('exclude',()=>{
  const source='Wolfenstein: The New Order / The Old Blood';
  const product=productMap.get(norm('Wolfenstein: The Two Pack'));
  const ids=[1442,1443];
  const ok=product&&product.ids.length===2&&ids.every(id=>product.ids.includes(id)&&byId.get(id)?.set==='INCLUDED');
  // Fail closed: if the product or its identities ever change, leave the row unmatched for review.
  if(!ok){window.SHELFCHECK_GAMEEYE_WOLFENSTEIN_V001={applied:false};return;}
  productMap.set(norm(source),product);
  if(typeof mergedProductIndex!=='undefined')mergedProductIndex=null;
  window.SHELFCHECK_GAMEEYE_WOLFENSTEIN_V001={applied:true,source,product:product.title,ids:[...product.ids]};
});})();
