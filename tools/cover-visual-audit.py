import colorsys, hashlib, io, json, os, re, unicodedata, urllib.request, urllib.error, time
from concurrent.futures import ThreadPoolExecutor, as_completed
from PIL import Image, ImageChops
import sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'lib'))
import cover_detectors  # campaign 003 image detectors: qualityState stays the display gate, 'verified' is measured

# COVER_AUDIT_SRC / COVER_AUDIT_OUTDIR let a read-only baseline (tools/perfect-shelf-baseline.mjs)
# rerun this exact audit into a scratch folder. Defaults write the production audit files.
OUTDIR=os.environ.get('COVER_AUDIT_OUTDIR','audit-out')
SRC=os.environ.get('COVER_AUDIT_SRC','audit-out/cover-source-audit.json')
OUT=os.path.join(OUTDIR,'cover-visual-audit.json')
RUNTIME=os.path.join(OUTDIR,'cover-runtime-qa.json')
QUEUE_CSV=os.path.join(OUTDIR,'cover-review-queue.csv')
MANUAL='audit-out/cover-manual-qa.json'
# Owner-approved covers (cover-perfect-shelf.js): the owner's visual ACCEPT outranks the banner heuristic,
# but only while the image still has the exact sha256 the owner reviewed.
OWNER_SHA={}
# Seconds to wait before re-fetching an owner-approved URL whose bytes did not match (see audit_row).
OWNER_RETRY_DELAY=float(os.environ.get('COVER_AUDIT_OWNER_RETRY_DELAY','3'))
if os.path.exists('cover-perfect-shelf.js'):
    _m=re.search(r'window\.SHELFCHECK_PERFECT_SHELF_META=(\{.*?\});\n',open('cover-perfect-shelf.js',encoding='utf-8').read(),re.S)
    if _m: OWNER_SHA={v['url']:v['sha256'] for v in json.loads(_m.group(1)).values()}
with open(SRC,'r',encoding='utf-8') as f: data=json.load(f)

def norm_title(s):
    s=unicodedata.normalize('NFKD',str(s or ''))
    s=''.join(c for c in s if not unicodedata.combining(c)).lower()
    s=s.replace('&',' and ').replace('’','').replace("'",'').replace('`','')
    return ' '.join(re.findall(r'[a-z0-9]+',s))

manual={'confirmed_bad':[],'fallback':[],'fixed':[],'eligibility':[]}
if os.path.exists(MANUAL):
    with open(MANUAL,'r',encoding='utf-8') as f: manual=json.load(f)
manual_bad={norm_title(x['title']):x for x in manual.get('confirmed_bad',[])}
manual_fallback={norm_title(x['title']):x for x in manual.get('fallback',[])}
manual_fixed={norm_title(x['title']):x for x in manual.get('fixed',[])}
manual_elig={norm_title(x['title']):x for x in manual.get('eligibility',[])}

# Image fingerprints, recorded per fetched row (url -> dict). sha256 identifies the exact bytes the
# approval ledger binds to; dhash (64-bit difference hash) groups the same artwork across URLs.
FINGERPRINTS={}

def dhash(im):
    g=im.convert('L').resize((9,8))
    px=list(g.getdata()); bits=0
    for y in range(8):
        for x in range(8): bits=(bits<<1)|(1 if px[y*9+x]>px[y*9+x+1] else 0)
    return f'{bits:016x}'

def framing(im):
    # Trim a uniform background (taken from the top-left corner). A flat front fills its frame; a mockup,
    # angled shot or padded product photo leaves margins and/or a trimmed shape far from a PS4 front.
    w,h=im.size
    bg=Image.new('RGB',im.size,im.getpixel((0,0)))
    box=ImageChops.difference(im,bg).convert('L').point(lambda v:255 if v>28 else 0).getbbox()
    if not box: return {'padFrac':1.0,'contentAspect':None}
    bw,bh=box[2]-box[0],box[3]-box[1]
    return {'padFrac':round(1-(bw*bh)/(w*h),4),'contentAspect':round(bw/bh,4) if bh else None}

