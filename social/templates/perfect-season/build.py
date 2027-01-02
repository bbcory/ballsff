"""Perfect Season, football cards on a table: the four who matter one by one, the rest in one look, then the season in a few
steps: the run, the loss, the record, the playoff game that ended it.

The run comes from the in-app game (src/lib/games/perfect.ts botRun + finishRun) with the app's own season sim. Slow enough to
read every card twice (Cory, Dec 16 2026 and again Jan 1 2027: "the stuff moves too fast"). No reels or spin visuals."""
import os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import load, need
from bold import E, X, W, YELLOW, GREEN, RED, INK, FREE, BAR, MAIN, READ, SOURCE, full, shade, last, team_said, typed, shirt, fonts, write

OUT, S = load(__file__)
PICKS, GAMES, PERFECT, REC = S["picks"], S["games"], S.get("perfect", False), S["record"]
NP, NG = len(PICKS), len(GAMES)
need(6 <= NP <= 9 and NG >= 10, "perfect season needs its picks and games")
told = S.get("endLine", "").lower()
CHAMP = S.get("champion", "champions" in told)
LOST = S.get("last")


def worth(p):
    """How much of a star's season it was, from his own stat line: 1 and up a great one, near 0 nobody's."""
    n = [float(x.replace(",", "")) for x in re.findall(r"[\d,]+(?:\.\d+)?", p["line"])] + [0]
    return n[0] / BAR[p["pos"]] if p["pos"] in BAR else 0.6   # (defenders: nothing to say)


order = sorted(range(NP), key=lambda k: -worth(PICKS[k]))
good, bad = order[:2], order[-2:]
four = [good[0], bad[1], good[1], bad[0]]   # a star, a nobody, a star, a nobody
rest = [k for k in range(NP) if k not in four]
low = lambda p: last(p["name"]).lower()
SAY = [f"ok, {low(PICKS[four[0]])}", f"{low(PICKS[four[1]])}?? we're cooked", f"{low(PICKS[four[2]])}. good.", f"{low(PICKS[four[3]])}. oh no"]
T_IN, CARD, REST = 2.0, 1.75, 2.6
pt = [T_IN + k * CARD for k in range(4)]
T_R = T_IN + 4 * CARD
T_S = T_R + REST
# The season in steps: up to the first loss, the loss, up to the next, the record. Never more than two losses told.
steps, w, l, run = [], 0, 0, 0
for g in GAMES:
    if g["win"]:
        w, run = w + 1, run + 1
        continue
    l += 1
    if l <= 2:
        if run:
            steps.append((w, l - 1, [f"won {run} straight" if l == 1 else f"then {run} more"] if run > 1 else ["won one"], 1.7, True))
        steps.append((w, l, [f"lost {g['them']}-{g['us']}", f"to the {team_said(g['opp'])}"], 2.3, False))
    run = 0
steps.append((w, l, ["17-0. all of them." if PERFECT else f"then {run} straight" if run > 1 and l <= 2 else f"finished {REC}"], 1.9, True))
t, at = T_S + 0.1, []
for s in steps:
    at.append(t); t += s[3]
T_PO = t
final = ["won it all."] if CHAMP else [f"lost {LOST['them']}-{LOST['us']}", f"to the {team_said(LOST['opp'])}"] if LOST else ["missed the", "playoffs."] if "missed" in told else ["no ring."]
T_OUT = T_PO + 1.5
TOTAL = T_OUT + 2.9
hook = [f"{REC} and", "STILL no ring?"] if not CHAMP else [f"{REC} and a ring.", "with THESE guys?"]


def card(k, big=True):
    p = PICKS[k]; c = full(p["abbr"]); n = p["name"].upper()
    w_ = 800 if big else 410
    return (f'<div class="ph" style="background:radial-gradient(circle at 50% 40%, {shade(c, 1.45)}, {shade(c, .62)})">{shirt(p["abbr"], p["name"], "", 560 if big else 270)}<div class="yr">{p["season"]}</div></div>'
            f'<div class="nm" style="font-size:{min(150 if big else 96, int((w_ - 60) / (len(n if big else last(p["name"])) * .42)))}px">{E(n if big else last(p["name"]).upper())}</div>')


