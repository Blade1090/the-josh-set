"""Operation Perfect Shelf campaign 003 (issue #147): cover detectors that measure the image itself.

A cover is never "good" because it was found, loaded, came from a reputable source or shows some blue at the
top. These detectors measure the pixels and say what kind of picture it is:

  geometry   background/padding per side, the content outline (row-span fill, edge slant, keystone: how much
             the left and right heights and the top and bottom widths differ), so an angled case, a 3D box render
             or a padded product photo shows up as a non-rectangular or inset shape
  aspect     full and content aspect against a PS4 case front (about 0.81-0.82 incl. the banner)
  banner     the blue PS4 header: column span, where it starts (top / left / right inset), the slope of its top
             edge and how its thickness changes across the width (perspective makes it a wedge)
  spine      a full-height vertical edge where the banner begins, with non-banner strip to its left
  platform   a red (Switch) or green (Xbox) header instead of the PS4 blue
  resolution the short side in pixels

features(raw) returns plain numbers (cached by the audit), classify(f) turns them into flags and a verdict.
Thresholds live in THRESHOLDS so calibration can report exactly what was applied.
"""
import colorsys, hashlib, io, statistics
from PIL import Image, ImageChops, ImageFilter

THRESHOLDS = {
    # Calibrated 2026-12-14 against the owner's decisions (audit-out/perfect-shelf/quality-003/calibration.json):
    # approved fronts measure banner tilt <= 0.0043 (95th pct), banner top 0, side insets <= 0.0042 and content
    # aspect 0.786-0.813 (5th-95th pct); rejected images sit well outside on at least one of them.
    'minShortSide': 200,          # px; thumbnails below this are blurry_or_low_res
    'frontAspect': (0.77, 0.835), # content aspect of a flat PS4 front, banner included (IGDB 3:4 key art is 0.75)
    'squareAspect': 0.90,         # content aspect at or above this is square/promo art, not a case front
    'padFrac': 0.035,             # share of the image that is a uniform background around the content
    'padSide': 0.025,             # any single side inset by more than this (fraction of that dimension)
    'outlineFill': 0.85,          # row-span fill of a padded content outline below this: not a flat rectangle
    'bannerSpan': 0.90,           # the blue PS4 banner must cover this share of the content width
    'bannerTop': 0.015,           # banner top must start within this share of the content height
    'bannerTilt': 0.012,          # banner top edge drift across the width, as a share of content height
    'bannerInset': 0.02,          # banner starts/stops this far in from a side: spine strip or case border
    'spineEdge': 38,              # median full-height colour gradient at the banner start column
}

ANALYSIS_H = 420


def sha256(raw):
    return hashlib.sha256(raw).hexdigest()


def dhash(im):
    g = im.convert('L').resize((9, 8))
    px = list(g.getdata()); bits = 0
    for y in range(8):
        for x in range(8): bits = (bits << 1) | (1 if px[y * 9 + x] > px[y * 9 + x + 1] else 0)
    return f'{bits:016x}'


def _hue_class(p):
    r, g, b = p
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    d = h * 360
    # PS4 banners run from indigo (~236) to cyan (~200); some are a gradient across the width
    if 185 <= d <= 245 and s >= 0.45 and v >= 0.33 and b > g * 0.95 and b > r * 1.2: return 'B'
    if (d <= 12 or d >= 345) and s >= 0.6 and v >= 0.45: return 'R'
    if 85 <= d <= 150 and s >= 0.5 and v >= 0.35: return 'G'
    return ''


def _fit(pts):
    """Least squares y = a*x + b over (x, y) points; returns (a, b)."""
    n = len(pts)
    if n < 2: return 0.0, (pts[0][1] if pts else 0.0)
    mx = sum(p[0] for p in pts) / n; my = sum(p[1] for p in pts) / n
    sxx = sum((p[0] - mx) ** 2 for p in pts) or 1e-9
    a = sum((p[0] - mx) * (p[1] - my) for p in pts) / sxx
    return a, my - a * mx


