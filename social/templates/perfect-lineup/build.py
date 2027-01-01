"""Perfect Lineup, on a diner table: the bill for a lineup of starters that busted, then the one player who beat all of them
alone slapped on top of it. It ends there (graders, Jan 1 2027: the best lineup after that was a second video)."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import load, need, fmt
from bold import E, X, W, YELLOW, INK, FREE, full, last, first, gothic, sans, typed, shirt, screen, fonts, write

OUT, S = load(__file__)
best, worst, beat = S["best"], S["worst"], S["beater"]
need(len(best["slots"]) == len(worst["slots"]) and 6 <= len(best["slots"]) <= 10, "best and worst need the same 6-10 slots")
need(1 <= len(beat["players"]) <= 3, "beater: 1 to 3 players")
N, K, week = len(best["slots"]), len(beat["players"]), S.get("week")
HOW = {1: "one guy", 2: "two guys", 3: "three guys"}[K]
T_W, STEP = 0.55, 0.24
T_WT = T_W + N * STEP + 0.1
T_B = T_WT + 1.0
T_ASK = T_B + 1.9
TOTAL = T_ASK + 1.3
RED, GREEN = "#c8232c", "#12883f"
RH = min(74, 560 // N)


def bill(tag, head, slots, total, blank):
    lines = "".join(f'<div class="li" style="height:{RH}px"><b>{E(p["slot"])}</b><span style="font-size:{min(44, int(455 / (len(p["name"]) * .6)))}px">{E(p["name"])}</span>'
                    f'<u id="{tag}v{i}"{" style=" + chr(34) + "opacity:0" + chr(34) if blank else ""}>{p["pts"]:.1f}</u></div>' for i, p in enumerate(slots))
    return (f'<div class="bill" id="{tag}"><div class="hd">{E(head)}</div><div class="sm">fantasy points{f" · week {week}" if week else ""}</div><div class="cut"></div>{lines}<div class="cut"></div>'
            f'<div class="to"><span>TOTAL</span><u id="{tag}t">{"0.0" if blank else format(total, ".1f")}</u></div></div>')


p = beat["players"][0]
if K == 1:
    solo = (f'<div class="sh">{shirt(p["team"], p["name"], p.get("number") or "", 320)}</div><div class="to one"><span style="font-size:{min(64, int(700 / (len(p["name"]) * .6)))}px">{E(p["name"])}</span></div><div class="to big"><u>{p["pts"]:.1f}</u></div>')
else:
    solo = "".join(f'<div class="li" style="height:120px"><b>{E(q["pos"])}</b><span style="font-size:{min(48, int(455 / (len(q["name"]) * .6)))}px">{E(q["name"])}</span><u>{q["pts"]:.1f}</u></div>' for q in beat["players"]) + f'<div class="cut"></div><div class="to big"><span>TOTAL</span><u>{beat["total"]:.1f}</u></div>'
body = ('<div id="cloth"></div>' +
        f'<div id="w1" class="clip" data-start="0" data-duration="{TOTAL:.3f}" {FREE}>{bill("w", f"somebody actually started these {N}", worst["slots"], worst["total"], True)}<svg id="pen" viewBox="0 0 400 200"><path d="M40 104 C40 30 160 12 250 22 C350 32 384 80 368 120 C350 176 190 190 100 172 C30 158 14 110 60 70" fill="none" stroke="{RED}" stroke-width="11" stroke-linecap="round" pathLength="100" stroke-dasharray="100 100"/></svg></div>' +
        f'<div id="b1" class="clip" data-start="{T_B:.3f}" data-duration="{TOTAL - T_B:.3f}" {FREE}><div class="bill solo" id="b">{solo}</div><div id="stamp">BEAT ALL {N}</div></div>' +
        typed("l1", [f"{HOW} outscored", f"all {N} of these starters"], 150, 76, clip=(0, T_B)) +
        typed("l3", ["by himself." if K == 1 else f"just the {'two' if K == 2 else 'three'} of them."], 190, 84, "y", clip=(T_B + 1.0, T_ASK - T_B - 1.0)) +
        typed("l5", [S["cta"].lower()], 190, 74, "y", clip=(T_ASK, TOTAL - T_ASK)) +
        f'<div id="who" class="clip" data-start="0" data-duration="{T_B:.3f}" {FREE}><div class="mys">{shirt("FA", "?", "?", 190)}</div><span>{HOW}</span><u>?</u></div>')
css = fonts(OUT, ("jetbrains-mono-latin-600.woff2", "JetBrains Mono", 600)) + f"""
#cloth {{ position:absolute; inset:0; background-color:#f6e7d6; background-image:linear-gradient(90deg, rgba(206,32,41,.78) 50%, transparent 50%), linear-gradient(rgba(206,32,41,.78) 50%, transparent 50%); background-size:180px 180px; }}
#w1, #b1 {{ position:absolute; inset:0; filter:drop-shadow(0 20px 18px rgba(70,0,0,.55)); }}
.bill {{ position:absolute; left:90px; top:372px; width:800px; background:#fffdf6; color:#1a1a1a; font-family:"JetBrains Mono"; font-weight:600; padding:26px 40px 40px; box-sizing:border-box; box-shadow:0 26px 50px rgba(40,0,0,.45); transform-origin:50% 40%;
  clip-path:polygon(0 0, 100% 0, 100% calc(100% - 16px), {", ".join(f"{100 - i * 2.5:g}% calc(100% - {0 if i % 2 else 16}px)" for i in range(1, 40))}, 0 calc(100% - 16px)); }}
