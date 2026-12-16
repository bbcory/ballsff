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


def jersey(path, team, number):
    """A football jersey in team colors with the number. Under the template's black filter it reads as a silhouette."""
    S = 400
    base = hex_rgb(NFL.get(team.upper(), "#3a3f4b"))
    trim = tuple(min(255, c + 90) for c in base)
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    body = [(110, 70), (160, 50), (200, 78), (240, 50), (290, 70), (372, 130), (338, 212), (300, 196), (300, 372), (100, 372), (100, 196), (62, 212), (28, 130)]
    d.polygon(body, fill=base + (255,), outline=trim + (255,))
    d.line([(160, 50), (200, 78), (240, 50)], fill=trim + (255,), width=12)  # collar
    d.line([(62, 212), (100, 196)], fill=trim + (255,), width=10)
    d.line([(338, 212), (300, 196)], fill=trim + (255,), width=10)
    for y in (300, 322):  # hem stripes
        d.line([(100, y), (300, y)], fill=trim + (255,), width=8)
    f = font(150 if len(number) <= 1 else 128)
    box = d.textbbox((0, 0), number, font=f)
    w, h = box[2] - box[0], box[3] - box[1]
    d.text(((S - w) / 2 - box[0], 175 - h / 2 - box[1] + 20), number, font=f, fill=(255, 255, 255, 255), stroke_width=6, stroke_fill=trim + (255,))
    im.save(path)


out = sys.argv[1]
html = "".join(open(os.path.join(r, f)).read() for r, _, fs in os.walk(out) for f in fs if f.endswith(".html"))
for src in sorted(set(re.findall(r'src="(assets/[^"]+\.png)"', html))):
    p = os.path.join(out, src)
    if os.path.exists(p):
        continue
    os.makedirs(os.path.dirname(p), exist_ok=True)
    j = re.match(r"assets/jersey/([A-Za-z]{2,4})-(\d{0,2})\.png$", src)
    m = re.match(r"assets/team/([A-Za-z]{2,4})-([A-Z]{0,3})\.png$", src)
    if j:
        jersey(p, j.group(1), j.group(2) or "?")
    elif m:
        badge(p, m.group(1), m.group(2) or "?")
    else:
        badge(p, "", "BB")
print("placeholders ok")