def fetch(url):
    # Repo-hosted covers (covers/<system>/...) are trimmed copies of verified flat physical
    # fronts; audit the committed pixels with the same banner gate as remote images.
    if not re.match(r'https?://',url):
        with open(url.split('?')[0],'rb') as f: raw=f.read(8_000_000)
    else:
        req=urllib.request.Request(url,headers={'User-Agent':'ShelfCheck-ArtAudit/1.8'})
        # Transient network errors (TLS handshake timeouts, resets, 429/5xx) are retried with backoff: one blip must
        # not mark an image unfetched, which would put an owner-approved cover on WATCH and hide it.
        for attempt in range(4):
            try:
                with urllib.request.urlopen(req,timeout=12) as r:
                    raw=r.read(8_000_000)
                break
            except urllib.error.HTTPError as e:
                if attempt==3 or not (e.code==429 or e.code>=500): raise
            except (urllib.error.URLError,TimeoutError,ConnectionError,OSError):
                if attempt==3: raise
            time.sleep(2*(attempt+1))
    im=Image.open(io.BytesIO(raw)).convert('RGB')
    FINGERPRINTS[url]={'sha256':hashlib.sha256(raw).hexdigest(),'dhash':dhash(im),'width':im.size[0],'height':im.size[1],'bytes':len(raw),**framing(im)}
    try:
        v=cover_detectors.classify(cover_detectors.features(raw))
        FINGERPRINTS[url].update(detector=v['verdict'],detectorFlags=[x['code'] for x in v['flags']])
    except Exception as e:
        FINGERPRINTS[url].update(detector='UNMEASURED',detectorFlags=[f'detector_error: {str(e)[:80]}'])
    return im

def ps4_banner_score(im):
    w,h=im.size
    if w<40 or h<60: return 0.0,0.0
    top=im.crop((0,0,w,max(1,int(h*0.20)))).resize((min(w,360),max(20,min(int(h*0.20),120))))
    tw,th=top.size
    blue_cols=0; blue_px=0; total=tw*th
    for x in range(tw):
        col=False
        for y in range(th):
            r,g,b=top.getpixel((x,y)); hh,s,v=colorsys.rgb_to_hsv(r/255,g/255,b/255)
            deg=hh*360
            is_blue=(185<=deg<=225 and s>=0.45 and v>=0.35 and b>g*0.95 and b>r*1.2)
            if is_blue:
                blue_px+=1; col=True
        if col: blue_cols+=1
    return blue_cols/tw, blue_px/total

def manual_reason_code(text):
    t=str(text or '').lower()
    if 'angled' in t or 'product shot' in t or 'package render' in t: return 'angled_product_shot'
    if 'photo' in t and ('case' in t or 'table' in t or 'shelf' in t or 'framing' in t): return 'photo_of_case'
    if 'blurry' in t or 'low-res' in t or 'low res' in t or 'thumbnail' in t: return 'blurry_or_low_res'
    if 'wrong platform' in t: return 'wrong_platform'
    if 'region' in t or 'edition' in t: return 'wrong_region_or_edition'
    if 'mockup' in t or 'promo' in t or 'glamour' in t: return 'mockup_or_promo'
    if 'crop' in t or 'incomplete' in t: return 'cropped_or_incomplete'
    if 'key art' in t or 'logo' in t or 'bannerless' in t or 'non-retail' in t: return 'key_art_only'
    return 'manual_review'

def audit_image(url, source):
    try:
        im=fetch(url)
        span,ratio=ps4_banner_score(im)
        if span>=0.72 and ratio>=0.08:
            physical='CONFIRMED' if source in ('CURATED_ID','CURATED_TITLE') else 'LIKELY'
            return 'GOOD','strong_ps4_header',physical,span,ratio,None
        physical='LIKELY' if source in ('GAMEYE','CURATED_ID','CURATED_TITLE') else 'VERIFY'
        return 'REVIEW','missing_ps4_banner',physical,span,ratio,None
    except Exception as e:
        return 'WATCH','image_fetch_failed','VERIFY',None,None,str(e)[:200]

