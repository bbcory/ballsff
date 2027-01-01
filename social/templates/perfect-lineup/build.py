"""Perfect Lineup: a whole lineup of starters that busted, the one player who outscored all of them alone, then the best
lineup anybody could have had."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import load, need, fmt
from bold import E, X, W, YELLOW, GREEN, RED, INK, FREE, full, trim, last, first, gothic, sans, typed, paint, turf, screen, write

OUT, S = load(__file__)
best, worst, beat = S["best"], S["worst"], S["beater"]
need(len(best["slots"]) == len(worst["slots"]) and 6 <= len(best["slots"]) <= 10, "best and worst need the same 6-10 slots")
need(1 <= len(beat["players"]) <= 3, "beater: 1 to 3 players")
N, K, week = len(best["slots"]), len(beat["players"]), S.get("week")
WHEN = f"week {week}" if week else "this week"
NUM = {6: "six", 7: "seven", 8: "eight", 9: "nine", 10: "ten"}[N]
T_W = 1.3
STEP = 0.5
T_WT = T_W + N * STEP + 0.1
T_B = T_WT + 1.5
T_G = T_B + 3.9
GS = 0.3
T_GT = T_G + 0.5 + N * GS
TOTAL = T_GT + 2.8
Y0 = 560
RH = min(118, (1450 - Y0) // N)


def rows(tag, slots, bad):
    return "".join(f'<div class="rw" id="{tag}{i}" style="top:{Y0 + i * RH}px; height:{RH - 12}px" {FREE}><div class="sl">{E(p["slot"])}</div>'
                   f'<div class="nm" style="font-size:{sans(p["name"], 470, 50)}px">{E(p["name"])}</div>'
                   f'<div class="vl" id="{tag}v{i}" style="font-size:{min(84, RH - 24)}px; color:{RED if bad else GREEN}">{"?" if bad else fmt(p["pts"])}</div></div>' for i, p in enumerate(slots))


if K == 1:
    p = beat["players"][0]; big = last(p["name"]).upper()
    hero = (f'<div class="fn" style="top:300px; font-size:{sans(first(p["name"]), W, 84)}px">{E(first(p["name"]))}</div>'
            f'<div class="ln" id="bn" style="top:392px; font-size:{gothic(big, 860, 420)}px">{E(big)}</div>'
            f'<div class="ln" id="bp" style="top:800px; font-size:430px">{fmt(p["pts"])}</div>')
    said = ["beat all " + NUM + " of them.", "by himself."]
else:
    hero = "".join(f'<div class="ln" style="top:{330 + i * 200}px; font-size:{gothic(last(q["name"]).upper(), 540, 200)}px">{E(last(q["name"]).upper())}</div>'
                   f'<div class="ln two" style="top:{330 + i * 200}px; font-size:200px">{fmt(q["pts"])}</div>' for i, q in enumerate(beat["players"])) + f'<div class="ln" id="bp" style="top:940px; font-size:330px">{fmt(beat["total"])}</div>'
    said = [f"{'two' if K == 2 else 'three'} guys beat all {NUM} of them."]
lead = beat["players"][0]["team"]
body = (screen("sw", 0, T_B, paint("#b3202a", "#ffffff") + f'<div class="tt" id="wt">0</div>' + rows("w", worst["slots"], True)) +
        screen("sb", T_B, T_G - T_B, paint(full(lead), trim(lead)) + hero) +
        screen("sg", T_G, TOTAL - T_G, turf() + f'<div class="tt" id="gt">0</div>' + rows("g", best["slots"], False)) +
        typed("l1", [f"{NUM} guys you probably started in {WHEN}"], 190, 52, clip=(0, T_WT + 0.3)) +
        typed("l2", [f"{fmt(worst['total'])}. the whole lineup."], 190, 60, clip=(T_WT + 0.3, T_B - T_WT - 0.3)) +
        typed("l3", said, 1250 if K == 1 else 1290, 62, "y", clip=(T_B + 1.2, T_G - T_B - 1.2)) +
        typed("l4", ["the best lineup you could have had"], 190, 54, clip=(T_G, T_GT + 0.9 - T_G)) +
        typed("l5", [S["cta"].lower()], 190, 60, "y", clip=(T_GT + 0.9, TOTAL - T_GT - 0.9)))
css = f"""
.tt {{ position:absolute; left:{X}px; top:276px; font-family:"League Gothic", sans-serif; font-size:280px; line-height:.98; color:#fff; font-variant-numeric:tabular-nums; text-shadow:0 8px 0 rgba(0,0,0,.18); }}
.sl {{ width:92px; font-family:"League Gothic", sans-serif; font-size:50px; color:#6a7078; }}
.two {{ text-align:right; }}
"""
js, ev = "", []


def count(el, a, b, at, dur):
    return (f'{{ const o = {{ v: {a} }}; tl.fromTo(o, {{ v: {a} }}, {{ v: {b}, duration: {dur}, ease: "power2.out", immediateRender: false, onUpdate: () => {{ '
            f'document.getElementById("{el}").textContent = Math.abs(o.v - {b}) < 0.001 ? "{b:g}" : o.v.toFixed(1); }} }}, {at:.3f}); }}\n')


run = 0
for i, p in enumerate(worst["slots"]):
    t = T_W + i * STEP
    js += f'tl.set("#wv{i}", {{ textContent: "{fmt(p["pts"])}" }}, {t:.3f});\ntl.fromTo("#wv{i}", {{ scale: 1.7, transformOrigin: "100% 50%" }}, {{ scale: 1, duration: 0.18, ease: "power4.in", immediateRender: false }}, {t:.3f});\n'
    js += count("wt", round(run, 1), round(run + p["pts"], 1), t + 0.08, 0.3)
    run += p["pts"]
    ev.append([t + 0.14, "stamp" if p["pts"] < 5 else "pop", 0.7])
js += f'tl.set("#wt", {{ textContent: "{fmt(worst["total"])}" }}, {T_WT + 0.28:.3f});\ntl.fromTo("#wt", {{ scale: 1, transformOrigin: "0% 50%" }}, {{ scale: 1.14, duration: 0.14, yoyo: true, repeat: 1, immediateRender: false }}, {T_WT + 0.3:.3f});\n'
js += f'tl.fromTo("#bp", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.05 }}, {T_B + 0.75:.3f});\ntl.fromTo("#bp", {{ scale: 1.5, transformOrigin: "0% 50%" }}, {{ scale: 1, duration: 0.22, ease: "power4.in", immediateRender: false }}, {T_B + 0.75:.3f});\n'
run = 0
for i, p in enumerate(best["slots"]):
    t = T_G + 0.4 + i * GS
    js += f'tl.fromTo("#g{i}", {{ x: 1100 }}, {{ x: 0, duration: 0.22, ease: "power3.out" }}, {t:.3f});\n' + count("gt", round(run, 1), round(run + p["pts"], 1), t + 0.06, 0.22)
    run += p["pts"]
    ev.append([t, "pop", 0.8])
js += f'tl.set("#gt", {{ textContent: "{fmt(best["total"])}" }}, {T_GT + 0.1:.3f});\ntl.fromTo("#gt", {{ scale: 1, transformOrigin: "0% 50%" }}, {{ scale: 1.14, duration: 0.14, yoyo: true, repeat: 1, immediateRender: false }}, {T_GT + 0.12:.3f});\n'
ev += [[T_WT + 0.3, "buzz"], [T_B, "whoosh"], [T_B + 0.95, "impact"], [T_B + 0.95, "crowd:1.6"], [T_G, "whoosh"], [T_GT + 0.15, "ding"]]
write(OUT, "pl", css, body, js, TOTAL, ev, [(T_WT + 0.3, T_B + 0.9)])
