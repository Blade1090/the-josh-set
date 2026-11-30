// Informational cross-platform ownership from GameEye; never feeds PS4 ownership,
// collection progress, price advice, rejection or wishlist pruning.
(()=>{
  // Retain separate import snapshots so partial exports cannot erase either Xbox library.
  // Present both generations as one deduplicated Xbox tag.
  const labels={switch:'Switch',xbox:'Xbox'};
  const keys=['switch','series','one'];
  function platformKey(value){
    const p=norm(value).replace(/^microsoft /,'').replace(/^nintendo /,'');
    if(p==='switch')return 'switch';
    if(/^xbox series(?: x(?: s)?| s)?$/.test(p)||p==='xbox series xs')return 'series';
    if(p==='xbox one'||p==='xbox one x'||p==='xbox one s')return 'one';
    return null;
  }
  // A PS4-only export is not proof that the other shelves are empty. Refresh only
  // platforms present in the CSV, retaining previous snapshots for omitted platforms.
  function capture(rows,headers,previous){
    const ix=Object.fromEntries(headers.map((v,i)=>[norm(v).replace(/ /g,''),i]));
    if(ix.title==null||ix.platform==null||ix.category==null)return previous;
    const seen=new Map();
    for(const r of rows){
      const p=platformKey(r[ix.platform]);if(!p||norm(r[ix.category])!=='games')continue;
      if(!seen.has(p))seen.set(p,new Set());
      if(norm(r[ix.userrecordtype]||'Owned')!=='owned')continue;
      const title=(r[ix.title]||'').trim();if(title)seen.get(p).add(title);
    }
    if(!seen.size)return previous;
    return {...(previous||{}),...Object.fromEntries([...seen].map(([p,t])=>[p,[...t]]))};
  }
  // Prefer exact identity titles. Only use an explicit catalog alias when it maps
  // to exactly one identity. Never use substring/fuzzy matching, strip sequels or
  // editions, or assume a differently named compilation includes the same games.
  function makeIndex(snapshot){
    const canonical=new Map(),alias=new Map(),byGame=new Map(),byProductTitle=new Map();
    const add=(m,k,v)=>{if(!k)return;if(!m.has(k))m.set(k,new Set());m.get(k).add(v)};
    for(const x of items){
      add(canonical,norm(x.title),x.id);
      for(const a of aliasesById.get(x.id)||[])add(alias,norm(a),x.id);
    }
    for(const p of keys)for(const title of Array.isArray(snapshot?.[p])?snapshot[p]:[]){
      const k=norm(title);if(!k)continue;
      add(byProductTitle,k,p);
      const exact=canonical.get(k);
      const matches=exact||alias.get(k);
      if(matches?.size===1)add(byGame,[...matches][0],p);
    }
    return {byGame,byProductTitle,canonical};
  }
  const currentIndex=()=>makeIndex(stateCache?.otherPlatformOwned);
  function labelsFor(index,title,productKey){
    let found;
    if(productKey){found=new Set([...(index.byProductTitle.get(norm(title))||[]),...(index.byProductTitle.get(norm(productKey))||[])]);}
    else{
      const ids=index.canonical.get(norm(title));
      if(ids?.size===1)found=index.byGame.get([...ids][0]);
    }
    return [...(found?.has('switch')?['switch']:[]),...(found?.has('series')||found?.has('one')?['xbox']:[])];
  }
  const style=document.createElement('style');
  style.textContent='.other-platform-tags{display:flex;flex-wrap:wrap;gap:5px;margin-top:7px}.other-platform-tag{display:inline-block;padding:4px 7px;border-radius:7px;border:1px solid #3c4655;font-size:.68rem;font-weight:800;line-height:1.35;color:#becbdc;background:#253040}.other-platform-tag.switch{color:#ffc3c9;background:#3b222b;border-color:#68404a}.other-platform-tag.xbox{color:#b6e8b7;background:#1c362c;border-color:#365d49}#detail>.other-platform-tags{margin:10px 0}';
  document.head.appendChild(style);
  function paintTags(host,platforms,anchor){
    if(!host)return;
    const signature=platforms.join(',');
    let row=host.querySelector('.other-platform-tags');
    if(!signature){if(row)row.remove();return;}
    if(row?.dataset.platforms===signature)return;
    if(!row){
      row=document.createElement('div');row.className='other-platform-tags';
      if(anchor)anchor.after(row);else host.appendChild(row);
    }
    row.dataset.platforms=signature;
    row.replaceChildren(...platforms.map(p=>{const tag=document.createElement('span');tag.className='other-platform-tag '+p;tag.textContent='Owned on '+labels[p];return tag}));
  }
  function paintCards(){
    const index=currentIndex();
    for(const card of document.querySelectorAll('#results article.card')){
      const title=card.querySelector('.top b')?.textContent;
      const badge=card.querySelector('.top .badge')?.textContent||'';
      const isProduct=card.hasAttribute('data-product-key')||/COLLECTION|BEST WAY TO BUY/.test(badge);
      const p=isProduct&&typeof findProduct==='function'?findProduct(title):null;
      paintTags(card.querySelector('.sub'),labelsFor(index,title,p?.key||null));
    }
  }
  function paintDetail(){
    const host=document.querySelector('#detail');if(!host||!dlg.open)return;
    const title=host.querySelector('h2')?.textContent;
    const badge=host.querySelector('.badge');if(!title||!badge)return;
    const p=/COLLECTION|BEST WAY TO BUY/.test(badge.textContent)&&typeof findProduct==='function'?findProduct(title):null;
    const anchor=host.querySelector('.reject-controls')||host.querySelector('.wishlist-toggle')||badge;
    paintTags(host,labelsFor(currentIndex(),title,p?.key||null),anchor);
  }
  const oldRender=render;render=function(){const r=oldRender.apply(this,arguments);paintCards();return r};
  const oldDetail=detail;detail=function(){const r=oldDetail.apply(this,arguments);paintDetail();return r};
  const oldProductDetail=detailProduct;detailProduct=function(){const r=oldProductDetail.apply(this,arguments);paintDetail();return r};
  const host=document.querySelector('#detail');
  if(host&&typeof MutationObserver==='function')new MutationObserver(paintDetail).observe(host,{childList:true});
  window.SHELFCHECK_OTHER_PLATFORMS={version:2,capture,platformKey,makeIndex,labelsFor,paintCards,paintDetail};
})();
