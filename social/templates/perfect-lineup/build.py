"""Perfect Lineup, on a diner table: the bill for a lineup of starters that busted, line by line, and a hidden man under it.
Then he is turned over: he beat all of them alone. It ends there (the best lineup after that was a second video)."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import load, need
from bold import E, X, W, YELLOW, INK, FREE, MAIN, READ, SOURCE, last, typed, shirt, app_strip, fonts, write

OUT, S = load(__file__)
worst, beat = S["worst"], S["beater"]
N, K, week = len(worst["slots"]), len(beat["players"]), S.get("week")
need(6 <= N <= 10, "the lineup needs 6-10 slots")
need(1 <= K <= 3, "beater: 1 to 3 players")
HOW = {1: "one guy", 2: "two guys", 3: "three guys"}[K]
RED, GREEN = "#c8232c", "#12883f"
# Each name lands with its points and is read before the next one comes.
T_W, STEP = 1.4, 0.85 if N <= 7 else 0.72
T_WT = T_W + N * STEP + 0.1
T_CLUE = T_WT + 1.3
T_B = T_CLUE + 1.9
STATS = p0.get("stats") if K == 1 and (p0 := beat["players"][0]) else None   # what he did, two short lines
T_ASK = T_B + (3.9 if STATS else 3.0)
TOTAL = T_ASK + 1.8
TOP, RH = 440, min(84, 620 // N)
mono = lambda text, room, top: min(top, int(room / (max(len(text), 1) * 0.6)))


def name(p):
    """First initial and last name: big enough to read, and still clear who it is."""
    return f"{p['name'][0]}. {last(p['name'])}" if len(last(p["name"])) < 11 else last(p["name"])


head = f"{S['season']} week {week}, points" if S.get("season") and week else f"week {week}, fantasy points" if week else "fantasy points"
lines = "".join(f'<div class="li" style="height:{RH}px"><span style="font-size:{mono(name(p), 600, min(74, RH - 8))}px">{E(name(p))}</span><u id="wv{i}" style="opacity:0">{p["pts"]:.1f}</u></div>' for i, p in enumerate(worst["slots"]))
TOT = TOP + 24 + 58 + 12 + N * RH + 12   # where the total stands on the bill
bill = (f'<div class="bill" id="w"><div class="sm">{head}</div><div class="cut"></div>{lines}<div class="cut"></div>'
        f'<div class="to"><span>TOTAL</span><u id="wt">0.0</u></div></div>')
p = beat["players"][0]
clue = p["pos"] if K == 1 else f"{'both' if K == 2 else 'all'} {p['pos']}s" if len({q["pos"] for q in beat["players"]}) == 1 else HOW
if K == 1:
    solo = f'<div class="sh">{shirt(p["team"], p["name"], p.get("number") or "", 300)}</div><div class="one" style="font-size:{mono(p["name"], 730, 84)}px">{E(p["name"])}</div><div class="big">{p["pts"]:.1f}</div>'
else:
    solo = "".join(f'<div class="li" style="height:118px"><span style="font-size:{mono(name(q), 590, 74)}px">{E(name(q))}</span><u>{q["pts"]:.1f}</u></div>' for q in beat["players"]) + f'<div class="cut"></div><div class="big">{beat["total"]:.1f}</div>'
body = ('<div id="cloth"></div>' +
        f'<div id="w1" {FREE}>{bill}<svg id="pen" viewBox="0 0 400 200"><path d="M40 104 C40 30 160 12 250 22 C350 32 384 80 368 120 C350 176 190 190 100 172 C30 158 14 110 60 70" fill="none" stroke="{RED}" stroke-width="10" stroke-linecap="round" pathLength="100" stroke-dasharray="100 100"/></svg></div>' +
        f'<div id="who" class="clip" data-start="0" data-duration="{T_B:.3f}" {FREE}><div class="mys">{shirt("FA", "?", "?", 170)}</div><span id="wh0">{HOW}</span><span id="wh1" style="font-size:{mono(clue, 560, 140)}px">{E(clue)}</span></div>' +
        f'<div id="b1" class="clip" data-start="{T_B:.3f}" data-duration="{TOTAL - T_B:.3f}" {FREE}><div class="bill solo" id="b">{solo}</div>' + ("" if STATS else f'<div id="stamp">BEAT ALL {N}</div>') + "</div>" +
        ("".join(typed(f"st{i}", s, TOT + 116 + 48 + i * 126, 88, clip=(T_B + 1.5 + i * 0.9, TOTAL - 1.5 - T_B - 1.5 - i * 0.9)) for i, s in enumerate(STATS)) if STATS else "") +
        typed("l1", [f"{HOW} outscored", f"all {N} COMBINED"], 150, MAIN, clip=(0, T_CLUE)) +
        typed("l2", ["who was it?" if K == 1 else "guess who."], 200, 120, "y", clip=(T_CLUE, T_B - T_CLUE)) +
        typed("l3", [f"{beat['total'] if K > 1 else p['pts']:.1f} to {worst['total']:.1f}"], 180, 130, "y", clip=(T_B + 0.9, T_ASK - T_B - 0.9)) +
        typed("l5", ["what did your", "lineup score?"], 150, MAIN, "y", clip=(T_ASK, TOTAL - T_ASK)))
css = fonts(OUT, ("jetbrains-mono-latin-600.woff2", "JetBrains Mono", 600)) + f"""
#cloth {{ position:absolute; inset:0; background-color:#f6e7d6; background-image:linear-gradient(90deg, rgba(206,32,41,.78) 50%, transparent 50%), linear-gradient(rgba(206,32,41,.78) 50%, transparent 50%); background-size:180px 180px; }}
#w1, #b1 {{ position:absolute; inset:0; filter:drop-shadow(0 20px 18px rgba(70,0,0,.55)); }}
.bill {{ position:absolute; left:80px; top:{TOP}px; width:840px; background:#fffdf6; color:#1a1a1a; font-family:"JetBrains Mono"; font-weight:600; padding:24px 34px 34px; box-sizing:border-box; transform-origin:50% 40%;
  clip-path:polygon(0 0, 100% 0, 100% calc(100% - 16px), {", ".join(f"{100 - i * 2.5:g}% calc(100% - {0 if i % 2 else 16}px)" for i in range(1, 40))}, 0 calc(100% - 16px)); }}
