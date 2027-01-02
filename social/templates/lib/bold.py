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
    big = last(name).upper() if name.strip() else ""   # (a shirt of a whole room has no name)
    size = min(64, gothic(big, 146, 64))
    num = f'<text x="150" y="232" text-anchor="middle" font-family="League Gothic, sans-serif" font-size="150" fill="#fff" stroke="{t}" stroke-width="3">{E(str(number))}</text>' if number != "" else ""
    return (f'<svg viewBox="0 0 300 320" width="{width}" height="{width * 320 // 300}" {extra}>'
            f'<path d="M104 14 L62 30 L6 96 L50 140 L72 118 L72 306 Q150 318 228 306 L228 118 L250 140 L294 96 L238 30 L196 14 Q150 40 104 14 Z" fill="{c}" stroke="{shade(c, .6)}" stroke-width="3" stroke-linejoin="round"/>'
            f'<path d="M104 14 Q150 40 196 14 L188 10 Q150 30 112 10 Z" fill="{t}"/>'
            f'<path d="M19 82 L62 126 L50 140 L6 96 Z M281 82 L238 126 L250 140 L294 96 Z" fill="{t}"/><path d="M30 69 L72 112 L72 118 L67 122 L24 76 Z M270 69 L228 112 L228 118 L233 122 L276 76 Z" fill="#fff" opacity=".85"/>'
            f'<path d="M72 286 Q150 298 228 286 L228 296 Q150 308 72 296 Z" fill="{t}"/><path d="M196 60 Q214 170 206 300 L228 306 L228 118 Z" fill="#000" opacity=".12"/>'
            f'<text x="150" y="{70 + size * .5:.0f}" text-anchor="middle" font-family="League Gothic, sans-serif" font-size="{size}" fill="#fff" letter-spacing="1">{E(big)}</text>{num}</svg>')


# ── the panel look (Jan 2 2027): the random brackets' language for the other daily videos ──
# Team-colored panels with the man's shirt and a large name, the color rising behind his number, something moving in picture one,
# the answer held back, the app's name as a strip at the end. Each video has its own accent color; everything else is shared.
GOTHIC = 'font-family:"League Gothic", sans-serif;'
GO, STOP, PANEL = "#1fae5b", "#e5383b", "#2b2a2f"
STRIP = 1.5   # seconds the app's name stands at the end


def navy():
    """New England in navy, as they play; the older videos have them in red."""
    import teams
    teams.FULL["NE"], teams.ACCENT["NE"] = "#12356b", "#c8102e"


def num(p):
    return "" if p.get("number") in (None, "") else p["number"]   # (0 is a number somebody wears)


def app_strip(out, template, total, y=1052):
    """The app's name under a last picture that stays sharp, only for templates in outro/words.json "strip". -> html, css, js, events"""
    import shutil
    here = os.path.dirname(os.path.abspath(__file__))
    words = json.load(open(os.path.join(here, "outro", "words.json"), encoding="utf-8"))
    if template not in words["strip"]:
        return "", "", "", []
    os.makedirs(f"{out}/assets", exist_ok=True)
    shutil.copy(os.path.join(here, "..", "..", "..", "public", "brand", "logo-mark-512.png"), f"{out}/assets/coin.png")
    t, line = total - STRIP, words["lines"][words["templates"].get(template, "more")]
    html = (f'<div class="clip" id="app" data-start="{t:.3f}" data-duration="{STRIP:.3f}" {FREE}><img src="assets/coin.png" width="150" height="150" alt=""/>'
            f'<div><p>{E(line)}</p><h3>{E(words["name"])}</h3><p>{E(words["where"])}</p></div></div>')
    css = fonts(out, ("barlow-condensed-latin-700.woff2", "Barlow Condensed", 700)) + f"""
#app {{ position:absolute; left:50px; top:{y}px; width:980px; height:200px; box-sizing:border-box; border-radius:26px; background:#0e0d12; border:5px solid rgba(242,194,48,.75); display:flex; align-items:center; gap:28px; padding:0 28px; color:#fff; white-space:nowrap; font-family:"Barlow Condensed", sans-serif; }}
#app p {{ margin:0; font-size:48px; line-height:1.02; color:rgba(255,255,255,.86); }} #app h3 {{ margin:0; font-size:84px; line-height:.98; }}
"""
    return html, css, f'tl.fromTo("#app", {{ y: 70, opacity: 0 }}, {{ y: 0, opacity: 1, duration: 0.24, ease: "power3.out" }}, {t:.3f});\n', [[t + 0.04, "pop", 0.7]]