def audit_row(r):
    source=r['source']; url=r.get('url')
    quality='GOOD'; reason='curated'; physical='CONFIRMED'
    span=ratio=None; err=None
    key=norm_title(r['title'])
    manual_status=None; manual_reason=None
    if key in manual_bad:
        manual_status='CONFIRMED_BAD'; manual_reason=manual_bad[key].get('reason')
    elif key in manual_fallback:
        manual_status='FALLBACK'; manual_reason=manual_fallback[key].get('reason')
    elif key in manual_fixed:
        manual_status='FIXED'; manual_reason=manual_fixed[key].get('reason')
    elif key in manual_elig:
        manual_status='ELIGIBILITY'; manual_reason=manual_elig[key].get('reason')

    if source=='MISSING' or not url:
        quality='REVIEW'; reason='missing_cover'; physical='VERIFY'
    elif source=='PS_STORE_OVERRIDE':
        quality='REVIEW'; reason='digital_store_art'; physical='VERIFY'
    elif source=='LEGACY_IGDB':
        quality='REVIEW'; reason='key_art_only'; physical='VERIFY'
    elif source=='OWNER_APPROVED':
        a_quality,a_reason,physical,span,ratio,err=audit_image(url,'CURATED_TITLE')
        got=(FINGERPRINTS.get(url) or {}).get('sha256')
        if got and OWNER_SHA.get(url) and got!=OWNER_SHA.get(url) and re.match(r'https?://',url):
            # CDN image optimisers (Cloudflare Polish on now.estarland.com) serve the origin bytes on a cold edge
            # MISS and the re-optimised bytes the owner approved ~2 s later (issue #147, 2026-12-17: 36 covers).
            # Re-fetch once after a pause; the exact-hash rule below is unchanged, so only the approved bytes pass.
            time.sleep(OWNER_RETRY_DELAY)
            a_quality,a_reason,physical,span,ratio,err=audit_image(url,'CURATED_TITLE')
            got=(FINGERPRINTS.get(url) or {}).get('sha256')
        if got and got==OWNER_SHA.get(url):
            quality='GOOD'; reason='owner_approved_front'; physical='CONFIRMED'
        else:
            quality='REVIEW' if got else 'WATCH'; reason='owner_approval_stale' if got else 'image_fetch_failed'; physical='VERIFY'
    elif source=='LAUNCHBOX_BOX_FRONT':
        # Display gate only: LaunchBox's host may reject automated fetches even when browsers load the image, so a
        # "Box - Front" record stays displayable (GOOD). It is NOT evidence of quality: the image is always fetched and
        # measured, and only the detectors (row 'verified') say whether it is a flat front (campaign 003).
        quality='GOOD'; reason='launchbox_box_front'; physical='CONFIRMED'
        try: fetch(url)
        except Exception as e: err=str(e)[:200]
    else:
        quality,reason,physical,span,ratio,err=audit_image(url,source)

    if manual_status=='CONFIRMED_BAD':
        quality='REVIEW'; reason=manual_reason_code(manual_reason)
        physical='LIKELY' if reason in ('angled_product_shot','photo_of_case') else physical
    elif manual_status=='FALLBACK':
        quality='FALLBACK'; reason=manual_reason_code(manual_reason); physical='CONFIRMED'
    elif manual_status=='ELIGIBILITY':
        quality='REVIEW'; reason='physical_release_unverified'; physical='VERIFY'

    verdict={'GOOD':'PASS','FALLBACK':'FALLBACK','WATCH':'WATCH'}.get(quality,'REVIEW')
    fp=FINGERPRINTS.get(url) or {}
    # verified: measured, never inferred from being found, loading, the source or the banner heuristic. Owner approval
    # (sha-bound) or a FLAT_FRONT detector verdict; see audit-out/perfect-shelf/quality-003/calibration.json for its precision.
    verified='OWNER_APPROVED' if reason=='owner_approved_front' else 'FLAT_FRONT' if fp.get('detector')=='FLAT_FRONT' else None
    return {**r,'verified':verified,'detector':fp.get('detector'),'detectorFlags':fp.get('detectorFlags'),'verdict':verdict,'qualityState':quality,'sha256':fp.get('sha256'),'dhash':fp.get('dhash'),'width':fp.get('width'),'height':fp.get('height'),'bytes':fp.get('bytes'),'padFrac':fp.get('padFrac'),'contentAspect':fp.get('contentAspect'),'reason':reason,'reasonCode':reason,'physicalSanity':physical,'manualStatus':manual_status,'manualReason':manual_reason,'bannerColumnSpan':span,'bannerPixelRatio':ratio,'error':err}