body = ('<div id="wood"></div>' +
        f'<div class="clip" id="s0b" data-start="0" data-duration="{T_IN + 0.3:.3f}" {FREE}><div class="bd"><div class="fl{" s" if len(REC.split("-")[0]) > 1 else ""}">{REC.split("-")[0]}</div><div class="ds"></div><div class="fl">{REC.split("-")[1]}</div></div></div>' +
        "".join(f'<div class="card clip" id="c{i}" data-start="{pt[i]:.3f}" data-duration="{CARD + (0.3 if i < 3 else 0.3):.3f}" {FREE}>{card(k)}</div>' for i, k in enumerate(four)) +
        f'<div class="clip" id="rs" data-start="{T_R:.3f}" data-duration="{REST + 0.2:.3f}" {FREE}>' + "".join(f'<div class="card sm" id="r{i}" style="left:{X + (i % 2) * 430}px; top:{400 + (i // 2) * (530 if len(rest) <= 4 else 360)}px">{card(k, False)}</div>' for i, k in enumerate(rest[:4])) + "</div>" +
        f'<div class="clip" id="ss" data-start="{T_S:.3f}" data-duration="{TOTAL - T_S:.3f}" {FREE}><div class="bd" id="bd"><div class="fl" id="fw">0</div><div class="ds"></div><div class="fl" id="fl">0</div></div></div>' +
        typed("open", hook, 150, 112, "y", clip=(0, T_IN)) +
        typed("rule", [f"{NP} random guys,", "one team"], 110, MAIN, clip=(T_IN, T_R - T_IN)) +
        "".join(typed(f"sy{i}", SAY[i], 1490, MAIN, "y", clip=(pt[i] + 0.35, CARD - 0.35), up=True) for i in range(4)) +
        typed("re", ["and these"], 200, 120, clip=(T_R, REST)) +
        typed("can", ["can it go 17-0?"], 170, MAIN, clip=(T_S, T_PO - T_S)) +
        typed("sim", "played in our season simulator", 1480, SOURCE, clip=(T_S, T_PO - T_S)) +
        "".join(typed(f"st{i}", s[2], 1030, 104, "" if s[4] else "y", clip=(at[i], s[3])) for i, s in enumerate(steps)) +
        typed("po", ["then the", "playoffs"], 110, MAIN, clip=(T_PO, TOTAL - T_PO)) + typed("end", final, 1030, 112, "y", clip=(T_OUT, TOTAL - T_OUT)) + '<div id="red"></div>')
