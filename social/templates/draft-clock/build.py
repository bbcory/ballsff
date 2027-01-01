#!/usr/bin/env python3
"""Draft against the clock: a draft whiteboard, name stickers, a kitchen timer. Five picks at three seconds, one autopick, then
what the picks really scored. build.py <out_dir> [episode.json]"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, load, need, write

out, ep = load(__file__)
R = ep["rounds"]
need(len(R) == 5, "five rounds")
for r in R:
    need(len(r["options"]) == 3, "three names a round")
    need(r["act"] == "auto" and r.get("auto") or r["act"] == "take" and 0 <= r["take"] < 3, "a round is a take or an autopick")

mine = [r["auto"] if r["act"] == "auto" else r["options"][r["take"]] for r in R]
# What was there to be had each round: the best of the three names (or the one he got, if that was better).
best = [max(r["options"] + [m], key=lambda p: p["pts"]) for r, m in zip(R, mine)]
total, could = round(sum(p["pts"] for p in mine), 1), round(sum(p["pts"] for p in best), 1)

COL = {"RB": "#5be08a", "WR": "#62c3ff", "QB": "#ff7d95", "TE": "#ffb347"}
f1 = lambda n: f"{n:,.1f}"
size = lambda name, big, fit: min(big, int(fit / max(1, len(name)) / 0.46))

css = """
@font-face { font-family:"Marker"; src:url("https://cdn.jsdelivr.net/fontsource/fonts/permanent-marker@latest/latin-400-normal.woff2") format("woff2"); }
#root { background:#f7f4ea; color:#15161a; }
#glow, #grain, #flash { display:none; }
.board { position:absolute; inset:0; background:
  linear-gradient(#0000 0 118px, rgba(38,90,160,.13) 118px 121px) 0 0/100% 121px, linear-gradient(90deg, #0000 0 178px, rgba(38,90,160,.09) 178px 181px) 0 0/181px 100%, #f7f4ea; }
.rail { position:absolute; left:0; width:1080px; height:96px; background:linear-gradient(#c9a06a,#a9794a); box-shadow:0 8px 24px rgba(0,0,0,.25); }
.m { font-family:"Marker", cursive; }
#t1 { position:absolute; left:106px; top:246px; font-size:82px; line-height:1.05; white-space:nowrap; transform:rotate(-2deg); }
#t2 { position:absolute; left:112px; top:356px; font-size:50px; color:#c3272f; transform:rotate(-2deg); white-space:nowrap; }
.say { position:absolute; left:110px; top:456px; width:520px; font-size:56px; line-height:1.08; visibility:hidden; }
#timer { position:absolute; left:660px; top:420px; width:206px; height:206px; border-radius:50%; background:#e2333c; border:12px solid #8f1219; box-shadow:0 14px 0 rgba(0,0,0,.18); }
#timer::before { content:""; position:absolute; left:73px; top:-42px; width:36px; height:34px; border-radius:10px 10px 0 0; background:#8f1219; }
.dig { position:absolute; left:0; top:12px; width:182px; text-align:center; font-family:"League Gothic", sans-serif; font-size:170px; line-height:1; color:#fff; visibility:hidden; }
.round { position:absolute; left:0; top:0; visibility:hidden; }
.st { position:absolute; left:100px; width:780px; height:180px; border-radius:14px; border:5px solid #15161a; box-shadow:9px 11px 0 rgba(0,0,0,.2); }
.st .n { position:absolute; left:28px; top:8px; font-family:"League Gothic", sans-serif; line-height:1; white-space:nowrap; text-transform:uppercase; }
.st .w { position:absolute; left:30px; bottom:8px; font-size:34px; font-weight:800; letter-spacing:.06em; white-space:nowrap; }
.mark { position:absolute; left:80px; width:820px; height:222px; border:11px solid #c3272f; border-radius:50%; opacity:0; }
.strike { position:absolute; left:120px; width:740px; height:12px; border-radius:8px; background:#15161a; transform:scaleX(0); transform-origin:left center; }
.after { position:absolute; left:110px; top:1262px; font-size:64px; color:#c3272f; white-space:nowrap; transform:rotate(-3deg); visibility:hidden; }
#auto { position:absolute; left:110px; top:900px; width:760px; height:180px; visibility:hidden; background:#15161a; color:#fff; border-radius:16px; transform:rotate(-4deg); box-shadow:10px 14px 0 rgba(0,0,0,.25); }
#auto .a { position:absolute; left:30px; top:12px; font-size:30px; color:#ff5a63; }
#auto .n { position:absolute; left:30px; top:52px; font-family:"League Gothic", sans-serif; font-size:116px; line-height:1; text-transform:uppercase; white-space:nowrap; }
#team { position:absolute; left:110px; top:1356px; }
#team .h { font-size:34px; white-space:nowrap; }
.mini { position:absolute; width:336px; height:76px; border:4px solid #15161a; border-radius:10px; font-family:"League Gothic", sans-serif; font-size:52px; line-height:68px; padding-left:16px; white-space:nowrap; overflow:hidden; text-transform:uppercase; visibility:hidden; }
#end { position:absolute; left:0; top:0; visibility:hidden; }
#eh { position:absolute; left:110px; top:266px; white-space:nowrap; font-size:42px; line-height:1.05; transform:rotate(-2deg); }
#ew { position:absolute; white-space:nowrap; left:114px; top:350px; font-size:30px; font-weight:800; color:#555a66; }
.row { position:absolute; left:100px; width:780px; height:148px; border:4px solid #15161a; border-radius:12px; box-shadow:7px 8px 0 rgba(0,0,0,.18); }
.row .n { position:absolute; left:24px; top:8px; font-family:"League Gothic", sans-serif; font-size:76px; line-height:1; text-transform:uppercase; white-space:nowrap; }
.row .p { position:absolute; right:24px; top:12px; font-family:"League Gothic", sans-serif; font-size:118px; line-height:1; visibility:hidden; }
.alt { position:absolute; left:126px; font-size:38px; font-weight:800; white-space:nowrap; visibility:hidden; color:#15161a; }
.bust { position:absolute; left:560px; width:150px; text-align:center; border:7px solid #b3121d; border-radius:12px; color:#b3121d; background:#fff; font-size:40px; line-height:64px; visibility:hidden; }
#sum { position:absolute; left:110px; top:1160px; font-family:"League Gothic", sans-serif; font-size:170px; line-height:1; visibility:hidden; white-space:nowrap; }
#sumw { position:absolute; left:470px; top:1195px; font-size:48px; line-height:1.1; width:320px; visibility:hidden; }
#could { position:absolute; left:110px; top:1338px; font-size:56px; white-space:nowrap; visibility:hidden; }
#closer { position:absolute; left:110px; top:1412px; font-size:54px; color:#c3272f; white-space:nowrap; visibility:hidden; transform:rotate(-2deg); }
"""

cues, js = [], []
def show(sel, t, extra=""):
    js.append(f'tl.set("{sel}", {{ visibility:"visible"{extra} }}, {t:.3f});')
def hide(sel, t):
    js.append(f'tl.set("{sel}", {{ visibility:"hidden" }}, {t:.3f});')
def gone(sel, t):   # a whole screen: hidden children that were set visible would stay on show
    js.append(f'tl.set("{sel}", {{ display:"none" }}, {t:.3f});')
def slap(sel, t, rot, sound=True):
    show(sel, t)
    js.append(f'tl.fromTo("{sel}", {{ scale:1.18, rotation:{rot * 3:.1f} }}, {{ scale:1, rotation:{rot}, duration:0.16, ease:"power4.in", immediateRender:false }}, {t:.3f});')
    if sound:
        cues.append([t + 0.14, "slap", 0.8])

body = ['<div class="board"></div><div class="rail" style="top:0"></div><div class="rail" style="bottom:0"></div>',
        '<div id="play"><div id="t1" class="m" data-layout-allow-occlusion>' + E(ep["title"]) + '</div><div id="t2" class="m">' + E(ep["sub"]) + '</div>',
        '<div id="timer">' + "".join(f'<div class="dig" id="d{i}">{i}</div>' for i in range(4)) + '</div>']
body.append('<div id="team"><div class="h m">my team</div>' + "".join(
    f'<div class="mini" id="mi{i}" style="left:{(i % 2) * 356}px;top:{50 + (i // 2) * 88}px;background:{COL[p["pos"]]}">{E(p["name"])}</div>' for i, p in enumerate(mine)) + '</div>')

TOPS = [648, 850, 1052]
# How long each round takes: the first pick is quick, the third runs the clock out, the fourth is a snap.
GAP = [0.62, 0.55, 0.78, 0.42, 0.62]
STAY = [0.85, 0.75, 1.7, 0.6, 0.9]
t = 0.0
shown = None
for k, r in enumerate(R):
    tilt = [(-1.4, 0.9, -0.6), (0.8, -1.2, 1.1), (-0.5, 1.3, -1.1), (1.2, -0.7, 0.6), (-1.0, 0.5, -1.3)][k]
    parts = [f'<div class="round" id="r{k}"><div class="say m" id="say{k}">{E(r["say"])}</div>']
    for j, p in enumerate(r["options"]):
        parts.append(f'<div class="st" id="s{k}_{j}" style="top:{TOPS[j]}px;background:{COL[p["pos"]]};transform:rotate({tilt[j]}deg)">'
                     f'<div class="n" style="font-size:{size(p["name"], 112, 730)}px">{E(p["name"])}</div><div class="w">{p["pos"]} · {p["team"]}</div></div>'
                     f'<div class="strike" id="x{k}_{j}" style="top:{TOPS[j] + 88}px"></div>')
    if r["act"] == "take":
        parts.append(f'<div class="mark" data-layout-allow-overlap id="mk{k}" style="top:{TOPS[r["take"]] - 21}px"></div>')
    parts.append(f'<div class="after m" id="af{k}">{E(r["after"])}</div></div>')
    body.append("".join(parts))

    show(f"#r{k}", t)
    show(f"#say{k}", t)
    for j in range(3):
        if k == 0:
            show(f"#s{k}_{j}", 0.0)   # frame 0 is the whole board
        else:
            slap(f"#s{k}_{j}", t + 0.09 * j, tilt[j], j != 1)
    # The timer: one digit a count; the count is faster than a second so nobody waits.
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
            js.append(f'tl.fromTo("#timer", {{ scale:1.09, rotation:{7 if i % 2 else -7} }}, {{ scale:1, rotation:0, duration:0.22, ease:"power2.out", immediateRender:false }}, {tt:.3f});')
        if i < len(counts) - 1:
            tt += GAP[k]
    act = tt if r["act"] == "auto" else tt + GAP[k] * 0.6
    if r["act"] == "take":
        g = r["take"]
        js.append(f'tl.fromTo("#mk{k}", {{ opacity:0, scale:1.25, rotation:-8 }}, {{ opacity:1, scale:1, rotation:-2, duration:0.2, ease:"power3.in", immediateRender:false }}, {act:.3f});')
        cues.append([act + 0.18, "stamp", 1.0])
        for j in range(3):
            if j != g:
                js.append(f'tl.to("#x{k}_{j}", {{ scaleX:1, duration:0.14 }}, {act + 0.24 + 0.08 * (j > g):.3f});')
        cues.append([act + 0.26, "swish", 0.7])
    else:
        # The clock hits zero: the board picks for him.
        cues.append([act, "buzz", 1.0])
        body.append(f'<div id="auto" data-layout-allow-overlap data-layout-allow-occlusion><div class="a m">TIME. autopick:</div><div class="n">{E(r["auto"]["name"])} <span style="color:{COL[r["auto"]["pos"]]}">{r["auto"]["pos"]}</span></div></div>')
        slap("#auto", act + 0.3, -4)
        js.append(f'tl.fromTo("#play", {{ x:-22 }}, {{ x:0, duration:0.4, ease:"elastic.out(1,0.25)", immediateRender:false }}, {act:.3f});')
        for j in range(3):
            js.append(f'tl.to("#x{k}_{j}", {{ scaleX:1, duration:0.12 }}, {act + 0.55 + 0.07 * j:.3f});')
        hide("#auto", act + STAY[k])
    slap(f"#af{k}", act + 0.38 if r["act"] == "take" else act + 0.75, -3, False)
    slap(f"#mi{k}", act + 0.55 if r["act"] == "take" else act + 0.9, [-2, 1.5, -1, 2, -1.5][k], False)
    t = act + STAY[k]
    gone(f"#r{k}", t)

body.append("</div>")

# The end: what those five really scored, one at a time, then the sum, then what was there.
end = [f'<div id="end"><div id="eh" class="m" data-layout-allow-occlusion>{E(ep["end_head"])}</div><div id="ew">{E(ep["through"])}</div>']
Y = [388 + i * 156 for i in range(5)]
for i, (p, b) in enumerate(zip(mine, best)):
    y, miss = Y[i], b["name"] != p["name"]
    end.append(f'<div class="row" id="rw{i}" style="top:{y}px;background:{COL[p["pos"]]}"><div class="n" style="font-size:{size(p["name"], 76, 470)}px">{E(p["name"])}</div><div class="p" id="pt{i}">{f1(p["pts"])}</div></div>')
    end.append(f'<div class="alt" id="al{i}" style="top:{y + 92}px" data-layout-allow-overlap data-layout-allow-occlusion>' + (f'{E(ep["end_miss"])} {E(b["name"])} {f1(b["pts"])}' if miss else "right pick") + '</div>')
    if p["pts"] < 120:
        end.append(f'<div class="bust m" id="bu{i}" style="top:{y + 18}px" data-layout-allow-overlap data-layout-allow-occlusion>bust</div>')
end.append(f'<div id="sum">{f1(total)}</div><div id="sumw" class="m">points. ouch</div>'
           f'<div id="could" class="m">could have had {f1(could)}</div><div id="closer" class="m">{E(ep["closer"])}</div></div>')
body.append("".join(end))

t_end = t   # on the cut, never a bare board between
gone("#play", t_end)
show("#end", t_end)
for i in range(5):
    show(f"#rw{i}", t_end)
# Score and what was there, together, one card at a time: the bad ones shake and get stamped, the second one hangs.
at = t_end + 0.35
quiet = [[t_end, t_end + 3.6]]
for i, wait in enumerate([0.65, 0.95, 0.6, 0.5, 0.65]):
    slap(f"#pt{i}", at, 0, False)
    show(f"#al{i}", at)
    low = mine[i]["pts"] < 120
    cues.append([at, "buzz" if mine[i]["pts"] < 40 else "low" if low else "ding", 0.9])
    if low:
        slap(f"#bu{i}", at + 0.22, [-9, 7, -6, 8, -7][i])
        js.append(f'tl.fromTo("#rw{i}", {{ x:-26 }}, {{ x:0, duration:0.45, ease:"elastic.out(1,0.2)", immediateRender:false }}, {at:.3f});')
    at += wait
at += 0.1
cues.append([at - 0.7, "riser:0.7", 0.6])
slap("#sum", at, -2, False)
cues.append([at, "impact", 0.9])
show("#sumw", at + 0.35)
show("#could", at + 0.8)
cues.append([at + 0.8, "stamp", 1.0])
show("#closer", at + 1.35)
cues.append([at + 1.35, "popup", 0.9])
TOTAL = at + 3.0

write(out, "draft_clock", css, "\n".join(body), "\n".join(js), TOTAL, {"events": cues, "quiet": quiet})
