// ShelfCheck v251 count check: explains, live and from the device's own data, how the global Josh Set census (World)
// becomes the personal World count shown on the homepage. Personal rejections (josh-reject-v001.js) flip an identity
// from INCLUDED to EXCLUDED at runtime, so:
//   census INCLUDED  = INCLUDED after the overlay + rejections that applied to an INCLUDED identity
//   personal World   = census INCLUDED - applied rejections
// Rejection records that point at an identity the census itself excludes, or at an id merged away, change nothing and
// are listed as such. Any remaining difference is reported as unexplained. Read-only; shown in Collection Stats.
(()=>{
  const fmt=n=>Number(n).toLocaleString('en-US');
  function check(){
    if(typeof items==='undefined'||!window.SHELFCHECK_REJECT)return null;
    const R=window.SHELFCHECK_REJECT,applied=new Set(R.appliedIds()),all=R.rejectedIds();
    const personalWorld=items.filter(x=>x.set==='INCLUDED').length;
    // Census size captured by census-finalize.js before the personal rejection overlay runs (independent of it).
    const census=window.SHELFCHECK_CENSUS_FINALIZED?.included??personalWorld+applied.size;
    const stale=all.filter(id=>!applied.has(id));
    const merged=stale.filter(id=>!byId.get(id)),censusExcluded=stale.filter(id=>byId.get(id));
    const shown=window.SHELFCHECK_PROGRESS?.scope==='world'?window.SHELFCHECK_PROGRESS.denominator:null;
    const unexplained=census-applied.size-personalWorld;
    return {census,applied:applied.size,personalWorld,rejections:all.length,staleMerged:merged,staleCensusExcluded:censusExcluded,shown,unexplained,
      explained:unexplained===0&&(shown==null||shown===personalWorld)};
  }
  function html(c){
    const row=(l,v,cls='')=>`<div class="scstats-row ${cls}"><span>${l}</span><b>${v}</b></div>`;
    return `<section class="count-check" aria-label="World count check"><h3>WORLD COUNT CHECK</h3>
${row('Josh Set census (World)',fmt(c.census))}${row('Your personal rejections',`−${fmt(c.applied)}`)}${row('Your World count',fmt(c.personalWorld),'cc-total')}
<p class="muted">${c.explained?(c.applied?`Fully explained: the ${fmt(c.census-c.personalWorld)}-game difference is exactly your ${fmt(c.applied)} personal rejection${c.applied===1?'':'s'}.`:'No personal rejections: your World count is the full census.'):`Not fully explained: ${fmt(c.unexplained)} unaccounted${c.shown!=null&&c.shown!==c.personalWorld?`; the homepage shows ${fmt(c.shown)}`:''}. Please report this.`}
${c.rejections!==c.applied?` ${fmt(c.rejections-c.applied)} older rejection record${c.rejections-c.applied===1?'':'s'} point at games the census already excludes or has merged, so they do not change the count.`:''}
Rejections never change the census, ownership, wishlist, played or beaten records, and can be restored from the EXCLUDED tab.</p></section>`;
  }
  const st=document.createElement('style');
  st.textContent='.count-check{margin:16px 0 6px;padding:12px 14px;border:1px solid #2f3a4b;border-radius:14px;background:#141a24}.count-check h3{margin:0 0 8px!important}.count-check .cc-total b{color:#87efaa}.count-check p{margin:8px 0 0;font-size:.78rem;line-height:1.45}';
  document.head.appendChild(st);
  function paint(){
    const s=document.querySelector('#detail > section.scstats');if(!s||s.querySelector('.count-check'))return;
    const hero=s.querySelector('.scstats-hero');if(!hero)return;
    const c=check();if(!c)return;
    const grid=hero.nextElementSibling?.classList.contains('scstats-grid')?hero.nextElementSibling:hero;
    grid.insertAdjacentHTML('afterend',html(c));
  }
  window.SHELFCHECK_COUNT_CHECK=check;
  const go=()=>{const d=document.getElementById('detail');if(d)new MutationObserver(paint).observe(d,{childList:true})};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',go);else go();
})();
