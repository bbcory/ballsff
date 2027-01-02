"""Would You Rather: two panels across the whole width, A above and B below, three seconds to choose, then the numbers climb and the
better one pushes the other away. Every round is redraft or dynasty and never mixes them; the end asks for the answers in order."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, load, need
from bold import (caps, FREE, GOTHIC, app_strip, empty, enter, full, gothic, head, last, navy, panel, panel_css, run_up, shade, write)

OUT, S = load(__file__)
R = S["rounds"]
need(3 <= len(R) <= 4, "would-you-rather needs 3 or 4 rounds (keeps it under 30 seconds)")
for r in R:
    need(r["answer"] in ("a", "b", "even"), "answer must be a, b or even")
navy()
ACC = "#7fb2ff"
ASK, RACE, HOLD, END = 2.7, 0.95, 1.75, 4.0
PH = 556
Y1, Y2 = 296, 1560 - PH   # the gap between them is for OR, and then for the last word
at, t = [], 0.0
for k in range(len(R)):
    ask = t + 0.25
    race = ask + ASK
    at.append(dict(t=t, ask=ask, race=race, done=race + RACE))
    t = race + RACE + HOLD
T_END = t
TOTAL = T_END + END


def side(id_, o, y, letter, unit):
    men = o.get("players") or []
    name = o["text"] if len(men) != 1 else None
    return panel(id_, (50, y, 980, PH), men[0] if men else {"name": o["text"]}, letter, caps(o.get("sub", "")), unit, shirts=men or None, name=name)


body, js, ev = head("WOULD YOU", "RATHER"), "", []
for k, r in enumerate(R):
    q, nxt = at[k], at[k + 1]["t"] if k < len(R) - 1 else T_END
    body += (f'<div class="clip rd" id="r{k}" data-start="{q["t"]:.3f}" data-duration="{nxt - q["t"]:.3f}" {FREE}><div class="sub"><span>{E(r["tag"])}</span><b>{k + 1} OF {len(R)}</b></div>'
             f'{side(f"a{k}", r["a"], Y1, "A", r["value_label"])}{side(f"b{k}", r["b"], Y2, "B", r["value_label"])}'
             f'<div class="or" id="o{k}"><i id="oi{k}">OR</i>' + "".join(f'<i id="n{k}{n}" style="opacity:0">{n}</i>' for n in (3, 2, 1)) + f'</div><div class="why" id="y{k}"><span style="font-size:{gothic(caps(r.get("why", "")), 1000, 116)}px">{E(caps(r.get("why", "")))}</span></div></div>')
    js += enter(f"#a{k}", q["t"], x=-40 if k == 0 else -640, dur=0.26) + enter(f"#b{k}", q["t"], x=40 if k == 0 else 640, dur=0.26) + empty(f"a{k}") + empty(f"b{k}")
    ev += [[q["t"] + 0.02, "whoosh", 0.8], [q["t"] + 0.26, "impact", 0.9]]
    step = ASK / 3
    js += f'tl.set("#oi{k}", {{ opacity: 0 }}, {q["ask"] + 0.35:.3f});\n'
    for i, n in enumerate((3, 2, 1)):
        u = q["ask"] + i * step + (0.35 if i == 0 else 0)
        js += f'tl.set("#n{k}{n}", {{ opacity: 1 }}, {u:.3f});\ntl.fromTo("#o{k}", {{ scale: 1.25 }}, {{ scale: 1, duration: 0.2, ease: "power3.out", immediateRender: false }}, {u:.3f});\ntl.set("#n{k}{n}", {{ opacity: 0 }}, {q["ask"] + (i + 1) * step:.3f});\n'
        ev.append([u, "thump", 1.1])
    for s, x in (("a", 0), ("b", 1.35)):   # while you think, one and then the other leans in
        js += f'tl.fromTo("#{s}{k}", {{ scale: 1 }}, {{ scale: 1.015, duration: 0.3, yoyo: true, repeat: 1, ease: "sine.inOut", immediateRender: false }}, {q["ask"] + 0.1 + x:.3f});\n'
    js += f'tl.set("#o{k}", {{ opacity: 0 }}, {q["race"]:.3f});\n'
    va, vb = float(r["a"]["value"]), float(r["b"]["value"])
    dec = 0 if va == int(va) and vb == int(vb) else 1
    js += run_up(f"a{k}", va, max(va, vb), q["race"], RACE, dec) + run_up(f"b{k}", vb, max(va, vb), q["race"], RACE, dec)
    ev.append([q["race"], f"riser:{RACE:.2f}", 0.6])
    d = q["done"]
    if r["answer"] != "even":
        w, l = (r["answer"], "b" if r["answer"] == "a" else "a")
        js += f'tl.to("#{l}{k}z", {{ opacity: 0.6, duration: 0.15 }}, {d:.3f});\ntl.to("#{l}{k}", {{ scale: 0.94, duration: 0.2, ease: "power3.out" }}, {d:.3f});\ntl.set("#{w}{k}", {{ boxShadow: "inset 0 0 0 14px #ffffff" }}, {d:.3f});\ntl.to("#{w}{k}", {{ scale: 1.02, duration: 0.2, ease: "back.out(3)" }}, {d:.3f});\n'
        ev += [[d, "stamp", 1.1], [d + 0.03, "ding", 0.9]]
    else:
        ev += [[d, "pop", 1.0]]
    js += f'tl.fromTo("#y{k}", {{ opacity: 0, scale: 1.3 }}, {{ opacity: 1, scale: 1, duration: 0.18, ease: "power4.in" }}, {d + 0.2:.3f});\n'

h = 700 // len(R) - 16
name_of = lambda o: " + ".join(last(p["name"]) for p in o["players"]).upper() if o.get("players") else o["text"].upper()
color_of = lambda o: full(o["players"][0]["team"]) if o.get("players") else "#44424b"
rows = "".join(f'<div class="rw3" id="e{k}" style="top:{300 + k * (h + 16)}px; height:{h}px; line-height:{h}px"><p style="background:{shade(color_of(r["a"]), .85)}"><i>A</i><span style="font-size:{gothic(name_of(r["a"]), 370, h * .6)}px">{E(name_of(r["a"]))}</span></p><p style="background:{shade(color_of(r["b"]), .85)}"><i>B</i><span style="font-size:{gothic(name_of(r["b"]), 370, h * .6)}px">{E(name_of(r["b"]))}</span></p></div>' for k, r in enumerate(R))
body += f'<div class="clip rd" id="end" data-start="{T_END:.3f}" data-duration="{END:.3f}" {FREE}><div class="sub"><span>YOUR {len(R)} LETTERS?</span><b>COMMENT THEM</b></div>{rows}</div>'
for k in range(len(R)):
    js += enter(f"#e{k}", T_END + k * 0.08, x=640 if k % 2 else -640, dur=0.25)
    ev.append([T_END + k * 0.08 + 0.18, "stamp", 0.7])
html, css2, js2, ev2 = app_strip(OUT, "would-you-rather", TOTAL, 1060)
css = panel_css(ACC) + css2 + f"""
.rd {{ position:absolute; left:0; top:0; width:1080px; height:1920px; }}
.or {{ position:absolute; left:430px; top:{(Y1 + PH + Y2) // 2 - 110}px; width:220px; height:220px; border-radius:110px; background:#fff; border:14px solid #0c0b10; box-sizing:border-box; }} .or i {{ position:absolute; inset:0; font-style:normal; text-align:center; {GOTHIC} font-size:150px; line-height:196px; color:#0c0b10; }}
.why {{ position:absolute; left:50px; top:{(Y1 + PH + Y2) // 2 - 74}px; width:980px; text-align:center; opacity:0; }} .why span {{ display:inline-block; {GOTHIC} line-height:140px; height:136px; background:#fff; color:#0c0b10; border-radius:22px; padding:0 34px; white-space:nowrap; }}
.rw3 {{ position:absolute; left:50px; width:980px; display:flex; gap:16px; {GOTHIC} color:#fff; }} .rw3 p {{ margin:0; flex:1; border-radius:22px; overflow:hidden; display:flex; align-items:center; white-space:nowrap; }} .rw3 i {{ font-style:normal; width:96px; text-align:center; font-size:{h * .7:.0f}px; color:{ACC}; }}
"""
write(OUT, "wy", css, f'<div id="gold"></div>{body}{html}', js + js2, TOTAL, sorted(ev + ev2, key=lambda e: e[0]), [(q["ask"], q["race"]) for q in at])