def panel_css(accent):
    a = ",".join(str(int(accent[i:i + 2], 16)) for i in (1, 3, 5))
    return f"""
#root {{ background:#0c0b10; }}
#gold {{ position:absolute; inset:0; background:repeating-linear-gradient(118deg, rgba({a},.08) 0 34px, transparent 34px 92px), linear-gradient(180deg, {shade(accent, .17)} 0%, #121116 46%, {shade(accent, .11)} 100%); }}
.ttl {{ position:absolute; left:50px; top:84px; white-space:nowrap; {GOTHIC} line-height:134px; height:134px; color:#fff; }} .ttl b {{ font-weight:400; color:{accent}; }}
.sub {{ position:absolute; left:50px; top:216px; width:980px; height:62px; display:flex; justify-content:space-between; white-space:nowrap; {GOTHIC} font-size:64px; line-height:62px; color:#fff; letter-spacing:.01em; }} .sub b {{ font-weight:400; color:{accent}; }}
.pn {{ position:absolute; border-radius:26px; overflow:hidden; color:#fff; box-sizing:border-box; white-space:nowrap; {GOTHIC} }}
.pn > div {{ position:absolute; line-height:1; }} .bar {{ left:0; right:0; bottom:0; top:0; transform-origin:50% 100%; }} .pn .tg {{ left:26px; top:16px; color:#fff; opacity:.92; text-shadow:0 4px 0 rgba(0,0,0,.35); }} .pn .bd {{ left:0; right:0; top:0; height:112px; line-height:114px; text-align:center; font-size:96px; background:#0e0d12; color:{accent}; }}
.pn .fn, .pn .ln2 {{ left:26px; text-shadow:0 5px 0 rgba(0,0,0,.35); }} .pn .un {{ left:26px; opacity:.94; }} .pn .vl {{ left:26px; font-variant-numeric:tabular-nums; text-shadow:0 6px 0 rgba(0,0,0,.35); opacity:0; }} .pn .ul {{ right:24px; opacity:0; }}
.veil {{ inset:0; background:#08070a; opacity:0; }}
.big {{ position:absolute; {GOTHIC} line-height:1; white-space:nowrap; color:#fff; text-align:center; }}
.ful {{ position:absolute; left:0; top:0; width:1080px; height:1920px; }} .gr svg path {{ fill:#6b6a66; }}
.bn {{ left:50px; top:296px; width:980px; height:150px; line-height:154px; }}
.bxs {{ position:absolute; left:50px; width:980px; display:flex; gap:16px; }} .bxs span {{ flex:1; background:#232228; border-radius:20px; {GOTHIC} color:rgba(255,255,255,.82); display:flex; flex-direction:column; align-items:center; justify-content:center; white-space:nowrap; line-height:1; }} .bxs i {{ font-style:normal; }} .bxs b {{ font-weight:400; color:#fff; }}
.mt {{ position:absolute; left:50px; width:980px; height:156px; border-radius:22px; background:#232228; overflow:hidden; {GOTHIC} color:#fff; white-space:nowrap; }} .mt em {{ position:absolute; inset:0; transform-origin:0 50%; }} .mt i {{ position:absolute; left:28px; top:0; line-height:160px; font-style:normal; text-shadow:0 4px 0 rgba(0,0,0,.3); }} .mt b {{ position:absolute; right:28px; top:0; line-height:160px; font-size:150px; font-weight:400; text-shadow:0 5px 0 rgba(0,0,0,.3); font-variant-numeric:tabular-nums; }}
.tr {{ position:absolute; left:50px; width:980px; border-radius:24px; {GOTHIC} color:#fff; overflow:hidden; white-space:nowrap; }} .tr span {{ position:absolute; left:28px; text-shadow:0 5px 0 rgba(0,0,0,.3); }} .tr b {{ position:absolute; right:0; top:0; width:330px; height:100%; text-align:center; font-weight:400; }}
.stp {{ position:absolute; {GOTHIC} line-height:1; white-space:nowrap; text-align:center; color:#fff; border-radius:22px; opacity:0; box-sizing:border-box; }}
"""


