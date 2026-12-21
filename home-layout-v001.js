// ShelfCheck v251 homepage layout: the six feature buttons as one symmetrical two-column, three-row grid.
//   Discover | Shelf Roulette
//   My Shelf | Should I Buy This?
//   Wishlist | Collection Stats
// Each feature script still creates and owns its own button and click handler; this file only adopts the Collection
// Stats button into the shared .shelf-actions grid, fixes the order with CSS `order` (independent of which script's
// install ran first) and gives all six identical dimensions, typography and corner radii. Colours are unchanged.
(()=>{
  const ORDER=['discoverBtn','shelfRouletteBtn','myShelfBtn','quickBuyBtn','wishlistEntryBtn','scstatsEntryBtn'];
  const B=`.shelf-actions.home-grid>:is(${ORDER.map(id=>'#'+id).join(',')})`; // ids in :is() so it outranks each button's own #id rule
  const st=document.createElement('style');
  st.textContent=`.shelf-actions.home-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));grid-auto-rows:1fr;gap:10px;margin:12px 0 14px}
${B}{box-sizing:border-box;display:flex;align-items:center;justify-content:center;gap:6px;width:100%;height:100%;min-height:68px;margin:0;padding:10px 12px;border:0;border-radius:14px;font:inherit;font-size:.95rem;font-weight:950;line-height:1.15;letter-spacing:.02em;text-align:center;white-space:normal;min-width:0;cursor:pointer;box-shadow:0 6px 18px #0004}
${B}:focus-visible{outline:2px solid #8dbaff;outline-offset:2px}
${B}:active{transform:translateY(1px)}
.shelf-actions.home-grid>#scstatsEntryBtn{background:linear-gradient(135deg,#34507a,#24344f);color:#fff;border:1px solid #46556d}
${ORDER.map((id,i)=>`.shelf-actions.home-grid>#${id}{order:${i+1}}`).join('')}
@media(min-width:700px){.shelf-actions.home-grid{gap:12px}${B}{min-height:64px;font-size:1rem}}`;
  document.head.appendChild(st);
  function arrange(){
    const bar=document.querySelector('.shelf-actions');if(!bar)return;
    bar.classList.add('home-grid');
    const stats=document.querySelector('button.scstats-entry');
    if(stats){if(!stats.id)stats.id='scstatsEntryBtn';if(stats.parentElement!==bar)bar.appendChild(stats)}
  }
  window.SHELFCHECK_HOME_LAYOUT={order:ORDER.slice(),arrange};
  const go=()=>{arrange();const bar=document.querySelector('.shelf-actions');const main=bar?.parentElement;if(main)new MutationObserver(arrange).observe(main,{childList:true})};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
  addEventListener('load',arrange);
})();
