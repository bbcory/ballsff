"""Fill every <img src="assets/..."> a built episode points at.

The Post Agent names player images assets/team/<TEAM>-<INITIALS>.png (post-agent.server.ts badge()),
so each becomes a team-color badge with the player's initials: no headshots (copyright on a brand
account). Any other missing image gets a plain neutral badge. Colors match post-agent.ts NFL_COLORS."""
import os, re, sys
from PIL import Image, ImageDraw, ImageFont

NFL = {
    "ARI": "#97233f", "ATL": "#a71930", "BAL": "#241773", "BUF": "#00338d", "CAR": "#0085ca", "CHI": "#0b162a", "CIN": "#fb4f14", "CLE": "#ff3c00",
    "DAL": "#003594", "DEN": "#fb4f14", "DET": "#0076b6", "GB": "#203731", "HOU": "#03202f", "IND": "#002c5f", "JAX": "#006778", "KC": "#e31837",
    "LV": "#a5acaf", "LAC": "#0080c6", "LAR": "#003594", "LA": "#003594", "MIA": "#008e97", "MIN": "#4f2683", "NE": "#002244", "NO": "#d3bc8d",
    "NYG": "#0b2265", "NYJ": "#125740", "PHI": "#004c54", "PIT": "#ffb612", "SF": "#aa0000", "SEA": "#002244", "TB": "#d50a0a", "TEN": "#4b92db",
    "WAS": "#5a1414", "WSH": "#5a1414",
}


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def font(size):
    for f in ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"):
        if os.path.exists(f):
            return ImageFont.truetype(f, size)
    return ImageFont.load_default()


def badge(path, team, text):
    S = 400
    base = hex_rgb(NFL.get(team.upper(), "#3a3f4b"))
    light = tuple(min(255, c + 70) for c in base)
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    # Two-tone disc: team color with a lighter diagonal, gold rim.
    d.ellipse((0, 0, S - 1, S - 1), fill=base + (255,))
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).polygon([(0, S * 0.62), (S, S * 0.22), (S, S * 0.42), (0, S * 0.82)], fill=110)
    disc = Image.new("L", (S, S), 0)
    ImageDraw.Draw(disc).ellipse((0, 0, S - 1, S - 1), fill=255)
    stripe = Image.new("RGBA", (S, S), light + (255,))
    im.paste(stripe, (0, 0), Image.composite(mask, Image.new("L", (S, S), 0), disc))
    d = ImageDraw.Draw(im)
    d.ellipse((6, 6, S - 7, S - 7), outline=(245, 197, 66, 255), width=12)
    f = font(150 if len(text) <= 2 else 118)
    box = d.textbbox((0, 0), text, font=f)
    w, h = box[2] - box[0], box[3] - box[1]
    d.text(((S - w) / 2 - box[0], (S - h) / 2 - box[1] - 18), text, font=f, fill=(255, 255, 255, 255), stroke_width=4, stroke_fill=(0, 0, 0, 120))
    tf = font(52)
    tb = d.textbbox((0, 0), team.upper(), font=tf)
    d.text(((S - (tb[2] - tb[0])) / 2 - tb[0], S * 0.72), team.upper(), font=tf, fill=(255, 255, 255, 220))
    im.save(path)


out = sys.argv[1]
html = "".join(open(os.path.join(r, f)).read() for r, _, fs in os.walk(out) for f in fs if f.endswith(".html"))
for src in sorted(set(re.findall(r'src="(assets/[^"]+\.png)"', html))):
    p = os.path.join(out, src)
    if os.path.exists(p):
        continue
    os.makedirs(os.path.dirname(p), exist_ok=True)
    m = re.match(r"assets/team/([A-Za-z]{2,4})-([A-Z]{0,3})\.png$", src)
    if m:
        badge(p, m.group(1), m.group(2) or "?")
    else:
        badge(p, "", "BB")
print("placeholders ok")
