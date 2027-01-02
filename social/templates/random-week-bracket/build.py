"""Random Week Bracket: the top eight at a position, two at a time on a split screen. A random real week decides it."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import load, need
from bold import MAIN, READ, SOURCE, E, X, W, YELLOW, INK, FREE, full, trim, shade, last, first, gothic, sans, typed, screen, fonts, write

OUT, S = load(__file__)
P, LOG, POS = S["players"], S["log"], str(S["position"]).upper()
need(len(P) == 8 and len(LOG) == 7, "the bracket needs 8 players and 7 games")
# It starts at the last four (Cory, Jan 1 2027: "the stuff moves too fast"): who is left, two semifinals, the final.
SHOWN = [4, 5, 6]
LEFT4, DUR = 3.0, {4: 3.4, 5: 3.4, 6: 4.2}
mt = {4: LEFT4, 5: LEFT4 + DUR[4], 6: LEFT4 + DUR[4] + DUR[5]}
T_CH = mt[6] + DUR[6]
TOTAL = T_CH + 3.2


def half(k, side, pi, pts):
    """One end of the field: the end zone in his team's color with his name painted in it, his points on the grass."""
    p = P[pi]; big = last(p["name"]).upper(); c = full(p["team"]); up = side == "a"
    zone = (f'<div class="ez" style="top:{0 if up else 420}px; background-color:{c}"><div class="hatch"></div>'
            f'<div class="en" style="top:{(292 if up else 26)}px; font-size:{gothic(big, 860, 330) * .93:.0f}px; color:#fff; -webkit-text-stroke:{6}px {shade(c, .55)}">{E(big)}</div></div>')
    note = f'<div class="nb" style="top:{640 if up else 300}px">#{pi + 1} seed</div>'
    out_ = f'<div class="nb yl" style="top:{690 if up else 290}px">didn\'t play that week</div>' if pts == 0 else ""
    return (f'<div class="hf" id="h{k}{side}" style="top:{0 if up else 960}px" {FREE}><div class="grass" style="top:{620 if up else 0}px; height:{340 if up else 420}px"></div>{zone}{note}'
            f'<div class="pt" id="p{k}{side}" style="top:{630 if up else 120}px">0</div><div class="dim" id="d{k}{side}"></div><div class="gone" id="g{k}{side}">{out_}</div></div>')


def duel(k):
    a, b, week, pa, pb, win = LOG[k]
    return screen(f"m{k}", mt[k], DUR[k], half(k, "a", a, pa) + half(k, "b", b, pb) + f'<div class="wk" id="w{k}" {FREE}>week <b id="wn{k}">{1 + (week + 5) % 14}</b></div>')


