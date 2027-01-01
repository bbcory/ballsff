"""The bright full-screen look (Jan 2027): the whole tall picture is one team's color with one big name on it, lines typed like a
person types them, white rows for lists. Picture one is already the first question; no title card, no black, no empty half.

Words stay between x 80 and 920 and between y 190 and 1450: clear of TikTok's tabs, its buttons on the right and its caption."""
import json, os, sys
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


def typed(id_, text, y, size=44, cls="", clip=None):
    """A line somebody typed on the video. Several lines: a list."""
    rows = text if isinstance(text, list) else [text]
    size = min(size, *(sans(r, W - 40, size) for r in rows))
    at = f' class="ty clip {cls}" data-start="{clip[0]:.3f}" data-duration="{clip[1]:.3f}"' if clip else f' class="ty {cls}"'
    return f'<div id="{id_}"{at} style="top:{y}px; font-size:{size}px">' + "".join(f"<div><span>{E(r)}</span></div>" for r in rows) + "</div>"


JERSEY = '<path d="M62 8 L84 8 Q100 30 116 8 L138 8 L196 40 L174 88 L152 78 L152 192 L48 192 L48 78 L26 88 L4 40 Z"/>'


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
    frame.write(out, comp_id, CSS + css, body, script, total, {"events": events, "quiet": [list(q) for q in quiet]})