css = fonts(OUT, ("bebas-neue-latin-400.woff2", "Bebas Neue", 400)) + f"""
#wood {{ position:absolute; inset:0; background-color:#c48a52; background-image:repeating-linear-gradient(90deg, rgba(94,52,20,.5) 0 6px, transparent 6px 216px), repeating-linear-gradient(91deg, rgba(255,226,180,.16) 0 9px, transparent 9px 31px, rgba(94,52,20,.1) 31px 37px, transparent 37px 58px); }}
#wood::after {{ content:""; position:absolute; inset:0; background:radial-gradient(circle at 45% 36%, rgba(255,240,210,.38), rgba(60,28,6,.34) 82%); }}
.card {{ position:absolute; left:100px; top:400px; width:800px; height:800px; background:#fbf6e6; border-radius:26px; padding:24px; box-sizing:border-box; box-shadow:0 26px 46px rgba(50,22,4,.5); }}
.card.sm {{ width:410px; height:{500 if len(rest) <= 4 else 340}px; padding:14px; border-radius:18px; }}
.ph {{ position:relative; height:604px; border-radius:14px; overflow:hidden; text-align:center; }} .sm .ph {{ height:{370 if len(rest) <= 4 else 220}px; }}
.ph svg {{ margin-top:22px; }} .sm .ph svg {{ margin-top:10px; }}
.yr {{ position:absolute; left:0; bottom:0; padding:0 24px; border-radius:0 20px 0 0; background:{INK}; color:#fff; font-family:"Bebas Neue"; font-size:230px; line-height:.98; }} .sm .yr {{ font-size:120px; padding:0 14px; }}
.nm {{ height:148px; line-height:162px; text-align:center; font-family:"Bebas Neue"; color:{INK}; white-space:nowrap; }} .sm .nm {{ height:96px; line-height:110px; }}
#ss, #s0b, #rs {{ position:absolute; inset:0; }}
.bd {{ position:absolute; left:{X}px; top:420px; width:{W}px; height:570px; background:#15171c; border-radius:30px; box-shadow:0 26px 46px rgba(50,22,4,.5), inset 0 0 0 12px #2b2f38; display:flex; align-items:center; justify-content:center; gap:34px; }}
#s0b .bd {{ top:520px; }}
.fl {{ width:330px; height:450px; border-radius:20px; background:linear-gradient(180deg, #343944 0 49.4%, #0c0d10 49.4% 50.6%, #2a2e37 50.6%); color:#fff; font-family:"Bebas Neue"; font-size:430px; line-height:480px; text-align:center; letter-spacing:-.03em; }} .fl.s {{ font-size:330px; }}
.ds {{ width:60px; height:22px; background:#fff; border-radius:6px; }}
#red {{ position:absolute; inset:0; background:{RED}; opacity:0; }}
"""
js, ev = "", []
for i in range(4):
    lean = (-2.0, 1.6, -1.2, 2.2)[i]
    js += f'tl.fromTo("#c{i}", {{ x: 1100, rotation: 14 }}, {{ x: 0, rotation: {lean}, duration: 0.32, ease: "power3.out" }}, {pt[i]:.3f});\n'
    ev += [[pt[i], "swish", 0.8], [pt[i] + 0.35, "pop", 0.6]]
for i in range(len(rest[:4])):
    js += f'tl.fromTo("#r{i}", {{ x: {-1100 if i % 2 == 0 else 1100} }}, {{ x: 0, rotation: {(-2, 1.5, 1.2, -1.6)[i]}, duration: 0.34, ease: "power3.out" }}, {T_R + i * 0.07:.3f});\n'
ev += [[T_R, "swish"], [T_S, "whoosh"]]
js += f'tl.fromTo("#bd", {{ y: -1000 }}, {{ y: 0, duration: 0.3, ease: "power3.out" }}, {T_S - 0.0:.3f});\n'
pw = pl = 0
for i, (w, l, _, dur, ok) in enumerate(steps):
    # the wins count up one by one inside their step, then stand
    n = w - pw
    for q in range(n):
        v, u = pw + q + 1, at[i] + 0.15 + (q + 1) * min(0.11, 0.9 / n)
        js += f'tl.set("#fw", {{ textContent: "{v}"{", fontSize: 330" if v > 9 else ""} }}, {u:.3f});\n'
        ev.append([u, "tick", 0.8])
    if l != pl:
        js += f'tl.set("#fl", {{ textContent: "{l}" }}, {at[i] + 0.08:.3f});\ntl.fromTo("#red", {{ opacity: 0.8 }}, {{ opacity: 0, duration: 0.6, immediateRender: false }}, {at[i] + 0.08:.3f});\ntl.fromTo("#bd", {{ x: 0 }}, {{ x: 22, duration: 0.05, yoyo: true, repeat: 7, immediateRender: false }}, {at[i] + 0.08:.3f});\n'
        ev += [[at[i] + 0.1, "buzz"], [at[i] + 0.1, "impact"]]
    pw, pl = w, l
if not CHAMP:
    js += f'tl.fromTo("#red", {{ opacity: 0.85 }}, {{ opacity: 0, duration: 0.7, immediateRender: false }}, {T_OUT:.3f});\ntl.to("#bd", {{ rotation: -4, y: 30, duration: 0.35, ease: "bounce.out" }}, {T_OUT:.3f});\n'
    ev.append([T_OUT, "buzz"])
ev += [[T_PO, "riser:1.4", 0.7], [T_OUT, "impact"]] + ([[T_OUT, "crowd:2.4"]] if CHAMP else [])
write(OUT, "ps", css, body, js, TOTAL, ev, [(T_PO, T_OUT)])