champ = LOG[-1][5]; c = P[champ]; fa, fb, fw, fpa, fpb, _ = LOG[-1]
big = last(c["name"]).upper()
out1 = next((g for g in LOG if 0 in g[:2] and g[5] != 0), None)
shown = [LOG[k] for k in SHOWN]
low = min(max(g[3], g[4]) for g in LOG[4:6])
# The first thing said is a thing that happens here: the cheapest way into the final, else the question.
hook = [f"{low:.1f} points", "makes the final"] if low < 14 else ["4 left.", "who you got?"]
gap = abs(fpa - fpb)
react = f"{last(c['name']).lower()}?? who had him" if champ > 2 else f"{min(fpa, fpb):.1f} and lost 😭" if gap < 6 else "not even close"
how = [f"{max(fpa, fpb):.1f} to {min(fpa, fpb):.1f}"]
pair = lambda i: "".join(f'<div class="nm" style="background:{full(P[q]["team"])}; font-size:{gothic(last(P[q]["name"]).upper(), W - 70, 230)}px">{E(last(P[q]["name"]).upper())}</div>' for q in LOG[4 + i][:2])
cheap = next((k for k in (4, 5) if max(LOG[k][3], LOG[k][4]) == low), 4)
after = lambda k: mt[k] + 0.2 + SPIN[k] + 0.1 + SHOW[k] + 0.3
SPIN, SHOW = {4: 0.9, 5: 0.9, 6: 1.3}, {4: 0.2, 5: 0.2, 6: 0.6}
body = ("".join(duel(k) for k in SHOWN) +
        screen("l4", 0, LEFT4, '<div class="grass" style="top:0; height:1920px"></div>' + "".join(f'<div class="duo" style="top:{440 + i * 520}px">{pair(i)}</div>' for i in range(2))) +
        screen("ch", T_CH, TOTAL - T_CH, f'<div class="ez" style="top:0; height:1920px; background-color:{full(c["team"])}"><div class="hatch"></div></div>' + "".join(f'<i class="cf" id="cf{q}" style="left:{(q * 397) % 1060}px; background:{(YELLOW, "#fff", shade(full(c["team"]), 1.5))[q % 3]}"></i>' for q in range(36)) + f'<div class="stripe" style="top:400px"></div><div class="stripe" style="top:960px"></div>'
               f'<div class="en" id="cl" style="top:490px; font-size:{gothic(big, 860, 500) * .93:.0f}px; color:#fff; -webkit-text-stroke:8px {shade(full(c["team"]), .55)}">{E(big)}</div>' +
               typed("how", how, 1020, 130, "y") + typed("seed", react, 1230, MAIN)) +
        typed("hook", hook, 130, MAIN, clip=(0, LEFT4)) +
        typed("src", f"{S.get('season', '')} {S['position']}s, fantasy points, ppr".strip(), 1500, SOURCE, clip=(0, LEFT4)) +
        typed("rule", "one random week", 130, 84, clip=(LEFT4, T_CH - LEFT4)) +
        typed("win", ["he won it"], 170, 130, clip=(T_CH, TOTAL - T_CH)) +
        "".join(typed(f"rd{k}", "final" if k == 6 else "semifinal", 905, 84, clip=(mt[k], DUR[k])).replace('style="', 'style="left:390px; width:500px; ') for k in SHOWN) +
        (typed("cheap", [f"{low:.1f} wins it"], 1330, 110, "y", clip=(after(cheap) + 0.2, mt[cheap] + DUR[cheap] - after(cheap) - 0.2)) if low < 14 else ""))