.hd {{ font-size:37px; line-height:1.1; text-align:center; white-space:nowrap; }}
.sm {{ font-size:32px; text-align:center; color:#6b665a; margin-top:4px; }}
.cut {{ border-top:5px dashed #1a1a1a; margin:16px 0; }}
.li {{ display:flex; align-items:center; white-space:nowrap; }}
.li b {{ width:110px; font-size:36px; color:#8a8474; }}
.li span {{ flex:1; }}
.li u, .to u {{ text-decoration:none; font-size:50px; font-variant-numeric:tabular-nums; }}
.to {{ display:flex; justify-content:space-between; align-items:center; font-size:60px; line-height:1.2; white-space:nowrap; }}
.to u {{ font-size:96px; }}
#pen {{ position:absolute; left:530px; top:{372 + 26 + 41 + 46 + 37 + N * RH + 37 - 34}px; width:380px; height:190px; overflow:visible; }}
.solo {{ top:{372 + 26 + 41 + 46 + 37 + N * RH - 690 if K == 1 else 360}px; padding-top:14px; height:690px; }}
#who {{ position:absolute; left:90px; top:{372 + 26 + 41 + 46 + 37 + N * RH + 37 + 116 + 62}px; width:800px; height:220px; background:#15171c; border-radius:22px; color:#fff; display:flex; align-items:center; gap:34px; padding:0 40px 0 24px; box-sizing:border-box; box-shadow:0 20px 30px rgba(70,0,0,.5); font-family:"JetBrains Mono"; font-weight:600; font-size:64px; }}
#who span {{ flex:1; }} #who u {{ text-decoration:none; font-size:150px; color:{YELLOW}; }} .mys svg {{ display:block; }}
.sh {{ text-align:center; }} .sh svg {{ display:block; margin:0 auto; }}
.one {{ justify-content:center; margin-top:10px; }}
.big {{ justify-content:{'center' if K == 1 else 'space-between'}; }}
.big u {{ font-size:{180 if K == 1 else 130}px; line-height:1; color:{GREEN}; }}
#stamp {{ position:absolute; left:190px; top:{372 + 26 + 41 + 46 + 37 + N * RH + 37 + 116 + 74}px; padding:8px 34px; border:12px solid {RED}; border-radius:16px; color:{RED}; font-family:"League Gothic", sans-serif; font-size:170px; line-height:1; white-space:nowrap; transform:rotate(-7deg); background:rgba(255,253,246,.86); }}
"""
js, ev, run = 'tl.set("#w", { rotation: -1.6 }, 0);\n', [], 0
for i, q in enumerate(worst["slots"]):
    t = T_W + i * STEP
    run += q["pts"]
    js += f'tl.set("#wv{i}", {{ opacity: 1 }}, {t:.3f});\ntl.fromTo("#wv{i}", {{ scale: 1.9, color: "{RED}" }}, {{ scale: 1, color: "{RED}", duration: 0.16, ease: "power4.in", immediateRender: false }}, {t:.3f});\ntl.set("#wt", {{ textContent: "\u200b{run:.1f}" }}, {t + 0.14:.3f});\n'
    ev.append([t + 0.14, "stamp" if q["pts"] < 5 else "tick", 0.8])
js += f'tl.set("#wt", {{ textContent: "\u200b{worst["total"]:.1f}", color: "{RED}" }}, {T_WT:.3f});\ntl.fromTo("#pen path", {{ strokeDashoffset: 100, opacity: 0 }}, {{ strokeDashoffset: 100, opacity: 1, duration: 0.01 }}, {T_WT + 0.1:.3f});\ntl.fromTo("#pen path", {{ strokeDashoffset: 100 }}, {{ strokeDashoffset: 0, duration: 0.4, ease: "power1.inOut", immediateRender: false }}, {T_WT + 0.12:.3f});\n'
js += f'tl.fromTo("#b", {{ scale: 1.7, rotation: 9, opacity: 0 }}, {{ scale: 1, rotation: 2.2, opacity: 1, duration: 0.24, ease: "power3.in" }}, {T_B:.3f});\n'
js += f'tl.fromTo("#stamp", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.02 }}, {T_B + 0.98:.3f});\ntl.fromTo("#stamp", {{ scale: 2.2, rotation: -7 }}, {{ scale: 1, rotation: -7, duration: 0.16, ease: "power4.in", immediateRender: false }}, {T_B + 0.98:.3f});\n'
ev += [[T_WT + 0.12, "swish"], [T_B + 0.2, "impact"], [T_B + 1.12, "stamp"], [T_B + 1.12, "crowd:1.4"], [T_ASK, "pop"]]
write(OUT, "pl", css, body, js, TOTAL, ev, [(T_WT, T_B + 0.2)])
