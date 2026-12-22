// ShelfCheck maintenance menu -- relocates GameEye/price import, backup, and restore behind
// a hamburger toggle so the main screen stays focused on browsing + Should I Buy This?.
// This is pure show/hide wiring: #csv, #priceBtn, #prices, #backup, #restoreBtn, #restore
// are the SAME elements app.js already wires up by id in init() -- moving them into
// #maintMenu in index.html does not touch their ids or event handlers, so nothing here
// re-implements import/backup/restore behavior.
(()=>{
  function install(){
    const btn=document.getElementById('menuBtn'),menu=document.getElementById('maintMenu');
    if(!btn||!menu)return;
    const isOpen=()=>!menu.hidden;
    const open=()=>{menu.hidden=false;btn.setAttribute('aria-expanded','true')};
    const close=()=>{menu.hidden=true;btn.setAttribute('aria-expanded','false')};
    btn.addEventListener('click',e=>{e.stopPropagation();isOpen()?close():open()});
    menu.addEventListener('click',e=>{if(e.target.closest('button,label'))close()});
    document.addEventListener('click',e=>{if(isOpen()&&!menu.contains(e.target)&&e.target!==btn)close()});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&isOpen())close()});

    if(!document.querySelector('script[data-shelfcheck-price-maintenance]')){
      const s=document.createElement('script');
      s.src='price-maintenance-v001.js?v=3';
      s.dataset.shelfcheckPriceMaintenance='1';
      document.body.appendChild(s);
    }

    // Recovery scripts all merge into the same runtime title map. Dynamic scripts are normally
    // async, which made source precedence depend on network timing. Force ordered execution and
    // load lowest-priority recovery first so runtime order matches tools/cover-source-audit.mjs:
    // Owner-approved (Perfect Shelf) > LaunchBox > PriceCharting > validated physical-product inheritance > curated/base sources.
    if(!document.querySelector('script[data-shelfcheck-product-inherit-covers]')){
      const s=document.createElement('script');
      s.async=false;
      s.src='cover-product-inherit.js?v=4';
      s.dataset.shelfcheckProductInheritCovers='1';
      s.onerror=()=>console.warn('ShelfCheck: product-cover inheritance layer unavailable.');
      document.body.appendChild(s);
    }

    if(!document.querySelector('script[data-shelfcheck-pricecharting-covers]')){
      const s=document.createElement('script');
      s.async=false;
      s.src='cover-pricecharting-retail.js?v=8';
      s.dataset.shelfcheckPricechartingCovers='1';
      s.onerror=()=>console.warn('ShelfCheck: PriceCharting cover recovery layer unavailable.');
      document.body.appendChild(s);
    }

    if(!document.querySelector('script[data-shelfcheck-launchbox-covers]')){
      const s=document.createElement('script');
      s.async=false;
      s.src='cover-launchbox-retail.js?v=3';
      s.dataset.shelfcheckLaunchboxCovers='1';
      s.onerror=()=>console.warn('ShelfCheck: LaunchBox cover recovery layer unavailable.');
      document.body.appendChild(s);
    }

    // Operation Perfect Shelf owner-approved covers: loaded last, so the owner's visual approval wins
    // over every automated source (tools/perfect-shelf-promote.mjs).
    if(!document.querySelector('script[data-shelfcheck-perfect-shelf-covers]')){
      const s=document.createElement('script');
      s.async=false;
      s.src='cover-perfect-shelf.js?v=10';
      s.dataset.shelfcheckPerfectShelfCovers='1';
      s.onerror=()=>console.warn('ShelfCheck: owner-approved cover layer unavailable.');
      document.body.appendChild(s);
    }

    // Art Department safety gate. Any image still failing the current full audit remains hidden.
    if(!document.querySelector('script[data-shelfcheck-cover-quality]')){
      const s=document.createElement('script');
      s.async=false;
      s.src='cover-quality-v001.js?v=8';
      s.dataset.shelfcheckCoverQuality='1';
      document.body.appendChild(s);
    }
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install);else install();
})();
