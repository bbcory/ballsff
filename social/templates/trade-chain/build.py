#!/usr/bin/env python3
"""Trade chain: his phone. "5.4 guy → Ja'Marr Chase??", then one chat at a time: who asks, what he gets and what he gives,
his answer. One pick-up is a trap, the league chat cries foul, the last ask gets "lol no". build.py <out_dir> [episode.json]"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, load, need, write

out, ep = load(__file__)
S, steps, last = ep["start"], ep["steps"], ep["last"]
need(3 <= len(steps) <= 8, "three to eight trades")
chain = [S] + [s["get"] for s in steps]
goal = chain[-1]

TEAM = {"ARI": "#97233f", "ATL": "#a71930", "BAL": "#3a27a8", "BUF": "#0a4bbd", "CAR": "#0085ca", "CHI": "#1a2552", "CIN": "#e8480a", "CLE": "#c9490c",
        "DAL": "#0a47a8", "DEN": "#e8500e", "DET": "#0076b6", "GB": "#25543f", "HOU": "#0d3a58", "IND": "#0a4586", "JAX": "#00798c", "KC": "#d01130",
        "LV": "#33363c", "LAC": "#0073b0", "LA": "#0a47a8", "MIA": "#00808a", "MIN": "#5b2d9a", "NE": "#0a3266", "NO": "#7d6a38", "NYG": "#1b3a8c",
        "NYJ": "#14704c", "PHI": "#00606a", "PIT": "#1c1c1f", "SF": "#b80f0f", "SEA": "#0a3a63", "TB": "#c50a0a", "TEN": "#2f6fb5", "WAS": "#7a1c1c"}
tc = lambda p: TEAM.get(p["team"], "#333")
last_name = lambda n: " ".join(n.split()[1:]) or n
fit = lambda name, big, w: min(big, int(w / max(1, len(name)) / 0.44))

css = """
@font-face { font-family:"Marker"; src:url("https://cdn.jsdelivr.net/fontsource/fonts/permanent-marker@latest/latin-400-normal.woff2") format("woff2"); }
#root { background:#2236d9; }
#glow, #grain, #flash { display:none; }
.bg { position:absolute; inset:0; background:radial-gradient(ellipse 900px 1100px at 50% 40%, #6f86ff 0, #3b4ff0 50%, #2236d9 100%); }
.m { font-family:"Marker", cursive; }
.g { font-family:"League Gothic", sans-serif; text-transform:uppercase; line-height:1; white-space:nowrap; }
#redwash { position:absolute; inset:0; background:radial-gradient(ellipse at 50% 45%, rgba(190,20,40,.55), rgba(120,5,15,.95)); opacity:0; }
.now { position:absolute; left:70px; top:236px; width:940px; height:170px; color:#fff; visibility:hidden; }
.now .k { position:absolute; left:8px; top:0; font-size:46px; white-space:nowrap; color:#ffe25a; }
.now .v { position:absolute; left:8px; top:58px; font-size:118px; }
.phone { position:absolute; left:50px; top:440px; width:980px; height:1090px; border-radius:64px; background:#f2f2f7; border:14px solid #111216; box-shadow:0 30px 60px rgba(0,0,0,.4); }
.chat { position:absolute; left:0; top:0; width:1080px; height:1920px; visibility:hidden; }
.hd { position:absolute; left:104px; top:482px; white-space:nowrap; color:#111216; }
.hd .av { display:inline-block; width:86px; height:86px; border-radius:50%; color:#fff; text-align:center; font-size:48px; line-height:86px; font-weight:800; vertical-align:middle; }
.hd .nm { display:inline-block; margin-left:20px; font-size:48px; font-weight:800; vertical-align:middle; }
.bub { position:absolute; max-width:820px; padding:16px 30px; font-size:60px; font-weight:700; line-height:1.18; border-radius:38px; visibility:hidden; }
.them { left:96px; background:#e1e1e8; color:#111216; border-bottom-left-radius:8px; }
.me { right:140px; background:#1677ff; color:#fff; border-bottom-right-radius:8px; }
.deal { position:absolute; left:96px; width:888px; height:454px; visibility:hidden; }
.row { position:absolute; left:0; width:888px; height:220px; border-radius:28px; color:#fff; }
.row .k { position:absolute; left:28px; top:16px; font-size:46px; font-weight:800; letter-spacing:.06em; }
.row .n { position:absolute; left:28px; top:82px; }
.row .p { position:absolute; right:196px; top:22px; font-size:180px; }
.row .u { position:absolute; right:30px; top:80px; width:140px; font-size:38px; line-height:1.15; font-weight:800; }
.row.give { opacity:.78; }
.yes { position:absolute; left:470px; top:900px; padding:0 40px; border:11px solid #0c8a3e; border-radius:22px; background:#fff; color:#0c8a3e; font-size:78px; line-height:1.35; white-space:nowrap; visibility:hidden; z-index:5; }
#drop { position:absolute; left:110px; top:780px; width:860px; text-align:center; font-size:190px; line-height:1.15; color:#b3121d; background:#fff; border:12px solid #b3121d; border-radius:30px; visibility:hidden; z-index:6; }
#note { position:absolute; left:60px; top:470px; width:960px; height:250px; border-radius:44px; background:#131418; color:#fff; box-shadow:0 24px 50px rgba(0,0,0,.5); visibility:hidden; z-index:8; }
#note .k { position:absolute; left:40px; top:28px; font-size:36px; font-weight:800; color:#9aa0ad; white-space:nowrap; }
#note .t { position:absolute; left:40px; top:98px; width:880px; font-size:74px; line-height:1.2; white-space:nowrap; }
#calm { position:absolute; right:90px; top:752px; padding:18px 30px; font-size:52px; font-weight:800; border-radius:38px 38px 8px 38px; background:#1677ff; color:#fff; white-space:nowrap; visibility:hidden; z-index:8; box-shadow:0 14px 30px rgba(0,0,0,.4); }
#lol { position:absolute; left:80px; top:900px; width:760px; text-align:center; font-size:230px; line-height:1.25; color:#131418; background:#ffe25a; border-radius:56px 56px 56px 10px; visibility:hidden; z-index:6; box-shadow:0 30px 50px rgba(0,0,0,.35); }
#open { position:absolute; left:0; top:0; width:1080px; height:1920px; }
#oh { position:absolute; left:70px; top:250px; width:940px; text-align:center; font-size:104px; line-height:1.2; color:#fff; }
.oc { position:absolute; top:700px; width:440px; height:620px; border-radius:36px; border:12px solid #fff; box-shadow:0 26px 0 rgba(0,0,0,.25); color:#fff; text-align:center; }
.oc .p { position:absolute; left:0; top:40px; width:100%; font-size:250px; }
.oc .u { position:absolute; left:0; top:330px; width:100%; font-size:40px; font-weight:800; }
.oc .n { position:absolute; left:0; top:440px; width:100%; }
#arrow { position:absolute; left:452px; top:930px; width:176px; text-align:center; font-size:170px; line-height:1; color:#ffe25a; z-index:3; }
#end { position:absolute; left:0; top:0; visibility:hidden; }
#big { position:absolute; left:70px; top:240px; width:940px; text-align:center; font-size:270px; color:#ffe25a; }
#closer { position:absolute; left:70px; top:520px; width:940px; text-align:center; font-size:112px; line-height:1.15; color:#fff; white-space:nowrap; }
.line { position:absolute; left:130px; width:820px; height:82px; border-radius:18px; color:#fff; }
.line .n { position:absolute; left:30px; top:10px; font-size:62px; }
.line .p { position:absolute; right:30px; top:8px; font-size:68px; }
.line.bad { border:7px solid #ff3b4e; width:806px; height:68px; }
.line.bad .n, .line.bad .p { top:3px; font-size:54px; }
#thr { position:absolute; left:130px; width:820px; text-align:center; top:1420px; font-size:36px; font-weight:800; color:#dfe4ff; }
"""

cues, js, quiet = [], [], []
def show(sel, t):
    js.append(f'tl.set("{sel}", {{ visibility:"visible" }}, {t:.3f});')
def hide(sel, t):
    js.append(f'tl.set("{sel}", {{ visibility:"hidden" }}, {t:.3f});')
def gone(sel, t):   # a whole screen: hidden children that were set visible would stay on show
    js.append(f'tl.set("{sel}", {{ display:"none" }}, {t:.3f});')
def fx(sel, frm, to, t, dur, ease="power3.out"):
    js.append(f'tl.fromTo("{sel}", {{ {frm} }}, {{ {to}, duration:{dur}, ease:"{ease}", immediateRender:false }}, {t:.3f});')
def pop(sel, t, kind="popup", gain=0.9):
    show(sel, t)
    fx(sel, "scale:0.7, y:34", "scale:1, y:0", t, 0.18, "back.out(2.2)")
    if kind:
        cues.append([t, kind, gain])
def shake(sel, t, x=-30):
    fx(sel, f"x:{x}", "x:0", t, 0.4, "elastic.out(1,0.2)")

AV = ["#e0489a", "#0c8a6a", "#d97706", "#7c3aed", "#dc2626", "#0369a1", "#65a30d", "#be123c"]
def head(name, i):
    return f'<div class="hd"><span class="av" style="background:{AV[i % len(AV)]}">{E(name[:1].upper())}</span><span class="nm">{E(name)}</span></div>'
def row(kind, p, top):
    n = last_name(p["name"])
    return (f'<div class="row {kind}" style="top:{top}px;background:{tc(p)}"><div class="k" data-layout-allow-overlap>you {kind}</div>'
            f'<div class="n g" style="font-size:{fit(n, 118, 400)}px" data-layout-allow-overlap data-layout-allow-occlusion>{E(n)}</div>'
            f'<div class="p g" data-layout-allow-overlap data-layout-allow-occlusion>{p["ppg"]:.1f}</div><div class="u">pts a game</div></div>')

def card(p, left, who):
    n = last_name(p["name"])
    return (f'<div class="oc" id="{who}" style="left:{left}px;background:{tc(p)}"><div class="p g">{p["ppg"]:.1f}</div><div class="u">pts a game</div>'
            f'<div class="n g" style="font-size:{fit(n, 150, 400)}px">{E(n)}</div></div>')

body = ['<div class="bg"></div><div id="redwash"></div>',
        f'<div id="open"><div id="oh" class="m">{E(ep["title"])}</div>{card(S, 50, "oa")}{card(goal, 590, "ob")}<div id="arrow" class="g" data-layout-allow-occlusion data-layout-allow-overlap>→</div></div>',
        '<div id="play" style="visibility:hidden"><div class="phone"></div>']
for i, p in enumerate(chain):
    body.append(f'<div class="now" id="now{i}"><div class="k m">my guy now</div><div class="v g" data-layout-allow-occlusion>{p["ppg"]:.1f} {E(last_name(p["name"]))}</div></div>')

# The opening: both ends of the chain, then the phone.
fx("#oa", "x:-60, rotation:-9", "x:0, rotation:-4", 0.0, 0.35, "back.out(2)")
fx("#ob", "x:520, rotation:16", "x:0, rotation:4", 0.25, 0.3, "back.out(1.8)")
cues.extend([[0.0, "card", 0.9], [0.45, "impact", 0.8]])
OPEN = 1.5
gone("#open", OPEN)
show("#play", OPEN)
show("#now0", OPEN)

t = OPEN
for i, s in enumerate(steps, 1):
    sag = bool(s.get("sag"))
    pace = 0.7 if i in (2, 3) else 1.0
    msgs = s.get("msgs") or [{"text": s["offer"]}]
    parts = [f'<div class="chat" id="ch{i}">', head(s["from"], i - 1)]
    y, at = 590, t
    show(f"#ch{i}", t)
    times = []
    for j, m in enumerate(msgs):
        mine_ = bool(m.get("me"))
        parts.append(f'<div class="bub {"me" if mine_ else "them"}" id="b{i}_{j}" style="top:{y}px" data-layout-allow-overlap>{E(m["text"])}</div>')
        y += 106 + 72 * ((len(m["text"]) - 1) // 22)
        times.append(at)
        if j == 0:
            show(f"#b{i}_{j}", at)   # the chat is never empty on the cut
            cues.append([at, "popup", 0.9])
        else:
            pop(f"#b{i}_{j}", at, "pop" if mine_ else "popup")
        at += (0.5 if j + 1 < len(msgs) else 0.32) * pace
    y += 14
    parts.append(f'<div class="deal" id="dl{i}" style="top:{y}px">{row("get", s["get"], 0)}{row("give", chain[i - 1], 234)}</div>')
    pop(f"#dl{i}", at, "card", 1.0)
    at += 0.85 * pace
    parts.append(f'<div class="bub me" id="rp{i}" style="top:{y + 470}px" data-layout-allow-overlap>{E(s["say"])}</div>')
    pop(f"#rp{i}", at, "pop")
    at += 0.3 * pace
    parts.append(f'<div class="yes m" id="ok{i}" style="top:{y + 160}px" data-layout-allow-overlap data-layout-allow-occlusion>ACCEPTED</div>')
    show(f"#ok{i}", at)
    fx(f"#ok{i}", "scale:2.4, rotation:-24", "scale:1, rotation:-9", at, 0.15, "power4.in")
    cues.append([at + 0.13, "stamp", 0.9])
    land = at + 0.15
    hide(f"#now{i - 1}", land)
    show(f"#now{i}", land)
    fx(f"#now{i}", "scale:1.25, y:-20", "scale:1, y:0", land, 0.22, "power3.in")
    parts.append("</div>")
    body.append("".join(parts))
    if sag:
        # The trap: the screen goes red, the number is smaller than what he gave up, and everything stops.
        red = land + 0.35
        js.append(f'tl.to("#redwash", {{ opacity:1, duration:0.16 }}, {red:.3f});')
        body.append(f'<div id="drop" class="g" data-layout-allow-overlap data-layout-allow-occlusion>{chain[i - 1]["ppg"]:.1f} → {s["get"]["ppg"]:.1f}</div>')
        for sel in (f"#dl{i}", f"#rp{i}", f"#ok{i}"):
            hide(sel, red)
        show("#drop", red)
        fx("#drop", "scale:2.2, rotation:-16", "scale:1, rotation:-6", red, 0.2, "power4.in")
        shake("#play", red + 0.2, -46)
        cues.extend([[red, "impact", 0.9], [red + 0.5, "low", 1.0]])
        body.append(f'<div class="bub me" id="sag" style="top:1120px;z-index:7" data-layout-allow-overlap data-layout-allow-occlusion>{E(s["sag"])}</div>')
        pop("#sag", red + 0.8, None)
        quiet.append([red, red + 2.0])
        t = red + 2.1
        hide("#drop", t); hide("#sag", t)
        js.append(f'tl.to("#redwash", {{ opacity:0, duration:0.2 }}, {t:.3f});')
    else:
        t = land + 0.45 * pace
        if s.get("note"):
            # The league chat has something to say about it.
            body.append(f'<div class="chat" id="lc{i}">{head("league chat", 5)}<div class="bub them" id="lc1" style="top:620px">{E(s["note"])}</div>'
                        f'<div class="bub them" id="lc2" style="top:750px">{E(s["note2"])}</div><div class="bub me" id="lc3" style="top:900px">{E(s["calm"])}</div></div>')
            gone(f"#ch{i}", t)
            show(f"#lc{i}", t); show("#lc1", t)
            cues.append([t, "buzz", 0.7])
            pop("#lc2", t + 0.4, "popup")
            pop("#lc3", t + 0.95, "pop")
            t += 1.7
            gone(f"#lc{i}", t)
    gone(f"#ch{i}", t)

# One more: he asks for the best back in football. Half a second of dots, then no.
n = len(steps) + 1
body.append(f'<div class="chat" id="ch{n}">{head(last["from"], 1)}<div class="bub me" id="ask" style="top:620px">{E(last["me"])}</div>'
            f'<div class="bub them" id="dots" style="top:760px">. . .</div><div id="lol" class="m" data-layout-allow-overlap>{E(last["reply"])}</div>'
            f'<div class="bub me" id="aft" style="top:1290px">{E(last["after"])}</div></div>')
show(f"#ch{n}", t)
show("#ask", t)
cues.append([t, "pop", 0.9])
pop("#dots", t + 0.25, "tick", 0.9)
no = t + 0.8
hide("#dots", no)
show("#lol", no)
fx("#lol", "scale:2.6, rotation:-18", "scale:1, rotation:-4", no, 0.16, "power4.in")
shake("#play", no + 0.16, -52)
cues.extend([[no + 0.14, "impact", 0.9], [no + 0.18, "buzz", 0.9]])
pop("#aft", no + 0.8, "pop")
t = no + 1.7
body.append("</div>")

# The end: where it started and finished, the question, and the whole chain small.
end = [f'<div id="end"><div id="big" class="g">{S["ppg"]:.1f} → {goal["ppg"]:.1f}</div><div id="closer" class="m">{E(ep["closer"])}</div>']
H = min(92, int(700 / len(chain)))
for i, p in enumerate(chain):
    bad = i > 0 and p["ppg"] < chain[i - 1]["ppg"]
    end.append(f'<div class="line{" bad" if bad else ""}" style="top:{700 + i * H}px;background:{tc(p)}"><div class="n g">{E(p["name"])}</div><div class="p g">{p["ppg"]:.1f}</div></div>')
end.append(f'<div id="thr">{E(ep["through"])}</div></div>')
body.append("".join(end))
gone("#play", t)
show("#end", t)
fx("#big", "scale:1.3", "scale:1", t, 0.2, "power4.in")
fx("#closer", "scale:1.5, rotation:-10", "scale:1, rotation:-2", t + 0.25, 0.2, "power4.in")
cues.extend([[t + 0.15, "impact", 0.9], [t + 0.4, "popup", 1.0]])
TOTAL = t + 2.2

write(out, "trade_chain", css, "\n".join(body), "\n".join(js), TOTAL, {"events": cues, "quiet": quiet})
