"""Random Week Bracket: the top eight at a position, two at a time on a split screen. A random real week decides it."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import load, need
from bold import E, X, W, YELLOW, INK, FREE, full, trim, last, first, gothic, sans, typed, paint, screen, write

OUT, S = load(__file__)
P, LOG, POS = S["players"], S["log"], str(S["position"]).upper()
need(len(P) == 8 and len(LOG) == 7, "the bracket needs 8 players and 7 games")
DUR = [2.5, 2.1, 2.1, 2.1, 2.4, 2.4, 3.9]
mt = [sum(DUR[:k]) for k in range(7)]
T_CH = sum(DUR)
TOTAL = T_CH + 3.0
ROUND = ["first round"] * 4 + ["semifinal"] * 2 + ["final"]


def half(k, side, pi, pts):
    p = P[pi]; big = last(p["name"]).upper(); y = 0 if side == "a" else 960
    edge = ' style="top:0"' if side == "a" else ' style="top:960px"'
    gone = '<div class="ty y" style="top:{}px; font-size:38px"><div><span>didn\'t play that week</span></div></div>'.format(424 if side == "a" else 430) if pts == 0 else ""
    top = 500 if side == "a" else 130
    return (f'<div class="hf" id="h{k}{side}"{edge} {FREE}>{paint(full(p["team"]), trim(p["team"]), "right:-160px; top:120px; width:820px")}'
            f'<div class="fn" style="top:{top}px; font-size:{sans(first(p["name"]), 520, 60)}px">{E(first(p["name"]))} <small>#{pi + 1} seed</small></div>'
            f'<div class="ln" style="top:{top + 72}px; font-size:{gothic(big, 540, 280)}px">{E(big)}</div>'
            f'<div class="pt" id="p{k}{side}" style="top:{top + 6}px">0</div><div class="gone" id="g{k}{side}">{gone}</div><div class="dim" id="d{k}{side}"></div></div>')


def duel(k):
    a, b, week, pa, pb, win = LOG[k]
    return screen(f"m{k}", mt[k], DUR[k], half(k, "a", a, pa) + half(k, "b", b, pb) + f'<div class="wk" id="w{k}" {FREE}>week <b id="wn{k}">{1 + (week + 5) % 14}</b></div>')


champ = LOG[-1][5]; c = P[champ]; fa, fb, fw, fpa, fpb, _ = LOG[-1]
big = last(c["name"]).upper()
how = [f"won it with week {fw}", f"{max(fpa, fpb):g} to {min(fpa, fpb):g} over {last(P[fb if champ == fa else fa]['name']).lower()}"]
body = ("".join(duel(k) for k in range(7)) +
        screen("ch", T_CH, TOTAL - T_CH, paint(full(c["team"]), trim(c["team"])) +
               f'<div class="fn" style="top:380px; font-size:{sans(first(c["name"]), W, 84)}px">{E(first(c["name"]))}</div>'
               f'<div class="ln" id="cl" style="top:480px; font-size:{gothic(big, 860, 520)}px">{E(big)}</div>' + typed("how", how, 1010, 62, "y") +
               typed("seed", f"he was the #{champ + 1} seed" if champ else "the #1 seed. no upset today", 1200, 50)) +
        typed("rule", [f"top 8 {POS}s. one random week decides it"], 190, 50) +
        "".join(typed(f"rd{i}", lbl, 272, 42, clip=(s, d)) for i, (lbl, s, d) in enumerate([(ROUND[0], 0, mt[4]), (ROUND[4], mt[4], mt[6] - mt[4]), (ROUND[6], mt[6], DUR[6])])))
css = f"""
.hf {{ position:absolute; left:0; width:1080px; height:960px; overflow:hidden; }}
.hf .fn small {{ font-size:30px; font-weight:700; opacity:.75; }}
.pt {{ position:absolute; right:150px; width:330px; text-align:right; font-family:"League Gothic", sans-serif; font-size:280px; line-height:1; color:#fff; font-variant-numeric:tabular-nums; letter-spacing:-.02em; text-shadow:0 8px 0 rgba(0,0,0,.16); opacity:0; }}
.gone, .dim {{ opacity:0; }}
.gone {{ position:absolute; inset:0; z-index:3; }}
.dim {{ position:absolute; inset:0; background:rgba(6,8,14,.72); }}
.wk {{ position:absolute; left:{X}px; top:896px; height:128px; border-radius:26px; background:{INK}; color:#fff; font-weight:800; font-size:56px; display:flex; align-items:center; gap:18px; padding:0 34px; }}
.wk b {{ font-family:"League Gothic", sans-serif; font-weight:400; font-size:110px; line-height:1; color:{YELLOW}; min-width:84px; text-align:center; }}
"""
js, ev = "", []
for k, (a, b, week, pa, pb, win) in enumerate(LOG):
    t, fin = mt[k], k == 6
    spin, show = (1.2 if fin else 0.62), (0.8 if fin else 0.45)
    steps = 15 if fin else 9
    if k:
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
               f'o.v >= {pts} - 0.001 ? "{pts:g}" : o.v.toFixed(1); }} }}, {hit:.3f}); }}\n')
    out_ = "b" if win == a else "a"
    end = hit + show + 0.08
    js += f'tl.to("#d{k}{out_}", {{ opacity: 1, duration: 0.14 }}, {end:.3f});\ntl.fromTo("#p{k}{"a" if out_ == "b" else "b"}", {{ scale: 1 }}, {{ scale: 1.16, duration: 0.14, yoyo: true, repeat: 1, transformOrigin: "100% 50%", immediateRender: false }}, {end:.3f});\n'
    for side, pts in (("a", pa), ("b", pb)):
        if pts == 0:
            js += f'tl.set("#g{k}{side}", {{ opacity: 1 }}, {end:.3f});\n'
    upset = win != min(a, b)
    ev += [[hit, "ding", 0.7], [end, "stamp" if upset else "pop", 0.9]] + ([[end, "crowd:1.0"]] if upset or 0 in (pa, pb) else [])
js += f'tl.fromTo("#cl", {{ scale: 1.35, transformOrigin: "0% 50%" }}, {{ scale: 1, duration: 0.25, ease: "power4.in" }}, {T_CH:.3f});\n'
js += f'tl.fromTo("#how", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.15 }}, {T_CH + 0.55:.3f});\ntl.fromTo("#seed", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.15 }}, {T_CH + 1.1:.3f});\n'
ev += [[mt[6] + 0.1, "riser:1.2", 0.7], [T_CH + 0.2, "impact"], [T_CH + 0.2, "crowd:2.2"]]
write(OUT, "rb", css, body, js, TOTAL, ev, [(mt[6], mt[6] + 2.2)])
