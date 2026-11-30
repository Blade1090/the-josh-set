// ShelfCheck Wishlist v1 -- a ShelfCheck-local "I want to hunt this" list, separate from
// ownership. Follows the exact same persistence convention already used for PLAYED/BEATEN
// state (see shelf-roulette-v001.js's idsFor()/setStatus()): a plain array of ids on
// stateCache, saved through the existing saveState() pipeline -- no new persistence system,
// automatically included in Backup (which already serializes the whole stateCache) and
// Restore (state-guard-v043.js's merge already keeps whatever field an older backup omits).
//
// Wishlist is NOT ownership: nothing here touches ownedSet, productSet, census item.set,
// effectiveStatus()/status(), or GameEye's importCSV/reconciliation matching logic. The only
// ownership-aware behavior is the auto-removal below, which only ever REMOVES a wishlist
// entry after ownership is independently decided elsewhere -- it never influences that
// decision.
(()=>{
  // Physical compilation targets use a separate list of canonical product keys.
  // They are shopping targets, never extra game identities or owned records.
  function productWishlistKeys(){return new Set(Array.isArray(stateCache?.wishlistProducts)?stateCache.wishlistProducts:[])}
  function wishlistProduct(key){return typeof findProduct==='function'?findProduct(key):null}
  function productOwned(p){return !!p&&(productSet.has(p.key)||[...productSet].some(k=>wishlistProduct(k)?.key===p.key))}
  function isProductWishlisted(key){const p=wishlistProduct(key);return !!p&&productWishlistKeys().has(p.key)}
  function toggleProductWishlist(key){
    const p=wishlistProduct(key);if(!p||productOwned(p))return;
    const keys=productWishlistKeys();if(keys.has(p.key))keys.delete(p.key);else keys.add(p.key);
    saveState({...stateCache,wishlistProducts:[...keys]});
  }
  function wishlistedProducts(){
    return [...productWishlistKeys()].map(wishlistProduct).filter(p=>p&&!productOwned(p)&&productCoverage(p).covered.length>1);
  }
  function wishlistIds(){return new Set(Array.isArray(stateCache?.wishlist)?stateCache.wishlist:[])}
  function isWishlisted(id){return wishlistIds().has(id)}
  function setWishlist(ids){saveState({...stateCache,wishlist:[...ids]})}
  function addWishlist(id){const s=wishlistIds();if(s.has(id))return;s.add(id);setWishlist(s)}
  function removeWishlist(id){const s=wishlistIds();if(!s.has(id))return;s.delete(id);setWishlist(s)}
  function toggleWishlist(id){if(isWishlisted(id))removeWishlist(id);else addWishlist(id)}
  window.isWishlisted=isWishlisted;
  window.addWishlist=addWishlist;
  window.removeWishlist=removeWishlist;
  window.toggleWishlist=toggleWishlist;

  const style=document.createElement('style');
  style.textContent=`.badge.wishlist-badge{background:#3a2a08;color:#ffcf5c;margin-left:6px}.wishlist-toggle{display:block;width:100%;margin:10px 0 0;padding:13px;border-radius:12px;font-weight:900;background:#20232c;border:1px solid #4a4530;color:#ffcf5c}.wishlist-toggle.active{background:linear-gradient(135deg,#ffb648,#ff8a3d);color:#2a1600;border-color:#ffb648}#wishlistEntryBtn{width:100%;height:100%;margin:0;padding:14px;border:0;border-radius:14px;background:linear-gradient(135deg,#ffd76b,#ffb648);color:#2a1600;font-weight:950;font-size:1rem;letter-spacing:.02em;box-shadow:0 8px 24px #ffb64833;cursor:pointer;display:flex;align-items:center;justify-content:center;text-align:center}`;
  document.head.appendChild(style);

  // Auto-remove from Wishlist once an identity becomes OWNED -- runs on every saveState()
  // call, so it fires after GameEye import (ownership-audit-v068.js), reconciliation-on-load
  // (gameeye-reconcile-v001.js), a manual ownership edit, or a Backup restore alike, using the
  // same finalized effectiveStatus() everything else already uses. Never touches GameEye
  // matching itself -- it only ever reacts to ownership after the fact. Guarded against
  // re-entrant recursion since it calls saveState() again for the follow-up prune.
  let pruning=false;
  const _saveStateForWishlist=saveState;
  saveState=function(next){
    const result=_saveStateForWishlist(next);
    if(!pruning){
      const list=Array.isArray(stateCache.wishlist)?stateCache.wishlist:[];
      const kept=list.filter(id=>{const x=byId.get(id);return !x||effectiveStatus(x)!=='OWNED'});
      const productList=Array.isArray(stateCache.wishlistProducts)?stateCache.wishlistProducts:[];
      const keptProducts=productList.filter(key=>!productOwned(wishlistProduct(key)));
      if(kept.length!==list.length||keptProducts.length!==productList.length){
        pruning=true;
        try{saveState({...stateCache,wishlist:kept,wishlistProducts:keptProducts})}
        finally{pruning=false}
      }
    }
    return result;
  };

  // One shared toggle for ordinary, Random and Wishlist dossiers. The primary status
  // badge is the anchor; Random's existing anchor is only a fallback for older hosts.
  // Never reopen the dossier or advance the Random game when toggling.
  let detailWishlistId=null;
  function renderWishlistToggle(id,host,fallbackAnchor){
    const x=byId.get(id);
    if(!host||!x)return;
    const heading=host.querySelector('h2');
    if(heading&&heading.textContent!==x.title)return;
    let w=host.querySelector('.wishlist-toggle');
    if(x.set!=='INCLUDED'||effectiveStatus(x)!=='NEEDED'){
      if(w)w.remove();
      return;
    }
    const badge=host.querySelector('.badge');
    if(!badge&&!fallbackAnchor)return;
    if(!w){
      w=document.createElement('button');
      w.type='button';
      w.className='wishlist-toggle';
      if(badge)badge.after(w);else fallbackAnchor.before(w);
    }else if(badge&&badge.nextElementSibling!==w){
      badge.after(w);
    }
    const paint=()=>{const on=isWishlisted(id);w.textContent=on?'⭐ WISHLISTED':'☆ ADD TO WISHLIST';w.classList.toggle('active',on);if(w.setAttribute)w.setAttribute('aria-pressed',String(on))};
    w.onclick=()=>{if(x.set!=='INCLUDED'||effectiveStatus(x)!=='NEEDED')return;toggleWishlist(id);paint()};
    paint();
  }
  function renderRandomWishlistToggle(id,host,anchorEl){
    if(detailWishlistId!==id)return;
    renderWishlistToggle(id,host,anchorEl);
  }
  window.renderRandomWishlistToggle=renderRandomWishlistToggle;

  const _detailForWishlist=detail;
  detail=function(id){
    detailWishlistId=id;
    const result=_detailForWishlist.apply(this,arguments);
    renderWishlistToggle(id,document.querySelector('#detail'));
    return result;
  };
  // Dossiers can repaint when data finishes loading; Reject can also insert its
  // control after the badge. Restore/reposition the single toggle after either,
  // without timers or observing the toggle's own internal text changes.
  const detailHost=document.querySelector('#detail');
  if(detailHost&&typeof MutationObserver==='function'){
    new MutationObserver(()=>{
      if(!dlg.open||detailWishlistId==null)return;
      const x=byId.get(detailWishlistId),heading=detailHost.querySelector('h2');
      if(x&&heading&&heading.textContent===x.title)renderWishlistToggle(detailWishlistId,detailHost);
    }).observe(detailHost,{childList:true});
  }

  // Resolve through the merged product index, not the older raw productMap.
  // Some canonical titles (e.g. INSIDE / LIMBO) do not exist as raw map keys.
  detailProduct=function(key){
    const p=wishlistProduct(key);if(!p)return;
    detailWishlistId=null;
    const c=productCoverage(p),owned=productOwned(p),host=document.querySelector('#detail');
    if(!host)return;
    host.innerHTML=`<h2>${esc(p.title)}</h2><span class="badge ${owned?'OWNED':'NEEDED'}">${owned?'OWNED · COLLECTION':'NEEDED · COLLECTION'}</span><p>${owned?'This physical collection is on your shelf.':'This physical collection is a separate purchase target, not an extra game identity.'}</p><h3>Includes ${c.covered.length} game identities</h3><ul class="products">${c.covered.map(g=>`<li><button type="button" data-component-id="${g.id}">${esc(g.title)}</button> · <span class="badge ${status(g)}">${status(g)}</span></li>`).join('')}</ul>`;
    const url=window.SHELFCHECK_COVER_ART?.productCover(p);
    if(url){
      const shell=document.createElement('div');shell.className='detail-cover-shell has-cover';
      const img=document.createElement('img');img.className='detail-cover';img.src=url;img.alt=p.title+' cover';
      img.onerror=()=>{shell.className='detail-cover-shell';shell.textContent='COVER NEEDED'};
      shell.appendChild(img);shell.onclick=()=>window.SHELFCHECK_COVER_ART?.openLightbox(url,p.title);
      host.querySelector('h2').after(shell);
    }
    if(!owned){
      const w=document.createElement('button');w.type='button';w.className='wishlist-toggle';
      const paint=()=>{const on=isProductWishlisted(p.key);w.textContent=on?'⭐ WISHLISTED':'☆ ADD TO WISHLIST';w.classList.toggle('active',on);w.setAttribute('aria-pressed',String(on))};
      w.onclick=()=>{toggleProductWishlist(p.key);paint();render()};
      host.querySelector('.badge').after(w);paint();
    }
    host.querySelectorAll('[data-component-id]').forEach(btn=>btn.onclick=()=>detail(Number(btn.dataset.componentId)));
    if(!dlg.open)dlg.showModal();dlg.scrollTop=0;
  };
  // Normal browsing: a compact supplemental "⭐ WISHLIST" badge alongside the existing status
  // badge on every rendered card. Same post-process-the-rendered-DOM approach price-fix.js's
  // decoratePriceCards() already uses, rather than editing model-fix.js's render() card
  // template directly -- matches cards by title (the same lookup key used throughout, e.g.
  // decoratePriceCards() itself).
  function decorateWishlistBadges(){
    for(const card of document.querySelectorAll('#results article.card')){
      const title=card.querySelector('.top b')?.textContent;
      if(!title)continue;
      const x=items.find(g=>norm(g.title)===norm(title));
      const productCard=/COLLECTION|BEST WAY TO BUY/.test(card.querySelector('.badge')?.textContent||'');
      if(productCard?!isProductWishlisted(title):(!x||!isWishlisted(x.id)))continue;
      const top=card.querySelector('.top');
      if(top&&!top.querySelector('.wishlist-badge')){
        const b=document.createElement('span');
        b.className='badge wishlist-badge';
        b.textContent='⭐ WISHLIST';
        top.appendChild(b);
      }
    }
  }

  // View My Wishlist: NOT a 4th ALL/NEEDED/OWNED status filter -- those three stay exactly the
  // collection-status trio they already are. Instead this completes the main utility area as a
  // 2x2 grid: SHELF ROULETTE | MY SHELF on row 1, SHOULD I BUY THIS? | WISHLIST on row 2 (see
  // the .shelf-actions grid rule in my-shelf-v001.js, which already owns that shared layout,
  // and fun-features-v103.js's #quickBuyBtn, which now mounts into the same container). Reuses
  // the existing `filter` variable render() already branches on -- clicking just sets
  // filter='WISHLIST' and re-renders, the same effect a nav filter click would have had, without
  // actually living in <nav>.
  function installShelfActionButton(){
    const container=document.querySelector('.shelf-actions');
    if(!container||document.querySelector('#wishlistEntryBtn'))return;
    const b=document.createElement('button');
    b.id='wishlistEntryBtn';
    b.textContent='⭐ WISHLIST';
    b.onclick=()=>{
      filter='WISHLIST';
      document.querySelectorAll('nav button').forEach(x=>x.classList.remove('active'));
      resetBrowse();
    };
    container.appendChild(b);
  }
  // Matches fun-features-v103.js's own readyState gate exactly -- both #quickBuyBtn and this
  // button must install at the SAME loading phase (either both immediate or both deferred to
  // DOMContentLoaded) for their relative <script> tag order to determine final DOM/grid order;
  // without this, calling install unconditionally here can append this button to
  // .shelf-actions BEFORE fun-features-v103.js's deferred install runs, reversing row 2.
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',installShelfActionButton);else installShelfActionButton();

  function wishlistedItems(){return items.filter(x=>x.set!=='EXCLUDED'&&isWishlisted(x.id))}

  // Random Wishlist Game: same shuffle-bag/no-repeat pattern as fun-features-v103.js's own
  // drawRandomId() for NEEDED/OWNED Random Game (shuffle the pool, pop one at a time, reshuffle
  // -- swapping away an immediate repeat at the boundary -- once the pool's own identity changes
  // or the bag empties), but with its OWN independent cycle state so drawing from the Wishlist
  // never shares or disturbs Random Game's bag. drawRandomId() itself is private to fun-features-
  // v103.js's IIFE and not reachable from here, so this is a small, deliberately separate copy of
  // the same algorithm rather than a shared one -- scoped exactly like Shelf Roulette's own
  // independent session bag already is.
  let wishlistRandomCycle={universe:null,remaining:[],lastId:null};
  let lastWishlistRandomId=null;
  function shuffle(arr){for(let i=arr.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[arr[i],arr[j]]=[arr[j],arr[i]]}return arr}
  function drawWishlistRandomId(pool){
    const ids=pool.map(x=>x.id),universe=wishlistRandomCycle.universe,sameUniverse=!!universe&&universe.size===ids.length&&ids.every(id=>universe.has(id));
    if(!sameUniverse||!wishlistRandomCycle.remaining.length){
      const shuffled=shuffle(ids.slice()),last=shuffled.length-1;
      if(last>0&&shuffled[last]===wishlistRandomCycle.lastId){const j=Math.floor(Math.random()*last);[shuffled[last],shuffled[j]]=[shuffled[j],shuffled[last]]}
      wishlistRandomCycle={universe:new Set(ids),remaining:shuffled,lastId:wishlistRandomCycle.lastId};
    }
    const id=wishlistRandomCycle.remaining.pop();
    wishlistRandomCycle.lastId=id;
    return id;
  }
  // Same current-search-respecting shape as fun-features-v103.js's neededPool()/ownedPool() --
  // drawing while a search filter is active in the Wishlist view only draws from what's actually
  // shown, and removing the currently-displayed game from the Wishlist (or it becoming OWNED,
  // handled by the auto-removal above) simply makes it disappear from this live pool on the very
  // next draw -- no separate bookkeeping needed.
  function wishlistRandomPool(){const q=norm($('#q').value);return [...wishlistedItems(),...wishlistedProducts().map(p=>({id:'product:'+p.key,search:norm(p.title)+' '+productCoverage(p).covered.map(x=>x.search).join(' ')}))].filter(x=>!q||x.search.includes(q))}
  function resetDialogScroll(){if(dlg)dlg.scrollTop=0}
  function randomWishlistGame(){
    const pool=wishlistRandomPool();
    if(!pool.length){$('#syncmsg').textContent='Your wishlist is empty.';return}
    lastWishlistRandomId=drawWishlistRandomId(pool);
    if(typeof lastWishlistRandomId==='string'&&lastWishlistRandomId.startsWith('product:'))detailProduct(lastWishlistRandomId.slice(8));else detail(lastWishlistRandomId);
    resetDialogScroll();
    randomWishlistDetailButton();
    if(!dossiersReady||!hltbReady)setTimeout(randomWishlistDetailButton,520);
  }
  // Mirrors fun-features-v103.js's randomDetailButton() exactly -- same anchor-off-#v-or-before-
  // .dossier placement, same synchronous call right after detail() so the reroll control and the
  // Wishlist toggle beside it render as part of one paint, never a delayed injection. Opens the
  // real, normal detail()/dossier view -- there is no separate "Wishlist detail screen".
  function randomWishlistDetailButton(){
    resetDialogScroll();
    if(!dlg.open)return;
    const host=$('#detail');
    if(!host)return;
    let b=host.querySelector('.another-wishlist-thumb');
    if(!b){
      b=document.createElement('button');
      b.className='another-random another-wishlist-thumb';
      b.textContent='🎲 ANOTHER WISHLIST GAME';
      b.onclick=randomWishlistGame;
      const verdict=host.querySelector('#v');
      if(verdict)verdict.after(b);
      else{const dossier=host.querySelector('.dossier');if(dossier)dossier.before(b);else host.appendChild(b)}
    }
    if(typeof lastWishlistRandomId==='number')renderRandomWishlistToggle(lastWishlistRandomId,host,b);
  }
  // Entry point, shown only in the Wishlist view itself -- same "info blurb + button" .hunt-
  // tools/.hunt-random box fun-features-v103.js's ownedTools() already uses for its own Random
  // entry point, so this needs no new CSS. fun-features-v103.js's cleanTools() already wipes
  // every .hunt-tools section on every render before the current filter's own tools (including
  // this one) get re-added, so no separate duplicate-guard is needed here.
  function wishlistTools(){
    const results=$('#results');
    if(!results)return;
    const pool=wishlistRandomPool();
    const box=document.createElement('section');
    box.className='hunt-tools wishlist-random-tools';
    box.innerHTML=`<div class="hunt-random"><div><small>WANT TO REDISCOVER SOMETHING?</small><b>${pool.length} wishlisted ${pool.length===1?'game':'games'}</b></div><button id="randomWishlist">🎲 RANDOM WISHLIST GAME</button></div>`;
    results.before(box);
    box.querySelector('#randomWishlist').onclick=randomWishlistGame;
  }

  const _renderForWishlist=render;
  render=function(){
    if(filter==='WISHLIST'){
      const originalItems=items,originalFilter=filter;
      const wishlisted=wishlistedItems();
      items=wishlisted;filter='ALL';
      try{_renderForWishlist()}
      finally{items=originalItems;filter=originalFilter}
      const results=$('#results'),q=norm($('#q').value);
      // Search may synthesize collection suggestions while rendering ordinary identities.
      // In the Wishlist show only explicitly saved physical products.
      const products=wishlistedProducts().filter(p=>!q||norm(p.title).includes(q)||productCoverage(p).covered.some(x=>x.search.includes(q)));
      if(results.querySelectorAll)for(const card of results.querySelectorAll('article.card'))if(!card.hasAttribute('onclick')||card.hasAttribute('data-product-key'))card.remove();
      if(products.length){
        if(!wishlisted.length||!results.querySelector('article.card'))results.innerHTML='';
        for(const p of products.slice().reverse()){
          const c=productCoverage(p),card=document.createElement('article');card.className='card';
          card.innerHTML=`<div class="top"><b>${esc(p.title)}</b><span class="badge NEEDED">NEEDED · COLLECTION</span></div><div class="sub">Adds ${c.missing.length} missing · ${c.covered.length} total in box</div>`;
          card.setAttribute('data-product-key',p.key);card.setAttribute('onclick','detailProduct(this.dataset.productKey)');results.prepend(card);
        }
        window.SHELFCHECK_COVER_ART?.paint();
      }
      decorateWishlistBadges();
      if(!wishlisted.length&&!wishlistedProducts().length&&!q){
        $('#results').innerHTML='<div class="muted" style="text-align:center;padding:22px 14px"><p style="font-weight:700;margin:0 0 8px">⭐ Your wishlist is empty</p><p style="margin:0">Save games you want to hunt for by tapping ☆ ADD TO WISHLIST from any needed game’s details.</p></div>';
      }
      wishlistTools();
      return;
    }
    _renderForWishlist();
    decorateWishlistBadges();
  };

  window.SHELFCHECK_WISHLIST={version:4,isProductWishlisted,toggleProductWishlist,wishlistedProducts,isWishlisted,addWishlist,removeWishlist,toggleWishlist,wishlistedItems,decorateWishlistBadges,renderRandomWishlistToggle,randomWishlistGame,wishlistRandomPool,get lastWishlistRandomId(){return lastWishlistRandomId}};
})();
