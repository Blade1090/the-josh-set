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

   --from current corrects the image displayed now instead (angled product shots, case photos).
   --only <file of ids> restricts an auto run to those identities (census-wide angled-cover audit, one gallery per chunk).
3. --rectify <id,id,...> (pilot): corrected versions of images already in the replacement batch:
   perspective correction of case renders (front face only, spine and background removed, PS4 case
   proportions) or the flat-front crop. Writes recovery/rectify-<n>-candidates.json for owner review in
   the candidate gallery. Nothing is promoted. See main_rectify().
   Expanded run: `python tools/perfect-shelf-tweak.py 002 --rectify auto --from 001 --perspective-only` takes
   every identity of replace-001 that has retained candidates and no owner-approved art, ordered missing
   artwork first, then key-art replacements; keeps only perspective-corrected case renders (no crops), and
   only identities that produced one. MANUAL_FRONT supplies recorded front-face boundaries where needed.
"""
import hashlib, importlib.util, io, json, os, sys, urllib.parse
from datetime import datetime, timezone
from PIL import Image, ImageChops, ImageDraw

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


# ---------------------------------------------------------------------------------------------------------
# Perspective correction of publisher case renders (python tools/perfect-shelf-tweak.py 001 --rectify ...).
# A Limited Run style render is a transparent PNG of a PS4 case seen slightly from the left: spine on the
# left, front face on the right. From the alpha silhouette we fit the top, bottom and right edges of the
# front face and find the spine/front crease where the top and bottom outlines change slope. The four
# front-face corners are mapped onto a rectangle with the PS4 case front's proportions. This resamples the
# real pixels (bicubic); nothing is generated or filled in. A render is refused when its outline is not a
# clean case (collector's boxes, publisher watermarks over the case, cut-off corners), when the corrected
# front fails the PS4 banner check, or when any corner would need pixels that are not in the image.
LOGO_IN_CORNER = {'d06f343ab704f797','17850a24bf1a88d7','b7cfc8831800ae5b','c7be7a7cafd0fbfd','bcbdb3ed1f96e843','d4ef5927e59071e9','d096aaed1669e1e0','2bf32df52adcde51','6a12cb41db5d2045','3b7905638c7e03b5','98c94e31c9b8c464','8469772085744114','4f8699427c1f3387','bae75fbed6d107d4','f624f345b2fa95d5','d1a81cce9030ea0f','e9f2d903000db935','14bde3f1dcad573f','501bb720cc4ac414','cdbbcb0bed937ef8','39d7f00782d8d606','311780fafe80f468','8b3af22c3131200e','36dc6d4bcc053e1b','99780e28acad7387'}  # Limited Run logo crosses the bottom-right rim: candidate flagged, never retouched
PS4_FRONT_ASPECT = 0.794  # PS4 retail case front, 135 x 170 mm

def _fit(points):
    """Least-squares line v = a*u + b; returns (a, b, max abs residual)."""
    n = len(points); su = sum(u for u, _ in points); sv = sum(v for _, v in points)
    suu = sum(u * u for u, _ in points); suv = sum(u * v for u, v in points)
    den = n * suu - su * su
    a = (n * suv - su * sv) / den if den else 0.0; b = (sv - a * su) / n
    return a, b, max(abs(v - (a * u + b)) for u, v in points)

def _solve(A, y):
    """Gaussian elimination with partial pivoting (no numpy dependency)."""
    n = len(y); M = [row[:] + [y[i]] for i, row in enumerate(A)]
    for c in range(n):
        piv = max(range(c, n), key=lambda r: abs(M[r][c])); M[c], M[piv] = M[piv], M[c]
        if abs(M[c][c]) < 1e-12: raise ValueError('singular perspective system')
        for r in range(n):
            if r != c:
                f = M[r][c] / M[c][c]
                for k in range(c, n + 1): M[r][k] -= f * M[c][k]
    return [M[i][n] / M[i][i] for i in range(n)]

def perspective_coeffs(dst, src):
    """PIL PERSPECTIVE coefficients mapping output points dst[i] to input points src[i]."""
    A, y = [], []
    for (x, yy), (u, v) in zip(dst, src):
        A.append([x, yy, 1, 0, 0, 0, -u * x, -u * yy]); y.append(u)
        A.append([0, 0, 0, x, yy, 1, -v * x, -v * yy]); y.append(v)
    return _solve(A, y)

def silhouette(im):
    """Case mask: the alpha channel of a transparent render, or everything that differs from a plain
    background colour (all four corners the same colour). Returns (mask, kind) or (None, reason)."""
    a = im.getchannel('A')
    if a.getextrema()[0] <= 200: return a.point(lambda v: 255 if v > 128 else 0), 'transparent'
    rgb = im.convert('RGB'); w, h = rgb.size
    corners = [rgb.getpixel(p) for p in ((1, 1), (w - 2, 1), (1, h - 2), (w - 2, h - 2))]
    bg = tuple(sorted(c[i] for c in corners)[1] for i in range(3))
    if max(abs(c[i] - bg[i]) for c in corners for i in range(3)) > 24: return None, 'no plain background: photo or full-bleed image'
    diff = ImageChops.difference(rgb, Image.new('RGB', rgb.size, bg)).convert('L')
    return diff.point(lambda v: 255 if v > 40 else 0), f'plain rgb{bg}'

def _case_component(mask):
    """The connected shape at the middle of the silhouette (the case), without separate background marks.
    Flood fill on a half-size copy, then dilated by a pixel and intersected with the full mask so the case
    outline itself keeps full resolution."""
    w, h = mask.size; f = 2 if max(w, h) > 900 else 1
    small = mask.resize((w // f, h // f), Image.NEAREST) if f > 1 else mask.copy()
    bx = small.getbbox(); cx, cy = (bx[0] + bx[2]) // 2, (bx[1] + bx[3]) // 2
    sp = small.load()
    seed = next(((x, y) for r in range(0, max(bx[2] - bx[0], bx[3] - bx[1]) // 4, 2)
                 for x, y in ((cx + r, cy), (cx - r, cy), (cx, cy + r), (cx, cy - r)) if 0 <= x < small.size[0] and 0 <= y < small.size[1] and sp[x, y] == 255), None)
    if seed is None: return mask
    ImageDraw.floodfill(small, seed, 128)
    from PIL import ImageFilter
    comp = small.point(lambda v: 255 if v == 128 else 0).resize((w, h), Image.NEAREST).filter(ImageFilter.MaxFilter(3))
    case = ImageChops.multiply(mask, comp)
    # Only a small separate mark may be dropped: if the middle shape is not nearly all of the silhouette (light
    # artwork on a plain background splits it into pieces), keep the whole silhouette.
    return case if case.histogram()[255] >= 0.85 * mask.histogram()[255] else mask

def refine_crease(im, xct, xcb, ta, tb, ba, bb, width):
    """Columns right of the fitted crease, scored by the median (over rows of the face) of the horizontal colour
    gradient: only an edge that runs the whole height scores high, so artwork features rarely do. The band holding
    the highest score (columns >= half of it, gaps of at most 2) is the crease highlight; returns the shift that
    puts the left edge just past it, or 0 when no clear band (score < 40) is found."""
    import statistics
    flat = Image.new('RGBA', im.size, (255, 255, 255, 255)); flat.alpha_composite(im); px = flat.convert('RGB').load()
    W, H = im.size
    hi = int(width * 0.06)
    def score(d):
        g = []
        for i in range(160):
            t = i / 159
            x = int(round(xct + d + (xcb - xct) * t)); ytop = ta * x + tb; ybot = ba * x + bb
            y = int(ytop + (ybot - ytop) * (0.15 + 0.80 * t))
            if not (1 <= x < W - 1 and 0 <= y < H): continue
            g.append(sum(abs(a - b) for a, b in zip(px[x + 1, y], px[x - 1, y])))
        return statistics.median(g) if g else 0
    prof = [(d, score(d)) for d in range(3, hi)]
    if not prof: return 0
    peak_d, peak = max(prof, key=lambda p: p[1])
    if peak < 40: return 0
    end, gap = peak_d, 0
    for d, v in prof:
        if d <= peak_d: continue
        if v >= peak / 2: end, gap = d, 0
        else:
            gap += 1
            if gap > 2: break
    return end + 2

def rectify_front(im, crease_shift=None):
    """im: RGBA render. Returns (quad TL,TR,BR,BL in source pixels, problems, metrics)."""
    problems, metrics = [], {}
    mask, kind = silhouette(im)
    if mask is None: return None, [kind], metrics
    metrics['background'] = kind
    full, mask = mask, _case_component(mask)
    box = mask.getbbox()
    if not box: return None, ['empty image'], metrics
    x0, y0, x1, y1 = box; W, H = x1 - x0, y1 - y0
    px = mask.load()
    def top(x): return next((y for y in range(y0, y1) if px[x, y]), None)
    def bot(x): return next((y for y in range(y1 - 1, y0 - 1, -1) if px[x, y]), None)
    def right(y): return next((x for x in range(x1 - 1, x0 - 1, -1) if px[x, y]), None)
    step = max(1, W // 300)
    xs = list(range(x0 + 2, x1 - 2, step))
    T = [(x, top(x)) for x in xs]; B = [(x, bot(x)) for x in xs]
    if sum(v is None for _, v in T) > 0.02 * len(xs): return None, ['outline has gaps: not one solid case shape'], metrics
    T = [p for p in T if p[1] is not None]; B = [p for p in B if p[1] is not None]
    # Crease: the breakpoint where a two-segment fit of the top and bottom outlines is best (searched in the
    # left 30%, away from the rounded corners).
    def seg_err(pts, k):
        l, r = pts[2:k], pts[k:-3]
        if len(l) < 3 or len(r) < 10: return float('inf'), None
        return _fit(l)[2] + _fit(r)[2], (_fit(l), _fit(r))
    lim = int(len(T) * 0.30)
    bestT = min(((seg_err(T, k)[0], k) for k in range(5, lim)), default=(float('inf'), None))
    bestB = min(((seg_err(B, k)[0], k) for k in range(5, lim)), default=(float('inf'), None))
    if bestT[1] is None or bestB[1] is None: return None, ['outline too small to analyse'], metrics
    kt, kb = bestT[1], bestB[1]
    xct, xcb = T[kt][0], B[kb][0]
    # Front-face edge lines, fitted away from the rounded case corners. The fit is robust: a store mark printed
    # on the background beside the case (e.g. the "Limited Run #NNN" logo) bends one end of an outline, so the
    # line with the most points on it is taken (best of a few windows), refitted on those points, and at least
    # 75% of each edge must lie on it. Whether such a mark touches the front face is checked below.
    tol = max(3.0, 0.006 * H)
    def rfit(pts):
        n = len(pts); best = None
        for lo, hi in ((0, n), (0, n // 2), (n // 4, 3 * n // 4), (n // 2, n)):
            if hi - lo < 10: continue
            a, b, _ = _fit(pts[lo:hi]); inl = [p for p in pts if abs(p[1] - (a * p[0] + b)) <= tol]
            if best is None or len(inl) > len(best): best = inl
        if not best or len(best) < 10: a, b, e = _fit(pts); return a, b, e, 0.0
        a, b, e = _fit(best); return a, b, e, len(best) / n
    inner = lambda pts, k: pts[k + max(3, (len(pts) - k) // 12): len(pts) - max(3, (len(pts) - k) // 12)]
    ta, tb, terr, tin = rfit(inner(T, kt)); ba, bb, berr, bin_ = rfit(inner(B, kb))
    ys = list(range(y0 + H // 8, y1 - H // 8, max(1, H // 300)))
    R = [(y, x) for y in ys if (x := right(y)) is not None]
    ra, rb, rerr, rin = rfit(R)               # x = ra*y + rb
    spineFrac = ((xct + xcb) / 2 - x0) / W
    metrics.update(spineFraction=round(spineFrac, 4), edgeResidualPx={'top': round(terr, 1), 'bottom': round(berr, 1), 'right': round(rerr, 1)},
                   edgeInliers={'top': round(tin, 3), 'bottom': round(bin_, 3), 'right': round(rin, 3)})
    if min(tin, bin_, rin) < 0.75:
        problems.append(f'outline is not a clean case edge (only {min(tin, bin_, rin):.0%} of an edge is straight): collector box, watermark or overlapping object')
    if max(terr, berr, rerr) > tol:
        problems.append(f'outline is not a clean case edge (residual {max(terr, berr, rerr):.1f}px > {tol:.1f}px): collector box, watermark or overlapping object')
    if not (0.01 <= spineFrac <= 0.20): problems.append(f'no clear spine/front crease (spine fraction {spineFrac:.3f})')
    def meet(la, lb):                          # y = la*x + lb  with  x = ra*y + rb
        y = (la * rb + lb) / (1 - la * ra); return (ra * y + rb, y)
    # The outline bends where the plastic case turns, but the spine artwork wraps under that rounded rim: the
    # printed front starts at the crease highlight, a band of edges that runs the full height. Move the left
    # edge to the end of the strongest such band, at most 6% of the case width in (refineCreasePx records it).
    dx = refine_crease(im, xct, xcb, ta, tb, ba, bb, x1 - min(xct, xcb)) if crease_shift is None else crease_shift
    metrics['creaseRefinePx'] = dx
    xct, xcb = xct + dx, xcb + dx
    TL, BL = (xct, ta * xct + tb), (xcb, ba * xcb + bb)
    TR, BR = meet(ta, tb), meet(ba, bb)
    quad = [TL, TR, BR, BL]
        # Corners are line intersections, so on a rounded case they sit just beyond the silhouette; allow that
    # (1.5% of the height) but nothing further.
    slack = 0.015 * H
    for name, (qx, qy) in zip(('top-left', 'top-right', 'bottom-right', 'bottom-left'), quad):
        if not (x0 - slack <= qx <= x1 + slack and y0 - slack <= qy <= y1 + slack): problems.append(f'{name} corner falls outside the image')
    if not problems:
        # Anything opaque outside the case (front face plus the spine strip to its left) is a background mark.
        # It may sit apart from the case and is then simply not part of the output; if it touches or overlaps
        # the front face the image is refused: marks are never removed or painted over.
        def area(grow):
            m = Image.new('L', mask.size, 0); d = ImageDraw.Draw(m)
            d.polygon(quad, fill=255); d.rectangle((x0 - 2, min(TL[1], TR[1]) - slack, max(TL[0], BL[0]), max(BL[1], BR[1]) + slack), fill=255)
            if grow: d.line(quad + [quad[0]], fill=255, width=2 * grow, joint='curve')
            return m
        outside = ImageChops.subtract(full, area(3))
        stray = outside.histogram()[255]
        touching = ImageChops.multiply(outside, area(12)).histogram()[255]
        metrics.update(backgroundMarkPx=stray, backgroundMarkTouchingPx=touching)
        if touching > 0.0005 * W * H: problems.append(f'a mark on the background touches the case front ({touching} px): refused, never removed')
    return [(round(x, 2), round(y, 2)) for x, y in quad], problems, metrics

def render_rectified(raw, quad, attribution=''):
    """Warp the front face onto a PS4-front rectangle at the face's own resolution (no upscaling)."""
    src = Image.open(io.BytesIO(raw)).convert('RGBA')
    flat = Image.new('RGBA', src.size, (255, 255, 255, 255)); flat.alpha_composite(src); flat = flat.convert('RGB')
    (tlx, tly), (trx, try_), (brx, bry), (blx, bly) = quad
    h = round(max(((blx - tlx) ** 2 + (bly - tly) ** 2) ** 0.5, ((brx - trx) ** 2 + (bry - try_) ** 2) ** 0.5))
    w = round(h * PS4_FRONT_ASPECT)
    # Inset by 0.4% so anti-aliased silhouette edges are not sampled.
    ix, iy = w * 0.004, h * 0.004
    dst = [(-ix, -iy), (w + ix, -iy), (w + ix, h + iy), (-ix, h + iy)]
    out = flat.transform((w, h), Image.PERSPECTIVE, perspective_coeffs(dst, quad), Image.BICUBIC)
    buf = io.BytesIO(); out.save(buf, 'JPEG', quality=92, optimize=True, subsampling=0, comment=attribution.encode('utf-8'))
    return buf.getvalue(), out

