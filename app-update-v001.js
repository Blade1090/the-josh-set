// ShelfCheck app updates v001 (2026-12-14 hotfix).
// Keeps existing installations on the published release and explains what the header counts.
//
// - BUILD is the release this page's code belongs to. version.json (never cached by sw.js) names the
//   published release. tools/pwa-update-test.mjs requires BUILD == version.json build == sw.js cache name.
// - Three versions are compared, never two: the published release (version.json), this page's code (BUILD) and
//   the service worker controlling the page (it answers {type:'build'}). App code is fetched network-first, so a
//   page can run the published code while an older worker (and its offline copy) still controls it. That is not
//   "up to date": the offline copy would start the old release.
// - The worker is registered as sw.js?build=<BUILD> (app.js, via workerUrl). Each release therefore has its own
//   worker URL, and a page running the current code always makes the browser install the matching worker, even
//   when its byte-for-byte check of sw.js misses the change. Install stays all-or-nothing (sw.js): the old worker
//   and its offline copy stay in use until the new copy is complete. Nothing is cleared or unregistered.
// - Automatic: on launch and whenever the app returns to the foreground (at most every 15 minutes),
//   ask the browser to re-check the worker and compare the three versions. When a new service worker
//   takes over, or this page's code is older than the published release, reload once, but never while
//   a dialog or file picker is in use (deferred until the app is next shown).
// - Manual: Menu -> CHECK FOR UPDATES. If the device still cannot reach the published release,
//   REFRESH APP FILES deletes only ShelfCheck's Cache Storage entries and the service worker registration.
//
// Personal data lives in localStorage (joshSetState, shelfcheckPriceProfile, shelfcheck.randomCycle.v1).
// Nothing in this file reads, writes or clears localStorage, sessionStorage keys other than its own
// reload guard, or IndexedDB.
(()=>{
  const BUILD='shelfcheck-v240';
  window.SHELFCHECK_BUILD=BUILD;
  const sw='serviceWorker' in navigator?navigator.serviceWorker:null;
  const WORKER_URL='sw.js?build='+BUILD;
  // Which release the controlling worker serves (null: no worker, or it did not answer).
  const workerBuild=()=>new Promise(res=>{const c=sw?.controller;if(!c)return res(null);const ch=new MessageChannel(),t=setTimeout(()=>res(null),2000);ch.port1.onmessage=e=>{clearTimeout(t);res(e.data?.build||null)};c.postMessage({type:'build'},[ch.port2])});
  const GUARD='shelfcheck.updateReloadFor';
  const label=b=>String(b||'').replace('shelfcheck-','');
  let reloading=false,pending=false,lastCheck=0;

  const busy=()=>!!document.querySelector('dialog[open]')||document.activeElement?.type==='file';
  function reloadNow(reason){
    if(reloading)return;
    if(busy()||document.visibilityState!=='visible'){pending=reason||true;banner('An update is ready. It will load the next time you open ShelfCheck.');return}
    reloading=true;location.reload();
  }

  async function published(){
    const r=await fetch('version.json?t='+Date.now(),{cache:'no-store'});
    if(!r.ok)throw new Error('version.json '+r.status);
    return r.json();
  }
  // Wait briefly for a newly installed service worker to take control.
  const controllerChange=ms=>new Promise(res=>{if(!sw)return res(false);const t=setTimeout(()=>res(false),ms);sw.addEventListener('controllerchange',()=>{clearTimeout(t);res(true)},{once:true})});

  async function check({manual=false}={}){
    if(!manual&&Date.now()-lastCheck<15*60e3)return null;
    lastCheck=Date.now();
    const reg=sw?await sw.getRegistration():null;
    const changed=controllerChange(manual?15000:8000);
    try{await reg?.update()}catch{}
    let v=null;try{v=await published()}catch(e){if(manual)return{state:'offline',page:BUILD,worker:await workerBuild(),error:String(e.message||e)}}
    const pub=v?.build||null;
    if(!pub||pub===BUILD){
      // This page runs the published code. The worker (the offline copy) must serve the same release too.
      const worker=sw?.controller?await workerBuild():BUILD;
      if(!sw||!sw.controller||worker===BUILD)return{state:'current',build:BUILD,published:pub,page:BUILD,worker};
      // Controlled by an older (or unresponsive) worker: register this release's worker URL. The browser installs
      // it in the background (all-or-nothing) and it takes over when complete; the old copy keeps working meanwhile.
      try{await sw.register(WORKER_URL,{updateViaCache:'none'})}catch{}
      if(await changed){const now=await workerBuild();if(now===BUILD)return{state:'current',build:BUILD,published:pub,page:BUILD,worker:now}}
      const r2=await sw.getRegistration().catch(()=>null);
      return{state:'worker-behind',build:BUILD,published:pub,page:BUILD,worker:worker||'unknown',installing:!!(r2?.installing||r2?.waiting)};
    }
    // This page runs an older release than the one published.
    if(await changed)return{state:'updating',published:v.build};
    if(!manual&&sessionStorage.getItem(GUARD)===v.build)return{state:'stuck',published:v.build};
    sessionStorage.setItem(GUARD,v.build);
    reloadNow('stale-page');
    return{state:'updating',published:v.build};
  }
  window.SHELFCHECK_UPDATE={build:BUILD,workerUrl:WORKER_URL,workerBuild,check};

  if(sw){
    const hadController=!!sw.controller;
    // A new worker took over an already-controlled page: load the new release (never on first install).
    // The page usually already runs the new code (sw.js fetches code network-first), so ask the new worker
    // which release it serves and reload only when it differs from this page's code.
    sw.addEventListener('controllerchange',()=>{if(hadController)workerBuild().then(b=>{if(b!==BUILD)reloadNow('new-worker')})});
    document.addEventListener('visibilitychange',()=>{
      if(document.visibilityState!=='visible')return;
      if(pending&&!busy()){reloadNow(pending);return}
      check().then(r=>{if(r?.state==='stuck')banner(`ShelfCheck ${label(r.published)} is available but this device has not loaded it. Open the menu and tap CHECK FOR UPDATES.`)}).catch(()=>{});
    });
    document.addEventListener('close',()=>{if(pending&&!busy())reloadNow(pending)},true);
    window.addEventListener('load',()=>setTimeout(()=>check().then(r=>{
      if(r?.state==='current')sessionStorage.removeItem(GUARD);
      if(r?.state==='stuck')banner(`ShelfCheck ${label(r.published)} is available but this device has not loaded it. Open the menu and tap CHECK FOR UPDATES.`);
    }).catch(()=>{}),3000));
  }

  function banner(text){
    let b=document.getElementById('updateBanner');
    if(!b){b=document.createElement('div');b.id='updateBanner';b.className='update-banner';b.setAttribute('role','status');document.body.appendChild(b)}
    b.textContent=text;
  }

  // ---- what the header counts -------------------------------------------------------------------------
  function counts(){
    if(typeof items==='undefined'||!Array.isArray(items))return null;
    const yours=items.filter(x=>x.set==='INCLUDED').length;
    const rejected=window.SHELFCHECK_REJECT?.appliedIds?.().length||0;
    return{catalog:yours+rejected,yours,rejected};
  }
  const fmt=n=>Number(n).toLocaleString('en-US');
  function countsText(){
    const c=counts();if(!c)return'';
    return c.rejected?`Catalog ${fmt(c.catalog)} games · your Josh Set ${fmt(c.yours)} (${fmt(c.rejected)} rejected by you, listed under EXCLUDED)`:`Catalog ${fmt(c.catalog)} games`;
  }

  // Restoring a backup restores its personal rejections too; say so, so the new header total is explained.
  const msg=document.getElementById('syncmsg');
  if(msg)new MutationObserver(()=>{
    if(msg.textContent!=='Backup restored.')return;
    const c=counts();
    if(c?.rejected)msg.textContent=`Backup restored. It includes ${fmt(c.rejected)} games you rejected from the Josh Set, so the header counts ${fmt(c.yours)} of ${fmt(c.catalog)}. They are listed under EXCLUDED.`;
  }).observe(msg,{childList:true,characterData:true,subtree:true});

  // ---- maintenance menu: version, counts, manual update ---------------------------------------------------
  const style=document.createElement('style');
  style.textContent='.app-version{margin-top:10px;padding:10px;border-top:1px solid #2a3140;font-size:.8rem;line-height:1.4;color:#aab3c5}.app-version b{color:#e8ecf4}.app-version button{display:block;width:100%;margin-top:8px}.app-version button[hidden]{display:none}.update-banner{position:fixed;left:12px;right:12px;bottom:12px;z-index:50;padding:11px 13px;border-radius:11px;background:#1d2a44;color:#e8ecf4;font-weight:750;font-size:.85rem;box-shadow:0 6px 24px #0008}';
  document.head.appendChild(style);
  const menu=document.getElementById('maintMenu');
  if(menu){
    const box=document.createElement('div');box.className='app-version';
    box.innerHTML=`<div><b>ShelfCheck ${label(BUILD)}</b></div><div id="appCounts"></div><div id="updateStatus" role="status"></div><button id="checkUpdatesBtn" type="button">CHECK FOR UPDATES</button><button id="refreshAppFilesBtn" type="button" hidden>REFRESH APP FILES</button><div id="refreshNote" class="muted" hidden>Downloads a fresh copy of the app files and switches only when it is complete. Your collection, wishlist, prices and GameEye data stay on this device.</div>`;
    menu.appendChild(box);
    const status=box.querySelector('#updateStatus'),refresh=box.querySelector('#refreshAppFilesBtn');
    const paint=()=>{box.querySelector('#appCounts').textContent=countsText()};
    paint();
    new MutationObserver(()=>{if(!menu.hidden)paint()}).observe(menu,{attributes:true,attributeFilter:['hidden']});
    box.querySelector('#checkUpdatesBtn').onclick=async()=>{
      status.textContent='Checking…';paint();
      const r=await check({manual:true}).catch(e=>({state:'offline',error:String(e)}));
      const versions=x=>`Published ${label(x.published)||'unknown'} · this page ${label(BUILD)} · offline copy ${x.worker?label(x.worker):'none'}.`;
      if(r.state==='current')status.textContent=`Up to date: ${label(BUILD)} is the published release, and the offline copy is ${label(r.worker||BUILD)} too.`;
      else if(r.state==='worker-behind')status.textContent=r.installing?`${versions(r)} The ${label(BUILD)} offline copy is downloading in the background and takes over when it is complete; the current copy keeps working until then. Check again in a minute.`:`${versions(r)} The ${label(BUILD)} offline copy could not be downloaded yet, so the current copy stays in use. Check again on a stronger connection.`;
      else if(r.state==='updating')status.textContent=`Updating to ${label(r.published)}…`;
      else if(r.state==='offline')status.textContent='Could not reach ShelfCheck. Check your connection and try again.';
      else status.textContent=`${label(r.published)} is published but this device is still on ${label(BUILD)}.`;
      refresh.hidden=box.querySelector('#refreshNote').hidden=!(r.state==='stuck'||r.state==='updating');
    };
    // Never deletes a cache or unregisters the worker: the current offline copy stays in place until a complete
    // replacement exists, so losing the connection at any moment cannot leave the app without one.
    refresh.onclick=async()=>{
      if(!window.confirm('Download a fresh copy of ShelfCheck\'s app files? The current copy keeps working until the new one is complete. Your collection, wishlist, prices, GameEye data and other personal data are not changed.'))return;
      status.textContent='Checking for a newer release…';
      const reg=sw?await sw.getRegistration().catch(()=>null):null;
      await reg?.update().catch(()=>{});
      if(reg?.installing||reg?.waiting){status.textContent='Installing the new release. ShelfCheck reloads when it is complete.';return}
      const ctl=sw?.controller;
      if(!ctl){location.reload();return}
      status.textContent='Downloading a complete copy. The current copy stays in use until it finishes…';
      const r=await new Promise(res=>{const ch=new MessageChannel();const t=setTimeout(()=>res({ok:false,error:'timed out'}),180000);ch.port1.onmessage=e=>{clearTimeout(t);res(e.data||{ok:false})};ctl.postMessage({type:'refresh'},[ch.port2])});
      if(r.ok){sessionStorage.removeItem(GUARD);location.reload();return}
      status.textContent='Could not download a complete copy, so nothing was changed. Your current copy still works. Try again on a stronger connection.';
    };
  }
})();