source_rows=data['rows']
rows=[None]*len(source_rows)
workers=max(4,min(24,int(os.environ.get('COVER_AUDIT_WORKERS','16'))))
with ThreadPoolExecutor(max_workers=workers) as pool:
    futures={pool.submit(audit_row,r):i for i,r in enumerate(source_rows)}
    done=0
    for future in as_completed(futures):
        idx=futures[future]
        try:
            rows[idx]=future.result()
        except Exception as e:
            r=source_rows[idx]
            rows[idx]={**r,'verdict':'WATCH','qualityState':'WATCH','reason':'image_fetch_failed','reasonCode':'image_fetch_failed','physicalSanity':'VERIFY','manualStatus':None,'manualReason':None,'bannerColumnSpan':None,'bannerPixelRatio':None,'error':str(e)[:200]}
        done+=1
        if done%100==0 or done==len(source_rows): print(f'audited {done}/{len(source_rows)} with {workers} workers')
# Some hosts stall TLS handshakes under concurrent load even though one request at a time succeeds at once
# (vgcollect.com, 2026-12-15). Re-audit unfetched rows one by one, so a busy host never downgrades an image.
retry=[i for i,r in enumerate(rows) if r.get('reasonCode')=='image_fetch_failed' and re.match(r'https?://',r.get('url') or '')]
for i in retry:
    time.sleep(0.5)
    try: rows[i]=audit_row(source_rows[i])
    except Exception: pass
if retry: print(f'sequential re-audit of {len(retry)} unfetched rows: {sum(rows[i].get("reasonCode")!="image_fetch_failed" for i in retry)} recovered')

review=[r for r in rows if r['qualityState']=='REVIEW']
fallback=[r for r in rows if r['qualityState']=='FALLBACK']
watch=[r for r in rows if r['qualityState']=='WATCH']
priority={'physical_release_unverified':0,'missing_cover':1,'wrong_platform':2,'wrong_region_or_edition':2,'digital_store_art':3,'key_art_only':4,'photo_of_case':5,'angled_product_shot':5,'blurry_or_low_res':6,'cropped_or_incomplete':6,'mockup_or_promo':6,'missing_ps4_banner':7,'image_fetch_failed':8,'manual_review':9}
review.sort(key=lambda r:(0 if r.get('manualStatus')=='CONFIRMED_BAD' else 1 if r.get('manualStatus')=='ELIGIBILITY' else 2, priority.get(r['reasonCode'],10), r.get('bannerColumnSpan') or 0, r['title'].lower()))
fallback.sort(key=lambda r:(priority.get(r['reasonCode'],10),r['title'].lower()))
watch.sort(key=lambda r:(priority.get(r['reasonCode'],10),r.get('bannerColumnSpan') or 0,r['title'].lower()))
summary={'generatedAt':data['generatedAt'],'included':len(rows),'good':sum(r['qualityState']=='GOOD' for r in rows),'fallback':len(fallback),'review':len(review),'watch':len(watch),'physicalVerify':sum(r['physicalSanity']=='VERIFY' for r in rows),'physicalLikely':sum(r['physicalSanity']=='LIKELY' for r in rows),'physicalConfirmed':sum(r['physicalSanity']=='CONFIRMED' for r in rows),'manualConfirmedBad':sum(r.get('manualStatus')=='CONFIRMED_BAD' for r in rows),'manualFallback':sum(r.get('manualStatus')=='FALLBACK' for r in rows),'manualEligibility':sum(r.get('manualStatus')=='ELIGIBILITY' for r in rows),'manualFixedTracked':sum(r.get('manualStatus')=='FIXED' for r in rows),'reviewByReason':{},'watchByReason':{}}
for r in review: summary['reviewByReason'][r['reasonCode']]=summary['reviewByReason'].get(r['reasonCode'],0)+1
for r in watch: summary['watchByReason'][r['reasonCode']]=summary['watchByReason'].get(r['reasonCode'],0)+1
# SYNTHETIC tier: reconstructed covers (covers/ps4-synthetic/manifest.json) for identities with
# no GOOD/FALLBACK real cover. Tracked separately; never changes qualityState or the counts above.
SYN='covers/ps4-synthetic/manifest.json'
syn=json.load(open(SYN,encoding='utf-8')).get('covers',{}) if os.path.exists(SYN) else {}
syn_ignored=[]; syn_missing_file=[]
for r in rows:
    s=syn.get(str(r['id']))
    if s and not os.path.exists(s['url']): syn_missing_file.append(r['id']); s=None
    if r['qualityState'] in ('GOOD','FALLBACK'):
        if s: syn_ignored.append(r['id'])
        r['displayTier']=r['qualityState']; r['syntheticCover']=None
    else:
        r['syntheticCover']=s['url'] if s else None
        r['displayTier']='SYNTHETIC' if s else 'BLANK'