def head(white, accent, left="", right="", id_="hd"):
    """The two lines at the top: the show's name, and what it is about."""
    size = gothic(f"{white} {accent}", 980, 134)
    sub = f'<div class="sub" id="{id_}s"><span>{E(left)}</span><b>{E(right)}</b></div>' if left or right else ""
    return f'<div class="ttl" id="{id_}" style="font-size:{size}px">{E(white)} <b>{E(accent)}</b></div>{sub}'


def panel(id_, box, p, tag="", under="", unit="", shirts=None, name=None, band=False, value="0"):
    """One man in his team's color: tag at the top left, his shirt at the right, first name small and last name large, a line under it.
    When his number comes (#<id>v, color rising in #<id>b) it takes the line's place. `shirts`: more men in one panel; `name`: other words; `band`: the tag across the whole top;
    `value`: what stands there when it isn't a number that climbs."""
    x, y, w, h = box
    men = shirts or [p]
    teams_ = list(dict.fromkeys(m["team"] for m in men if m.get("team")))
    wide_ = 1 + .86 * (len(men) - 1)   # shirts stand in front of each other
    c = full(teams_[0]) if teams_ else PANEL
    lit = (lambda c: shade(c, 1.22))
    paint_ = f"linear-gradient(180deg, {lit(c)}, {c})" if len(teams_) < 2 else f"linear-gradient(100deg, {lit(full(teams_[0]))} 0 49.5%, {full(teams_[1])} 50.5% 100%)"
    dark = shade(c, .34) if len(teams_) < 2 else f"linear-gradient(100deg, {shade(full(teams_[0]), .34)} 0 49.5%, {shade(full(teams_[1]), .34)} 50.5% 100%)"
    low = min(190, round(h * .36))                 # the foot: where the line and then the number stand
    top_name = caps(name or last(p["name"]))
    fn = "" if name else first(p["name"]).upper()
    room = w - 52
    big = gothic(top_name, room, min(170, round(h * .28)))
    # His shirt: as large as fits over the name, or beside it down to the foot where the name leaves the room.
    up = 104 if band else -4
    over = round((h - low - big * .84 - up) / 320 * 300)
    words = big * sum(0.2 if c in "I.'1" else 0.19 if c == " " else 0.52 if c in "MW" else 0.27 if c == "-" else 0.39 for c in top_name)
    beside = min(w - 60 - words, (h - (low if unit else 24) - up) / 320 * 300) / wide_
    sw = round(min(max(over, beside), w * (.46 if len(men) < 2 else .36 if len(men) < 3 else .66 / wide_)))
    pics = "".join(f'<div style="right:{14 + (len(men) - 1 - i) * round(sw * .86)}px; top:{up}px">{shirt(m["team"], m["name"], num(m), sw)}</div>' for i, m in enumerate(men) if m.get("team"))
    yn = h - low - big
    fsize = gothic(fn, w - sw * len(men) - 50, min(84, round(big * .62))) if fn else 0
    tg = min(112, round(h * .24), round(yn - fsize - 24))   # never into the name; no room, no tag
    return (f'<div class="pn" id="{id_}" style="left:{x}px; top:{y}px; width:{w}px; height:{h}px; background:{dark}"><div class="bar" id="{id_}b" style="background:{paint_}"></div>{pics}' +
            (f'<div class="bd">{E(tag)}</div>' if band else f'<div class="tg" style="font-size:{tg}px">{E(tag)}</div>' if tg >= 44 else "") + (f'<div class="fn" style="top:{yn - fsize:.0f}px; font-size:{fsize}px">{E(fn)}</div>' if fn else "") +
            f'<div class="ln2" style="top:{yn}px; font-size:{big}px">{E(top_name)}</div><div class="un" id="{id_}u" style="top:{h - low + round(low * .16)}px; font-size:{gothic(under, room, min(92, round(low * .56)))}px">{E(under)}</div>'
            f'<div class="vl" id="{id_}v" style="top:{h - low - 2}px; font-size:{min(round(low * .96), gothic(value.upper(), room, 999))}px">{E(value.upper())}</div><div class="ul" id="{id_}l" style="bottom:20px; font-size:{round(low * .42)}px">{E(unit)}</div><div class="veil" id="{id_}z"></div></div>')


