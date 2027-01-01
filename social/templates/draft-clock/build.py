#!/usr/bin/env python3
"""Draft against the clock: opens on the autopick, goes back, three huge names a pick and three seconds, then the two worst
picks and the two totals. The draft board is only a blur behind. Rounds and pick numbers are where those players really went.
build.py <out_dir> [episode.json]"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, load, need, write

out, ep = load(__file__)
R = ep["rounds"]
need(len(R) == 4, "four picks")
need(round(sum(r["pts"] for r in R), 1) == ep["total"], "total is the four picks added up")
need(round(sum(r["best"]["pts"] for r in R), 1) == ep["right"], "right is the four best added up")
autos = [r for r in R if r.get("auto")]
need(len(autos) == 1, "one pick times out")

A = 'data-layout-allow-overlap data-layout-allow-occlusion data-layout-allow-overflow'
TEAM = {"ARI": "#97233f", "ATL": "#a71930", "BAL": "#3a27a8", "BUF": "#0a4bbd", "CIN": "#d9420a", "DAL": "#0a47a8", "DET": "#0076b6", "GB": "#25543f",
        "LV": "#33363c", "MIA": "#00808a", "MIN": "#5b2d9a", "NE": "#0a3266", "NO": "#7d6a38", "NYG": "#1b3a8c", "NYJ": "#14704c", "PHI": "#00606a",
        "SF": "#b80f0f", "SEA": "#0a3a63", "TB": "#c50a0a", "WAS": "#7a1c1c", "CHI": "#1a2552", "IND": "#0a4586", "LA": "#0a47a8", "KC": "#d01130"}
fit = lambda n, big, w: min(big, int(w / max(1, len(n)) / 0.43))

css = """
#root { background:#14100d; }
#glow, #grain, #flash { display:none; }
.abs { position:absolute; left:0; top:0; width:1080px; height:1920px; }
.t { position:absolute; white-space:nowrap; font-family:"League Gothic", sans-serif; text-transform:uppercase; line-height:1.15; text-align:center; color:#fff; }
.i { position:absolute; white-space:nowrap; font-family:"Inter", sans-serif; font-weight:800; line-height:1.25; text-align:center; color:#fff; }
.card { position:absolute; left:60px; width:960px; height:250px; border-radius:28px; border:8px solid #fff; box-sizing:border-box; box-shadow:0 22px 34px rgba(0,0,0,.55); }
.scr { display:none; }
"""
cues, js = [], []
def on(sel, t): js.append(f'tl.set("{sel}", {{ display:"block" }}, {t:.3f});')
def off(sel, t): js.append(f'tl.set("{sel}", {{ display:"none" }}, {t:.3f});')
def fx(sel, frm, to, t, dur, ease="power3.out"):
    js.append(f'tl.fromTo("{sel}", {{ {frm} }}, {{ {to}, duration:{dur}, ease:"{ease}", immediateRender:false }}, {t:.3f});')

# the board on the wall, out of focus
cells = "".join(f'<div style="position:absolute;left:{20 + c * 106}px;top:{200 + r * 128}px;width:96px;height:114px;background:{("#7ed957", "#5ec8ff", "#ffd84d", "#ffa94d")[(r * 3 + c * 7) % 4 if (r + c) % 3 else 1]}"></div>'
                for r in range(11) for c in range(10))
body = [f'<div class="abs" style="background:#4a2f1c"></div><div class="abs" style="filter:blur(14px);opacity:.5">{cells}</div><div class="abs" style="background:rgba(12,8,5,.5)"></div>']

def big(ident, auto, shown=""):
    """the autopick, filling the screen"""
    name, pos, team = auto["auto"]
    first, last_ = name.split(" ", 1)
    return (f'<div class="abs{shown}" id="{ident}"><div class="abs" style="background:#b00018"></div>'
            f'<div class="t" style="left:0;width:1080px;top:230px;font-size:330px" {A}>0:00</div>'
            f'<div class="i" style="left:0;width:1080px;top:640px;font-size:110px" {A}>AUTOPICK</div>'
            f'<div class="card" style="top:800px;height:480px;background:{TEAM[team]}"><div class="t" style="left:0;width:944px;top:20px;font-size:150px" {A}>{E(first)}</div>'
            f'<div class="t" style="left:0;width:944px;top:180px;font-size:{fit(last_, 260, 880)}px" {A}>{E(last_)}</div></div>'
            f'<div class="i" style="left:190px;width:700px;top:1350px;font-size:84px;background:#fff;color:#111;border-radius:70px;line-height:150px" {A}>{E(auto["say"])}</div></div>')

for r, rd in enumerate(R):
    html = [f'<div class="abs scr" id="p{r}">',
            f'<div class="i" style="left:0;width:1080px;top:232px;font-size:64px" {A}>round {rd["round"]} · pick {rd["pick_no"]}</div>',
            f'<div style="position:absolute;left:390px;top:340px;width:300px;height:190px;background:#0b0b0b;border:8px solid #444;border-radius:24px"></div>']
    for n in (3, 2, 1, 0):
        html.append(f'<div class="t scr" id="k{r}_{n}" style="left:340px;width:400px;top:340px;font-size:170px;color:#ff3b30" {A}>0:0{n}</div>')
    for j, (name, pos, team) in enumerate(rd["choices"]):
        html.append(f'<div class="card" id="c{r}_{j}" style="top:{600 + j * 276}px;background:{TEAM[team]}">'
                    f'<div class="t" style="left:40px;top:14px;font-size:{fit(name, 140, 860)}px;text-align:left" {A}>{E(name)}</div>'
                    f'<div class="i" style="left:44px;top:180px;font-size:40px;text-align:left" {A}>{pos} · {team}</div></div>')
    if rd.get("react_pick"):
        html.append(f'<div class="i scr" id="rp{r}" style="left:190px;width:700px;top:1440px;font-size:70px;background:#fff;color:#111;border-radius:60px;line-height:124px" {A}>{E(rd["react_pick"])}</div>')
    body.append("".join(html) + '</div>')
body.append(big("cold", autos[0]))
body.append(big("late", autos[0], " scr"))

cues.extend([[0.0, "buzz", 1.0], [0.05, "impact", 1.0]])
fx("#cold", "x:-40", "x:0", 0.05, 0.5, "elastic.out(1,0.15)")
t = 1.3
off("#cold", t)
cues.append([t, "whoosh", 1.0])
quiet = []

def pick(r, t, tick, counts, after):
    rd = R[r]
    on(f"#p{r}", t)
    for j in range(3):
        fx(f"#c{r}_{j}", "x:-90", "x:0", t + j * 0.04, 0.14)
    for i, n in enumerate(counts):
        if i:
            off(f"#k{r}_{counts[i - 1]}", t)
        on(f"#k{r}_{n}", t)
        cues.append([t, "tick", 1.0])
        t += tick
    return t

def take(r, t, hold):
    rd = R[r]
    j = rd["pick"]
    for o in range(3):
        if o != j:
            js.append(f'tl.to("#c{r}_{o}", {{ opacity:0.18, duration:0.08 }}, {t:.3f});')
    fx(f"#c{r}_{j}", "scale:1.05", "scale:1", t, 0.2, "back.out(3)")
    cues.append([t, "slap", 1.0])
    if rd.get("react_pick"):
        on(f"#rp{r}", t + 0.1)
        cues.append([t + 0.1, "pop", 0.8])
    t += hold
    off(f"#p{r}", t)
    return t

# the first two picks in two seconds
for r in (0, 1):
    t = pick(r, t, 0.22, [3, 2], None)
    t = take(r, t, 0.55)
# the one that times out, all the way to zero
r = next(i for i, x in enumerate(R) if x.get("auto"))
t = pick(r, t, 0.5, [3, 2, 1, 0], None)
off(f"#p{r}", t)
on("#late", t)
fx("#late", "x:-40", "x:0", t, 0.5, "elastic.out(1,0.15)")
cues.extend([[t, "buzz", 1.0], [t, "impact", 1.0]])
t += 0.8
off("#late", t)
for r in range(r + 1, 4):
    t = pick(r, t, 0.22, [3, 2], None)
    t = take(r, t, 0.5)

# the two worst picks
shown = [r for r in ep["cards"]]
for k, r in enumerate(shown):
    rd = R[r]
    name, pos, team = rd["auto"] if rd.get("auto") else rd["choices"][rd["pick"]]
    last = k == len(shown) - 1
    head = f'you took: {rd["short"]} ({rd["games"]} games)'
    body.append(f'<div class="abs scr" id="res{k}"><div class="card" style="top:300px;height:930px;background:{TEAM[team]}"></div>'
                f'<div class="t" style="left:60px;width:960px;top:345px;font-size:{fit(head, 100, 860)}px" {A}>{E(head)}</div>'
                f'<div class="t" id="pt{k}" style="left:60px;width:960px;top:{500 if last else 570}px;font-size:{500 if last else 360}px" {A}>{rd["pts"]:.1f}</div>'
                f'<div class="i" style="left:60px;width:960px;top:1120px;font-size:52px" {A}>you passed on {E(rd["best"]["short"])}: {rd["best"]["pts"]:.1f}</div>'
                f'<div class="i" style="left:190px;width:700px;top:1320px;font-size:80px;background:#fff;color:#111;border-radius:60px;line-height:140px" {A}>{E(rd["react"])}</div></div>')
    on(f"#res{k}", t)
    if k:
        off(f"#res{k - 1}", t)
    fx(f"#pt{k}", "scale:0.7", "scale:1", t, 0.16, "back.out(2.4)")
    cues.append([t, "impact" if last else "slap", 1.0])
    if last:
        cues.append([t + 0.05, "buzz", 0.9])
    t += 1.6 if last else 1.2

body.append(f'<div class="abs scr" id="end">'
            f'<div class="i" style="left:0;width:1080px;top:250px;font-size:64px" {A}>my team</div>'
            f'<div class="t" style="left:0;width:1080px;top:330px;font-size:330px;color:#ff4d5e" {A}>{ep["total"]:.1f}</div>'
            f'<div class="i" style="left:0;width:1080px;top:760px;font-size:64px" {A}>if i\'d picked right</div>'
            f'<div class="t scr" id="rt" style="left:0;width:1080px;top:840px;font-size:330px;color:#4be38a" {A}>{ep["right"]:.1f}</div>'
            f'<div class="i" style="left:0;width:1080px;top:1250px;font-size:34px;color:#c9bfb2" {A}>{E(ep["through"])}</div>'
            f'<div class="i scr" id="cl" style="left:90px;width:900px;top:1370px;font-size:68px;background:#fff;color:#111;border-radius:70px;line-height:140px" {A}>{E(ep["closer"])}</div></div>')
on("#end", t); off(f"#res{len(shown) - 1}", t)
cues.append([t, "slap", 0.8])
on("#rt", t + 0.55)
fx("#rt", "scale:0.7", "scale:1", t + 0.55, 0.16, "back.out(2.4)")
cues.append([t + 0.55, "ding", 1.0])
on("#cl", t + 1.3)
cues.append([t + 1.3, "pop", 1.0])
TOTAL = t + 2.4

write(out, "draft_clock", css, "\n".join(body), "\n".join(js), TOTAL, {"events": cues, "quiet": quiet})
