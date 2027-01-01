#!/usr/bin/env python3
"""Four doors in a stadium tunnel: steel doors, a running back behind each. A door slams open, dark, then the lights.
build.py <out_dir> [episode.json]"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, load, need, write

out, ep = load(__file__)
D = ep["doors"]
need(len(D) == 4, "four doors")
mine, sw = int(ep["mine"]) - 1, int(ep["switch_to"]) - 1
need(0 <= mine < 4 and 0 <= sw < 4 and mine != sw, "mine and switch_to are two different doors, 1-4")

A = 'data-layout-allow-overlap data-layout-allow-occlusion data-layout-allow-overflow'
f1 = lambda n: f"{n:,.1f}"
last = lambda n: n.split()[-1]
fit = lambda name, big, w: min(big, int(w / max(1, len(name)) / 0.5))
DX = [30 + i * 260 for i in range(4)]

css = """
@font-face { font-family:"Stencil"; src:url("https://cdn.jsdelivr.net/fontsource/fonts/saira-stencil-one@latest/latin-400-normal.woff2") format("woff2"); }
#root { background:#1d1a18; }
#glow, #grain, #flash { display:none; }
.full { position:absolute; left:0; top:0; width:1080px; height:1920px; }
.brick { position:absolute; left:0; top:0; width:1080px; height:1420px; background:
  repeating-linear-gradient(0deg, rgba(0,0,0,0) 0 66px, #26211d 66px 74px),
  repeating-linear-gradient(90deg, rgba(0,0,0,0) 0 172px, rgba(38,33,29,.75) 172px 180px),
  repeating-linear-gradient(23deg, rgba(255,255,255,.035) 0 4px, rgba(0,0,0,.06) 4px 11px),
  #5d5148; }
.floor { position:absolute; left:0; top:1420px; width:1080px; height:500px; background:
  repeating-linear-gradient(90deg, rgba(0,0,0,0) 0 266px, rgba(0,0,0,.35) 266px 270px), linear-gradient(#57544f, #2a2825); }
.dim { position:absolute; left:0; top:0; width:1080px; height:1920px; background:radial-gradient(ellipse 760px 900px at 50% 38%, rgba(255,236,190,.20) 0, rgba(0,0,0,0) 50%, rgba(0,0,0,.72) 100%); }
.s { position:absolute; white-space:nowrap; font-family:"Stencil", "League Gothic", sans-serif; text-align:center; line-height:1.25; color:#fff4d6; }
.i { position:absolute; white-space:nowrap; font-family:"Inter", sans-serif; font-weight:800; text-align:center; line-height:1.25; }
.g { position:absolute; white-space:nowrap; font-family:"League Gothic", sans-serif; text-transform:uppercase; text-align:center; line-height:1.15; }
.door { position:absolute; left:0; top:0; width:100%; height:100%; transform-origin:0% 50%; backface-visibility:visible; box-sizing:border-box;
  background:linear-gradient(100deg, #6f7d86 0, #a7b4bb 18%, #66737c 46%, #8e9ba3 72%, #56626a 100%); border:6px solid #39434a; }
.plate { position:absolute; background:linear-gradient(#c9d1d6, #8b969d); border-radius:8px; box-shadow:0 5px 8px rgba(0,0,0,.45); }
.hole { position:absolute; overflow:hidden; background:
  repeating-linear-gradient(0deg, rgba(0,0,0,0) 0 150px, #2e2a25 150px 168px),
  repeating-linear-gradient(90deg, #070605 0 70px, #332e28 70px 96px); }
.lit { position:absolute; left:0; top:0; width:100%; height:100%; opacity:0; background:
  repeating-conic-gradient(from 150deg at 50% -8%, rgba(255,255,255,.55) 0 4deg, rgba(255,255,255,0) 4deg 11deg),
  radial-gradient(ellipse 80% 70% at 50% 12%, #ffffff 0, #fff0bd 45%, #e9b54a 100%); }
.in { position:absolute; left:0; top:0; width:100%; height:100%; opacity:0; color:#15120f; }
.scr { display:none; }
"""
cues, js = [], []
def on(sel, t): js.append(f'tl.set("{sel}", {{ display:"block" }}, {t:.3f});')
def off(sel, t): js.append(f'tl.set("{sel}", {{ display:"none" }}, {t:.3f});')
def op(sel, v, t): js.append(f'tl.set("{sel}", {{ opacity:{v} }}, {t:.3f});')
def fx(sel, frm, to, t, dur, ease="power3.out"):
    js.append(f'tl.fromTo("{sel}", {{ {frm} }}, {{ {to}, duration:{dur}, ease:"{ease}", immediateRender:false }}, {t:.3f});')

def leaf(ident, i, w, h):
    """a steel locker-room door: wired window, number stencilled on it, push bar, kick plate, hinges"""
    wx, wy = int(w * 0.24), int(h * 0.07)
    parts = [f'<div class="door" id="{ident}">',
             f'<div style="position:absolute;left:{wx}px;top:{wy}px;width:{int(w * 0.48)}px;height:{int(h * 0.17)}px;border:{max(6, w // 45)}px solid #39434a;border-radius:10px;background:repeating-linear-gradient(45deg,rgba(0,0,0,0) 0 22px,#6d7a72 22px 24px),repeating-linear-gradient(-45deg,#1c2522 0 22px,#6d7a72 22px 24px)"></div>',
             f'<div class="s" style="left:0;width:{w - 12}px;top:{int(h * 0.27)}px;font-size:{int(w * 0.62)}px;color:#1e2529" {A}>{i + 1}</div>',
             f'<div class="plate" style="left:{int(w * 0.08)}px;top:{int(h * 0.62)}px;width:{int(w * 0.8)}px;height:{max(20, h // 30)}px"></div>',
             f'<div class="plate" style="left:{int(w * 0.07)}px;top:{int(h * 0.84)}px;width:{int(w * 0.82)}px;height:{int(h * 0.11)}px"></div>']
    for hy in (0.14, 0.5, 0.86):
        parts.append(f'<div class="plate" style="left:0;top:{int(h * hy)}px;width:{max(10, w // 30)}px;height:{h // 14}px"></div>')
    return "".join(parts) + '</div>'

def frame(x, y, w, h, ident, inner, i):
    return (f'<div style="position:absolute;left:{x - 12}px;top:{y - 12}px;width:{w + 24}px;height:{h + 12}px;background:#2b3136;border-radius:8px 8px 0 0;box-shadow:0 20px 30px rgba(0,0,0,.5)"></div>'
            f'<div style="position:absolute;left:{x}px;top:{y}px;width:{w}px;height:{h}px;perspective:1900px">'
            f'<div class="hole" style="left:0;top:0;width:{w}px;height:{h}px"><div class="lit" id="{ident}L"></div><div class="in" id="{ident}T">{inner}</div></div>'
            f'{leaf(ident + "D", i, w, h)}</div>')

def inside(d, w, small):
    n = last(d["name"])
    extra = f'in {d["games"]} games' if d.get("games") else "points"
    if small:
        return (f'<div class="g" style="left:0;width:{w}px;top:150px;font-size:{fit(n, 78, w - 16)}px" {A}>{E(n)}</div>'
                f'<div class="g" style="left:0;width:{w}px;top:260px;font-size:112px" {A}>{f1(d["pts"])}</div>'
                f'<div class="i" style="left:0;width:{w}px;top:410px;font-size:28px" {A}>{extra}</div>')
    return (f'<div class="g" style="left:0;width:{w}px;top:150px;font-size:{fit(n, 190, w - 60)}px" {A}>{E(n)}</div>'
            f'<div class="g" style="left:0;width:{w}px;top:390px;font-size:340px" {A}>{f1(d["pts"])}</div>'
            f'<div class="i" style="left:0;width:{w}px;top:800px;font-size:54px" {A}>{extra}</div>'
            f'<div class="i" style="left:0;width:{w}px;top:890px;font-size:34px" {A}>{E(ep["through"])}</div>')

# --- the tunnel wall with the four doors
body = ['<div class="full" id="wide"><div class="brick"></div><div class="floor"></div><div class="dim"></div>']
for k, line in enumerate(ep["title"]):
    body.append(f'<div class="s" style="left:0;width:1080px;top:{232 + k * 104}px;font-size:82px" {A}>{E(line)}</div>')
body.append(f'<div class="i" style="left:0;width:1080px;top:556px;font-size:38px;color:#d9ccae" {A}>{E(ep["through"])}</div>')
for i, d in enumerate(D):
    body.append(frame(DX[i], 680, 240, 640, f"w{i}", inside(d, 240, True), i))
x = DX[mine]
body.append(f'<div class="scr" id="pickring" style="position:absolute;left:{x - 20}px;top:660px;width:280px;height:670px;border:12px solid #ffcc33;border-radius:12px;box-sizing:border-box"></div>')
body.append(f'<div class="s scr" id="pickword" style="left:{x}px;width:240px;top:1346px;font-size:64px;color:#ffcc33" {A}>mine</div>')
body.append(f'<div class="s" id="count3" style="left:0;width:1080px;top:1440px;font-size:150px;display:none" {A}>3</div>'
            f'<div class="s scr" id="count2" style="left:0;width:1080px;top:1440px;font-size:150px" {A}>2</div>'
            f'<div class="s scr" id="count1" style="left:0;width:1080px;top:1440px;font-size:150px" {A}>1</div>')
body.append(f'<div class="i scr" id="offer" style="left:90px;width:720px;top:1400px;font-size:66px;background:#fff;color:#111;border-radius:44px;line-height:118px" {A}>{E(ep["offer"])}</div>'
            f'<div class="i scr" id="no" style="left:270px;width:720px;top:1540px;font-size:66px;background:#0a84ff;color:#fff;border-radius:44px;line-height:118px" {A}>{E(ep["no"])}</div></div>')
# --- one door up close
for i, d in enumerate(D):
    body.append(f'<div class="full scr" id="room{i}"><div class="brick"></div><div class="floor"></div><div class="dim"></div><div id="cam{i}" class="full">'
                f'{frame(150, 270, 780, 1150, f"z{i}", inside(d, 780, False), i)}</div>'
                f'<div class="s scr" id="re{i}" style="left:0;width:1080px;top:1480px;font-size:{min(110, fit(d["react"], 120, 900))}px" {A}>{E(d["react"])}</div></div>')

# --- three, two, one; he takes a door
for k, n in enumerate((3, 2, 1)):
    at = k * 0.4
    on(f"#count{n}", at)
    if k:
        off(f"#count{4 - k}", at)
    cues.append([at, "tick", 1.0])
off("#count1", 1.2)
on("#pickring", 1.2); on("#pickword", 1.2)
cues.append([1.2, "slap", 1.0])
t = 1.5

def open_room(i, t, hold, wait=0.18):
    """cut to the door, it slams open on black, then the lights come on"""
    off("#wide", t); on(f"#room{i}", t)
    fx(f"#cam{i}", "scale:1", "scale:1.03", t, wait + 0.05, "none")
    cues.append([t, "swish", 0.6])
    a = t + wait
    js.append(f'tl.to("#z{i}D", {{ rotationY:-104, duration:0.13, ease:"power4.in" }}, {a:.3f});')
    cues.append([a + 0.12, "impact", 1.0])
    fx(f"#room{i}", "x:-30", "x:0", a + 0.13, 0.3, "elastic.out(1,0.2)")
    b = a + 0.13 + 0.17
    js.append(f'tl.to("#z{i}L", {{ opacity:1, duration:0.06 }}, {b:.3f});')
    op(f"#z{i}T", 1, b + 0.04)
    cues.append([b, "ding" if D[i]["pts"] > 100 else "buzz", 1.0])
    on(f"#re{i}", b + 0.22)
    fx(f"#re{i}", "scale:0.7", "scale:1", b + 0.22, 0.14, "back.out(2)")
    end = b + hold
    off(f"#room{i}", end); on("#wide", end)
    # back on the wall it stands open
    for sel, val in ((f"#w{i}D", "rotationY:-104"), (f"#w{i}L", "opacity:1"), (f"#w{i}T", "opacity:1")):
        js.append(f'tl.set("{sel}", {{ {val} }}, {end:.3f});')
    return end

others = [i for i in range(4) if i not in (mine, sw)]
for i in others:
    t = open_room(i, t, 0.55)
on("#offer", t); cues.append([t, "popup", 1.0])
on("#no", t + 0.5); cues.append([t + 0.5, "pop", 1.0])
t += 1.15
off("#offer", t); off("#no", t)
t = open_room(sw, t, 0.9)
quiet = [[t + 0.05, t + 0.55]]
off("#pickword", t)
t = open_room(mine, t, 1.15, 0.6)

# --- the two doors side by side
body.append('<div class="full scr" id="end"><div class="brick"></div><div class="floor"></div><div class="dim"></div>')
for k, (d, x) in enumerate(((D[mine], 50), (D[sw], 560))):
    body.append(f'<div id="half{k}" style="position:absolute;left:{x}px;top:360px;width:470px;height:860px;background:radial-gradient(ellipse 90% 70% at 50% 10%,#fff 0,#fff0bd 50%,#e9b54a 100%);border:16px solid #2b3136;box-sizing:border-box">'
                f'<div class="i" style="left:0;width:438px;top:40px;font-size:48px;color:#15120f" {A}>{E(ep["end"][k])}</div>'
                f'<div class="g" style="left:0;width:438px;top:180px;font-size:{fit(last(d["name"]), 130, 410)}px;color:#15120f" {A}>{E(last(d["name"]))}</div>'
                f'<div class="g" style="left:0;width:438px;top:390px;font-size:190px;color:{"#c4122f" if k == 0 else "#15803d"}" {A}>{f1(d["pts"])}</div>'
                f'<div class="i" style="left:0;width:438px;top:680px;font-size:40px;color:#15120f" {A}>{f"in {d[chr(103) + chr(97) + chr(109) + chr(101) + chr(115)]} games" if d.get("games") else "points"}</div></div>')
body.append(f'<div class="i" style="left:0;width:1080px;top:1240px;font-size:36px;color:#d9ccae" {A}>{E(ep["through"])}</div>')
for k, line in enumerate(ep["closer"]):
    body.append(f'<div class="s scr" id="cl{k}" style="left:0;width:1080px;top:{1320 + k * 110}px;font-size:90px;color:#ffcc33" {A}>{E(line)}</div>')
body.append('</div>')
on("#end", t); off("#wide", t)
cues.append([t, "impact", 0.8])
on("#cl0", t + 0.45); on("#cl1", t + 0.45)
cues.append([t + 0.45, "pop", 1.0])
TOTAL = t + 1.8

write(out, "four_doors", css, "\n".join(body), "\n".join(js), TOTAL, {"events": cues, "quiet": quiet})
