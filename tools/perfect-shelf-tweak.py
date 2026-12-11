#!/usr/bin/env python3
"""Operation Perfect Shelf (issue #147): TWEAK_CURRENT batch and REPLACE classification.

  python tools/perfect-shelf-tweak.py 001

1. Classifies every owner REPLACE-type decision in audit-out/cover-approval-ledger.json:
     TWEAK_CURRENT   the current image is the right PS4 retail front (blue banner verified, readable
                     resolution) and only its presentation is messy; a clean crop is derivable
     REPLACE_SOURCE  broken, missing, wrong, key art, no banner, mockup/render, case or table photo,
                     angled, low resolution, or no clean flat-front crop can be derived
   Owner decisions are never rewritten. A pre-split REPLACE is resolved conservatively: it becomes
   TWEAK_CURRENT only when the owner gave no source-type reason AND the derived crop passes every check;
   anything doubtful stays REPLACE_SOURCE. An explicit owner TWEAK_CURRENT / REPLACE_SOURCE is kept as is.
   Output: audit-out/perfect-shelf/recovery/replace-classification.json

2. For TWEAK_CURRENT identities builds a crop preview of the exact current image (same pixels, no
   resampling, no synthetic content: border, padding and thin plastic case edges are cut away) and a
   re-verifiable recipe {sourceUrl, sourceSha256, box}. Safeguards: the whole PS4 banner stays inside the
   crop; beyond the uniform background at most 6% per side and 5% at the top may go (the bottom never);
   the output is never resized; the source is named in the recipe and in the JPEG comment. Originals are
   only held in memory; nothing but the cropped preview is written. Previews go to the gitignored work folder
   audit-out/perfect-shelf/work/tweak-<n>/<id>.jpg; rerun this tool to regenerate them identically.
   Output: audit-out/perfect-shelf/recovery/tweak-<n>-candidates.json (owner approval in
   tools/cover-candidate-gallery.html#batch=tweak-<n>).
Straightening (rotation) is not automated: such covers are listed with the check that failed.
"""
import hashlib, importlib.util, io, json, os, sys, urllib.parse
from datetime import datetime, timezone
from PIL import Image, ImageChops

BATCH = sys.argv[1] if len(sys.argv) > 1 else '001'
REC = 'audit-out/perfect-shelf/recovery'
WORK = f'audit-out/perfect-shelf/work/tweak-{BATCH}'
NOW = datetime.now(timezone.utc).isoformat(timespec='seconds')
_spec = importlib.util.spec_from_file_location('recovery', 'tools/perfect-shelf-recovery.py')
R = importlib.util.module_from_spec(_spec); _spec.loader.exec_module(R)  # shared fetch + audit metrics

# Owner reasons that say the current image is not a salvageable retail front.
SOURCE_REASONS = {'missing_cover', 'image_fetch_failed', 'key_art_only', 'missing_ps4_banner', 'digital_store_art', 'mockup_or_promo',
                  'photo_of_case', 'angled_product_shot', 'blurry_or_low_res', 'wrong_platform', 'wrong_region_or_edition', 'physical_release_unverified'}
TWEAK_REASONS = {'cropped_or_incomplete'}  # not salvageable by cropping either; listed for clarity
ASPECT = (0.72, 0.86)  # flat PS4 front insert, banner included

def is_blue(p):
    r, g, b = p
    import colorsys
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    return 185 <= h * 360 <= 225 and s >= 0.45 and v >= 0.35 and b > g * 0.95 and b > r * 1.2

def bg_box(im):
    """Content box after removing a uniform border (corner colour, same threshold as the audit)."""
    bg = Image.new('RGB', im.size, im.getpixel((0, 0)))
    mask = ImageChops.difference(im, bg).convert('L').point(lambda v: 255 if v > 28 else 0)
    return mask.getbbox(), mask

