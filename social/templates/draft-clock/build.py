#!/usr/bin/env python3
"""Draft against the clock, in a draft room: the big board on the wall fills with sticker labels around him, his turn, three
seconds, he grabs one (once he doesn't), then the points in draft order. build.py <out_dir> [episode.json]"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, load, need, write

out, ep = load(__file__)
R, B, mine = ep["rounds"], ep["board"], int(ep["column"]) - 1
need(len(R) == 4 and len(B) == 4 and all(len(row) == 10 for row in B), "four rounds of ten")
need(round(sum(r["pts"] for r in R), 1) == ep["total"], "total is the four picks added up")
need(round(sum(r["best"]["pts"] for r in R), 1) == ep["right"], "right is the four best added up")

A = 'data-layout-allow-overlap data-layout-allow-occlusion data-layout-allow-overflow'
POS = {"QB": "#ffd84d", "RB": "#7ed957", "WR": "#5ec8ff", "TE": "#ffa94d"}
CW, CH, BX, BY = 100, 122, 40, 420
cell = lambda r, c: (BX + c * CW, BY + r * CH)
fit = lambda n, big, w: min(big, int(w / max(1, len(n)) / 0.43))

css = """
#root { background:#7a4c2a; }
#glow, #grain, #flash { display:none; }
.wall { position:absolute; left:0; top:0; width:1080px; height:1920px; background:
  repeating-linear-gradient(90deg, rgba(0,0,0,0) 0 174px, rgba(30,12,0,.55) 174px 180px),
  repeating-linear-gradient(91deg, rgba(255,225,180,.07) 0 3px, rgba(0,0,0,0) 3px 17px, rgba(40,15,0,.12) 17px 20px, rgba(0,0,0,0) 20px 41px),
  #83532e; }
.shade { position:absolute; left:0; top:0; width:1080px; height:1920px; background:radial-gradient(ellipse 900px 1000px at 50% 34%, rgba(255,240,200,.22) 0, rgba(0,0,0,0) 55%, rgba(0,0,0,.45) 100%); }
.t { position:absolute; white-space:nowrap; font-family:"League Gothic", sans-serif; text-transform:uppercase; line-height:1.15; color:#15120f; text-align:center; }
.i { position:absolute; white-space:nowrap; font-family:"Inter", sans-serif; font-weight:800; color:#15120f; text-align:center; line-height:1.25; }
.paper { position:absolute; background:#f3ecd9; box-shadow:0 14px 26px rgba(0,0,0,.45); }
.lab { position:absolute; width:96px; height:116px; box-shadow:0 5px 8px rgba(0,0,0,.35); visibility:hidden; }
.ch { position:absolute; left:80px; width:920px; height:124px; box-shadow:0 12px 20px rgba(0,0,0,.45); visibility:hidden; z-index:4; }
.scr { display:none; }
"""
cues, js = [], []
def show(sel, t): js.append(f'tl.set("{sel}", {{ visibility:"visible" }}, {t:.3f});')
def hide(sel, t): js.append(f'tl.set("{sel}", {{ visibility:"hidden" }}, {t:.3f});')
def on(sel, t): js.append(f'tl.set("{sel}", {{ display:"block" }}, {t:.3f});')
def off(sel, t): js.append(f'tl.set("{sel}", {{ display:"none" }}, {t:.3f});')
def fx(sel, frm, to, t, dur, ease="power3.out"):
    js.append(f'tl.fromTo("{sel}", {{ {frm} }}, {{ {to}, duration:{dur}, ease:"{ease}", immediateRender:false }}, {t:.3f});')

def label(r, c, name, pos, ident):
    x, y = cell(r, c)
    return (f'<div class="lab" id="{ident}" style="left:{x}px;top:{y}px;background:{POS[pos]}">'
            f'<div class="i" style="left:0;width:96px;top:10px;font-size:22px" {A}>{pos}</div>'
            f'<div class="t" style="left:0;width:96px;top:46px;font-size:{fit(name, 46, 90)}px" {A}>{E(name)}</div></div>')

body = ['<div class="wall"></div><div class="shade"></div><div id="room">']
body.append(f'<div class="paper" style="left:250px;top:232px;width:580px;height:100px"></div>')
for r in range(4):
    body.append(f'<div class="t scr" id="rd{r}" style="left:250px;width:580px;top:244px;font-size:66px" {A}>round {r + 1} draft board</div>')
body.append(f'<div class="paper" style="left:28px;top:358px;width:1024px;height:560px"></div>')
for c in range(10):
    x, _ = cell(0, c)
    body.append(f'<div class="i" style="left:{x}px;width:96px;top:374px;font-size:{30 if c == mine else 28}px;color:{"#c4122f" if c == mine else "#6b6459"}" {A}>{"YOU" if c == mine else c + 1}</div>')
for r in range(4):
    for c in range(10):
        x, y = cell(r, c)
        edge = "5px solid #c4122f" if c == mine else "2px solid #d6ccb2"
        body.append(f'<div style="position:absolute;left:{x}px;top:{y}px;width:96px;height:116px;border:{edge};box-sizing:border-box"></div>')
        if c != mine:
            body.append(label(r, c, B[r][c][0], B[r][c][1], f"l{r}_{c}"))
for r, rd in enumerate(R):
    name, pos, _ = rd["choices"][rd["pick"]] if rd["pick"] >= 0 else rd["auto"]
    body.append(label(r, mine, rd["short"], pos, f"me{r}"))

# the clock and the three he can have
body.append('<div style="position:absolute;left:330px;top:944px;width:420px;height:170px;background:#101010;border:10px solid #3a3a3a;border-radius:18px;box-shadow:0 14px 26px rgba(0,0,0,.5)"></div>')
body.append(f'<div class="t scr" id="wait" style="left:330px;width:440px;top:986px;font-size:84px;color:#8a8a8a" {A}>on deck</div>')
for n in (3, 2, 1, 0):
    body.append(f'<div class="t scr" id="k{n}" style="left:330px;width:440px;top:942px;font-size:150px;color:#ff3b30;font-variant-numeric:tabular-nums" {A}>0:0{n}</div>')
for r, rd in enumerate(R):
    for j, (name, pos, team) in enumerate(rd["choices"] + ([rd["auto"]] if rd.get("auto") else [])):
        auto = j == 3
        top = 1290 if auto else 1150 + j * 140
        body.append(f'<div class="ch" id="c{r}_{j}" style="top:{top}px;background:{POS[pos]}">'
                    f'<div class="t" style="left:30px;top:16px;font-size:80px;text-align:left" {A}>{E(name)}</div>'
                    f'<div class="i" style="right:30px;top:38px;font-size:38px" {A}>{pos} · {team}</div></div>')
    if rd.get("auto"):
        body.append(f'<div class="i scr" id="au" style="left:80px;width:920px;top:1150px;font-size:76px;color:#fff;background:#c4122f;line-height:120px" {A}>AUTOPICK</div>')
        body.append(f'<div class="i scr" id="say" style="left:240px;width:600px;top:1440px;font-size:64px;background:#fff;border-radius:44px;line-height:110px" {A}>{E(rd["say"])}</div>')
body.append('<div id="red" style="position:absolute;left:0;top:0;width:1080px;height:1920px;background:#d70015;opacity:0;pointer-events:none"></div></div>')

# --- the draft: snake order, his column is the fifth
order = [[c for c in range(10)], [c for c in range(9, -1, -1)]]
t = 0.0
on("#rd0", 0); on("#wait", 0)
for c in order[0][:3]:
    show(f"#l0_{c}", 0)
quiet = []
for r, rd in enumerate(R):
    seq = order[r % 2]
    cut = seq.index(mine)
    before, after = seq[:cut], seq[cut + 1:]
    if r:
        off(f"#rd{r - 1}", t); on(f"#rd{r}", t); on("#wait", t)
    else:
        before = before[3:]
    step = 0.16 if r == 0 else 0.07
    for c in before:
        show(f"#l{r}_{c}", t)
        fx(f"#l{r}_{c}", "y:-30, scale:1.15", "y:0, scale:1", t, 0.12, "power4.in")
        cues.append([t + 0.1, "slap", 0.7])
        t += step
    t += 0.08
    off("#wait", t)
    for j in range(3):
        show(f"#c{r}_{j}", t + j * 0.05 if r else 0)
        if r:
            fx(f"#c{r}_{j}", "x:-60, opacity:0", "x:0, opacity:1", t + j * 0.05, 0.12)
    tick = 0.5 if r == 0 else (0.42 if rd["pick"] < 0 else 0.34)
    counts = [3, 2, 1, 0] if rd["pick"] < 0 else ([3, 2, 1] if r == 0 else [3, 2])
    for i, n in enumerate(counts):
        if i:
            off(f"#k{counts[i - 1]}", t)
        on(f"#k{n}", t)
        cues.append([t, "tick", 1.0])
        if rd["pick"] < 0:
            fx("#room", f"x:{-6 - i * 7}", "x:0", t, 0.3, "elastic.out(1,0.15)")
        t += tick
    if rd["pick"] < 0:
        for j in range(3):
            hide(f"#c{r}_{j}", t)
        on("#au", t); show(f"#c{r}_3", t); on("#say", t + 0.25)
        js.append(f'tl.set("#red", {{ opacity:0.5 }}, {t:.3f});')
        js.append(f'tl.to("#red", {{ opacity:0, duration:0.6 }}, {t + 0.05:.3f});')
        fx("#room", "x:-34", "x:0", t, 0.5, "elastic.out(1,0.15)")
        cues.extend([[t, "buzz", 1.0], [t, "impact", 1.0], [t + 0.25, "popup", 1.0]])
        t += 1.1
        took = 3
        off("#au", t); off("#say", t)
        off(f"#k0", t)
    else:
        took = rd["pick"]
        off(f"#k{counts[-1]}", t)
        cues.append([t, "slap", 1.0])
    # it goes up on the board
    x, y = cell(r, mine)
    top = 1290 if took == 3 else 1150 + took * 140
    for j in range(3):
        if j != took:
            hide(f"#c{r}_{j}", t)
    js.append(f'tl.to("#c{r}_{took}", {{ x:{x + 48 - 540}, y:{y + 58 - (top + 62)}, scaleX:0.105, scaleY:0.93, duration:0.22, ease:"power3.in" }}, {t:.3f});')
    hide(f"#c{r}_{took}", t + 0.22)
    show(f"#me{r}", t + 0.22)
    fx(f"#me{r}", "scale:1.5", "scale:1", t + 0.22, 0.14, "power3.out")
    cues.append([t + 0.22, "impact", 0.6])
    t += 0.34
    for c in after:
        show(f"#l{r}_{c}", t)
        cues.append([t, "slap", 0.4])
        t += 0.05
    t += 0.12

# --- what they scored, in the order he took them; the last one is the worst and the biggest
for r, rd in enumerate(R):
    name, pos, _ = rd["choices"][rd["pick"]] if rd["pick"] >= 0 else rd["auto"]
    last = r == 3
    head = f'you took: {rd["short"]}' + (f' ({rd["games"]} games)' if rd.get("games") else "")
    passed = "nobody there was better" if rd["best"]["short"] == rd["short"] else f'you passed on {rd["best"]["short"]}: {rd["best"]["pts"]:.1f}'
    body.append(f'<div class="scr" id="res{r}" style="position:absolute;left:0;top:0;width:1080px;height:1920px">'
                f'<div class="wall"></div><div class="shade"></div>'
                f'<div class="paper" style="left:60px;top:330px;width:960px;height:930px;background:{POS[pos]}"></div>'
                f'<div class="t" style="left:60px;width:960px;top:370px;font-size:{fit(head, 100, 880)}px" {A}>{E(head)}</div>'
                f'<div class="t num" id="pt{r}" style="left:60px;width:960px;top:{520 if last else 590}px;font-size:{520 if last else 340}px" {A}>{rd["pts"]:.1f}</div>'
                f'<div class="i" style="left:60px;width:960px;top:1150px;font-size:54px" {A}>{E(passed)}</div>'
                f'<div class="paper" style="left:190px;top:1330px;width:700px;height:150px"></div>'
                f'<div class="i" style="left:190px;width:700px;top:1360px;font-size:{min(72, fit(rd["react"], 90, 620))}px" {A}>{E(rd["react"])}</div></div>')
for r, rd in enumerate(R):
    on(f"#res{r}", t)
    if r:
        off(f"#res{r - 1}", t)
    else:
        off("#room", t)
    fx(f"#pt{r}", "scale:0.7", "scale:1", t, 0.16, "back.out(2.4)")
    cues.append([t, "impact" if r == 3 else "slap", 1.0])
    if r == 3:
        cues.append([t + 0.05, "buzz", 0.9])
        fx(f"#res{r}", "x:-30", "x:0", t + 0.16, 0.4, "elastic.out(1,0.2)")
    t += 1.6 if r == 3 else 0.8

body.append(f'<div class="scr" id="end" style="position:absolute;left:0;top:0;width:1080px;height:1920px"><div class="wall"></div><div class="shade"></div>'
            f'<div class="paper" style="left:60px;top:260px;width:960px;height:1060px"></div>'
            f'<div class="i" style="left:60px;width:960px;top:310px;font-size:56px" {A}>my team</div>'
            f'<div class="t" style="left:60px;width:960px;top:390px;font-size:300px;color:#c4122f" {A}>{ep["total"]:.1f}</div>'
            f'<div class="i" style="left:60px;width:960px;top:790px;font-size:56px" {A}>if i\'d picked right</div>'
            f'<div class="t scr" id="rt" style="left:60px;width:960px;top:880px;font-size:300px;color:#15803d" {A}>{ep["right"]:.1f}</div>'
            f'<div class="i" style="left:60px;width:960px;top:1250px;font-size:32px;color:#6b6459" {A}>{E(ep["through"])}</div>'
            f'<div class="i scr" id="cl" style="left:90px;width:900px;top:1380px;font-size:66px;background:#15120f;color:#fff;border-radius:20px;line-height:130px" {A}>{E(ep["closer"])}</div></div>')
on("#end", t); off("#res3", t)
cues.append([t, "slap", 0.8])
on("#rt", t + 0.55)
fx("#rt", "scale:0.7", "scale:1", t + 0.55, 0.16, "back.out(2.4)")
cues.append([t + 0.55, "ding", 1.0])
on("#cl", t + 1.35)
cues.append([t + 1.35, "pop", 1.0])
TOTAL = t + 2.5

write(out, "draft_clock", css, "\n".join(body), "\n".join(js), TOTAL, {"events": cues, "quiet": quiet})
