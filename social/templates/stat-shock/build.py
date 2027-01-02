"""Stat Shock: a claim nobody believes, one man against a whole room (or his own start to the season). Both sides stand on their panels,
who scored more? Then the others climb first, and he goes past them. Two of these in one video."""
import os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, load, need
from bold import (FREE, GO, GOTHIC, app_strip, caps, empty, enter, full, head, hit, last, navy, panel, panel_css, run_up, say, table, write)

OUT, S = load(__file__)
K = S.get("shocks") or [S]   # (a post written before Jan 2 2027 is one stat by itself)
need(1 <= len(K) <= 2, "stat-shock needs one or two stats")
for s in K:
    need(2 <= len(s["bars"]) <= 3 and sum(1 for b in s["bars"] if b.get("hero")) == 1, "two or three bars, one of them the man")
navy()
ACC = "#ff6a4d"
ASK, R1, GAP, R2, HOLD, END = 2.9, 1.0, 0.45, 1.5, 2.3, 4.0
at, t = [], 0.0
for s in K:
    a = t + 0.3 + ASK
    b = a + R1 + GAP
    at.append(dict(t=t, ask=t + 0.3, r1=a, r2=b, done=b + R2))
    t = b + R2 + HOLD
T_END = t
TOTAL = T_END + END

body, js, ev = head("STAT", "SHOCK"), "", []
for k, s in enumerate(K):
    q, nxt = at[k], at[k + 1]["t"] if k < len(K) - 1 else T_END
    setup = caps(s["setup"]).rstrip(":").replace(", PPR POINTS", "")
    bars = sorted(s["bars"], key=lambda b: not b.get("hero"))
    top = max(b["value"] for b in bars)
    claim, high = say(f"h{k}", s["headline"], 300, 150, 980, most=2)
    y0 = 300 + high + 22
    n = len(bars)
    room_ = 1330 - y0 - 18 * (n - 1)
    hs = [room_ // 2] * 2 if n == 2 else [round(room_ * .4), round(room_ * .3), round(room_ * .3)]   # the man gets the most
    body += f'<div class="clip ful" id="k{k}" data-start="{q["t"]:.3f}" data-duration="{nxt - q["t"]:.3f}" {FREE}><div class="sub"><span>{E(setup)}</span><b>PPR</b></div>{claim}'
    for i, b in enumerate(bars):
        room = re.match(r"(.*) \((\d+)\)$", b["label"])
        box = (50, y0 + sum(hs[:i]) + i * 18, 980, hs[i])
        if b.get("player") and b.get("name") and b["name"] == b["label"]:
            body += panel(f"p{k}{i}", box, b, "", "ONE MAN" if any("(" in x["label"] for x in bars) else "", "POINTS")
        elif room:   # a whole room: a shirt for each of them
            men = [{"team": b["team"], "name": ""} for _ in range(int(room[2]))]
            body += panel(f"p{k}{i}", box, men[0], "", f"{room[2]} MEN", "POINTS", shirts=men[:7], name=room[1])
        else:        # the same man at another time
            me = next(x for x in s["bars"] if x.get("name"))
            body += panel(f"p{k}{i}", box, me, "", "", "POINTS", shirts=[dict(me, team=b["team"])], name=b["label"])
        js += enter(f"#p{k}{i}", q["t"], x=(40 if k == 0 else 640) * (1 if i % 2 else -1), dur=0.26) + empty(f"p{k}{i}")
    ev += [[q["t"] + 0.02, "whoosh", 0.8], [q["t"] + 0.26, "impact", 0.9]]
    body += f'<div class="big wq" id="w{k}">WHO SCORED MORE?</div><div class="ck" id="c{k}"><i id="ci{k}"></i></div><div class="stp st" id="s{k}" style="background:{ACC}; font-size:{min(190, int(960 / len(s["stamp"]) / .4))}px">{E(s["stamp"])}</div></div>'
    js += f'tl.fromTo("#h{k}", {{ scale: 1.06 }}, {{ scale: 1, duration: 0.3, ease: "back.out(2)", immediateRender: {"true" if k == 0 else "false"} }}, {q["t"]:.3f});\n'
    js += f'tl.fromTo("#ci{k}", {{ scaleX: 1 }}, {{ scaleX: 0, duration: {ASK:.2f}, ease: "none", immediateRender: false }}, {q["ask"]:.3f});\ntl.set("#c{k}", {{ opacity: 0 }}, {q["r1"]:.3f});\ntl.set("#w{k}", {{ opacity: 0 }}, {q["done"] + 0.1:.3f});\n'
    for j in range(3):
        u = q["ask"] + j * ASK / 3
        js += f'tl.fromTo("#w{k}", {{ scale: 1.07 }}, {{ scale: 1, duration: 0.22, ease: "power3.out", immediateRender: false }}, {u:.3f});\n'
        ev.append([u, "thump", 1.1])
    for i, b in enumerate(bars[1:], 1):
        js += run_up(f"p{k}{i}", b["value"], top, q["r1"], R1)
    js += run_up(f"p{k}0", bars[0]["value"], top, q["r2"], R2, ease="power1.inOut")
    d = q["done"]
    for i in range(1, n):
        js += f'tl.to("#p{k}{i}z", {{ opacity: 0.5, duration: 0.15 }}, {d:.3f});\n'
    js += f'tl.set("#p{k}0", {{ boxShadow: "inset 0 0 0 14px #ffffff" }}, {d:.3f});\n' + hit(f"#s{k}", d + 0.12, -3)
    ev += [[q["r1"], f"riser:{R1:.1f}", 0.5], [q["r1"] + R1, "pop", 0.9], [q["r2"], f"riser:{R2:.1f}", 0.8], [d, "impact", 1.1], [d + 0.27, "stamp", 1.1], [d + 0.1, "crowd:1.5", 1.1]]

def score(a, b):
    """68 TO 50; with a decimal when it would read 68 TO 68"""
    return f"{a:.0f} TO {b:.0f}" if f"{a:.0f}" != f"{b:.0f}" else f"{a:.1f} TO {b:.1f}"
what = lambda s: (lambda b: (last(b["name"]).upper(), full(b["team"]), score(b["value"], max(x["value"] for x in s["bars"] if not x.get("hero"))), GO))(next(b for b in s["bars"] if b.get("hero")))
rows, js3, ev3 = table("e", [what(s) for s in K], T_END)
body += f'<div class="clip ful" id="end" data-start="{T_END:.3f}" data-duration="{END:.3f}" {FREE}><div class="sub"><span>{E(caps(S["footnote"]))}</span></div>{rows}{say("ex", "Explain this one. Anybody?" if len(K) < 2 else "Which one is crazier?", 740, 190, 980, ACC, 2)[0]}</div>'
html, css2, js2, ev2 = app_strip(OUT, "stat-shock", TOTAL, 1180)
css = panel_css(ACC) + css2 + f"""
.wq {{ left:50px; width:980px; top:1356px; font-size:176px; }} .ck {{ position:absolute; left:50px; top:1538px; width:980px; height:20px; border-radius:10px; background:rgba(255,255,255,.14); overflow:hidden; }} .ck i {{ display:block; height:20px; background:{ACC}; transform-origin:0 50%; }}
.st {{ left:70px; width:940px; top:1352px; height:198px; line-height:204px; }}
"""
write(OUT, "ss", css, f'<div id="gold"></div>{body}{html}', js + js3 + js2, TOTAL, sorted(ev + ev3 + ev2, key=lambda e: e[0]), [(q["ask"], q["r1"]) for q in at])
