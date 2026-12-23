"""Career · Basketball: several sets on one sheet, eight frames each. python3 group.py <dir> <out.png> <set> [set ...]"""
import glob, sys
from PIL import Image, ImageDraw
d = sys.argv[1]; out = sys.argv[2]; names = sys.argv[3:]
rows = []
for s in names:
    fs = sorted(glob.glob(f"{d}/{s}-[0-9][0-9].png"))
    if not fs: continue
    pick = [fs[i] for i in range(1, len(fs), 2)][:8]
    row = Image.new("RGB", (208 * 8, 280))
    for i, f in enumerate(pick):
        im = Image.open(f); w, h = im.size
        row.paste(im.crop((w // 5, 0, w - w // 5, h)).resize((208, 280)), (i * 208, 0))
    ImageDraw.Draw(row).text((6, 4), s, fill=(255, 255, 0))
    rows.append(row)
sheet = Image.new("RGB", (208 * 8, 280 * len(rows)))
for i, r in enumerate(rows): sheet.paste(r, (0, i * 280))
sheet.save(out); print(out, sheet.size)
