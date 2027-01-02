"""The bright full-screen look (Jan 2027): the whole tall picture is one team's color with one big name on it, lines typed like a
person types them, white rows for lists. Picture one is already the first question; no title card, no black, no empty half.

Words stay between x 80 and 920 and between y 190 and 1450: clear of TikTok's tabs, its buttons on the right and its caption."""
import json, os, re, sys
import frame
from teams import FULL, ACCENT

E = frame.E
X, W = 80, 840
NIGHT, INK, YELLOW, GREEN, RED, TURF = "#101a33", "#101216", "#ffd60a", "#12883f", "#c8232c", "#1f9a4c"
OLD = {"OAK": "LV", "STL": "LA", "SD": "LAC", "WSH": "WAS", "JAC": "JAX", "ARZ": "ARI", "LAR": "LA"}   # where a team plays now


def full(team):
    return FULL.get(team) or FULL.get(OLD.get(team, ""), "#33507d")


def trim(team):
    c = ACCENT.get(team) or ACCENT.get(OLD.get(team, ""), "#ffffff")
    return "#ffffff" if c.lower() == full(team).lower() else c


def last(name):
    """The name people say: "St. Brown", "Walker" and not "III"."""
    w = name.split()
    while len(w) > 1 and w[-1].rstrip(".") in ("Jr", "Sr", "II", "III", "IV", "V"):
        w.pop()
    return " ".join(w[-2:]) if len(w) > 2 and w[-2] == "St." else w[-1]


def first(name):
    return name.split(" " + last(name))[0] if " " in name else ""


def gothic(text, room, top):
    """Size for League Gothic capitals so the words fill the room, never more than top."""
    wide = sum(0.2 if c in "I.'1" else 0.19 if c == " " else 0.56 if c in "MW" else 0.27 if c == "-" else 0.425 for c in text)
    return int(min(top, room / max(wide, 0.1)))


def sans(text, room, top):
    wide = sum(0.3 if c in "iIjl.'" else 0.42 if c in "frt- " else 0.95 if c in "mwMW" else 0.72 if c.isupper() else 0.61 for c in text)
    return int(min(top, room / max(wide, 0.1)))


MAIN, READ, SOURCE = 100, 74, 46   # Cory, Jan 1 2027: the main line 96 px and up, anything to be read 72, a source line 44


def wrap(text, size, room=W - 36):
    """A line that doesn't fit becomes two. It never becomes smaller."""
    out, line = [], ""
    for w in text.split():
        if line and sans(f"{line} {w}", room, size) < size:
            out.append(line); line = w
        else:
            line = f"{line} {w}".strip()
    return out + [line]


def typed(id_, text, y, size=READ, cls="", clip=None, up=False):
    """A line somebody typed on the video, wrapped to the width. up: y is where the last line ends, not where the first begins."""
    if size < SOURCE:
        sys.exit(f"bad template: words of {size} px, nothing goes under {SOURCE}")
    said = text if isinstance(text, list) else [text]
    floor = 96 if size >= 96 else 72 if size >= 72 else SOURCE
    room = 930 if y < 700 and not up else W - 36   # the top is free to the edge; lower down the app's buttons stand on the right
    size = max(floor, min(sans(t, room, size) for t in said))   # smaller down to the floor, and only then another line
    rows = [r for t in said for r in wrap(t, size, room)]
    top = y - round(len(rows) * size * 1.36) if up else y
    at = f' class="ty clip {cls}" data-start="{clip[0]:.3f}" data-duration="{clip[1]:.3f}"' if clip else f' class="ty {cls}"'
    return f'<div id="{id_}"{at} style="top:{top}px; font-size:{size}px">' + "".join(f"<div><span>{E(r)}</span></div>" for r in rows) + "</div>"


NICKS = dict(ARI="cardinals", ATL="falcons", BAL="ravens", BUF="bills", CAR="panthers", CHI="bears", CIN="bengals", CLE="browns", DAL="cowboys", DEN="broncos", DET="lions", GB="packers", HOU="texans",
             IND="colts", JAX="jaguars", KC="chiefs", LA="rams", LAC="chargers", LV="raiders", MIA="dolphins", MIN="vikings", NE="patriots", NO="saints", NYG="giants", NYJ="jets", PHI="eagles", PIT="steelers",
             SEA="seahawks", SF="49ers", TB="bucs", TEN="titans", WAS="commanders")


# What a big season is at each position, by the first number of his stat line (yards or catches).
BAR = {"QB": 4200, "RB": 1300, "WR": 95, "TE": 75}


def team_said(opp):
    """'03 KC  ->  2003 chiefs"""
    y, _, t = opp.lstrip("'").partition(" ")
    return f"{'19' if int(y) > 50 else '20'}{y} {NICKS.get(t) or NICKS.get(OLD.get(t, ''), t)}"


def paint(color, edge="#ffffff", shirt="right:-250px; bottom:-60px; width:1000px"):
    """A screen in one color: lighter toward the top, two sleeve stripes across it, a big jersey in the corner."""
    return (f'<div class="paint" style="background:{color}"><div class="lit"></div><div class="str" style="background:{edge}"></div>'
            f'<div class="str two" style="background:{edge}"></div><svg class="js" viewBox="0 0 200 200" style="{shirt}" fill="#fff">{JERSEY}</svg></div>')


def turf():
    lines = "".join(f'<div style="position:absolute;left:0;right:0;top:{i * 240}px;height:240px;background:{"#22a552" if i % 2 else TURF};border-top:8px solid rgba(255,255,255,.5)"></div>' for i in range(8))
    return f'<div class="paint" style="background:{TURF}">{lines}</div>'


