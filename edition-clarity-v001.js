// ShelfCheck v251 edition and region clarity (read-only display layer).
// One shared summary per game, used by the Discover cards and by a "Physical editions" panel in the game detail view:
//   - where a physical PS4 release is confirmed (United States / North America / Europe / Japan / Asia), and whether a
//     region is confirmed only through a bundle or special edition;
//   - "No verified North American physical release" only as a statement about evidence, never as "not released" or
//     "exclusive";
//   - English: confirmed only with edition-specific evidence; "supported" when only a PlayStation Store page with the same
//     product code lists it (the disc itself is not checked); otherwise "English unverified" (a PAL release alone is
//     never treated as English);
//   - limited-print editions on record versus verified standard retail alternatives (publisher, and region where the
//     source states one);
//   - which listing the displayed price belongs to, so it is not read as the price of every edition.
// Sources: SHELFCHECK_REGIONS (regional-scope-data), SHELFCHECK_DISCOVERY_TAGS (English field), SHELFCHECK_LIMITED_PRINT
// and SHELFCHECK_EDITIONS (edition-detail-data). Writes nothing.
(()=>{
  const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const RB=()=>window.SHELFCHECK_REGIONS?.bits||{US:1,NA:2,CA:4,EU:8,JP:16,ASIA:32,OTHER:64};
  let rmap=null;const regionBits=id=>{if(!rmap)rmap=new Map(window.SHELFCHECK_REGIONS?.map||[]);return rmap.get(id)||0};
  const NAME={US:'United States',NA:'North America',CA:'Canada',EU:'Europe',JP:'Japan',ASIA:'Asia',OTHER:'Other territories'};
  const lpPub=k=>(window.SHELFCHECK_LIMITED_PRINT?.publishers||{})[k]||k;

  function info(x){
    const id=x.id,r=regionBits(id),B=RB(),via=window.SHELFCHECK_EDITIONS?.via?.[id]||{};
    const regions=[];
    if(r&B.US)regions.push({k:'US',name:NAME.US});else if(r&(B.NA|B.CA))regions.push({k:'NA',name:NAME.NA});
    for(const k of ['EU','JP','ASIA','OTHER'])if(r&B[k])regions.push({k,name:NAME[k],via:via[k]||null});
    const na=!!(r&(B.US|B.NA|B.CA));
    const eng=window.SHELFCHECK_DISCOVERY_TAGS?.ids?.[id]?.[2]||0;
    const status=[];
    if(!r)status.push({k:'unknown',text:'Regional release information unknown'});
    else if(!na)status.push({k:'nona',text:'No verified North American physical release'});
    if(r&&!na){
      if(eng===2)status.push({k:'eng',text:'English-playable import confirmed'});
      else if(eng===3)status.push({k:'engsupported',text:'English supported by the matching store listing; disc not checked'});
      else status.push({k:'engunverified',text:'English unverified'});
    }
    const lp=window.SHELFCHECK_LIMITED_PRINT?.ids?.[id]||null,ed=window.SHELFCHECK_EDITIONS?.lp?.[id]||null;
    let limited=null;
    if(lp){
      const pubs=String(lp[1]||'').split(',').filter(Boolean).map(lpPub);
      limited={publishers:pubs,numbered:lp[2]===1,retail:!!(lp[0]&2),onlyLimited:!!(lp[0]&1)&&!(lp[0]&2),
        editions:(ed?.e||[]).map(([p,n,reg,edn])=>[p,n,edn,reg].filter(Boolean).join(' · ')),
        alternatives:(ed?.r||[]).map(([basis,text])=>({basis,text})),
        otherRegions:(ed?.i||[]).map(k=>NAME[k]||k)};
    }
    return {regions,status,english:eng,limited};
  }
  function priceNote(x,lim){
    let p=null;try{p=typeof priceFor==='function'?priceFor(x):null}catch{}
    if(!p||!(Number(p.m)>0))return '';
    const n=s=>String(s||'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
    const listing=p.pc&&!/shelfcheck online/i.test(p.pc)?p.pc:(p.t||x.title);
    // PriceCharting's plain "Playstation 4" console name is not treated as proof of a North American edition.
    const market=/pal/i.test(p.c||'')?'PAL ':/jp|japan/i.test(p.c||'')?'Japanese ':'';
    const differs=n(listing)!==n(x.title);
    if(!lim&&!differs)return '';
    return `Price is for the ${market}listing “${listing}”${lim?'. Limited-print and standard retail copies sell at different prices, so it does not apply to every edition.':'; other editions may differ.'}`;
  }
  function panel(x){
    const I=info(x),L=I.limited;
    const reg=I.regions.length?I.regions.map(g=>`<span class="ed-chip ed-${g.k.toLowerCase()}">${E(g.name)}${g.via?` <small>via ${E(g.via)}</small>`:''}</span>`).join(''):'';
    const st=I.status.map(s=>`<span class="ed-flag ed-${s.k}">${E(s.text)}</span>`).join('');
    let lpHtml='';
    if(L){
      const eds=L.editions.length?`<ul>${L.editions.map(t=>`<li>${E(t)}</li>`).join('')}</ul>`:`<p>${E(L.publishers.join(' / '))}${L.numbered?' (numbered)':''}</p>`;
      const alt=L.alternatives.length?`<div class="ed-sub">Standard retail alternative</div><ul>${L.alternatives.map(a=>`<li>${E(a.text)} <small>${a.basis==='verified'?'verified':'publisher statement'}</small></li>`).join('')}</ul>`
        :L.onlyLimited?`<p class="ed-none">No standard retail edition verified${L.otherRegions.length?' in the limited-print market':''}. That is a gap in evidence, not proof that none exists.</p>`:'';
      const other=L.otherRegions.length&&!L.alternatives.length?`<p class="ed-other">Physical releases are also confirmed in ${E(L.otherRegions.join(', '))}; whether those are standard retail or limited editions is not identified.</p>`:'';
      lpHtml=`<div class="ed-sub">Limited print</div>${eds}${alt}${other}`;
    }
    return `<section class="edition-panel" aria-label="Physical editions"><h3>Physical editions</h3>
<div class="ed-sub">Confirmed physical PS4 releases</div><div class="ed-row">${reg||'<span class="ed-flag ed-unknown">No confirmed region on record</span>'}</div>${st?`<div class="ed-row">${st}</div>`:''}
${lpHtml}<p class="ed-foot">A missing region means it is not verified yet, not that it was never released.</p></section>`;
  }
  const st=document.createElement('style');
  st.textContent=`.edition-panel{margin:18px 0 6px;padding:14px;border:1px solid #2f3a4b;border-radius:14px;background:#141a24}
.edition-panel h3{margin:0 0 10px;font-size:1rem}.edition-panel .ed-sub{margin:10px 0 6px;color:#8dbaff;font-size:.66rem;font-weight:900;letter-spacing:.12em;text-transform:uppercase}
.edition-panel ul{margin:0;padding-left:18px;font-size:.86rem;line-height:1.4}.edition-panel li small,.ed-chip small{color:#8e9aad;font-weight:700}
.edition-panel p{margin:6px 0;font-size:.84rem;line-height:1.4}.edition-panel .ed-none,.edition-panel .ed-other{color:#b6c1d2}.edition-panel .ed-foot{margin-top:12px;color:#7f8ba0;font-size:.74rem}
.ed-row{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0}.ed-chip{padding:5px 9px;border-radius:999px;background:#1f2a3b;border:1px solid #3a4a63;font-size:.76rem;font-weight:800;color:#e1e9f7}
.ed-flag{padding:5px 9px;border-radius:8px;font-size:.74rem;font-weight:800;background:#1b2230;color:#c9d4e5;border:1px dashed #46556d}
.ed-flag.ed-nona{border-style:solid;border-color:#7a6a2a;color:#ffe08a;background:#2a2410}.ed-flag.ed-eng{border-style:solid;border-color:#2d6344;color:#87efaa;background:#13281d}
.ed-price-note{margin:-4px 0 10px;font-size:.76rem;color:#9fb0c6;line-height:1.35}`;
  document.head.appendChild(st);
  window.SHELFCHECK_EDITION_INFO={info,panel,priceNote};
  if(typeof detail!=='function')return;
  const prev=detail;
  detail=function(id){
    const r=prev.apply(this,arguments);
    try{
      const x=byId.get(Number(id)),box=document.getElementById('detail');
      if(x&&box&&!box.querySelector('.edition-panel')){
        const anchor=box.querySelector(':scope > section.dossier');
        anchor?anchor.insertAdjacentHTML('beforebegin',panel(x)):box.insertAdjacentHTML('beforeend',panel(x));
        const note=priceNote(x,info(x).limited);
        const priceLine=[...box.querySelectorAll(':scope > p')].find(p=>/\$\d/.test(p.textContent));
        if(note&&priceLine)priceLine.insertAdjacentHTML('afterend',`<p class="ed-price-note">${E(note)}</p>`);
      }
    }catch(e){console.warn('edition panel',e)}
    return r;
  };
})();
