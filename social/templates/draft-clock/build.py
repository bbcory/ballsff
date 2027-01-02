#!/usr/bin/env python3
"""One question, then three picks against a clock: two made by hand, one taken by autopick. Big cards, the result right after
each pick, the draft board only a blur behind. Rounds and pick numbers are where those players really went.
build.py <out_dir> [episode.json]"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, load, need, write
from bold import app_strip

out, ep = load(__file__)
R = ep["rounds"]
need(len(R) == 3, "three picks")
need(round(sum(r["pts"] for r in R), 1) == ep["total"], "total is the picks added up")
need(round(sum(r["best"]["pts"] for r in R), 1) == ep["right"], "right is the best of each three added up")
need(len([r for r in R if r.get("auto")]) == 1, "one pick times out")

A = 'data-layout-allow-overlap data-layout-allow-occlusion data-layout-allow-overflow'
TEAM = {"ARI": "#97233f", "ATL": "#a71930", "BAL": "#3a27a8", "BUF": "#0a4bbd", "CIN": "#d9420a", "DAL": "#0a47a8", "DET": "#0076b6", "GB": "#25543f",
        "LV": "#33363c", "MIA": "#00808a", "MIN": "#5b2d9a", "NE": "#0a3266", "NO": "#7d6a38", "NYG": "#1b3a8c", "NYJ": "#14704c", "PHI": "#00606a",
        "SF": "#b80f0f", "CAR": "#0a6f9c", "CLE": "#7a3010", "DEN": "#c2480a", "HOU": "#16244a", "JAX": "#00626e", "LAC": "#0a6aa8", "LAR": "#0a47a8",
        "PIT": "#3a3a3a", "TEN": "#2a6aa8", "WSH": "#7a1c1c", "SEA": "#0a3a63", "TB": "#c50a0a", "WAS": "#7a1c1c", "CHI": "#1a2552", "IND": "#0a4586", "LA": "#0a47a8", "KC": "#d01130"}
fit = lambda n, big, w: min(big, int(w / max(1, len(n)) / 0.43))

css = """
#root { background:#14100d; }
#glow, #grain, #flash { display:none; }
.abs { position:absolute; left:0; top:0; width:1080px; height:1920px; }
.t { position:absolute; white-space:nowrap; font-family:"League Gothic", sans-serif; text-transform:uppercase; line-height:1.15; text-align:center; color:#fff; left:0; width:1080px; }
.i { position:absolute; white-space:nowrap; font-family:"Inter", sans-serif; font-weight:800; line-height:1.25; text-align:center; color:#fff; left:0; width:1080px; }
.card { position:absolute; left:60px; width:960px; border-radius:28px; border:8px solid #fff; box-sizing:border-box; box-shadow:0 22px 34px rgba(0,0,0,.55); }
.pill { left:90px; width:900px; background:#fff; color:#111; border-radius:80px; line-height:160px; }
.scr { display:none; }
.tap { position:absolute; width:130px; height:130px; border-radius:65px; border:16px solid #fff; background:rgba(255,255,255,.55); box-sizing:border-box; display:none; }
"""
cues, js = [], []
def on(sel, t): js.append(f'tl.set("{sel}", {{ display:"block" }}, {t:.3f});')
def off(sel, t): js.append(f'tl.set("{sel}", {{ display:"none" }}, {t:.3f});')
def fx(sel, frm, to, t, dur, ease="power3.out"):
    js.append(f'tl.fromTo("{sel}", {{ {frm} }}, {{ {to}, duration:{dur}, ease:"{ease}", immediateRender:false }}, {t:.3f});')
def T(s, top, size, extra=""): return f'<div class="t" style="top:{top}px;font-size:{size}px;{extra}" {A}>{E(s)}</div>'
def I(s, top, size, extra="", cls=""):
    if cls == "pill":
        size = min(size, int(820 / max(1, len(s)) / 0.58))
    return f'<div class="i {cls}" style="top:{top}px;font-size:{size}px;{extra}" {A}>{E(s)}</div>'

cells = "".join(f'<div style="position:absolute;left:{20 + c * 106}px;top:{200 + r * 128}px;width:96px;height:114px;background:{("#7ed957", "#5ec8ff", "#ffd84d", "#ffa94d")[(r * 3 + c * 7) % 4 if (r + c) % 3 else 1]}"></div>'
                for r in range(11) for c in range(10))
body = [f'<div class="abs" style="background:#4a2f1c"></div><div class="abs" style="filter:blur(14px);opacity:.5">{cells}</div><div class="abs" style="background:rgba(12,8,5,.55)"></div>']

t = 0.0
cues.append([0.05, "impact", 1.0])
for r, rd in enumerate(R):
    auto = rd.get("auto")
    html = [f'<div class="abs{" scr" if r else ""}" id="p{r}">', I(ep["headline"] if r == 0 else f'round {rd["round"]} · pick {rd["pick_no"]}', 200, 96 if r == 0 else 72),
            '<div style="position:absolute;left:350px;top:340px;width:380px;height:240px;background:#0b0b0b;border:8px solid #444;border-radius:24px"></div>']
    for n in (3, 2, 1):
        html.append(f'<div class="t scr" id="k{r}_{n}" style="top:344px;font-size:200px;color:#ff3b30" {A}>0:0{n}</div>')
    for j, (name, pos, team) in enumerate(rd["choices"]):
        html.append(f'<div class="card" id="c{r}_{j}" style="top:{620 + j * 282}px;height:262px;background:{TEAM.get(team, "#33363c")}">'
                    f'<div class="t" style="width:944px;top:8px;font-size:{fit(name, 150, 880)}px" {A}>{E(name)}</div>'
                    f'<div class="i" style="width:944px;top:162px;font-size:72px" {A}>{pos} · {team}</div></div>')
    if not auto:
        html.append(f'<div class="tap" id="tap{r}" style="left:130px;top:{745 + rd["pick"] * 282}px"></div>')
    body.append("".join(html) + '</div>')
    on(f"#p{r}", t)
    for k, n in enumerate((3, 2, 1)):
        u = t + k * 0.8
        on(f"#k{r}_{n}", u); cues.append([u, "tick", 1.0])
        if k:
            off(f"#k{r}_{4 - k}", u)
    t += 2.4
    name, pos, team = auto if auto else rd["choices"][rd["pick"]]
    if auto:
        first, last_ = name.split(" ", 1)
        body.append(f'<div class="abs scr" id="late"><div class="abs" style="background:#6e0010"></div>' + T("0:00", 220, 320)
                    + I("AUTOPICK", 640, 120)
                    + f'<div class="card" style="top:820px;height:460px;background:{TEAM.get(team, "#33363c")}"><div class="t" style="width:944px;top:20px;font-size:150px" {A}>{E(first)}</div>'
                    f'<div class="t" style="width:944px;top:175px;font-size:{fit(last_, 240, 880)}px" {A}>{E(last_)}</div></div>'
                    + I(rd["say"], 1330, 96, "", "pill") + '</div>')
        off(f"#p{r}", t); on("#late", t)
        fx("#late", "x:-40", "x:0", t, 0.5, "elastic.out(1,0.15)")
        cues.extend([[t, "buzz", 1.0], [t, "impact", 1.0]])
        t += 1.6
        off("#late", t)
    else:
        for o in range(3):
            if o != rd["pick"]:
                js.append(f'tl.to("#c{r}_{o}", {{ opacity:0.15, duration:0.1 }}, {t:.3f});')
        fx(f'#c{r}_{rd["pick"]}', "scale:1.06", "scale:1", t, 0.25, "back.out(3)")
        cues.append([t, "slap", 1.0])
        on(f"#tap{r}", t)
        fx(f"#tap{r}", "scale:1.8", "scale:0.8", t, 0.22, "power2.in")
        fx(f"#tap{r}", "scale:0.8, opacity:1", "scale:1.5, opacity:0", t + 0.3, 0.45)
        t += 0.8
        off(f"#p{r}", t)
    head = f'you took {rd["short"]}'
    body.append(f'<div class="abs scr" id="res{r}"><div class="card" style="top:230px;height:950px;background:{TEAM.get(team, "#33363c")}"></div>'
                + T(head, 270, fit(head, 150, 880)) + T(f'{rd["pts"]:.1f}', 520, 450)
                + I(f'in {rd["games"]} games', 1030, 96) + I("you passed on", 1215, 72)
                + I(f'{rd["best"]["short"]}: {rd["best"]["pts"]:.1f}', 1330, 96, "", "pill") + '</div>')
    on(f"#res{r}", t); cues.append([t, "impact", 1.0])
    t += 1.8
    off(f"#res{r}", t)

body.append('<div class="abs scr" id="end">' + I("how bad?", 210, 96) + T(f'{ep["total"]:.1f}', 310, 380, "color:#ff4d5e")
            + I("could've had", 800, 96) + f'<div class="scr" id="rt">{T(format(ep["right"], ".1f"), 900, 300, "color:#4be38a")}</div>'
            + f'<div class="scr" id="cl">{I(ep["closer"], 1300, 72, "", "pill")}</div>' + I(ep["through"], 1500, 44, "color:#d8cec2") + '</div>')
on("#end", t); cues.append([t, "slap", 0.8])
on("#rt", t + 0.7); cues.append([t + 0.7, "ding", 1.0])
on("#cl", t + 1.0); cues.append([t + 1.0, "pop", 1.0])
TOTAL = t + 3.6

html, css2, js2, ev2 = app_strip(out, "draft-clock", TOTAL, 1280)
write(out, "draft_clock", css + css2, "\n".join(body) + html, "\n".join(js) + "\n" + js2, TOTAL, {"events": cues + ev2, "quiet": []})
