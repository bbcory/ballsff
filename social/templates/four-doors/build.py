#!/usr/bin/env python3
"""One question, four steel doors in a square, big enough to read. A full three-two-one, one door is "mine", then they open one
at a time where they stand; the bad one is dark red. The end says which door was it. build.py <out_dir> [episode.json]"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, load, need, write
from bold import app_strip

out, ep = load(__file__)
D = ep["doors"]
need(len(D) == 4, "four doors")
mine, sw = ep["mine"] - 1, ep["switch_to"] - 1
best = max(range(4), key=lambda i: D[i]["pts"])
need(best == sw, "the door he would not switch to is the winner")

A = 'data-layout-allow-overlap data-layout-allow-occlusion data-layout-allow-overflow'
W, H = 460, 360
POS = [(60, 620), (560, 620), (60, 1000), (560, 1000)]
css = """
@font-face { font-family:"Stencil"; src:url("https://cdn.jsdelivr.net/fontsource/fonts/saira-stencil-one@latest/latin-400-normal.woff2") format("woff2"); }
#root { background:#17130f; }
#glow, #grain, #flash { display:none; }
.full { position:absolute; left:0; top:0; width:1080px; height:1920px; }
.brick { position:absolute; left:0; top:0; width:1080px; height:1920px; background:
  repeating-linear-gradient(0deg, rgba(0,0,0,.55) 0 6px, transparent 6px 66px),
  repeating-linear-gradient(90deg, rgba(0,0,0,.28) 0 5px, transparent 5px 158px), #5a4a3d; }
.dim { position:absolute; left:0; top:0; width:1080px; height:1920px; background:radial-gradient(ellipse 70% 50% at 50% 48%, rgba(255,230,180,.16), rgba(0,0,0,.72) 100%); }
.s { position:absolute; white-space:nowrap; font-family:"Stencil", sans-serif; text-transform:lowercase; line-height:1.2; text-align:center; color:#fff1cf; left:0; width:1080px; }
.g { position:absolute; white-space:nowrap; font-family:"League Gothic", sans-serif; text-transform:uppercase; line-height:1.15; text-align:center; color:#15120c; left:0; width:100%; }
.i { position:absolute; white-space:nowrap; font-family:"Inter", sans-serif; font-weight:800; line-height:1.25; text-align:center; left:0; width:1080px; }
.hole { position:absolute; overflow:hidden; background:repeating-linear-gradient(90deg,#17130f 0 30px,#241d16 30px 36px); }
.lit { position:absolute; left:0; top:0; width:100%; height:100%; opacity:0; background:radial-gradient(ellipse 90% 80% at 50% 20%, #fff8dc 0, #f5d67a 60%, #e0b248 100%); }
.lit.bad { background:radial-gradient(ellipse 80% 70% at 50% 14%, #8a1016 0, #420609 55%, #140203 100%); }
.leaf { position:absolute; left:0; top:0; width:100%; height:100%; transform-origin:0% 50%; border-radius:10px; box-sizing:border-box; border:6px solid #2b3236; background:linear-gradient(105deg,#8b989f 0,#c3ccd1 30%,#97a4ab 55%,#6d7a82 100%); }
.scr { display:none; }
"""
cues, js = [], []
def on(sel, t): js.append(f'tl.set("{sel}", {{ display:"block" }}, {t:.3f});')
def off(sel, t): js.append(f'tl.set("{sel}", {{ display:"none" }}, {t:.3f});')
def fx(sel, frm, to, t, dur, ease="power3.out"):
    js.append(f'tl.fromTo("{sel}", {{ {frm} }}, {{ {to}, duration:{dur}, ease:"{ease}", immediateRender:false }}, {t:.3f});')
def S(s, top, size, extra="", ident="", cls=""): return f'<div class="s {cls}" {"id=" + chr(34) + ident + chr(34) if ident else ""} style="top:{top}px;font-size:{size}px;{extra}" {A}>{E(s)}</div>'

body = ['<div class="brick"></div><div class="dim"></div>']
for k, line in enumerate(ep["title"]):
    body.append(S(line, 230 + k * 105, 96, "", f"tt{k}", "tt"))
for i, d in enumerate(D):
    x, y = POS[i]
    bad = bool(d.get("bad"))
    ink = "#ffd9d4" if bad else "#15120c"
    inside = (f'<div class="g" style="top:0;font-size:{min(120, int(420 / len(d["name"]) / 0.43))}px;color:{ink}" {A}>{E(d["name"])}</div>'
              f'<div class="g" style="top:100px;font-size:170px;color:{ink}" {A}>{d["pts"]:.1f}</div>'
              f'<div class="i" style="width:100%;top:268px;font-size:72px;color:{ink}" {A}>{E(d.get("why", "points"))}</div>')
    body.append(f'<div class="hole" style="left:{x}px;top:{y}px;width:{W}px;height:{H}px"><div class="lit{" bad" if bad else ""}" id="L{i}"></div><div id="T{i}" style="position:absolute;left:0;top:0;width:100%;height:100%;opacity:0">{inside}</div></div>')
    body.append(f'<div style="position:absolute;left:{x}px;top:{y}px;width:{W}px;height:{H}px"><div class="leaf" id="D{i}">'
                f'<div class="s" style="width:100%;top:0;font-size:200px;color:#1e2529" {A}>{i + 1}</div>'
                f'<div class="s" style="width:100%;top:232px;font-size:{min(84, int(430 / len(d["city"]) / 0.58))}px;color:#1e2529" {A}>{E(d["city"])}</div></div></div>')
for ident, i, color in (("ring", mine, "#ffcc33"),):
    x, y = POS[i]
    body.append(f'<div class="scr" id="{ident}" style="position:absolute;left:{x - 18}px;top:{y - 18}px;width:{W + 36}px;height:{H + 36}px;border:16px solid {color};border-radius:18px;box-sizing:border-box"></div>')
    # a door in the top row wears it in its corner: hanging below, it covered the name on the door underneath
    place = f"left:{x}px;width:{W}px;top:{y + H - 6}px;font-size:84px;line-height:96px" if i > 1 else f"left:{x - 18}px;width:170px;top:{y - 18}px;font-size:62px;line-height:84px"
    body.append(f'<div class="s scr" id="mw" style="{place};color:#111;background:#ffcc33;border-radius:18px" {A}>mine</div>')
body.append(f'<div class="s scr" id="count" style="left:435px;width:210px;height:210px;top:1470px;font-size:150px;line-height:210px;background:#111;border-radius:105px" {A}></div>')
for n in (3, 2, 1):
    body.append(f'<div class="s scr" id="n{n}" style="left:435px;width:210px;top:1470px;font-size:150px;line-height:210px" {A}>{n}</div>')
body.append(f'<div class="i scr" id="offer" style="left:90px;width:700px;top:1470px;font-size:80px;background:#fff;color:#111;border-radius:60px;line-height:140px" {A}>{E(ep["offer"])}</div>'
            f'<div class="i scr" id="no" style="left:330px;width:700px;top:1630px;font-size:80px;background:#1689ff;color:#fff;border-radius:60px;line-height:140px" {A}>{E(ep["no"])}</div>')
for i, d in enumerate(D):
    body.append(S(d["react"], 1470, 110, "color:#ff8d85" if d.get("bad") else "", f"re{i}", "scr"))
for k, line in enumerate(ep["closer"]):
    body.append(S(line, 1465 + k * 120, 96, "color:#ffcc33", f"cl{k}", "scr"))
body.append(f'<div class="i" style="top:556px;font-size:44px;color:#d9ccae" {A}>{E(ep["through"])}</div>')

# --- the question and the count
cues.append([0.05, "impact", 0.9])
t = 1.2
on("#count", t)
for k, n in enumerate((3, 2, 1)):
    u = t + k * 0.9
    on(f"#n{n}", u); cues.append([u, "tick", 1.0])
    if k:
        off(f"#n{4 - k}", u)
t += 2.7
off("#n1", t); off("#count", t)
on("#ring", t); on("#mw", t); cues.append([t, "slap", 1.0])
t += 0.9

last = None
def open_door(i, t, hold):
    global last
    if last is not None:
        off(f"#re{last}", t)
    if i == mine:
        off("#mw", t)
    fx(f"#D{i}", "scaleX:1", "scaleX:0.06", t, 0.4, "power2.inOut")
    js.append(f'tl.set("#D{i} .s", {{ opacity:0 }}, {t + 0.2:.3f});')
    js.append(f'tl.set("#L{i}", {{ opacity:1 }}, {t:.3f}); tl.set("#T{i}", {{ opacity:1 }}, {t:.3f});')
    cues.extend([[t, "whoosh", 0.7], [t + 0.35, "buzz" if D[i].get("bad") else "ding", 1.0]])
    on(f"#re{i}", t + 0.4)
    fx(f"#re{i}", "scale:0.7", "scale:1", t + 0.4, 0.2, "back.out(2.4)")
    last = i
    return t + hold

others = [i for i in range(4) if i not in (mine, sw)]
for i in others:
    t = open_door(i, t, 2.1)
off(f"#re{last}", t); last = None
on("#offer", t); cues.append([t, "popup", 1.0])
on("#no", t + 0.8); cues.append([t + 0.8, "pop", 1.0])
t += 2.1
off("#offer", t); off("#no", t)
t = open_door(sw, t, 2.4)
off(f"#re{last}", t)
# the last door shakes before it gives
for k, x in enumerate((-16, 14, -18, 16, -20, 18, -12, 0)):
    js.append(f'tl.to("#D{mine}", {{ x:{x}, duration:0.08, ease:"none" }}, {t + 0.1 + k * 0.085:.3f});')
cues.extend([[t + 0.1, "riser:0.7", 0.8], [t + 0.15, "tick", 1.0], [t + 0.45, "tick", 1.0]])
t += 0.85
t = open_door(mine, t, 2.3)
quiet = []
off(f"#re{mine}", t)
on("#cl0", t); cues.append([t, "pop", 1.0])
on("#cl1", t + 0.9); cues.append([t + 0.9, "pop", 1.0])
TOTAL = t + 2.8

html, css2, js2, ev2 = app_strip(out, "four-doors", TOTAL, 318)
js.append(f'tl.set(".tt", {{ opacity: 0 }}, {TOTAL - 1.5:.3f});')   # the strip takes the question's place
write(out, "four_doors", css + css2, "\n".join(body) + html, "\n".join(js) + "\n" + js2, TOTAL, {"events": cues + ev2, "quiet": quiet})