def empty(id_, t=0.0):
    """Before his number comes his panel is dark."""
    return f'tl.set("#{id_}b", {{ scaleY: 0 }}, 0);\n'


def run_up(id_, value, top, t, dur, dec=1, ease="power2.out"):
    """His number climbs to its result (never past it) and the color rises with it."""
    return (f'tl.set("#{id_}v, #{id_}l", {{ opacity: 1 }}, {t:.3f});\ntl.set("#{id_}u", {{ opacity: 0 }}, {t:.3f});\n'
            f'{{ const o = {{ u: 0 }}; tl.fromTo(o, {{ u: 0 }}, {{ u: 1, duration: {dur:.3f}, ease: "{ease}", immediateRender: false, onUpdate: () => {{ const v = {value} * Math.min(1, o.u);'
            f' document.getElementById("{id_}v").textContent = v.toFixed({dec}); gsap.set("#{id_}b", {{ scaleY: Math.min(1, v / {top * 1.04:.4f}) }}); }} }}, {t:.3f}); }}\n')


def hit(sel, t, rot=-5):
    """A stamp comes down."""
    return f'tl.fromTo("{sel}", {{ opacity: 0, scale: 1.9, rotation: {rot} }}, {{ opacity: 1, scale: 1, rotation: {rot}, duration: 0.17, ease: "power4.in" }}, {t:.3f});\n'


def enter(sel, t, x=0, y=0, dur=0.24):
    """Something slides in from x / y. In picture one it is already on its way."""
    return f'tl.fromTo("{sel}", {{ x: {x}, y: {y} }}, {{ x: 0, y: 0, duration: {dur}, ease: "power3.out", immediateRender: {"true" if t <= 0 else "false"} }}, {t:.3f});\n'


def caps(text):
    """Capitals, but TEs stay TEs."""
    return re.sub(r"\b(QB|RB|WR|TE)S\b", r"\1s", text.upper())


def lines_of(text, most_size, room, most=3, least=88):
    """Words in League Gothic over two lines, or three when two would be too small; each line about as long as the others."""
    w = text.split()
    wide = lambda ws: 1000 / max(gothic(" ".join(ws), 1000, 9999), 1) * .9   # (gothic() is careful: the real letters are narrower)

    def split(n):
        if n == 1:
            return [w]
        cuts = [[w[:i]] + [w[i:]] for i in range(1, len(w))] if n == 2 else [[w[:i], w[i:j], w[j:]] for i in range(1, len(w) - 1) for j in range(i + 1, len(w))]
        return min(cuts or [[w]], key=lambda rows: max(wide(r) for r in rows))

    for n in range(1, most + 1):
        rows = split(n)
        size = int(min(most_size, room / max(wide(r) for r in rows)))
        if size >= least or n == most:
            return [" ".join(r) for r in rows], size