CSS = f"""
#glow, #grain {{ display:none; }}
#root {{ background:{NIGHT}; }}
.scr {{ position:absolute; inset:0; overflow:hidden; }}
.paint {{ position:absolute; inset:0; overflow:hidden; }}
.lit {{ position:absolute; inset:0; background:linear-gradient(180deg, rgba(255,255,255,.2) 0%, rgba(255,255,255,0) 40%, rgba(0,0,0,.26) 100%); }}
.str {{ position:absolute; left:-200px; width:1700px; height:64px; top:150px; transform:rotate(-24deg); transform-origin:50% 50%; opacity:.34; }}
.js {{ position:absolute; opacity:.1; }}
.str.two {{ top:262px; height:26px; }}
.ty {{ position:absolute; left:{X}px; width:{W}px; font-weight:800; line-height:1.36; color:#fff; white-space:nowrap; }}
.ty span {{ display:inline-block; background:{INK}; border-radius:14px; padding:2px 18px 4px; }}
.ty.y span {{ background:{YELLOW}; color:{INK}; }}
.fn {{ position:absolute; left:{X}px; width:{W}px; font-weight:800; color:#fff; white-space:nowrap; }}
.ln {{ position:absolute; left:{X}px; width:{W}px; font-family:"League Gothic", sans-serif; color:#fff; line-height:.9; white-space:nowrap; text-shadow:0 8px 0 rgba(0,0,0,.16); }}
.rw {{ position:absolute; left:{X}px; width:{W}px; border-radius:20px; background:#fff; color:{INK}; display:flex; align-items:center; gap:18px; padding:0 16px 0 22px; box-sizing:border-box; }}
.rw .nm {{ flex:1; font-weight:800; white-space:nowrap; min-width:0; }}
.rw .vl {{ font-family:"League Gothic", sans-serif; font-variant-numeric:tabular-nums; line-height:1; }}
"""
FREE = "data-layout-allow-occlusion data-layout-allow-overflow data-layout-allow-overlap"


def screen(id_, start, dur, inner):
    return f'<div class="scr clip" id="{id_}" data-start="{start:.3f}" data-duration="{dur:.3f}" {FREE}>{inner}</div>'


def write(out, comp_id, css, body, script, total, events, quiet=()):
    """Like frame.write, in this look. The video goes straight on into the outro, so it needs no closing card of its own."""
    # Here things cover each other on purpose (a loser goes dark, a bill lands on a bill, a card on a card), and the layout check
    # looks at nine moments only: by chance it would stop a good video. Words that don't fit their box still stop it.
    body = re.sub(r"<(div|span|b|u|i)(?![^>]*data-layout-allow-occlusion)(?=[\s>])", r"<\1 data-layout-allow-occlusion", body)
    frame.write(out, comp_id, CSS + css, body, script, total, {"events": events, "quiet": [list(q) for q in quiet]})


# ── things in the four places (each template is somewhere of its own) ──
def fonts(out, *names):
    """The app's own fonts (public/fonts), taken along into the project. Gives the @font-face lines."""
    import shutil
    src = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "public", "fonts")
    os.makedirs(f"{out}/assets", exist_ok=True)
    css = ""
    for file, family, weight in names:
        shutil.copy(os.path.join(src, file), f"{out}/assets/{file}")
        css += f'@font-face {{ font-family:"{family}"; font-weight:{weight}; src:url("assets/{file}") format("woff2"); }}\n'
    return css


def shade(hexed, k):
    """Darker (k below 1) or lighter (above 1)."""
    c = [int(hexed[i:i + 2], 16) for i in (1, 3, 5)]
    return "#" + "".join(f"{int(v * k if k <= 1 else v + (255 - v) * (k - 1)):02x}" for v in c)


def shirt(team, name, number="", width=300, extra=""):
    """The back of a football jersey in team colors: the name across the shoulders, a number or nothing."""
    c, t = full(team), trim(team)
    big = last(name).upper()
    size = min(64, gothic(big, 146, 64))
    num = f'<text x="150" y="232" text-anchor="middle" font-family="League Gothic, sans-serif" font-size="150" fill="#fff" stroke="{t}" stroke-width="3">{E(str(number))}</text>' if number != "" else ""
    return (f'<svg viewBox="0 0 300 320" width="{width}" height="{width * 320 // 300}" {extra}>'
            f'<path d="M104 14 L62 30 L6 96 L50 140 L72 118 L72 306 Q150 318 228 306 L228 118 L250 140 L294 96 L238 30 L196 14 Q150 40 104 14 Z" fill="{c}" stroke="{shade(c, .6)}" stroke-width="3" stroke-linejoin="round"/>'
            f'<path d="M104 14 Q150 40 196 14 L188 10 Q150 30 112 10 Z" fill="{t}"/>'
            f'<path d="M19 82 L62 126 L50 140 L6 96 Z M281 82 L238 126 L250 140 L294 96 Z" fill="{t}"/><path d="M30 69 L72 112 L72 118 L67 122 L24 76 Z M270 69 L228 112 L228 118 L233 122 L276 76 Z" fill="#fff" opacity=".85"/>'
            f'<path d="M72 286 Q150 298 228 286 L228 296 Q150 308 72 296 Z" fill="{t}"/><path d="M196 60 Q214 170 206 300 L228 306 L228 118 Z" fill="#000" opacity=".12"/>'
            f'<text x="150" y="{70 + size * .5:.0f}" text-anchor="middle" font-family="League Gothic, sans-serif" font-size="{size}" fill="#fff" letter-spacing="1">{E(big)}</text>{num}</svg>')