.sm {{ font-size:{SOURCE}px; line-height:58px; color:#57524a; white-space:nowrap; }}
.cut {{ border-top:6px dashed #1a1a1a; margin:3px 0; }}
.li {{ display:flex; align-items:center; white-space:nowrap; }} .li span {{ flex:1; letter-spacing:-.03em; }}
.li u {{ text-decoration:none; font-size:74px; letter-spacing:-.04em; }}
.to {{ display:flex; justify-content:space-between; align-items:center; font-size:74px; height:116px; white-space:nowrap; }} .to u {{ text-decoration:none; font-size:112px; letter-spacing:-.04em; }}
#pen {{ position:absolute; left:520px; top:{TOT - 26}px; width:410px; height:176px; overflow:visible; }}
#who {{ position:absolute; left:80px; top:{TOT + 116 + 34 + 24}px; width:840px; height:196px; background:#15171c; border-radius:24px; color:#fff; box-shadow:0 20px 30px rgba(70,0,0,.5); font-family:"JetBrains Mono"; font-weight:600; }}
#who span {{ position:absolute; left:232px; right:20px; top:0; line-height:196px; font-size:92px; letter-spacing:-.03em; white-space:nowrap; }} #wh1 {{ color:{YELLOW}; opacity:0; }} .mys {{ position:absolute; left:30px; top:8px; }}
.solo {{ top:{TOP - 20}px; height:{TOT - TOP + 2}px; padding-top:12px; overflow:hidden; text-align:center; }}
.sh svg {{ display:block; margin:0 auto; }} .one {{ white-space:nowrap; letter-spacing:-.04em; line-height:1.15; }} .big {{ font-size:{230 if TOT - TOP > 640 else 190}px; line-height:1; color:{GREEN}; letter-spacing:-.05em; }}
#stamp {{ position:absolute; left:150px; top:{TOT + 116 + 44}px; padding:8px 34px; border:12px solid {RED}; border-radius:16px; color:{RED}; font-family:"League Gothic", sans-serif; font-size:180px; line-height:1; white-space:nowrap; background:rgba(255,253,246,.9); }}
"""
js, ev, run = 'tl.set("#w", { rotation: -0.8 }, 0);\n', [], 0
for i, q in enumerate(worst["slots"]):
    t = T_W + i * STEP
    run += q["pts"]
    js += f'tl.set("#wv{i}", {{ opacity: 1, color: "{RED}" }}, {t:.3f});\ntl.fromTo("#wv{i}", {{ scale: 1.5, transformOrigin: "100% 50%" }}, {{ scale: 1, duration: 0.18, ease: "power4.in", immediateRender: false }}, {t:.3f});\ntl.set("#wt", {{ textContent: "\\u200b{run:.1f}" }}, {t + 0.16:.3f});\n'
    ev.append([t + 0.16, "stamp" if q["pts"] < 5 else "pop", 0.8])
js += f'tl.set("#wt", {{ textContent: "\\u200b{worst["total"]:.1f}", color: "{RED}" }}, {T_WT:.3f});\ntl.set("#pen path", {{ opacity: 0 }}, 0);\ntl.set("#pen path", {{ opacity: 1 }}, {T_WT + 0.11:.3f});\ntl.fromTo("#pen path", {{ strokeDashoffset: 100 }}, {{ strokeDashoffset: 0, duration: 0.5, ease: "power1.inOut" }}, {T_WT + 0.12:.3f});\n'
js += f'tl.set("#wh0", {{ opacity: 0 }}, {T_CLUE:.3f});\ntl.set("#wh1", {{ opacity: 1 }}, {T_CLUE:.3f});\ntl.fromTo("#who", {{ scale: 1 }}, {{ scale: 1.05, duration: 0.14, yoyo: true, repeat: 1, immediateRender: false }}, {T_CLUE:.3f});\n'
js += f'tl.fromTo("#b", {{ scale: 1.6, rotation: 8, opacity: 0 }}, {{ scale: 1, rotation: 1.4, opacity: 1, duration: 0.26, ease: "power3.in" }}, {T_B:.3f});\n'
if not STATS:
    js += f'tl.fromTo("#stamp", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.02 }}, {T_B + 1.2:.3f});\ntl.fromTo("#stamp", {{ scale: 2, rotation: -5 }}, {{ scale: 1, rotation: -5, duration: 0.17, ease: "power4.in", immediateRender: false }}, {T_B + 1.2:.3f});\ntl.set("#stamp", {{ opacity: 0 }}, {TOTAL - 1.5:.3f});\n'   # the strip stands there next
ev += [[T_WT + 0.12, "swish"], [T_CLUE, "pop"], [T_B + 0.22, "impact"], [T_B + 1.5, "stamp"], [T_B + (2.4 if STATS else 1.5), "stamp"], [T_B + (2.4 if STATS else 1.5), "crowd:1.6"], [T_ASK, "pop"]]
html, css2, js2, ev2 = app_strip(OUT, "perfect-lineup", TOTAL, 1310)
write(OUT, "pl", css + css2, body + html, js + js2, TOTAL, sorted(ev + ev2, key=lambda e: e[0]), [(T_CLUE, T_B + 0.2)])