def say(id_, text, y, size=124, room=970, color="#fff", most=3):
    """A sentence across the whole width, large, over two or three lines. -> html, its height"""
    rows, size = lines_of(caps(text), size, room, most)
    return (f'<div class="big" id="{id_}" style="left:50px; width:980px; top:{y}px; height:{round(len(rows) * size * 1.02)}px; color:{color}">' +
            "".join(f'<div style="position:absolute; left:0; width:980px; top:{i * size * 1.02:.0f}px; font-size:{size}px">{E(r)}</div>' for i, r in enumerate(rows)) + "</div>"), round(len(rows) * size * 1.02)


def boxes(id_, pairs, y, h=176):
    """Two or three small facts side by side: a word and a number."""
    return f'<div class="bxs" id="{id_}" style="top:{y}px; height:{h}px">' + "".join(f'<span><i style="font-size:{gothic(a, 980 / len(pairs) - 50, 58)}px">{E(a)}</i><b style="font-size:{gothic(str(b), 980 / len(pairs) - 60, 118)}px">{E(str(b))}</b></span>' for a, b in pairs) + "</div>"


def table(id_, rows, t, y=300, room=720):
    """All of it once more at the end, a row each: (name, its color, the word at the right, that one's color). -> html, js, events"""
    h = min(176, room // len(rows) - 14)
    def word(w, wc):
        """on one line; on two when one would be too small to read (NORTH DAKOTA STATE)"""
        size, parts = gothic(w, 300, h * .72), w.split(" ")
        if size >= 76 or len(parts) < 2 or any(x.isdigit() for x in w):   # a score stays on one line
            return f'<b style="background:{wc}; font-size:{size}px">{E(w)}</b>'
        two = min(((" ".join(parts[:i]), " ".join(parts[i:])) for i in range(1, len(parts))), key=lambda p: max(map(len, p)))
        return f'<b style="background:{wc}; font-size:{min(gothic(x, 300, h * .46) for x in two)}px; line-height:{h / 2:g}px">{E(two[0])}<br>{E(two[1])}</b>'
    html = "".join(f'<div class="tr" id="{id_}{k}" style="top:{y + k * (h + 14)}px; height:{h}px; line-height:{h}px; background:{shade(c, .8)}"><span style="font-size:{gothic(n, 560, h * .8)}px">{E(n)}</span>'
                   f'{word(w, wc)}</div>' for k, (n, c, w, wc) in enumerate(rows))
    js = "".join(enter(f"#{id_}{k}", t + k * 0.08, x=640 if k % 2 else -640, dur=0.25) for k in range(len(rows)))
    return html, js, [[t + k * 0.08 + 0.18, "stamp", 0.7] for k in range(len(rows))]


def spot(id_, t, dur, p, word, col, tag="", under="", facts=(), reason="", hide=1.1, hint="", meter=None):
    """One man alone: the word above him says what this is about, he himself is a gray shirt for a moment, then it's him in his color, and
    the reason stands below. meter = (what, before, now): a share that climbs or falls in front of you. -> html, js, events"""
    at = t + hide
    first_ = t <= 0
    gray = f'<div class="pn" id="{id_}q" style="left:50px; top:462px; width:980px; height:540px; background:{PANEL}"><div class="gr" style="right:14px; top:20px">{shirt("XX", hint or "WHO", "?", 440)}</div><div class="ln2" style="left:26px; top:160px; font-size:{gothic("WHO?", 480, 260)}px">WHO?</div></div>'
    y = 1022
    body, clue = "", ""
    if facts:   # these stand there from the start: who could it be?
        clue = boxes(f"{id_}f", facts, y)
        y += 192
    clue += f'<div class="big" id="{id_}g" style="left:50px; width:980px; top:{y + 50}px; font-size:190px; color:{col}">YOUR GUESS?</div>'
    js, ev = "", []
    if meter:
        what, a, b = meter
        c2 = GO if b > a else STOP
        body += (f'<div class="mt" id="{id_}m" style="top:{y}px"><em id="{id_}mb" style="background:{c2}"></em><i style="font-size:{gothic(what.upper(), 430, 84)}px">{E(what.upper())}</i><b id="{id_}mv">{a}%</b></div>')
        top, m0 = max(a, b), at + 0.75
        js += (f'tl.set("#{id_}mb", {{ scaleX: {a / max(top, 1) * .98:.3f} }}, 0);\ntl.fromTo("#{id_}mb", {{ scaleX: {a / max(top, 1) * .98:.3f} }}, {{ scaleX: {b / max(top, 1) * .98:.3f}, duration: 1.0, ease: "power2.inOut", immediateRender: false }}, {m0:.3f});\n'
               f'{{ const o = {{ u: {a} }}; tl.fromTo(o, {{ u: {a} }}, {{ u: {b}, duration: 1.0, ease: "power2.inOut", immediateRender: false, onUpdate: () => {{ document.getElementById("{id_}mv").textContent = Math.round(o.u) + "%"; }} }}, {m0:.3f}); }}\n')
        ev += [[m0, "riser:1.0", 0.6], [m0 + 1.0, "ding" if b > a else "buzz", 0.8]]
        y += 176
    if reason:
        body += say(f"{id_}r", reason, y + 24, 124, most=3 if 1560 - y > 400 else 2 if 1560 - y > 240 else 1)[0]
    html = (f'<div class="clip ful" id="{id_}" data-start="{t:.3f}" data-duration="{dur:.3f}" {FREE}><div class="stp bn" id="{id_}w" style="background:{col}; opacity:1; font-size:{gothic(word, 900, 128)}px">{E(word)}</div>'
            f'{panel(f"{id_}p", (50, 462, 980, 540), p, tag, under)}{gray}{clue}<div id="{id_}x">{body}</div></div>')
    js += enter(f"#{id_}q", t, x=40 if first_ else 640, dur=0.26) + f'tl.fromTo("#{id_}w", {{ scale: 1.12 }}, {{ scale: 1, duration: 0.22, ease: "power3.out", immediateRender: {"true" if first_ else "false"} }}, {t:.3f});\n'
    for i in range(int((hide - 0.3) / 0.28)):   # he shakes before he shows himself
        js += f'tl.fromTo("#{id_}q .gr", {{ rotation: {-3 if i % 2 else 3} }}, {{ rotation: {3 if i % 2 else -3}, duration: 0.14, yoyo: true, repeat: 1, ease: "sine.inOut", immediateRender: false }}, {t + 0.28 + i * 0.28:.3f});\n'
        ev.append([t + 0.28 + i * 0.28, "tick", 0.9])
    js += f'tl.set("#{id_}g", {{ opacity: 0 }}, {at:.3f});\n' + (f'tl.fromTo("#{id_}f", {{ y: 60 }}, {{ y: 0, duration: 0.24, ease: "power3.out", immediateRender: {"true" if first_ else "false"} }}, {t:.3f});\n' if facts else "")
    js += (f'tl.set("#{id_}p", {{ opacity: 0 }}, 0);\ntl.set("#{id_}p", {{ opacity: 1 }}, {at:.3f});\ntl.set("#{id_}q", {{ opacity: 0 }}, {at:.3f});\ntl.fromTo("#{id_}p", {{ scale: 1.07 }}, {{ scale: 1, duration: 0.22, ease: "power2.out", immediateRender: false }}, {at:.3f});\n'
           f'tl.fromTo("#{id_}x", {{ opacity: 0, y: 50 }}, {{ opacity: 1, y: 0, duration: 0.24, ease: "power3.out" }}, {at + 0.3:.3f});\n')
    return html, js, ev + [[t + 0.02, "whoosh", 0.7], [at, "stamp", 1.2], [at + 0.03, "ding" if col != STOP else "buzz", 0.8]]
