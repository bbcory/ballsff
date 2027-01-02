"""Intel Report: three things that changed, one man each. A word says what it is (a role on the rise, the next man up, a role slipping), a
gray shirt turns into him, and where it is a share of the work it climbs or falls in front of you. At the end the three side by side."""
import os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, load, need
from bold import (FREE, GO, STOP, app_strip, caps, full, head, last, navy, panel_css, spot, table, write)

OUT, S = load(__file__)
I = S["items"]
need(len(I) == 3, "intel-report needs 3 items")
navy()
ACC = "#ffc53d"
COL = {"rise": GO, "boom": GO, "next": "#2f7df6", "sleeper": "#2f7df6", "slip": STOP, "bust": STOP}
SAY = {"rise": "GOING UP", "boom": "BIG DAY", "next": "NEXT UP", "sleeper": "ADD HIM", "slip": "GOING DOWN", "bust": "BAD DAY"}
DUR, END = 6.3, 4.2
body, js, ev, t = head(S["title_top"].upper(), S["title_gold"].upper()), "", [], 0.0
for i, it in enumerate(I):
    share = next((m for m in (re.match(r"^(.+?): (\d+)% → (\d+)%$", x) for x in it["lines"] if x) if m), None)
    left = [x for x in it["lines"] if not (share and x == share[0])]
    # The number in the line under his name, the rest as the reason.
    take = it["take"]
    proj = re.match(r"^Projects ([\d.]+)", take)
    ros = re.search(r"(\d+)% rostered", take)
    facts = ([("PROJECTED", proj[1])] if proj else []) + ([("ROSTERED", f"{ros[1]}%")] if ros else [])
    # The Monday version: what he scored, what he was projected, how many had him.
    for rx, word in ((r"^([\d.]+) PPR points (?:vs|at) \w+$", "SCORED"), (r"^Projected ([\d.]+)$", "PROJECTED"), (r"^Started in (\d+%) of leagues$", "STARTED"), (r"^Rostered in (\d+%) of leagues$", "ROSTERED")):
        for x in left + [take]:
            m = re.match(rx, x)
            if m and len(facts) < 3 and word not in [a for a, _ in facts]:
                facts.append((word, m[1]))
                left = [z for z in left if z != x]
                take = "" if x == take else take
    last3 = next((re.match(r"^Last 3 games: ([\d.]+) PPG$", x) for x in left if x.startswith("Last 3 games:")), None)
    if last3:
        facts.append(("LAST 3", last3[1]))
        left = [x for x in left if x != last3[0]]
    own = f'{it["name"]}: '
    left = [x[len(own):] if x.startswith(own) else x for x in left]
    why = ". ".join(left[:1] if share or it["kind"] == "next" else left[:2])
    if it["kind"] in ("boom", "bust", "sleeper"):
        why = left[0] if left and it["kind"] != "bust" else take or why
    h, j, e = spot(f"i{i}", t, DUR, it, it["kicker"].upper(), COL[it["kind"]], "", f'{it["pos"]} · {it["team"]}', facts, why, hide=1.2, meter=(share[1], int(share[2]), int(share[3])) if share else None)
    body += h + f'<div class="sub clip" data-start="{t:.3f}" data-duration="{DUR:.3f}"><span>{E(S.get("eyebrow", "").split(" · ")[0].upper())}</span><b>{i + 1} OF 3</b></div>'
    js += j
    ev += e
    t += DUR
rows, js3, ev3 = table("e", [(last(x["name"]).upper(), full(x["team"]), SAY[x["kind"]], COL[x["kind"]]) for x in I], t, room=620)
TOTAL = t + END
body += f'<div class="clip ful" data-start="{t:.3f}" data-duration="{END:.3f}" {FREE}><div class="sub"><span>{E(S["cta"].upper())}</span></div>{rows}</div>'
html, css2, js2, ev2 = app_strip(OUT, "intel-report", TOTAL, 960)
write(OUT, "ir", panel_css(ACC) + css2, f'<div id="gold"></div>{body}{html}', js + js3 + js2, TOTAL, sorted(ev + ev3 + ev2, key=lambda e: e[0]))
