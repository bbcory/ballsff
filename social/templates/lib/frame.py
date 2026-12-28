"""Shared scaffolding for the batch-2 TikTok templates (1080x1920, 30 fps).

build.py <out_dir> [episode.json]: every name, number and line comes from the episode JSON.
Text stays inside TikTok's safe area: x 120-780, y 260-1240. Player art is a team badge
(assets/team/<TEAM>-<INITIALS>.png) or a jersey (assets/jersey/<TEAM>-<NUMBER>.png);
lib/placeholders.py draws both at render time. No headshots."""
import html, json, os, re, sys

E = html.escape
L, R, TOP, BOT = 120, 780, 260, 1240   # TikTok safe area
W = R - L

GOLD = "#d4af37"
RED = "#e5484d"
GREEN = "#7ee787"
BLUE = "#4ea1ff"


def load(build_file):
    out = sys.argv[1]
    path = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(build_file)), "example.json")
    return out, json.load(open(path))


def initials(name):
    parts = re.sub(r"\b(Jr|Sr|II|III|IV|V)\.?$", "", name or "").split()
    s = (parts[0][0] if parts else "") + (parts[-1][0] if len(parts) > 1 else "")
    return re.sub(r"[^A-Z]", "", s.upper()) or "X"


def badge(team, name):
    return f"assets/team/{(team or 'FA').upper()}-{initials(name)}.png"


def jersey(team, number):
    n = re.sub(r"\D", "", str(number if number is not None else ""))[:2]
    return f"assets/jersey/{(team or 'FA').upper()}-{n}.png"


def art(p):
    """A player's picture slot: the jersey when the number is known, else the team badge."""
    if p.get("number") not in (None, ""):
        return jersey(p.get("team"), p.get("number"))
    return badge(p.get("team"), p.get("name"))


def last_name(name):
    parts = re.sub(r"\s+(Jr|Sr|II|III|IV|V)\.?$", "", name or "").split()
    return parts[-1] if parts else name


def fmt(n, d=1):
    """1 decimal unless whole; thousands get commas."""
    if n is None:
        return "-"
    if isinstance(n, (int,)) or float(n).is_integer():
        return f"{int(round(float(n))):,}"
    return f"{float(n):,.{d}f}"


BASE_CSS = f"""
#root {{ position:absolute; inset:0; background:#08080a; font-family:Inter, sans-serif; color:#fff; overflow:hidden; }}
#glow {{ position:absolute; left:-300px; top:-260px; width:1680px; height:1100px; background:radial-gradient(ellipse at center, rgba(212,175,55,.2), rgba(0,0,0,0) 60%); }}
#grain {{ position:absolute; inset:0; background:repeating-linear-gradient(135deg, rgba(255,255,255,.022) 0 2px, transparent 2px 64px); }}
#flash {{ position:absolute; inset:0; background:radial-gradient(circle at 42% 38%, rgba(255,214,102,.95), rgba(212,175,55,.4) 34%, rgba(212,175,55,0) 66%); opacity:0; }}
#redflash {{ position:absolute; inset:0; background:{RED}; opacity:0; }}
#hdr {{ position:absolute; left:{L}px; top:292px; width:{W}px; }}
#eye {{ display:flex; justify-content:space-between; white-space:nowrap; gap:20px; font-size:28px; font-weight:800; letter-spacing:.12em; color:{GOLD}; }}
#eye span:first-child {{ overflow:hidden; text-overflow:clip; min-width:0; }}
#eye span:last-child {{ flex:none; }}
#title {{ font-family:"League Gothic", sans-serif; font-size:92px; line-height:.92; margin-top:6px; }}
#title b {{ color:{GOLD}; font-weight:400; }}
.lg {{ font-family:"League Gothic", sans-serif; }}
"""


def header(eyebrow, title_html, brand="BB SPORTS"):
    return (f'<div id="hdr"><div id="eye"><span>{E(eyebrow)}</span><span>{E(brand)}</span></div>'
            f'<div id="title">{title_html}</div></div>')


def write(out, comp_id, css, body, script, total, cues):
    comp_id = "v_" + comp_id   # never clashes with an element id inside the scene
    # The same picture twice (a player in two lineups) would be discovered twice as media; a #n fragment
    # keeps each tag distinct without changing the file that loads.
    seen = {}
    def _uniq(m):
        src = m.group(1)
        seen[src] = seen.get(src, 0) + 1
        return f'src="{src}"' if seen[src] == 1 else f'src="{src}#{seen[src]}"'
    body = re.sub(r'src="(assets/[^"#]+)"', _uniq, body)
    os.makedirs(f"{out}/compositions", exist_ok=True)
    os.makedirs(f"{out}/assets", exist_ok=True)
    # A hit lights up the glow behind the content. White over a near-black screen turns the whole picture gray, which
    # looked like a broken frame (Dec 27, 2026). Over a full-color opening the same glow goes on top.
    full = 'id="op"' in body
    flash = '<div id="flash"></div>'
    scene = f'''<template>
<style>
{BASE_CSS}
{css}
</style>
<div id="root" data-composition-id="{comp_id}" data-width="1080" data-height="1920">
  <div id="glow" data-layout-allow-overflow></div><div id="grain"></div>{"" if full else flash}
{body}
  <div id="redflash"></div>{flash if full else ""}
</div>
<script>
const tl = gsap.timeline({{ paused: true }});
{script}
window.__timelines["{comp_id}"] = tl;
</script>
</template>'''
    open(f"{out}/compositions/{comp_id}.html", "w").write(scene)
    open(f"{out}/index.html", "w").write(f'''<!doctype html>
<html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=1080, height=1920" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>* {{ margin:0; padding:0; box-sizing:border-box; }} html,body {{ width:1080px; height:1920px; overflow:hidden; background:#08080a; }} #main {{ position:relative; width:100%; height:100%; }}</style></head>
<body><div id="main" data-composition-id="main" data-start="0" data-duration="{total:.3f}" data-width="1080" data-height="1920">
  <div id="{comp_id}" data-composition-id="{comp_id}" data-composition-src="compositions/{comp_id}.html" data-start="0" data-duration="{total:.3f}" data-track-index="1" data-track-kind="graphics" data-width="1080" data-height="1920"></div>
  <audio id="mix" src="assets/mix.wav" data-start="0" data-duration="{total:.3f}" data-track-index="2" data-volume="1"></audio>
</div><script>window.__timelines = window.__timelines || {{}}; window.__timelines["main"] = gsap.timeline({{ paused: true }});</script></body></html>''')
    c = dict(cues)
    c["total"] = total
    json.dump(c, open(f"{out}/cues.json", "w"), indent=1)
    print("total", round(total, 2))


def swap_script(sel, times):
    """Card to card as one clean cut: the next card is whole on the very frame the old one goes, then settles.
    (Hiding one and then building the next left two or three black frames, which looked like flicker; fading one
    into the other doubled the text.)"""
    return f"""
const SW = {[round(t, 3) for t in times]};
SW.forEach((t, i) => {{
  tl.set("{sel}" + i, {{ visibility: "visible", opacity: 1 }}, t);
  tl.fromTo("{sel}" + i, {{ x: 44 }}, {{ x: 0, duration: 0.24, ease: "power3.out" }}, t);
  if (i) tl.set("{sel}" + (i - 1), {{ visibility: "hidden" }}, t);
}});
"""


def need(cond, msg):
    """Stop the build with a plain reason when the episode data is wrong (never render a broken video)."""
    if not cond:
        sys.exit(f"bad episode: {msg}")
