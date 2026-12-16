"""Fill every <img src="assets/..."> a built episode points at with a plain placeholder badge.
The sample episodes used ESPN headshots, which stay out of the repo (copyright on a brand account).
Swap this for team-color / jersey-number art when the Post Agent supplies it."""
import os, re, sys
from PIL import Image, ImageDraw
out = sys.argv[1]
html = "".join(open(os.path.join(r, f)).read() for r, _, fs in os.walk(out) for f in fs if f.endswith(".html"))
for src in sorted(set(re.findall(r'src="(assets/[^"]+\.png)"', html))):
    p = os.path.join(out, src)
    if os.path.exists(p): continue
    os.makedirs(os.path.dirname(p), exist_ok=True)
    im = Image.new("RGBA", (400, 400), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    d.ellipse((0, 0, 399, 399), fill=(40, 40, 48, 255), outline=(212, 175, 55, 255), width=10)
    im.save(p)
print("placeholders ok")
