#!/usr/bin/env python3
"""Draft against the clock: a bright draft table, big team-color name cards slammed down, a kitchen timer, a marker circling the
pick, one autopick; then each pick beside the name he passed on (worst last), the two totals, and him roasting himself.
build.py <out_dir> [episode.json]"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, load, need, write

out, ep = load(__file__)
R = ep["rounds"]
need(4 <= len(R) <= 5, "four or five rounds")
for r in R:
    need(len(r["options"]) == 3, "three names a round")
    need(r["act"] == "auto" and r.get("auto") or r["act"] == "take" and 0 <= r["take"] < 3, "a round is a take or an autopick")

mine = [r["auto"] if r["act"] == "auto" else r["options"][r["take"]] for r in R]
# What was there to be had each round: the best of the three names (or the one he got, if that was better).
best = [max(r["options"] + [m], key=lambda p: p["pts"]) for r, m in zip(R, mine)]
total, could = round(sum(p["pts"] for p in mine), 1), round(sum(p["pts"] for p in best), 1)

TEAM = {"ARI": "#97233f", "ATL": "#a71930", "BAL": "#3a27a8", "BUF": "#0a4bbd", "CAR": "#0085ca", "CHI": "#1a2552", "CIN": "#e8480a", "CLE": "#c9490c",
        "DAL": "#0a47a8", "DEN": "#e8500e", "DET": "#0076b6", "GB": "#25543f", "HOU": "#0d3a58", "IND": "#0a4586", "JAX": "#00798c", "KC": "#d01130",
        "LV": "#33363c", "LAC": "#0073b0", "LA": "#0a47a8", "MIA": "#00808a", "MIN": "#5b2d9a", "NE": "#0a3266", "NO": "#7d6a38", "NYG": "#1b3a8c",
        "NYJ": "#14704c", "PHI": "#00606a", "PIT": "#1c1c1f", "SF": "#b80f0f", "SEA": "#0a3a63", "TB": "#c50a0a", "TEN": "#2f6fb5", "WAS": "#7a1c1c"}
tc = lambda p: TEAM.get(p["team"], "#333")
f1 = lambda n: f"{n:,.1f}"
size = lambda name, big, fit: min(big, int(fit / max(1, len(name)) / 0.44))
short = lambda p: p.get("short", p["name"].split()[-1])

css = """
@font-face { font-family:"Marker"; src:url("https://cdn.jsdelivr.net/fontsource/fonts/permanent-marker@latest/latin-400-normal.woff2") format("woff2"); }
#root { background:#ffc62b; color:#131418; }
#glow, #grain, #flash { display:none; }
.bg { position:absolute; inset:0; background:radial-gradient(ellipse 900px 1000px at 50% 45%, #ffe07a 0, #ffc62b 60%, #f2a900 100%); }
.stripes { position:absolute; inset:0; background:repeating-linear-gradient(-52deg, rgba(255,255,255,.22) 0 46px, transparent 46px 120px); }
.m { font-family:"Marker", cursive; }
.g { font-family:"League Gothic", sans-serif; text-transform:uppercase; line-height:1; white-space:nowrap; }
#t1 { position:absolute; left:84px; top:238px; font-size:88px; line-height:1.05; white-space:nowrap; transform:rotate(-2deg); }
.say { position:absolute; left:88px; top:372px; font-size:54px; line-height:1.15; white-space:nowrap; color:#7a1020; visibility:hidden; }
#timer { position:absolute; left:842px; top:300px; width:180px; height:180px; border-radius:50%; background:#d2142c; border:12px solid #fff; box-shadow:0 14px 0 rgba(0,0,0,.25); }
#timer .dig { position:absolute; left:0; top:0; width:156px; height:156px; text-align:center; font-family:"League Gothic", sans-serif; font-size:140px; line-height:160px; color:#fff; visibility:hidden; }
.cd { position:absolute; left:80px; width:920px; height:270px; border-radius:30px; border:9px solid #fff; box-shadow:0 20px 0 rgba(0,0,0,.24); color:#fff; visibility:hidden; }
.cd .n { position:absolute; left:34px; top:24px; }
.cd .w { position:absolute; left:38px; bottom:18px; font-size:46px; font-weight:800; letter-spacing:.08em; }
.dim { position:absolute; left:80px; width:920px; height:270px; border-radius:30px; background:rgba(255,214,90,.74); opacity:0; }
.ink { position:absolute; left:40px; width:1000px; height:340px; overflow:visible; visibility:hidden; }
.pen { position:absolute; left:0; top:0; width:76px; height:300px; visibility:hidden; z-index:6; }
.stamp { position:absolute; left:400px; width:560px; text-align:center; padding:6px 0; border:11px solid #d2142c; border-radius:22px; background:#fff; color:#d2142c; font-size:74px; line-height:1.25; white-space:nowrap; visibility:hidden; z-index:5; }
#auto { position:absolute; left:60px; top:700px; width:960px; height:420px; border-radius:36px; background:#131418; border:12px solid #d2142c; color:#fff; text-align:center; visibility:hidden; z-index:7; box-shadow:0 30px 60px rgba(0,0,0,.5); }
#auto .a { position:absolute; left:0; top:26px; width:100%; font-size:72px; color:#ff8795; }
#auto .n { position:absolute; left:0; top:140px; width:100%; font-size:190px; }
#auto .q { position:absolute; left:0; top:334px; width:100%; font-size:52px; }
#team { position:absolute; left:80px; top:1420px; width:920px; }
#team .h { font-size:46px; white-space:nowrap; }
.mini { position:absolute; width:448px; height:84px; border:5px solid #fff; border-radius:14px; color:#fff; font-size:58px; line-height:76px; padding-left:18px; overflow:hidden; visibility:hidden; }
#end { position:absolute; left:0; top:0; visibility:hidden; }
#eh { position:absolute; left:84px; top:244px; font-size:62px; line-height:1.1; white-space:nowrap; transform:rotate(-2deg); }
#ew { position:absolute; left:90px; top:336px; font-size:38px; font-weight:800; white-space:nowrap; }
.pk { position:absolute; left:0; top:0; width:1080px; height:1920px; visibility:hidden; }
.big { position:absolute; left:80px; top:420px; width:920px; height:540px; border-radius:36px; border:10px solid #fff; box-shadow:0 22px 0 rgba(0,0,0,.24); color:#fff; text-align:center; }
.big .k { position:absolute; left:0; top:18px; width:100%; font-size:46px; font-weight:800; }
.big .n { position:absolute; left:0; top:82px; width:100%; }
.big .p { position:absolute; left:0; top:222px; width:100%; font-size:310px; }
.pas { position:absolute; left:80px; top:1004px; width:920px; height:260px; border-radius:30px; border:8px solid #131418; background:#fff; text-align:center; }
.pas .k { position:absolute; left:0; top:16px; width:100%; font-size:46px; font-weight:800; }
.pas .n { position:absolute; left:0; top:88px; width:100%; }
.react { position:absolute; left:80px; top:1300px; width:920px; text-align:center; font-size:112px; line-height:1.2; color:#b3121d; white-space:nowrap; visibility:hidden; }
.tot { position:absolute; left:84px; white-space:nowrap; visibility:hidden; }
#l1 { top:420px; font-size:58px; } #v1 { top:490px; font-size:290px; color:#b3121d; }
#l2 { top:806px; font-size:58px; } #v2 { top:876px; font-size:190px; color:#0c6b35; transform-origin:left center; }
#names { position:absolute; left:88px; top:1076px; width:900px; font-size:48px; font-weight:800; line-height:1.36; visibility:hidden; }
#roast { position:absolute; left:60px; top:1356px; width:960px; text-align:center; font-size:92px; line-height:1.15; color:#fff; background:#131418; border-radius:30px; padding:20px 0; visibility:hidden; transform:rotate(-3deg); }
"""

cues, js = [], []
def show(sel, t):
    js.append(f'tl.set("{sel}", {{ visibility:"visible" }}, {t:.3f});')
def hide(sel, t):
    js.append(f'tl.set("{sel}", {{ visibility:"hidden" }}, {t:.3f});')
def gone(sel, t):   # a whole screen: hidden children that were set visible would stay on show
    js.append(f'tl.set("{sel}", {{ display:"none" }}, {t:.3f});')
def fx(sel, frm, to, t, dur, ease="power3.out"):
    js.append(f'tl.fromTo("{sel}", {{ {frm} }}, {{ {to}, duration:{dur}, ease:"{ease}", immediateRender:false }}, {t:.3f});')
def shake(sel, t, x=-30):
    fx(sel, f"x:{x}", "x:0", t, 0.4, "elastic.out(1,0.2)")

PEN = ('<svg viewBox="0 0 76 300" width="76" height="300"><rect x="10" y="60" width="56" height="236" rx="14" fill="#131418"/><rect x="10" y="84" width="56" height="34" fill="#d2142c"/>'
       '<path d="M18 62 L30 24 H46 L58 62 Z" fill="#e8e8ea"/><path d="M30 24 L38 0 L46 24 Z" fill="#d2142c"/></svg>')
body = ['<div class="bg"></div><div class="stripes"></div>',
        f'<div id="play"><div id="t1" class="m" data-layout-allow-occlusion>{E(ep["title"])}</div>',
        '<div id="timer">' + "".join(f'<div class="dig" id="d{i}">{i}</div>' for i in range(4)) + '</div>']
body.append('<div id="team"><div class="h m">my team</div>' + "".join(
    f'<div class="mini g" id="mi{i}" style="left:{(i % 2) * 470}px;top:{70 + (i // 2) * 100}px;background:{tc(p)}">{E(p["name"])}</div>' for i, p in enumerate(mine)) + '</div>')

TOPS = [474, 780, 1086]
GAP = [0.5, 0.34, 0.55, 0.34, 0.34]    # one count of the timer
STAY = [0.75, 0.6, 1.6, 0.7, 0.7]      # the beat after the pick
t, shown = 0.0, None
for k, r in enumerate(R):
    tilt = [(-1.2, 0.8, -0.6), (0.7, -1.0, 0.9), (-0.5, 1.1, -0.9), (-0.9, 0.5, -1.1), (1.0, -0.6, 0.5)][k]
    parts = [f'<div class="round" id="r{k}"><div class="say m" id="say{k}" data-layout-allow-occlusion>{E(r["say"])}</div>']
    for j, p in enumerate(r["options"]):
        parts.append(f'<div class="cd" id="s{k}_{j}" style="top:{TOPS[j]}px;background:{tc(p)};transform:rotate({tilt[j]}deg)">'
                     f'<div class="n g" style="font-size:{size(p["name"], 180, 830)}px" data-layout-allow-occlusion data-layout-allow-overlap>{E(p["name"])}</div>'
                     f'<div class="w" data-layout-allow-occlusion data-layout-allow-overlap>{p["pos"]} · {p["team"]}</div></div>'
                     f'<div class="dim" id="x{k}_{j}" style="top:{TOPS[j] + 9}px"></div>')
    if r["act"] == "take":
        y = TOPS[r["take"]]
        parts.append(f'<svg class="ink" id="mk{k}" style="top:{y - 35}px" viewBox="0 0 1000 340"><path id="pa{k}" pathLength="100" d="M520 22 C 180 8, 22 80, 30 176 C 40 280, 300 322, 540 316 C 800 310, 984 252, 970 158 C 958 66, 760 18, 430 34" '
                     f'fill="none" stroke="#d2142c" stroke-width="20" stroke-linecap="round" stroke-dasharray="100" stroke-dashoffset="100"/></svg>')
        parts.append(f'<div class="stamp m" id="st{k}" style="top:{y + 140}px" data-layout-allow-overlap>{E(r["after"])}</div>')
    parts.append(f'<div class="pen" id="pn{k}">{PEN}</div></div>')
    body.append("".join(parts))

    show(f"#r{k}", t)
    show(f"#say{k}", t)
    for j in range(3):
        show(f"#s{k}_{j}", 0.0 if k == 0 else t)
        if k or j:   # the first card is on the table at frame 0, the others are slammed down one after another
            start = t + (0.16 if k == 0 else 0.07) * j
            fx(f"#s{k}_{j}", f"x:{1100 if k == 0 else 160 + 90 * j}", "x:0", start, 0.2, "power4.out")
            if k == 0 or j == 0:
                cues.append([start + 0.15, "slap", 0.9])
        elif k == 0:
            fx(f"#s{k}_{j}", "scale:1.08", "scale:1", 0.02, 0.2)
    n0 = int(r["clock"])
    counts = list(range(n0, -1, -1)) if r["act"] == "auto" else list(range(n0, 0, -1))
    tt = t
    for i, n in enumerate(counts):
        if shown is not None:
            hide(f"#d{shown}", tt)
        show(f"#d{n}", tt)
        shown = n
        if n:
            cues.append([tt, "tick", 1.0])
            fx("#timer", f"scale:1.16, rotation:{9 if i % 2 else -9}", "scale:1, rotation:0", tt, 0.22, "power2.out")
        if i < len(counts) - 1:
            tt += GAP[k]
    act = tt if r["act"] == "auto" else tt + GAP[k] * 0.5
    if r["act"] == "take":
        g = r["take"]
        y = TOPS[g]
        show(f"#mk{k}", act)
        js.append(f'tl.to("#pa{k}", {{ attr:{{ "stroke-dashoffset":0 }}, duration:0.26, ease:"power1.inOut" }}, {act:.3f});')
        # the marker runs round the card with the line
        show(f"#pn{k}", act)
        pts = [(560, y - 12), (80, y + 110), (540, y + 280), (990, y + 130), (560, y - 16)]
        for a in range(4):
            fx(f"#pn{k}", f"x:{pts[a][0]}, y:{pts[a][1]}, rotation:28", f"x:{pts[a + 1][0]}, y:{pts[a + 1][1]}, rotation:28", act + 0.065 * a, 0.065, "none")
        hide(f"#pn{k}", act + 0.34)
        cues.append([act, "swish", 0.8])
        for j in range(3):
            if j != g:
                js.append(f'tl.to("#x{k}_{j}", {{ opacity:1, duration:0.12 }}, {act + 0.2:.3f});')
        show(f"#st{k}", act + 0.3)
        fx(f"#st{k}", "scale:2.4, rotation:-22", "scale:1, rotation:-7", act + 0.3, 0.16, "power4.in")
        shake("#play", act + 0.46)
        cues.append([act + 0.44, "stamp", 1.0])
        land = act + 0.5
    else:
        cues.append([act, "buzz", 1.0])
        body.append(f'<div id="auto" data-layout-allow-overlap data-layout-allow-occlusion><div class="a m">TIME! autopick</div><div class="n g">{E(r["auto"]["name"])}</div><div class="q m">{E(r["after"])}</div></div>')
        show("#auto", act + 0.1)
        fx("#auto", "scale:2, rotation:-14", "scale:1, rotation:-4", act + 0.1, 0.18, "power4.in")
        shake("#play", act + 0.28, -46)
        cues.append([act + 0.26, "impact", 0.9])
        hide("#auto", act + STAY[k])
        land = act + 0.75
    show(f"#mi{k}", land)
    fx(f"#mi{k}", "scale:1.4, y:-40", "scale:1, y:0", land, 0.18, "power4.in")
    t = act + STAY[k]
    gone(f"#r{k}", t)
body.append("</div>")

# The end: each pick beside the name he passed on, best first so the worst lands last; the totals; the roast.
end = [f'<div id="end"><div id="eh" class="m" data-layout-allow-occlusion>{E(ep["end_head"])}</div><div id="ew">{E(ep["through"])}</div>']
order = sorted(range(len(R)), key=lambda i: -mine[i]["pts"])
for n, i in enumerate(order):
    p, b = mine[i], best[i]
    miss = b["name"] != p["name"]
    games = f' in {p["games"]} games' if p.get("games") else ""
    passed = (f'<div class="pas" style="color:{tc(b)}"><div class="k">you passed on</div><div class="n g" style="font-size:{min(124, size(b["name"] + "  000.0", 124, 860))}px">{E(short(b))} {f1(b["pts"])}</div></div>'
              if miss else '<div class="pas" style="color:#0c6b35"><div class="k">passed on</div><div class="n g" style="font-size:124px">nobody better</div></div>')
    end.append(f'<div class="pk" id="pk{n}"><div class="big" style="background:{tc(p)}"><div class="k" data-layout-allow-occlusion>you took{games}</div>'
               f'<div class="n g" style="font-size:{size(p["name"], 140, 860)}px" data-layout-allow-occlusion>{E(p["name"])}</div><div class="p g" data-layout-allow-occlusion data-layout-allow-overlap>{f1(p["pts"])}</div></div>'
               f'{passed}<div class="react m" id="re{n}" data-layout-allow-overlap>{E(R[i]["react"])}</div></div>')
end.append(f'<div id="tots"><div class="tot m" id="l1">my team</div><div class="tot g" id="v1">{f1(total)}</div>'
           f'<div class="tot m" id="l2">if i\'d picked right</div><div class="tot g" id="v2">{f1(could)}</div>'
           f'<div id="names">' + "<br>".join(f'{E(p["name"])} {f1(p["pts"])}' for p in best) + '</div>'
           f'<div id="roast" class="m">{E(ep["closer"])}</div></div></div>')
body.append("".join(end))

gone("#play", t)
show("#end", t)
at, quiet = t, []
for n, i in enumerate(order):
    last_one = n == len(order) - 1
    p = mine[i]
    show(f"#pk{n}", at)
    fx(f"#pk{n}", "y:46", "y:0", at, 0.16)
    low = p["pts"] < 120
    cues.append([at, "card", 0.9])
    cues.append([at + 0.08, "buzz" if p["pts"] < 40 else "low" if low else "ding", 0.9])
    hit = at + (0.42 if last_one else 0.34)
    show(f"#re{n}", hit)
    fx(f"#re{n}", "scale:1.9, rotation:-16", "scale:1, rotation:-5", hit, 0.16, "power4.in")
    if low:
        shake(f"#pk{n}", hit + 0.16)
        cues.append([hit + 0.14, "slap", 0.9])
    at += 1.55 if last_one else 1.05
    gone(f"#pk{n}", at)
show("#l1", at); show("#v1", at); show("#l2", at); show("#names", at)
cues.append([at, "impact", 0.9])
show("#v2", at + 0.4); fx("#v2", "scale:1.7", "scale:1", at + 0.4, 0.16, "power4.in")
cues.append([at + 0.4, "stamp", 1.0])
end_at = at + 1.5
show("#roast", end_at)
fx("#roast", "scale:1.8, rotation:-14", "scale:1, rotation:-3", end_at, 0.18, "power4.in")
shake("#tots", end_at + 0.18)
cues.append([end_at + 0.16, "impact", 0.9])
TOTAL = end_at + 1.7

write(out, "draft_clock", css, "\n".join(body), "\n".join(js), TOTAL, {"events": cues, "quiet": quiet})