def derive_crop(im):
    """Return (box, steps, problems). box is in source pixels; problems empty means a clean flat front."""
    w, h = im.size
    steps, problems = [], []
    steps_metrics = derive_crop.metrics = {}
    box, mask = bg_box(im)
    if not box: return None, steps, ['no content found']
    x0, y0, x1, y1 = box
    if (x1 - x0) * (y1 - y0) < 0.98 * w * h: steps.append('trim uniform border/padding')
    # Rectangularity: a flat scan fills its box; a 3D render or angled shot leaves background in the corners.
    # Measured on row spans (leftmost to rightmost content pixel), so white areas inside the artwork do not count.
    sub = mask.crop(box); sw0, sh0 = sub.size
    small = sub.resize((min(sw0, 300), min(sh0, 400)))
    W, H = small.size; px = small.load(); spans = 0
    for y in range(H):
        xs = [x for x in range(W) if px[x, y] > 127]
        if xs: spans += xs[-1] - xs[0] + 1
    fill = spans / max(1, W * H)
    # Edge tilt: a perspective render or angled shot has slanted top/bottom edges (measured at 10% and 90% width).
    def edge(x, rows):
        return next((y for y in rows if px[x, y] > 127), None)
    a, b = int(W * 0.1), int(W * 0.9)
    ta, tb, ba, bb = edge(a, range(H)), edge(b, range(H)), edge(a, range(H - 1, -1, -1)), edge(b, range(H - 1, -1, -1))
    tilt = (abs(ta - tb) + abs(ba - bb)) / H if None not in (ta, tb, ba, bb) else 1.0
    steps_metrics.update(fill=round(fill, 4), tilt=round(tilt, 4))
    if not (fill >= 0.97 or (fill >= 0.94 and tilt <= 0.01)):
        problems.append(f'content is not a flat rectangle (fill {fill:.3f}, edge tilt {tilt:.3f}): render, angled or photographed case')
    bgbox = (x0, y0, x1, y1)
    # Case edges: the blue PS4 banner spans the printed insert edge to edge; anything wider is plastic case.
    bandh = max(4, int((y1 - y0) * 0.12))
    sw = min(x1 - x0, 360); scale = (x1 - x0) / sw
    band = im.crop((x0, y0, x1, y0 + bandh)).resize((sw, 24))
    colblue = [sum(is_blue(band.getpixel((x, y))) for y in range(24)) for x in range(sw)]
    cols = [x for x in range(sw) if colblue[x] >= 6]
    if not cols: return bgbox, steps, problems + ['no PS4 banner found in the top band']
    c0, c1 = cols[0], cols[-1]
    while c0 > 0 and colblue[c0 - 1] > 0: c0 -= 1          # keep partly blue banner edge columns
    while c1 < sw - 1 and colblue[c1 + 1] > 0: c1 += 1
    bx0, bx1 = x0 + int(c0 * scale), x0 + int((c1 + 1) * scale + 0.999)
    if (bx1 - bx0) < 0.97 * (x1 - x0):
        steps.append('trim case edges to the banner width'); x0, x1 = max(x0, bx0), min(x1, bx1)
    # Top: first row where the banner covers most of the width, then back up over its softer top edge rows.
    def rowfrac(y):
        row = im.crop((x0, y, x1, y + 1)).resize((min(200, x1 - x0), 1))
        return sum(is_blue(row.getpixel((i, 0))) for i in range(row.size[0])) / row.size[0]
    for y in range(y0, min(y1, y0 + int((y1 - y0) * 0.15))):
        if rowfrac(y) >= 0.6:
            while y > y0 and rowfrac(y - 1) > 0.05: y -= 1
            if y - y0 > 2: steps.append('trim case edge above the banner')
            y0 = y; break
    # Complete banner: nothing banner-blue may remain just outside the crop (top strip, and the side strips
    # beside the banner band).
    def bluefrac(b):
        if b[2] - b[0] < 1 or b[3] - b[1] < 1: return 0.0
        r = im.crop(b); r = r.resize((max(1, min(r.size[0], 120)), max(1, min(r.size[1], 60))))
        return sum(is_blue(r.getpixel((i, j))) for i in range(r.size[0]) for j in range(r.size[1])) / (r.size[0] * r.size[1])
    m = max(2, (x1 - x0) // 150)
    outside = [bluefrac((x0, max(0, y0 - m), x1, y0)), bluefrac((max(0, x0 - m), y0, x0, y0 + bandh)), bluefrac((x1, y0, min(w, x1 + m), y0 + bandh))]
    steps_metrics.update(bannerOutside=round(max(outside), 4))
    if max(outside) > 0.10: problems.append('crop would cut part of the PS4 banner')
    # Meaningful artwork: beyond the uniform background, only thin case edges may go; the bottom is never cut.
    bw, bh = bgbox[2] - bgbox[0], bgbox[3] - bgbox[1]
    cut = {'left': (x0 - bgbox[0]) / bw, 'right': (bgbox[2] - x1) / bw, 'top': (y0 - bgbox[1]) / bh, 'bottom': (bgbox[3] - y1) / bh}
    steps_metrics.update(trimBeyondBackground={k: round(v, 4) for k, v in cut.items()})
    if cut['left'] > 0.06 or cut['right'] > 0.06 or cut['top'] > 0.05 or cut['bottom'] > 0:
        problems.append('crop would remove more than thin case edges (possible artwork loss): needs manual crop')
    asp = (x1 - x0) / max(1, y1 - y0)
    if not (ASPECT[0] <= asp <= ASPECT[1]): problems.append(f'cropped aspect {asp:.3f} is outside a PS4 front ({ASPECT[0]}-{ASPECT[1]}): needs manual crop or straightening')
    if min(x1 - x0, y1 - y0) < 300: problems.append('cropped front is below 300 px')
    return (x0, y0, x1, y1), steps, problems

def render(raw, box, attribution=''):
    """Crop only: no resize, no added pixels, so proportions are the source's. The attribution string is
    embedded as the JPEG comment so a stored copy always names its source."""
    im = Image.open(io.BytesIO(raw)).convert('RGB').crop(box)
    assert im.size == (box[2] - box[0], box[3] - box[1])
    buf = io.BytesIO(); im.save(buf, 'JPEG', quality=92, optimize=True, subsampling=0, comment=attribution.encode('utf-8'))
    return buf.getvalue(), im

def attribution_for(url, sha, box):
    return f'ShelfCheck tweak of {url} (sha256 {sha}); crop box {list(box)}; pixels unchanged, not resized'


def main():
    ledger = json.load(open('audit-out/cover-approval-ledger.json', encoding='utf-8'))
    queue = json.load(open('audit-out/perfect-shelf/review-queue.json', encoding='utf-8'))
    unit_by_id = {x['id']: (u, x) for u in queue['units'] for x in u['identities']}
    od = f'{REC}/tweak-{BATCH}-owner-decisions.json'
    owner_rejected = {e['id'] for e in json.load(open(od, encoding='utf-8'))['entries'] if e['decision'] == 'NONE_SUITABLE'} if os.path.exists(od) else set()
    os.makedirs(WORK, exist_ok=True)
    classes, units = [], []
    for e in sorted((e for e in ledger['entries'] if e['decision'] in ('REPLACE', 'TWEAK_CURRENT', 'REPLACE_SOURCE')), key=lambda e: e['id']):
        u, x = unit_by_id[e['id']]
        rec = {'id': e['id'], 'title': e['title'], 'ownerDecision': e['decision'], 'ownerReason': e.get('reason'), 'currentUrl': x['url'], 'currentSha256': u.get('sha256')}
        def classify(path, rule, **kw): rec.update(path=path, rule=rule, **kw); classes.append(rec)
        if e['decision'] == 'REPLACE_SOURCE': classify('REPLACE_SOURCE', 'owner decision'); continue
        if e['id'] in owner_rejected: classify('REPLACE_SOURCE', 'owner rejected the tweak preview'); continue
        legacy = e['decision'] == 'REPLACE'
        if legacy and e.get('reason') in SOURCE_REASONS | TWEAK_REASONS: classify('REPLACE_SOURCE', f"owner reason {e['reason']}"); continue
        if not x['url'] or not u.get('sha256'): classify('REPLACE_SOURCE' if legacy else 'TWEAK_CURRENT', 'no fingerprinted current image to tweak', needsAttention=not legacy); continue
        if legacy and u.get('auto') != 'GOOD': classify('REPLACE_SOURCE', f"automated banner check is {u.get('auto')} ({u.get('autoReason') or 'no detail'})"); continue
        if legacy and 'low_res' in u.get('flags', []): classify('REPLACE_SOURCE', 'current image is low resolution'); continue
        try: raw = R.fetch(x['url'])
        except Exception as err: classify('REPLACE_SOURCE' if legacy else 'TWEAK_CURRENT', f'current image cannot be downloaded ({str(err)[:80]})'); continue
        if hashlib.sha256(raw).hexdigest() != u['sha256']: classify('REPLACE_SOURCE' if legacy else 'TWEAK_CURRENT', 'current image changed since the baseline; rerun the baseline'); continue
        im = Image.open(io.BytesIO(raw)).convert('RGB')
        box, steps, problems = derive_crop(im)
        if not steps and not problems: problems = ['no presentation defect found to fix automatically']
        if problems:
            classify('REPLACE_SOURCE' if legacy else 'TWEAK_CURRENT', 'no clean flat-front crop: ' + '; '.join(problems), needsAttention=not legacy, cropAttempt={'box': box, 'steps': steps, **derive_crop.metrics}); continue
        attr = attribution_for(x['url'], u['sha256'], box)
        out, cim = render(raw, box, attr)
        span, ratio = R.ps4_banner_score(cim)
        if not (span >= 0.72 and ratio >= 0.08):
            classify('REPLACE_SOURCE' if legacy else 'TWEAK_CURRENT', f'banner check fails after crop ({span:.2f}/{ratio:.2f})', needsAttention=not legacy); continue
        path = f'{WORK}/{e["id"]}.jpg'
        open(path, 'wb').write(out)
        osha = hashlib.sha256(out).hexdigest()
        classify('TWEAK_CURRENT', 'owner decision' if not legacy else 'pre-split REPLACE with no source reason; verified banner; clean flat-front crop derived')
        units.append({'unit': f"tweak:{e['id']}", 'id': e['id'], 'title': e['title'], 'priority': 3, 'reason': e.get('reason') or 'presentation', 'bucket': u['bucket'],
                      'current': {'url': x['url'], 'sha256': u['sha256'], 'source': u.get('source'), 'display': u.get('display'), 'width': u.get('width'), 'height': u.get('height')},
                      'packages': [], 'status': 'candidate_ready', 'ownerLookup': [],
                      'candidates': [{'source': 'tweak', 'match': 'current image, cropped', 'imageUrl': path, 'sha256': osha, 'width': cim.size[0], 'height': cim.size[1],
                                      'screen': 'PASS', 'screenFlags': [], 'bannerColumnSpan': round(span, 4), 'bannerPixelRatio': round(ratio, 4),
                                      'note': '; '.join(steps), 'shape': dict(derive_crop.metrics), 'attribution': {'sourceUrl': x['url'], 'sourceHost': urllib.parse.urlsplit(x['url']).hostname, 'sourceLayer': u.get('source'), 'sourceSha256': u['sha256'], 'embedded': attr},
                                      'recipe': {'sourceUrl': x['url'], 'sourceSha256': u['sha256'], 'box': list(box), 'steps': steps,
                                                                          'encode': 'JPEG q92 optimize subsampling=0, Pillow ' + Image.__version__}}]})
    counts = {p: sum(c['path'] == p for c in classes) for p in ('TWEAK_CURRENT', 'REPLACE_SOURCE')}
    json.dump({'about': 'Per-identity path for owner REPLACE-type decisions. Owner decisions in the ledger are unchanged; this is the conservative reading.',
               'generatedAt': NOW, 'counts': counts, 'legacyReplaceReadAsTweak': sum(c['ownerDecision'] == 'REPLACE' and c['path'] == 'TWEAK_CURRENT' for c in classes),
               'entries': classes}, open(f'{REC}/replace-classification.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    json.dump({'summary': {'campaign': f'tweak-{BATCH}', 'generatedAt': NOW, 'targets': len(units), 'candidates': len(units)},
               'coverInputsHash': queue['coverInputsHash'],
               'standard': 'Same pixels as the current image, cropped to the printed PS4 front: padding, border and plastic case edges removed. No resampling or added content.',
               'units': units}, open(f'{REC}/tweak-{BATCH}-candidates.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    print(json.dumps({'classification': counts, 'tweakPreviews': len(units),
                      'replaceSourceRules': __import__('collections').Counter(c['rule'].split(':')[0].split(' (')[0] for c in classes if c['path'] == 'REPLACE_SOURCE').most_common()}, indent=1))

if __name__ == '__main__':
    main()