def banner_full_width(im, hue_max=225):
    """Fraction of columns in the top 12% that contain PS4-banner blue (1.0 = banner edge to edge).
    hue_max is widened (to 240) only for owner/curator-defined front-face boundaries, whose banners can run
    into indigo; the automatic fit keeps the strict window."""
    w, h = im.size; band = im.crop((0, 0, w, max(4, int(h * 0.12)))).resize((min(w, 300), 24))
    def blue(px):
        import colorsys
        hh, ss, vv = colorsys.rgb_to_hsv(*(c / 255 for c in px))
        return 185 <= hh * 360 <= hue_max and ss >= 0.45 and vv >= 0.35 and px[2] > px[1] * 0.95 and px[2] > px[0] * 1.2
    return sum(1 for x in range(band.size[0]) if sum(blue(band.getpixel((x, y))) for y in range(24)) >= 6) / band.size[0]

# Manually defined front-face boundaries, keyed by source sha256 prefix, for case renders the automatic fit
# cannot read. Corners are placed on the source by inspection and recorded with the reason; the same banner,
# size and aspect checks then apply. Nothing is removed from or added to the printed cover.
MANUAL_FRONT = {
    # 2026-12-14 remaining-candidate pass (owner request: correct the packaging renders before review).
    # Limited Run 1383x1536 render template: same case pose as Regions of Ruin above (verified per image: background just outside
    # the right and top edges, case just inside, on every sampled row). The Limited Run logo crosses the bottom-right case rim on
    # these renders; it is never removed, so their corrected candidates are FLAGGED for the owner (see LOGO_IN_CORNER).
    'd06f343ab704f797': {'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)], 'why': 'Limited Run 1383x1536 render template (as Regions of Ruin); alignment verified 2026-12-14'},
    '17850a24bf1a88d7': {'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)], 'why': 'Limited Run 1383x1536 render template (as Regions of Ruin); alignment verified 2026-12-14'},
    'b7cfc8831800ae5b': {'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)], 'why': 'Limited Run 1383x1536 render template (as Regions of Ruin); alignment verified 2026-12-14'},
    'c7be7a7cafd0fbfd': {'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)], 'why': 'Limited Run 1383x1536 render template (as Regions of Ruin); alignment verified 2026-12-14'},
    'bcbdb3ed1f96e843': {'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)], 'why': 'Limited Run 1383x1536 render template (as Regions of Ruin); alignment verified 2026-12-14'},
    'd4ef5927e59071e9': {'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)], 'why': 'Limited Run 1383x1536 render template (as Regions of Ruin); alignment verified 2026-12-14'},
    'd096aaed1669e1e0': {'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)], 'why': 'Limited Run 1383x1536 render template (as Regions of Ruin); alignment verified 2026-12-14'},
    '2bf32df52adcde51': {'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)], 'why': 'Limited Run 1383x1536 render template (as Regions of Ruin); alignment verified 2026-12-14'},
    '6a12cb41db5d2045': {'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)], 'why': 'Limited Run 1383x1536 render template (as Regions of Ruin); alignment verified 2026-12-14'},
    '3b7905638c7e03b5': {'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)], 'why': 'Limited Run 1383x1536 render template (as Regions of Ruin); alignment verified 2026-12-14'},
    '98c94e31c9b8c464': {'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)], 'why': 'Limited Run 1383x1536 render template (as Regions of Ruin); alignment verified 2026-12-14'},
    '8469772085744114': {'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)], 'why': 'Limited Run 1383x1536 render template (as Regions of Ruin); alignment verified 2026-12-14'},
    '4f8699427c1f3387': {'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)], 'why': 'Limited Run 1383x1536 render template (as Regions of Ruin); alignment verified 2026-12-14'},
    'bae75fbed6d107d4': {'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)], 'why': 'Limited Run 1383x1536 render template (as Regions of Ruin); alignment verified 2026-12-14'},
    'f624f345b2fa95d5': {'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)], 'why': 'Limited Run 1383x1536 render template (as Regions of Ruin); alignment verified 2026-12-14'},
    'd1a81cce9030ea0f': {'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)], 'why': 'Limited Run 1383x1536 render template (as Regions of Ruin); alignment verified 2026-12-14'},
    'e9f2d903000db935': {'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)], 'why': 'Limited Run 1383x1536 render template (as Regions of Ruin); alignment verified 2026-12-14'},
    '14bde3f1dcad573f': {'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)], 'why': 'Limited Run 1383x1536 render template (as Regions of Ruin); alignment verified 2026-12-14'},
    '501bb720cc4ac414': {'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)], 'why': 'Limited Run 1383x1536 render template (as Regions of Ruin); alignment verified 2026-12-14'},
    'cdbbcb0bed937ef8': {'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)], 'why': 'Limited Run 1383x1536 render template (as Regions of Ruin); alignment verified 2026-12-14'},
    '39d7f00782d8d606': {'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)], 'why': 'Limited Run 1383x1536 render template (as Regions of Ruin); alignment verified 2026-12-14'},
    '311780fafe80f468': {'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)], 'why': 'Limited Run 1383x1536 render template (as Regions of Ruin); alignment verified 2026-12-14'},
    '8b3af22c3131200e': {'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)], 'why': 'Limited Run 1383x1536 render template (as Regions of Ruin); alignment verified 2026-12-14'},
    '36dc6d4bcc053e1b': {'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)], 'why': 'Limited Run 1383x1536 render template (as Regions of Ruin); alignment verified 2026-12-14'},
    '99780e28acad7387': {'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)], 'why': 'Limited Run 1383x1536 render template (as Regions of Ruin); alignment verified 2026-12-14'},
    # Limited Run 1306x1450 render template: the automatic quad is right (crease at the engine's own refined position), but the
    # template's banner blue sits between the automatic (225) and recorded-boundary (240) hue limits. Checked by eye 2026-12-14.
    'bd794252a11fdfe0': {'creaseShiftPx': 42, 'why': 'Limited Run 1306x1450 render template; crease at the engine refinement (42 px), banner verified edge to edge at hue 240'},
    'c484498ac02b7013': {'creaseShiftPx': 42, 'why': 'Limited Run 1306x1450 render template; crease at the engine refinement (42 px), banner verified edge to edge at hue 240'},
    '5d0261b2ba298c7e': {'creaseShiftPx': 43, 'why': 'Limited Run 1306x1450 render template; crease at the engine refinement (43 px), banner verified edge to edge at hue 240'},
    '82c2e2eaa979cf45': {'creaseShiftPx': 37, 'why': 'Limited Run 1306x1450 render template; crease at the engine refinement (37 px), banner verified edge to edge at hue 240'},
    'c47daec532fd5f68': {'creaseShiftPx': 42, 'why': 'Limited Run 1306x1450 render template; crease at the engine refinement (42 px), banner verified edge to edge at hue 240'},
    '66a06039175036f0': {   # Regions of Ruin, Limited Run render (1383x1536, transparent background)
        'quad': [(366, 154.53), (1075.0, 198.71), (1075.0, 1239.96), (366, 1351.9)],
        'why': 'The automatic outline merges the case with the publisher logo printed on the background below it, and its '
               'crease estimate (x=344) leaves a strip of spine. Top, bottom and right edges are the automatic fit inside a '
               'case-only region (y < 1390, logo excluded; the fit is identical for y < 1380/1400). The left edge is placed '
               'at the crease highlight\'s right side, x=366, where the front artwork begins on every row checked.',
    },
    # Limited Run renders from the same template as PONG Quest / Shadow Man Remastered (case width 764 px, spine
    # fraction 0.0439), whose crease highlight the automatic refinement measured 41 / 40 px right of the fitted
    # crease. On these light covers the highlight is too faint to measure, so the template's measured offset is
    # applied; each result was checked by eye (no spine strip, rating box and artwork intact).
    '75ecfb1bbe356b82': {'creaseShiftPx': 41, 'why': 'Felix the Cat: PONG Quest template (fitted crease x=282, as PONG Quest); measured offset +41 px.'},
    '4afd3a782259942d': {'creaseShiftPx': 40, 'why': 'Shadows of Adam: Shadow Man Remastered template (fitted crease x=320); measured offset +40 px.'},
    '5c8c486b58ea66b9': {'creaseShiftPx': 40, 'why': 'Summertime Madness: Shadow Man Remastered template (fitted crease x=320); measured offset +40 px.'},
}

# Curator notes on pilot source images, keyed by source sha256 prefix; shown on the card. Recorded from
# visual inspection of the sources, not inferred.
PILOT_SOURCE_NOTES = {
    '54a2ba6779dc8623': 'Source is PAL art carrying a PEGI "PROVISIONAL" rating mark (pre-release artwork).',
    '7b743627a4e255c0': 'Source is the PAL (PEGI 16) edition.',
    'b9621de668bdf370': 'Source is a different product: Uncharted: The Nathan Drake Collection (PlayStation Hits, PAL), not the standalone remaster.',
    '1cbdb56f30db0af1': 'Source is the PAL (PEGI 12) edition.',
}

# Source images that must never be offered, keyed by sha256 prefix, with the reason (from visual inspection).
EXCLUDED_SOURCES = {
    '5534ce8bbc76af32': 'PS Vita case (banner reads PS VITA): wrong platform for a PS4 identity',
    # Spine strip left at the front's left edge and no measurable crease highlight to correct it:
    'f24f9c8222ecd2ea': 'spine strip remains at the left edge (crease highlight not measurable)',
    '633314266851311a': 'spine strip remains at the left edge (crease highlight not measurable); the Limited Run copy of this render is offered instead',
    '3cb32c1922b3cc23': 'spine strip remains at the left edge (crease highlight not measurable)',
    '66d47ec7117da128': 'Guacamelee! One-Two Punch Collection (eStarland): corrected front cuts the left of the title (artwork loss)',
    'b9621de668bdf370': 'different product: Uncharted: The Nathan Drake Collection, not the standalone Drake\'s Fortune Remastered',
}

def _layer_meta():
    import re
    p = 'cover-perfect-shelf.js'
    if not os.path.exists(p): return {}
    m = re.search(r'SHELFCHECK_PERFECT_SHELF_META\s*=\s*(\{.*?\});\s*$', open(p, encoding='utf-8').read(), re.S | re.M)
    return {int(k): v for k, v in json.loads(m.group(1)).items()} if m else {}

def _owner_decisions():
    """id -> [(batch, decision entry)] across every recorded recovery batch."""
    out = {}
    for f in sorted(os.listdir(REC)):
        if not f.endswith('-owner-decisions.json'): continue
        e = json.load(open(f'{REC}/{f}', encoding='utf-8'))['entries']
        for d in (e if isinstance(e, list) else e.values()): out.setdefault(d['id'], []).append((f[:-len('-owner-decisions.json')], d))
    return out

# Missing artwork first, then key-art replacements, then banner-less or other weak fronts.
def _priority(cur):
    if (cur or {}).get('display') in ('NONE', None) or (cur or {}).get('source') == 'MISSING': return 0
    return {'key_art_only': 1, 'missing_ps4_banner': 2}.get((cur or {}).get('autoReason'), 3)

def _owner_deferred():
    """Identities whose current owner decision in the approval ledger is DEFER."""
    led = json.load(open('audit-out/cover-approval-ledger.json', encoding='utf-8'))
    return {e['id'] for e in led['entries'] if e.get('decision') == 'DEFER' and e.get('decidedBy', 'owner') == 'owner'}


def _reconsidered(batch):
    """Identities the owner explicitly asked to reconsider in this batch (recovery/owner-reconsiderations.json)."""
    f = f'{REC}/owner-reconsiderations.json'
    return {r['id'] for r in json.load(open(f, encoding='utf-8'))['entries'] if r.get('batch') == batch} if os.path.exists(f) else set()


def main_rectify(ids, src_batch=None, perspective_only=False, only=None):
    """Pilot: corrected versions of images already in the replacement batch (no new research).
    Sources per identity: after an owner NONE_SUITABLE, the candidates the owner rejected; otherwise
    (DEFER or undecided) every candidate. Each source gets perspective correction (case renders) or,
    failing that, the flat-front crop used for tweaks. Output: recovery/rectify-<n>-candidates.json,
    previews in the gitignored work/rectify-<n>/. A corrected version records the exact source image
    and the owner's verdict on it, so it is never confused with the rejected original."""
    out_batch = f'rectify-{BATCH}'
    src_batch = src_batch or BATCH
    work = f'audit-out/perfect-shelf/work/{out_batch}'
    if src_batch == 'current':   # the image displayed now (angled product shots, case photos): --from current
        q0 = json.load(open('audit-out/perfect-shelf/review-queue.json', encoding='utf-8'))
        rep = {'units': [{'id': x['id'], 'title': x['title'], 'priority': 3, 'reason': q.get('autoReason'), 'bucket': q.get('display'), 'packages': [],
                          'current': {'url': x['url'], 'sha256': q['sha256']},
                          'candidates': [{'imageUrl': x['url'], 'sha256': q['sha256'], 'source': 'current', 'match': 'image displayed now', 'sourcePage': None}]}
                         for q in q0['units'] for x in q['identities'] if x['url'] and q.get('sha256') and (ids == 'auto' or x['id'] in ids)]}
    else: rep = json.load(open(f'{REC}/replace-{src_batch}-candidates.json', encoding='utf-8'))
    dpath = f'{REC}/replace-{src_batch}-owner-decisions.json'
    dec = json.load(open(dpath, encoding='utf-8'))['entries'] if os.path.exists(dpath) else []
    dec = {d['id']: d for d in (dec if isinstance(dec, list) else dec.values())}
    # Baseline: the live review queue (rerun the baseline steps first), so the batch records the cover inputs and
    # each identity's displayed image exactly as they are now.
    queue = json.load(open('audit-out/perfect-shelf/review-queue.json', encoding='utf-8'))
    live = {x['id']: {'url': x['url'], 'sha256': q['sha256'] if x['url'] else None, 'source': q.get('source'), 'display': q.get('display'),
                      'auto': q.get('auto'), 'autoReason': q.get('autoReason'), 'width': q.get('width'), 'height': q.get('height')}
            for q in queue['units'] for x in q['identities']}
    approved, history = _layer_meta(), _owner_decisions()
    auto = ids == 'auto'
    refine = {}
    if auto:   # every identity with retained candidates that is still without owner-approved art
        ids = {u['id'] for u in rep['units'] if u['candidates'] and u['id'] in live and u['id'] not in approved
               and not any(d.get('decision') == 'ACCEPT' for _, d in history.get(u['id'], []))}
        # An identity the owner DEFERRED is never re-offered unless the owner asked to reconsider it for this batch.
        deferred, reconsider = _owner_deferred(), _reconsidered(out_batch)
        skipped = sorted(i for i in ids if i in deferred and i not in reconsider)
        if skipped: print(f'skipping {len(skipped)} owner-deferred identities (no reconsideration request): {skipped}')
        ids -= set(skipped)
        # ...plus a refined version of each approved perspective correction made before the crease refinement
        # (same source image), offered to the owner as a refinement of that approval, never applied silently.
        for i, m in approved.items():
            df = m.get('derivedFrom') or {}
            if m.get('batch', '').startswith('rectify-') and df.get('quad') and 'creaseRefinePx' not in df and df.get('boundary') != 'manual':
                refine[i] = {'sha256': m['sha256'], 'batch': m['batch'], 'url': m['url'], 'sourceSha256': df['sha256']}
        if src_batch == 'current': refine = {}   # census-wide audit of displayed images: refinements are not part of it
        ids |= set(refine)
        if only is not None: ids &= only           # --only: one chunk of a census-wide audit, one gallery per chunk
    os.makedirs(work, exist_ok=True)
    units, results = [], []
    todo = sorted((u for u in rep['units'] if u['id'] in ids), key=lambda u: (_priority(live.get(u['id'])), u['title'].lower()))
    srcs = {c['imageUrl'] for u in todo for c in u['candidates']}
    from concurrent.futures import ThreadPoolExecutor
    def _get(url):
        try: return url, R.fetch(url), None
        except Exception as err: return url, None, err
    with ThreadPoolExecutor(8) as ex: fetched = {url: (raw, err) for url, raw, err in ex.map(_get, sorted(srcs))}
    for u in todo:
        d = dec.get(u['id']) or {}
        rejected = set(d.get('rejectedSha256') or [])
        sources = [c for c in u['candidates'] if c['sha256'] in rejected] if d.get('decision') == 'NONE_SUITABLE' else list(u['candidates'])
        if u['id'] in refine: sources = [c for c in u['candidates'] if c['sha256'] == refine[u['id']]['sourceSha256']]
        verdict = 'rejected by owner' if d.get('decision') == 'NONE_SUITABLE' else ('deferred by owner' if d.get('decision') == 'DEFER' else 'not yet reviewed')
        cands = []
        for c in sources:
            rec = {'id': u['id'], 'title': u['title'], 'sourceUrl': c['imageUrl'], 'sourceSource': c['source']}
            ex_why = next((w for k, w in EXCLUDED_SOURCES.items() if c['sha256'].startswith(k)), None)
            if ex_why: results.append({**rec, 'result': 'refused', 'why': [f'curator: {ex_why}']}); continue
            raw, err = fetched[c['imageUrl']]
            if err is not None: results.append({**rec, 'result': 'unavailable', 'why': [str(err)[:120]]}); continue
            if hashlib.sha256(raw).hexdigest() != c['sha256']: results.append({**rec, 'result': 'refused', 'why': ['source image changed since screening']}); continue
            im = Image.open(io.BytesIO(raw)).convert('RGBA')
            method, data, rim, metrics, recipe, why = None, None, None, {}, None, []
            manual = next((m for k, m in MANUAL_FRONT.items() if c['sha256'].startswith(k)), None)
            if manual and 'quad' in manual: quad, problems, metrics = [tuple(p) for p in manual['quad']], [], {'boundary': 'manual', 'boundaryWhy': manual['why']}
            elif manual: quad, problems, metrics = rectify_front(im, manual['creaseShiftPx']); metrics.update(boundary='manual', boundaryWhy=manual['why'])
            else: quad, problems, metrics = rectify_front(im)
            if quad and not problems:
                attr = f"ShelfCheck perspective correction of {c['imageUrl']} (sha256 {c['sha256']}); front-face corners {quad}; bicubic resample, nothing generated"
                data, rim = render_rectified(raw, quad, attr)
                span, ratio = R.ps4_banner_score(rim); full = banner_full_width(rim, 240 if manual else 225)
                metrics.update(bannerColumnSpan=round(span, 4), bannerPixelRatio=round(ratio, 4), bannerFullWidth=round(full, 4))
                if not (span >= 0.72 and ratio >= 0.08): problems.append(f'corrected front fails the PS4 banner check ({span:.2f}/{ratio:.2f})')
                if full < 0.95: problems.append(f'banner does not run edge to edge ({full:.2f}): spine left in or banner cut')
                if min(rim.size) < 300: problems.append('corrected front is below 300 px')
                if not problems:
                    method = 'perspective'
                    recipe = {'sourceUrl': c['imageUrl'], 'sourceSha256': c['sha256'], 'method': method, 'quad': quad, 'aspect': PS4_FRONT_ASPECT,
                              **({'boundary': 'manual', 'boundaryWhy': manual['why']} if manual else {}), **({'creaseRefinePx': metrics['creaseRefinePx']} if 'creaseRefinePx' in metrics else {}),
                              'transform': 'perspective, bicubic, 0.4% inset', 'encode': 'JPEG q92 optimize subsampling=0, Pillow ' + Image.__version__}
            why += [f'perspective: {p}' for p in problems]
            if not method and perspective_only: results.append({**rec, 'result': 'refused', 'why': why or ['not a case render'], **metrics}); continue
            if not method:   # flat front on padding/background: the tweak crop (same pixels, no resampling)
                flat = Image.new('RGBA', im.size, (255, 255, 255, 255)); flat.alpha_composite(im); flat = flat.convert('RGB')
                box, steps, cproblems = derive_crop(flat)
                if box and not cproblems:
                    attr = attribution_for(c['imageUrl'], c['sha256'], box)
                    buf = io.BytesIO(); flat.save(buf, 'PNG'); data, rim = render(buf.getvalue(), box, attr)
                    method = 'crop'; metrics = {'steps': steps}
                    recipe = {'sourceUrl': c['imageUrl'], 'sourceSha256': c['sha256'], 'method': method, 'box': list(box), 'steps': steps,
                              'flatten': 'alpha over white', 'encode': 'JPEG q92 optimize subsampling=0, Pillow ' + Image.__version__}
                else: why += [f'crop: {p}' for p in cproblems]
            if not method: results.append({**rec, 'result': 'refused', 'why': why, **metrics}); continue
            if u['id'] in refine and hashlib.sha256(data).hexdigest() == refine[u['id']]['sha256']:
                results.append({**rec, 'result': 'refused', 'why': ['refinement is identical to the approved image (no spine strip to remove)']}); continue
            path = f"{work}/{u['id']}-{c['sha256'][:10]}.jpg"; open(path, 'wb').write(data)
            results.append({**rec, 'result': method, 'preview': path})
            sp, sr = R.ps4_banner_score(rim)
            cands.append({'source': f'corrected_{c["source"]}', 'match': c.get('match'), 'imageUrl': path, 'sha256': hashlib.sha256(data).hexdigest(),
                          'width': rim.size[0], 'height': rim.size[1], 'screen': 'PASS' if sp >= 0.72 and sr >= 0.08 and c['sha256'][:16] not in LOGO_IN_CORNER else 'FLAG',
                          'screenFlags': ([] if sp >= 0.72 and sr >= 0.08 else ['weak_ps4_banner']) + (['promo_logo_in_corner'] if c['sha256'][:16] in LOGO_IN_CORNER else []),
                          'bannerColumnSpan': round(sp, 4), 'bannerPixelRatio': round(sr, 4), 'sourcePage': c.get('sourcePage'),
                          'note': (f"Refines the image you approved in {refine[u['id']]['batch']}: same source, left edge moved past the spine. " if u['id'] in refine else '')
                                  + ('Perspective-corrected: front face only, spine and background removed, resampled to PS4 case proportions'
                                   if method == 'perspective' else 'Cropped: padding and case edges removed, same pixels') + f'. Derived from an image {verdict}.'
                                  + (' FLAGGED: the Limited Run logo printed on the render crosses the bottom-right case corner (about 50 x 40 px). It was not'
                                     ' removed: that would need retouching or cutting artwork. Accept only if the mark is acceptable.' if c['sha256'][:16] in LOGO_IN_CORNER else ''),
                          'upgradeNotes': [n for k, n in PILOT_SOURCE_NOTES.items() if c['sha256'].startswith(k)],
                          'derivedFrom': {'imageUrl': c['imageUrl'], 'sha256': c['sha256'], 'source': c['source'], 'ownerVerdict': verdict},
                          'shape': metrics, 'recipe': recipe,
                          'attribution': {'sourceUrl': c['imageUrl'], 'sourceHost': urllib.parse.urlsplit(c['imageUrl']).hostname, 'sourcePage': c.get('sourcePage'), 'sourceSha256': c['sha256'],
                                          'embedded': attr}})
        if auto and not cands: continue   # the expanded gallery holds only new corrected candidates
        prior = [{'batch': b, 'decision': x.get('decision'), 'note': x.get('note')} for b, x in history.get(u['id'], []) if b != f'replace-{src_batch}']
        units.append({**{k: u[k] for k in ('id', 'title', 'priority', 'reason', 'bucket', 'packages')}, 'current': live.get(u['id'], u['current']),
                      'correctionPriority': ['missing artwork', 'key-art replacement', 'no PS4 banner', 'other'][_priority(live.get(u['id']))],
                      'priorDecisions': prior, 'unit': f"rectify:{u['id']}",
                      **({'refinesApproved': refine[u['id']]} if u['id'] in refine else {}),
                      'status': 'candidate_ready' if any(x['screen'] == 'PASS' for x in cands) else ('flagged_only' if cands else 'no_candidate'),
                      'ownerDecision': {k: d.get(k) for k in ('decision', 'note', 'rejectedSha256', 'export')} if d else None,
                      'ownerLookup': [], 'candidates': cands})
    st = ('candidate_ready', 'flagged_only', 'no_candidate')
    summary = {'campaign': out_batch, 'generatedAt': NOW, 'sourceBatch': f'replace-{src_batch}', 'selection': 'auto' if auto else 'explicit',
               'perspectiveOnly': perspective_only, 'targets': len(units), ('targetIds' if auto else 'pilotIds'): sorted(ids),
               'byPriority': {k: sum(u['correctionPriority'] == k for u in units) for k in ('missing artwork', 'key-art replacement', 'no PS4 banner', 'other')},
               'refinementsOfApproved': sum(1 for u in units if u.get('refinesApproved')),
               'manualBoundaries': sum(1 for u in units for c in u['candidates'] if c['recipe'].get('boundary') == 'manual'),
               'candidates': sum(len(u['candidates']) for u in units),
               'status': {k: sum(u['status'] == k for u in units) for k in st},
               'attempted': len(results), 'perspective': sum(r['result'] == 'perspective' for r in results), 'crop': sum(r['result'] == 'crop' for r in results),
               'refused': sum(r['result'] in ('refused', 'unavailable') for r in results)}
    json.dump({'summary': summary, 'coverInputsHash': queue['coverInputsHash'],
               'standard': 'Experimental corrected versions of existing candidate images (pilot). Perspective correction resamples real pixels onto PS4 case proportions; nothing is generated or reconstructed. Each version names its source image and the owner\'s verdict on it. Screening is not approval.',
               'units': units, 'attempts': results}, open(f'{REC}/{out_batch}-candidates.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    print(json.dumps(summary, indent=1))
    for r in results: print(r['result'].ljust(11), r['id'], r['title'][:28].ljust(28), r['sourceSource'].ljust(13), '; '.join(r.get('why', []))[:150])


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
    if '--rectify' in sys.argv:
        i = sys.argv.index('--rectify'); arg = sys.argv[i + 1]
        src = sys.argv[sys.argv.index('--from') + 1] if '--from' in sys.argv else None
        only = {int(x) for x in open(sys.argv[sys.argv.index('--only') + 1]).read().split()} if '--only' in sys.argv else None
        main_rectify('auto' if arg == 'auto' else {int(x) for x in arg.split(',')}, src, '--perspective-only' in sys.argv, only)
    else:
        main()