css = fonts(OUT, ("barlow-condensed-latin-700.woff2", "Barlow Condensed", 700)) + f"""
.cf {{ position:absolute; top:0; width:26px; height:44px; border-radius:4px; }}
.hf {{ position:absolute; left:0; width:1080px; height:960px; overflow:hidden; }}
.grass {{ position:absolute; left:0; right:0; background:repeating-linear-gradient(180deg, #2aa053 0 105px, #249349 105px 210px); }}
.grass::after {{ content:""; position:absolute; inset:0; background:repeating-linear-gradient(180deg, rgba(255,255,255,.85) 0 7px, transparent 7px 105px); opacity:.55; }}
.ez {{ position:absolute; left:0; right:0; height:620px; border-top:14px solid #fff; border-bottom:14px solid #fff; box-sizing:border-box; overflow:hidden; }}
.hatch {{ position:absolute; inset:0; background:repeating-linear-gradient(115deg, rgba(255,255,255,.13) 0 34px, transparent 34px 92px); }}
.stripe {{ position:absolute; left:0; right:0; height:14px; background:#fff; }}
.en {{ position:absolute; left:{X}px; white-space:nowrap; font-family:"League Gothic", sans-serif; line-height:.92; letter-spacing:.01em; paint-order:stroke fill; }}
.duo {{ position:absolute; left:{X}px; width:{W}px; }}
.duo .nm {{ height:236px; padding:0 30px; margin-bottom:10px; border:8px solid #fff; box-sizing:border-box; color:#fff; font-family:"League Gothic", sans-serif; white-space:nowrap; line-height:226px; }}
.nb {{ position:absolute; left:{X}px; font-family:"Barlow Condensed"; font-weight:700; font-size:84px; line-height:1.1; color:#fff; white-space:nowrap; text-shadow:0 3px 0 rgba(0,0,0,.3); }}
.nb.yl {{ background:{YELLOW}; color:{INK}; padding:2px 22px; border-radius:14px; text-shadow:none; font-size:84px; }}
.pt {{ position:absolute; right:150px; width:470px; text-align:right; font-family:"League Gothic", sans-serif; font-size:300px; line-height:1; color:#fff; font-variant-numeric:tabular-nums; text-shadow:0 8px 0 rgba(0,0,0,.25); opacity:0; }}
.gone, .dim {{ opacity:0; position:absolute; inset:0; }}
.gone {{ z-index:3; }}
.dim {{ background:rgba(8,20,12,.74); }}
.wk {{ position:absolute; left:{X}px; top:818px; width:284px; height:284px; border-radius:50%; background:#8a4a22; box-shadow:0 0 0 10px #fff, 0 16px 0 10px rgba(0,0,0,.25); color:#fff; font-family:"Barlow Condensed"; font-weight:700; font-size:74px; display:flex; flex-direction:column; align-items:center; justify-content:center; line-height:.9; }}
.wk b {{ font-family:"League Gothic", sans-serif; font-weight:400; font-size:170px; line-height:.9; color:#fff; }}
"""
js, ev = "", []
for k in SHOWN:
    a, b, week, pa, pb, win = LOG[k]
    t, fin, spin, show = mt[k], k == 6, SPIN[k], SHOW[k]
    steps = 15 if fin else 9
    if True:
        js += f'tl.fromTo("#h{k}a", {{ x: -140 }}, {{ x: 0, duration: 0.25, ease: "power3.out" }}, {t:.3f});\ntl.fromTo("#h{k}b", {{ x: 140 }}, {{ x: 0, duration: 0.25, ease: "power3.out" }}, {t:.3f});\n'
        ev.append([t, "whoosh", 0.6])
    for i in range(steps):
        at = t + 0.2 + spin * (1 - (1 - (i + 1) / steps) ** 0.5)
        n = week if i == steps - 1 else 1 + (week + 3 + i * 5) % 14
        js += f'tl.set("#wn{k}", {{ textContent: "{n}" }}, {at:.3f});\n'
        ev.append([at, "tick", 0.5])
    hit = t + 0.2 + spin + 0.1
    js += f'tl.fromTo("#w{k}", {{ scale: 1 }}, {{ scale: 1.12, duration: 0.1, yoyo: true, repeat: 1, immediateRender: false }}, {hit - 0.08:.3f});\n'
    for side, pts in (("a", pa), ("b", pb)):
        js += f'tl.set("#p{k}{side}", {{ opacity: 1 }}, {hit:.3f});\n'
        js += (f'{{ const o = {{ v: 0 }}; tl.fromTo(o, {{ v: 0 }}, {{ v: {pts}, duration: {show}, ease: "power2.out", immediateRender: false, onUpdate: () => {{ document.getElementById("p{k}{side}").textContent = '
               f'o.v >= {pts} - 0.001 ? "{pts:.1f}" : o.v.toFixed(1); }} }}, {hit:.3f}); }}\n')
    out_ = "b" if win == a else "a"
    end = hit + show + 0.08
    js += f'tl.to("#d{k}{out_}", {{ opacity: 1, duration: 0.14 }}, {end:.3f});\ntl.fromTo("#p{k}{"a" if out_ == "b" else "b"}", {{ scale: 1 }}, {{ scale: 1.16, duration: 0.14, yoyo: true, repeat: 1, transformOrigin: "100% 50%", immediateRender: false }}, {end:.3f});\n'
    for side, pts in (("a", pa), ("b", pb)):
        if pts == 0:
            js += f'tl.set("#g{k}{side}", {{ opacity: 1 }}, {end:.3f});\n'
    upset = win != min(a, b)
    ev += [[hit, "ding", 0.7], [end, "stamp" if upset else "pop", 0.9]] + ([[end, "crowd:1.0"]] if upset or 0 in (pa, pb) else [])
js += f'tl.fromTo("#cl", {{ scale: 1.35, transformOrigin: "0% 50%" }}, {{ scale: 1, duration: 0.25, ease: "power4.in" }}, {T_CH:.3f});\n'
for q in range(36):
    js += f'tl.fromTo("#cf{q}", {{ y: {-80 - (q * 211) % 900}, rotation: {q * 40} }}, {{ y: {1960 + (q * 97) % 300}, rotation: {q * 40 + 500}, duration: {2.3 + (q % 5) * 0.2:.1f}, ease: "none" }}, {T_CH:.3f});\n'
js += f'tl.fromTo("#how", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.15 }}, {T_CH + 0.5:.3f});\ntl.fromTo("#seed", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.15 }}, {T_CH + 1.3:.3f});\n'
ev += [[mt[6] + 0.1, "riser:1.2", 0.7], [T_CH + 0.2, "impact"], [T_CH + 0.2, "crowd:2.2"]]
write(OUT, "rb", css, body, js, TOTAL, ev, [(mt[6], mt[6] + 2.2)])
