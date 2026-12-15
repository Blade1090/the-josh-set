"""Operation Perfect Shelf overnight campaign (2026-12-14): contact sheets for visual inspection.

Reads only. Builds numbered contact sheets of displayed covers so a reviewer can inspect every image by eye.
The images and sheets go to the gitignored audit-out/perfect-shelf/work/overnight/; the tile map goes to
audit-out/perfect-shelf/overnight-2026-12-14/sheets-<set>.json.

python tools/perfect-shelf-contact-sheets.py verified
    Every AUTO_VERIFIED identity in quality-003/census-audit.json. Identities sharing one image URL share a tile.
    The bytes are checked against the audited sha256; a mismatch or fetch failure is recorded, never hidden.
python tools/perfect-shelf-contact-sheets.py ids <name> <ids.json>
    Same, for an explicit list (for example, phase 1 candidates).

Tiles are 250 x 312 with a 6 x 5 grid (30 per sheet). Each tile shows its number on the sheet and the identity ids.
The image is fitted without distortion on a mid-grey background, so padding and borders in the image stay visible.
"""
import json, os, sys, hashlib, io, urllib.request, concurrent.futures as cf
from PIL import Image, ImageDraw, ImageFont

PS = 'audit-out/perfect-shelf'
OUT = f'{PS}/overnight-2026-12-14'
WORK = f'{PS}/work/overnight'
COLS, ROWS, TW, TH, LAB = 6, 5, 250, 312, 26
UA = {'User-Agent': 'ShelfCheck-ArtAudit/1.8'}


def fetch(url):
    if not url.startswith('http'):
        return open(url.split('?')[0], 'rb').read()
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=25) as r:
        return r.read(12_000_000)


def get(unit):
    p = f"{WORK}/img/{unit['key']}.bin"
    try:
        raw = open(p, 'rb').read() if os.path.exists(p) else fetch(unit['url'])
        if not os.path.exists(p):
            open(p, 'wb').write(raw)
        sha = hashlib.sha256(raw).hexdigest()
        im = Image.open(io.BytesIO(raw)).convert('RGB')
        return {**unit, 'fetched': True, 'sha256Now': sha, 'shaMatches': sha == unit['sha256'], 'size': im.size}
    except Exception as e:
        return {**unit, 'fetched': False, 'error': str(e)[:160]}


def main():
    mode = sys.argv[1]
    rows = json.load(open(f'{PS}/quality-003/census-audit.json', encoding='utf-8'))['rows']
    if mode == 'verified':
        name, sel = 'verified', [r for r in rows if r['state'] == 'AUTO_VERIFIED']
    else:
        name, want = sys.argv[2], set(json.load(open(sys.argv[3])))
        sel = [r for r in rows if r['id'] in want]
    os.makedirs(f'{WORK}/img', exist_ok=True); os.makedirs(f'{WORK}/sheets-{name}', exist_ok=True)
    units = {}
    for r in sorted(sel, key=lambda r: r['title'].lower()):
        if not r.get('url'):
            continue
        u = units.setdefault(r['url'], {'url': r['url'], 'sha256': r.get('sha256'), 'ids': [], 'titles': [],
                                        'key': hashlib.sha1(r['url'].encode()).hexdigest()[:16]})
        u['ids'].append(r['id']); u['titles'].append(r['title'])
    units = list(units.values())
    with cf.ThreadPoolExecutor(8) as ex:
        units = list(ex.map(get, units))
    font = ImageFont.truetype('arial.ttf', 17)
    per = COLS * ROWS
    sheets = []
    for s in range(0, len(units), per):
        n = s // per + 1
        sheet = Image.new('RGB', (COLS * TW, ROWS * (TH + LAB)), (128, 128, 128))
        d = ImageDraw.Draw(sheet)
        tiles = []
        for k, u in enumerate(units[s:s + per]):
            x, y = (k % COLS) * TW, (k // COLS) * (TH + LAB)
            label = f"{k + 1}: #{'/'.join(map(str, u['ids'][:3]))}{'+' if len(u['ids']) > 3 else ''}"
            d.rectangle([x, y, x + TW - 1, y + LAB - 1], fill=(20, 20, 20))
            d.text((x + 5, y + 4), label, fill=(255, 255, 0), font=font)
            if u['fetched']:
                im = Image.open(io.BytesIO(open(f"{WORK}/img/{u['key']}.bin", 'rb').read())).convert('RGB')
                im.thumbnail((TW - 6, TH - 6))
                sheet.paste(im, (x + (TW - im.size[0]) // 2, y + LAB + (TH - im.size[1]) // 2))
            else:
                d.text((x + 10, y + LAB + 140), 'FETCH FAILED', fill=(255, 0, 0), font=font)
            d.rectangle([x, y, x + TW - 1, y + TH + LAB - 1], outline=(0, 0, 0))
            tiles.append({'tile': k + 1, 'ids': u['ids'], 'titles': u['titles'], 'url': u['url'], 'fetched': u['fetched'],
                          'shaMatches': u.get('shaMatches'), 'size': u.get('size'), 'error': u.get('error')})
        sheet.save(f'{WORK}/sheets-{name}/sheet-{n:03d}.jpg', quality=88)
        sheets.append({'sheet': n, 'tiles': tiles})
    json.dump({'set': name, 'identities': sum(len(u['ids']) for u in units), 'images': len(units),
               'fetchFailed': [u['ids'] for u in units if not u['fetched']],
               'shaMismatch': [u['ids'] for u in units if u.get('fetched') and not u['shaMatches']],
               'sheets': sheets}, open(f'{OUT}/sheets-{name}.json', 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    print(f"{name}: {sum(len(u['ids']) for u in units)} identities, {len(units)} images, {len(sheets)} sheets, "
          f"fetch failed {sum(1 for u in units if not u['fetched'])}, sha mismatch {sum(1 for u in units if u.get('fetched') and not u['shaMatches'])}")


if __name__ == '__main__':
    main()
