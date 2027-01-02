"""Waiver Wire: a countdown to the man to claim first. Each comes as a gray shirt and turns into himself, with how few leagues have him, what
he is projected for and the one reason. Number one is held back to the end; then the whole list once more, to save."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import load, need
from bold import (FREE, GO, app_strip, caps, full, head, last, navy, panel_css, spot, table, write)
from frame import E

OUT, S = load(__file__)
P = S["picks"]
need(3 <= len(P) <= 4, "waiver-wire needs 3 or 4 picks")
navy()
ACC = "#49b6ff"
END = 4.2
order = list(reversed(P))
body, js, ev, t = head("WAIVER", "WIRE"), "", [], 0.0
for i, p in enumerate(order):
    top = i == len(order) - 1
    dur = (4.5 if len(P) == 4 else 5.2) + (0.9 if top else 0)
    chip = {c["label"]: c["value"] for c in p["chips"]}
    proj = next((v for k, v in chip.items() if "PROJ" in k), None)
    rest = [(k, v) for k, v in chip.items() if "PROJ" not in k][:1]
    facts = [("ROSTERED", p["rostered"].split(" ")[0])] + ([("PROJECTED", proj)] if proj else []) + rest
    h, j, e = spot(f"w{i}", t, dur, p, f'NUMBER {p["rank"]}', ACC if not top else GO, "", f'{p["pos"]} · {p["team"]}', facts, p["why"], hide=1.6 if top else 1.0)
    body += h + f'<div class="sub clip" data-start="{t:.3f}" data-duration="{dur:.3f}"><span>{E(caps(S["title_gold"]))}</span><b>{"THE ONE TO GET" if top else f"{len(P)} TO CLAIM"}</b></div>'
    js += j
    ev += e + ([[t + 0.2, "riser:1.3", 0.8], [t + 1.65, "crowd:1.4", 1.0]] if top else [])
    t += dur
rows, js3, ev3 = table("e", [(last(p["name"]).upper(), full(p["team"]), p["rostered"].split(" ")[0], "#2b2a2f") for p in P], t)
TOTAL = t + END
body += f'<div class="clip ful" data-start="{t:.3f}" data-duration="{END:.3f}" {FREE}><div class="sub"><span>YOUR FIRST CLAIM?</span><b>ROSTERED</b></div>{rows}</div>'
html, css2, js2, ev2 = app_strip(OUT, "waiver-wire", TOTAL, 1060)
write(OUT, "ww", panel_css(ACC) + css2, f'<div id="gold"></div>{body}{html}', js + js3 + js2, TOTAL, sorted(ev + ev3 + ev2, key=lambda e: e[0]))