summary['synthetic']=sum(r['displayTier']=='SYNTHETIC' for r in rows)
# GOOD/FALLBACK are display states. Quality is measured: displayed real art that is owner-approved or FLAT_FRONT.
shown=[r for r in rows if r['displayTier'] in ('GOOD','FALLBACK')]
summary['verifiedCoverage']={'displayedReal':len(shown),'ownerApproved':sum(r.get('verified')=='OWNER_APPROVED' for r in shown),
    'detectorFlatFront':sum(r.get('verified')=='FLAT_FRONT' for r in shown),'displayedUnverified':sum(not r.get('verified') for r in shown),
    'unverifiedByFlag':{}}
for r in shown:
    if not r.get('verified'):
        for fl in (r.get('detectorFlags') or ['not_measured']): summary['verifiedCoverage']['unverifiedByFlag'][fl]=summary['verifiedCoverage']['unverifiedByFlag'].get(fl,0)+1
summary['displayTiers']={t:sum(r['displayTier']==t for r in rows) for t in ('GOOD','FALLBACK','SYNTHETIC','BLANK')}
summary['syntheticByRealState']={q:sum(r['displayTier']=='SYNTHETIC' and r['qualityState']==q for r in rows) for q in ('REVIEW','WATCH')}
summary['syntheticIgnoredRealCover']=syn_ignored
summary['syntheticMissingFile']=syn_missing_file
synthetic_rows=[{'id':r['id'],'title':r['title'],'url':r['syntheticCover'],'realState':r['qualityState'],'realReason':r['reasonCode']} for r in rows if r['displayTier']=='SYNTHETIC']
os.makedirs(OUTDIR,exist_ok=True)
with open(OUT,'w',encoding='utf-8') as f: json.dump({'standard':'docs/COVER_ART_STANDARD.md','summary':summary,'review':review,'fallback':fallback,'watch':watch,'rows':rows},f,indent=2)
with open(RUNTIME,'w',encoding='utf-8') as f: json.dump({'generatedAt':data['generatedAt'],'summary':summary,'review':[{'id':r.get('id'),'title':r['title'],'reason':r['reasonCode']} for r in review],'fallback':[{'id':r.get('id'),'title':r['title'],'reason':r['reasonCode']} for r in fallback],'watch':[{'id':r.get('id'),'title':r['title'],'reason':r['reasonCode']} for r in watch],'synthetic':synthetic_rows},f,indent=2)
with open(QUEUE_CSV,'w',encoding='utf-8',newline='') as f:
    import csv
    w=csv.writer(f);w.writerow(['id','title','source','qualityState','reasonCode','physicalSanity','manualStatus','manualReason','bannerColumnSpan','bannerPixelRatio','url'])
    for r in review+fallback+watch:w.writerow([r['id'],r['title'],r['source'],r['qualityState'],r['reasonCode'],r['physicalSanity'],r.get('manualStatus'),r.get('manualReason'),r.get('bannerColumnSpan'),r.get('bannerPixelRatio'),r.get('url')])
print(json.dumps(summary,indent=2))
