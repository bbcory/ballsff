"""Career · Basketball: tiles the frames clips.cjs saved into one sheet per set. python3 sheet.py <dir>"""
import glob, os, sys
from PIL import Image
d = sys.argv[1]
sets = sorted({os.path.basename(f).rsplit("-", 1)[0] for f in glob.glob(f"{d}/*-00.png")})
for s in sets:
    fr = [Image.open(f) for f in sorted(glob.glob(f"{d}/{s}-[0-9][0-9].png"))]
    w, h = fr[0].size
    # The player is near the middle of the frame: keep the middle.
    box = (w // 5, 0, w - w // 5, h)
    fr = [f.crop(box).resize(((box[2] - box[0]) * 2 // 3, (box[3] - box[1]) * 2 // 3)) for f in fr]
    cw, ch = fr[0].size
    cols = 8
    rows = (len(fr) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * cw, rows * ch))
    for i, f in enumerate(fr):
        sheet.paste(f, ((i % cols) * cw, (i // cols) * ch))
    sheet.save(f"{d}/sheet-{s}.png")
    print(s, sheet.size)
