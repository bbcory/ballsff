"""Odd One Out: four men on four panels, the question above them. The light goes from one to the next while it counts down; then those who
belong show what they share, one after the other, and the odd one comes last. At the end: how many did you get?"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, load, need
from bold import (FREE, GO, GOTHIC, STOP, app_strip, caps, empty, enter, full, gothic, head, hit, last, navy, panel, panel_css, table, write)

OUT, S = load(__file__)
R = S["rounds"]
need(2 <= len(R) <= 3, "odd-one-out needs 2 or 3 rounds")
for r in R:
    need(len(r["players"]) == 4 and 0 <= r["odd"] < 4, "a round is four players and one of them is odd")
navy()
ACC = "#b894ff"
ASK, ONE, HOLD, END = 3.6, 0.36, 2.0, 4.0
W, H, X, Y = 482, 474, (50, 548), (596, 1086)

at, t = [], 0.0
for r in R:
    ask = t + 0.3
    show = ask + ASK
    at.append(dict(t=t, ask=ask, show=show, odd=show + 3 * ONE + 0.55))
    t = at[-1]["odd"] + HOLD
T_END = t
TOTAL = T_END + END

body, js, ev = head("ODD ONE", "OUT"), "", []
for k, r in enumerate(R):
    q, nxt = at[k], at[k + 1]["t"] if k < len(R) - 1 else T_END
    said, _, who = r["prompt"].partition(". ")
    P = r["players"]
    body += f'<div class="clip ful" id="r{k}" data-start="{q["t"]:.3f}" data-duration="{nxt - q["t"]:.3f}" {FREE}><div class="sub"><span>ROUND {k + 1} OF {len(R)}</span></div>'
    body += (f'<div class="qs" id="q{k}"><p style="font-size:{gothic(caps(said), 1010, 130)}px">{E(caps(said))}</p><p class="w" style="font-size:150px">{E(caps(who or "Who is it?"))}</p></div>')
    name, why = last(P[r["odd"]]["name"]), r["reveal"].partition(": ")[2]
    body += f'<div class="stp an" id="a{k}" style="background:{STOP}"><p style="font-size:{gothic(name.upper(), 900, 150)}px">{E(name.upper())}</p><p style="font-size:{gothic(caps(why), 900, 112)}px">{E(caps(why))}</p></div>'
    for i, p in enumerate(P):
        body += panel(f"p{k}{i}", (X[i % 2], Y[i // 2], W, H), p, str(i + 1), p["pos"] + " · " + p["team"], value=caps(p["stat"]))
        js += enter(f"#p{k}{i}", q["t"] + i * (0 if k == 0 else 0.05), x=(-1 if i % 2 == 0 else 1) * (40 if k == 0 else 330), dur=0.26) + empty(f"p{k}{i}")
    ev += [[q["t"] + 0.02, "whoosh", 0.8], [q["t"] + 0.26, "impact", 0.9]]
    body += f'<div class="cnt" id="c{k}">' + "".join(f'<i id="n{k}{n}" style="opacity:{1 if n == 3 else 0}">{n}</i>' for n in (3, 2, 1)) + "</div></div>"
    step = ASK / 3
    for j, n in enumerate((3, 2, 1)):
        u = q["ask"] + j * step
        js += f'tl.set("#n{k}{n}", {{ opacity: 1 }}, {u:.3f});\ntl.fromTo("#c{k}", {{ scale: 1.25 }}, {{ scale: 1, duration: 0.2, ease: "power3.out", immediateRender: false }}, {u:.3f});\ntl.set("#n{k}{n}", {{ opacity: 0 }}, {u + step:.3f});\n'
        ev.append([u, "thump", 1.1])
    # the light: once round, then faster; it never says anything about who it is
    hops = [q["ask"] + ASK * x for x in (0, .13, .26, .39, .52, .62, .71, .79, .86, .92, .97)]
    for j, u in enumerate(hops):
        i = (0, 1, 3, 2)[j % 4]
        js += f'tl.set("#p{k}{i}", {{ boxShadow: "inset 0 0 0 12px {ACC}" }}, {u:.3f});\ntl.set("#p{k}{i}", {{ boxShadow: "inset 0 0 0 0px {ACC}" }}, {(hops + [q["show"]])[j + 1]:.3f});\n'
        ev.append([u, "tick", 0.8])
    js += f'tl.set("#c{k}", {{ opacity: 0 }}, {q["show"]:.3f});\n'
    for j, i in enumerate([i for i in range(4) if i != r["odd"]]):
        u = q["show"] + j * ONE
        js += f'tl.set("#p{k}{i}b", {{ scaleY: 1 }}, {u:.3f});\ntl.set("#p{k}{i}v", {{ opacity: 1 }}, {u:.3f});\ntl.set("#p{k}{i}u", {{ opacity: 0 }}, {u:.3f});\ntl.fromTo("#p{k}{i}", {{ scale: 1.06 }}, {{ scale: 1, duration: 0.2, ease: "power2.out", immediateRender: false }}, {u:.3f});\n'
        ev.append([u, "pop", 1.0])
    i, u = r["odd"], q["odd"]
    for j in range(5):
        js += f'tl.to("#p{k}{i}", {{ x: {(-10, 10, -12, 12, 0)[j]}, duration: 0.09, ease: "none" }}, {u - 0.5 + j * 0.09:.3f});\n'
    ev.append([u - 0.5, "riser:0.5", 0.7])
    js += f'tl.set("#p{k}{i}b", {{ scaleY: 1, background: "linear-gradient(180deg, #f2585b, #b3161c)" }}, {u:.3f});\ntl.set("#p{k}{i}v", {{ opacity: 1 }}, {u:.3f});\ntl.set("#p{k}{i}u", {{ opacity: 0 }}, {u:.3f});\ntl.fromTo("#p{k}{i}", {{ scale: 1.14 }}, {{ scale: 1, duration: 0.25, ease: "back.out(2)", immediateRender: false }}, {u:.3f});\n'
    for j in range(4):
        if j != i:
            js += f'tl.to("#p{k}{j}z", {{ opacity: 0.45, duration: 0.15 }}, {u + 0.1:.3f});\n'
    js += f'tl.set("#q{k}", {{ opacity: 0 }}, {u:.3f});\n' + hit(f"#a{k}", u + 0.08, -2)
    ev += [[u, "impact", 1.1], [u + 0.2, "stamp", 1.1], [u + 0.1, "crowd:1.2", 0.9]]

rows, js3, ev3 = table("e", [(last(r["players"][r["odd"]]["name"]).upper(), full(r["players"][r["odd"]]["team"]), caps(r["players"][r["odd"]]["stat"]), STOP) for r in R], T_END)
body += f'<div class="clip ful" id="end" data-start="{T_END:.3f}" data-duration="{END:.3f}" {FREE}><div class="sub"><span>{E(S["cta"].upper())}</span><b>OUT OF {len(R)}</b></div>{rows}</div>'
html, css2, js2, ev2 = app_strip(OUT, "odd-one-out", TOTAL, 1060)
css = panel_css(ACC) + css2 + f"""
.qs {{ position:absolute; left:50px; top:296px; width:980px; height:290px; }} .qs p, .an p {{ margin:0; {GOTHIC} line-height:1.02; color:#fff; white-space:nowrap; }} .qs p.w {{ color:{ACC}; }}
.an {{ left:50px; top:300px; width:980px; height:276px; display:flex; flex-direction:column; justify-content:center; }}
.cnt {{ position:absolute; left:440px; top:{Y[1] - 108}px; width:200px; height:200px; border-radius:100px; background:#fff; border:12px solid #0c0b10; box-sizing:border-box; }} .cnt i {{ position:absolute; inset:0; font-style:normal; text-align:center; {GOTHIC} font-size:140px; line-height:180px; color:#0c0b10; }}
"""
write(OUT, "oo", css, f'<div id="gold"></div>{body}{html}', js + js3 + js2, TOTAL, sorted(ev + ev3 + ev2, key=lambda e: e[0]), [(q["ask"], q["show"]) for q in at])