def _background(rgb, alpha):
    """Returns (mask of content, background description). Transparent renders use alpha; otherwise the four
    corner patches must agree on one plain colour, else the picture is full-bleed (no detectable background)."""
    if alpha is not None and alpha.getextrema()[0] <= 200:
        return alpha.point(lambda v: 255 if v > 128 else 0), 'transparent'
    w, h = rgb.size; k = max(2, min(w, h) // 60)
    patches = [rgb.crop(b).resize((1, 1), Image.BOX).getpixel((0, 0)) for b in
               ((0, 0, k, k), (w - k, 0, w, k), (0, h - k, k, h), (w - k, h - k, w, h))]
    bg = tuple(int(statistics.median(c[i] for c in patches)) for i in range(3))
    agree = sum(max(abs(c[i] - bg[i]) for i in range(3)) <= 22 for c in patches)
    if agree < 3: return None, 'full_bleed'
    diff = ImageChops.difference(rgb, Image.new('RGB', rgb.size, bg)).convert('L')
    m = diff.point(lambda v: 255 if v > 30 else 0).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3))
    return m, f'plain:{bg[0]},{bg[1]},{bg[2]}:corners{agree}'


def features(raw):
    im0 = Image.open(io.BytesIO(raw)); im0.load()
    W0, H0 = im0.size
    f = {'sha256': sha256(raw), 'width': W0, 'height': H0, 'bytes': len(raw), 'aspect': round(W0 / H0, 4)}
    rgba = im0.convert('RGBA')
    f['dhash'] = dhash(rgba.convert('RGB'))
    scale = ANALYSIS_H / H0 if H0 > ANALYSIS_H else 1.0
    if scale != 1.0: rgba = rgba.resize((max(1, round(W0 * scale)), ANALYSIS_H), Image.LANCZOS)
    alpha = rgba.getchannel('A') if im0.mode in ('RGBA', 'LA', 'P') else None
    flat = Image.new('RGBA', rgba.size, (255, 255, 255, 255)); flat.alpha_composite(rgba); rgb = flat.convert('RGB')
    w, h = rgb.size
    mask, bgkind = _background(rgb, alpha)
    f['background'] = bgkind
    box = mask.getbbox() if mask is not None else None
    if mask is not None and not box: box = (0, 0, w, h)
    if box is None: box = (0, 0, w, h)
    x0, y0, x1, y1 = box; bw, bh = x1 - x0, y1 - y0
    f['content'] = [x0 / w, y0 / h, x1 / w, y1 / h]
    f['padFrac'] = round(1 - (bw * bh) / (w * h), 4)
    f['padSides'] = {'left': round(x0 / w, 4), 'top': round(y0 / h, 4), 'right': round((w - x1) / w, 4), 'bottom': round((h - y1) / h, 4)}
    f['contentAspect'] = round(bw / bh, 4) if bh else None
    # Outline geometry of the content (only meaningful when a background was found).
    if mask is not None and bw > 20 and bh > 20:
        sub = mask.crop(box)
        rows, cols = [], []
        for yy in range(bh):
            b = sub.crop((0, yy, bw, yy + 1)).getbbox()
            rows.append((b[0], b[2]) if b else None)
        for xx in range(bw):
            b = sub.crop((xx, 0, xx + 1, bh)).getbbox()
            cols.append((b[1], b[3]) if b else None)
        spans = sum((r[1] - r[0]) for r in rows if r)
        f['fill'] = round(spans / (bw * bh), 4)
        lo, hi = int(bh * 0.12), int(bh * 0.88)
        L = [(yy, rows[yy][0]) for yy in range(lo, hi) if rows[yy]]
        R = [(yy, rows[yy][1]) for yy in range(lo, hi) if rows[yy]]
        clo, chi = int(bw * 0.12), int(bw * 0.88)
        T = [(xx, cols[xx][0]) for xx in range(clo, chi) if cols[xx]]
        B = [(xx, cols[xx][1]) for xx in range(clo, chi) if cols[xx]]
        la, _ = _fit(L); ra, _ = _fit(R); ta, _ = _fit(T); ba, _ = _fit(B)
        # slant: drift of an edge across the content, as a share of the other dimension
        f['edgeSlant'] = {'left': round(abs(la) * bh / bw, 4), 'right': round(abs(ra) * bh / bw, 4),
                          'top': round(abs(ta) * bw / bh, 4), 'bottom': round(abs(ba) * bw / bh, 4)}
        def height_at(frac):
            xs = range(int(bw * frac) - 2, int(bw * frac) + 3)
            v = [cols[x][1] - cols[x][0] for x in xs if 0 <= x < bw and cols[x]]
            return statistics.median(v) if v else 0
        def width_at(frac):
            ys = range(int(bh * frac) - 2, int(bh * frac) + 3)
            v = [rows[y][1] - rows[y][0] for y in ys if 0 <= y < bh and rows[y]]
            return statistics.median(v) if v else 0
        f['keystone'] = {'vertical': round(abs(height_at(0.08) - height_at(0.92)) / bh, 4),
                         'horizontal': round(abs(width_at(0.08) - width_at(0.92)) / bw, 4)}
    else:
        f['fill'] = None; f['edgeSlant'] = None; f['keystone'] = None
    # Banner analysis on the content box (top 30%), at a fixed working width.
    cw = min(240, bw); ch = max(12, round(bh * 0.30 * cw / bw))
    band = rgb.crop((x0, y0, x1, y0 + max(1, int(bh * 0.30)))).resize((cw, ch), Image.BILINEAR)
    px = band.load()
    cls = [[_hue_class(px[x, y]) for y in range(ch)] for x in range(cw)]
    hdr = band.crop((0, 0, cw, max(1, ch // 2)))
    hp = hdr.load(); hh = hdr.size[1]
    counts = {'B': 0, 'R': 0, 'G': 0}
    for x in range(cw):
        for y in range(hh):
            c = cls[x][y]
            if c: counts[c] += 1
    tot = cw * hh
    f['headerColour'] = {k: round(v / tot, 4) for k, v in counts.items()}
    tops, thick = [], []
    for x in range(cw):
        col = cls[x]
        ys = [y for y in range(ch) if col[y] == 'B']
        if len(ys) >= max(2, ch // 20):
            # top edge, then the bottom edge of the band: the last blue pixel before a gap longer than the band
            # so far (the white PS4 logo inside the band is a short gap, the artwork below is a long one)
            t = ys[0]; bot = t
            for y in ys[1:]:
                if y - bot - 1 > max(2, (bot - t + 1)): break
                bot = y
            tops.append((x, t)); thick.append((x, bot - t + 1))
        else:
            tops.append((x, None)); thick.append((x, 0))
    bandcols = [x for x, t in tops if t is not None]
    f['bannerSpan'] = round(len(bandcols) / cw, 4)
    if bandcols:
        first, last = bandcols[0], bandcols[-1]
        f['bannerLeft'] = round(first / cw, 4); f['bannerRight'] = round((cw - 1 - last) / cw, 4)
        pts = [(x, t) for x, t in tops if t is not None]
        bpts = [(x, t + r - 1) for (x, t), (_, r) in zip(tops, thick) if t is not None]
        # central 80% of the band columns, so rounded case corners and the logo end do not dominate
        k0, k1 = int(len(pts) * 0.1), max(int(len(pts) * 0.9), int(len(pts) * 0.1) + 2)
        a, _ = _fit(pts[k0:k1]); ab, _ = _fit(bpts[k0:k1])
        bandpx_to_content = (bh * 0.30) / ch
        f['bannerTop'] = round(statistics.median(t for _, t in pts) * bandpx_to_content / bh, 4)
        f['bannerTilt'] = round(abs(a) * cw * bandpx_to_content / bh, 4)
        f['bannerBottomTilt'] = round(abs(ab) * cw * bandpx_to_content / bh, 4)
        q = max(1, cw // 4)
        lt = [r for x, r in thick[:q] if r]; rt = [r for x, r in thick[-q:] if r]
        if lt and rt:
            ml, mr = statistics.median(lt), statistics.median(rt)
            f['bannerWedge'] = round(abs(ml - mr) / max(ml, mr), 4)
        else:
            f['bannerWedge'] = None
        f['bannerThickness'] = round(statistics.median(r for _, r in thick if r) * bandpx_to_content / bh, 4)
        # Spine: strongest full-height vertical edge near where the banner starts (in content pixels).
        xs = int(x0 + first / cw * bw)
        def colgrad(x):
            if not (1 <= x < w - 1): return 0
            g = []
            for i in range(60):
                y = int(y0 + bh * (0.05 + 0.9 * i / 59))
                a1, b1 = rgb.getpixel((x - 1, y)), rgb.getpixel((x + 1, y))
                g.append(sum(abs(p - q2) for p, q2 in zip(a1, b1)))
            return statistics.median(g)
        f['bannerStartEdge'] = round(max(colgrad(xx) for xx in range(xs - 3, xs + 4)), 1) if first > 0 else 0
    else:
        f.update(bannerLeft=None, bannerRight=None, bannerTop=None, bannerTilt=None, bannerBottomTilt=None, bannerWedge=None, bannerThickness=None, bannerStartEdge=None)
    return f


def classify(f, T=THRESHOLDS):
    """Flags and a verdict for one feature dict.
    verdict: FLAT_FRONT (every measurement fits a flat PS4 front) or FLAGGED (at least one defect flag).
    Outline geometry (fill, keystone, slant) is recorded by features() but only the fill of a padded outline is
    used: on full-frame fronts the cover's own art touches the 'background' colour and the outline is noise."""
    flags = []
    def add(code, why): flags.append({'code': code, 'why': why})
    short = min(f['width'], f['height'])
    ca = f.get('contentAspect') or f['aspect']
    padded_bg = f['background'] != 'full_bleed'
    if padded_bg and f['padFrac'] >= 0.02 and f.get('fill') is not None and f['fill'] < T['outlineFill']:
        add('angled_case', f"content outline is not a flat rectangle (row-span fill {f['fill']}, keystone {f.get('keystone')})")
    if f.get('bannerTilt') is not None and f['bannerSpan'] >= 0.3 and f['bannerTilt'] > T['bannerTilt']:
        add('angled_banner', f"PS4 banner top edge is slanted ({f['bannerTilt']:.3f} of the height across the width): perspective, angled case or photo")
    hc = f.get('headerColour') or {}
    if f['bannerSpan'] < T['bannerSpan']:
        if hc.get('R', 0) > 0.25 and hc.get('R', 0) > 2 * hc.get('B', 0): add('wrong_platform', f"red header instead of the PS4 blue (Switch?) {hc}")
        elif hc.get('G', 0) > 0.25 and hc.get('G', 0) > 2 * hc.get('B', 0): add('wrong_platform', f"green header instead of the PS4 blue (Xbox?) {hc}")
        else: add('no_ps4_banner', f"blue PS4 banner covers only {f['bannerSpan']:.0%} of the width: key art, promo or other packaging")
    elif (f.get('bannerTop') or 0) > T['bannerTop']:
        add('banner_not_at_top', f"PS4 banner starts {f['bannerTop']:.1%} down the content: case photo, border or loose crop")
    if f['bannerSpan'] >= T['bannerSpan'] and f.get('bannerLeft') is not None:
        bl, br = f['bannerLeft'], f['bannerRight']
        if max(bl, br) > T['bannerInset']:
            if min(bl, br) <= T['bannerInset'] / 2 and (f.get('bannerStartEdge') or 0) >= T['spineEdge'] and bl > br:
                add('spine_visible', f"banner starts {bl:.1%} in from the left with a full-height edge there: spine strip")
            elif min(bl, br) <= T['bannerInset'] / 2:
                add('spine_visible', f"banner stops {max(bl, br):.1%} short of one side: spine, case side or cut front")
            else:
                add('case_border', f"banner inset on both sides ({bl:.1%}/{br:.1%}): plastic case or border around the front")
    if ca >= T['squareAspect']:
        add('square_or_promo', f"content aspect {ca:.3f}: square or landscape art, not a case front")
    elif not (T['frontAspect'][0] <= ca <= T['frontAspect'][1]):
        add('aspect_off', f"content aspect {ca:.3f} outside a PS4 front {T['frontAspect']}: resized key art, cut front or other packaging")
    ps = f.get('padSides') or {}
    if padded_bg and (f['padFrac'] > T['padFrac'] or max(ps.values(), default=0) > T['padSide']):
        add('padded', f"uniform background around the front (pad {f['padFrac']:.1%}, sides {ps})")
    if short < T['minShortSide']:
        add('low_resolution', f"short side {short}px < {T['minShortSide']}px")
    return {'verdict': 'FLAT_FRONT' if not flags else 'FLAGGED', 'flags': flags}


# Flags that make an image unacceptable on their own (vs. presentation flags the tweak/rectify engine can fix).
SOURCE_DEFECTS = {'no_ps4_banner', 'wrong_platform', 'square_or_promo', 'low_resolution'}
GEOMETRY_DEFECTS = {'angled_case', 'angled_banner', 'spine_visible'}
PRESENTATION_DEFECTS = {'padded', 'case_border', 'banner_not_at_top', 'aspect_off'}
