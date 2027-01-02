"""Game Day: one game before kickoff. The two teams crash together, then their best three meet man against man and the projections climb;
after that a sneaky start and a man to expect less from, each held back behind a gray shirt, and who isn't playing."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, load, need
from bold import (FREE, GO, GOTHIC, STOP, app_strip, caps, empty, enter, full, gothic, head, last, navy, panel, panel_css, run_up, say, shade, shirt, spot, write)

OUT, S = load(__file__)
A, H, ST = S["away"], S["home"], S["stars"]
need(len(ST["away"]) >= 2 and len(ST["home"]) >= 2, "game-day needs two players a side")
navy()
ACC = "#ffb02e"
body, js, ev, t = head("GAME", "DAY", ), "", [], 0.0


def sub(t, d, a, b):
    return f'<div class="sub clip" data-start="{t:.3f}" data-duration="{d:.3f}"><span>{E(a)}</span><b>{E(b)}</b></div>'


# ── the two teams ──
game, when = f'{A["code"]} @ {H["code"]}', S["when"].upper()
D0 = 2.3
body += sub(0, D0, when, S.get("eyebrow", "").split(" · ")[0].upper()) + f'<div class="clip ful" id="vs" data-start="0" data-duration="{D0:.3f}" {FREE}>'
for k, x, y, tm in (("a", -40, 296, A), ("h", 40, 940, H)):
    c = full(tm["code"])
    body += (f'<div class="pn" id="v{k}" style="left:50px; top:{y}px; width:980px; height:620px; background:linear-gradient(160deg, {shade(c, 1.2)}, {shade(c, .55)})"><div style="right:20px; top:60px">{shirt(tm["code"], tm["name"], "", 470)}</div>'
             f'<div style="left:34px; top:60px; font-size:{gothic(tm["code"], 440, 330)}px; text-shadow:0 10px 0 rgba(0,0,0,.3)">{E(tm["code"])}</div><div style="left:36px; top:402px; font-size:{gothic(tm["name"].upper(), 480, 122)}px; text-shadow:0 6px 0 rgba(0,0,0,.3)">{E(tm["name"].upper())}</div></div>')
    js += enter(f"#v{k}", 0, x=x, dur=0.3)
body += '<div class="at" id="at">AT</div></div>'
js += 'tl.fromTo("#at", { scale: 1.12 }, { scale: 1, duration: 0.3, ease: "back.out(3)" }, 0.05);\n'
js += f'tl.to("#va", {{ x: -1060, duration: 0.2, ease: "power2.in" }}, {D0 - 0.2:.3f});\n'
ev += [[0.05, "whoosh", 0.9], [0.3, "impact", 1.1], [0.35, "crowd:1.6", 1.0]]
t = D0
# ── man against man ──
n = min(3, len(ST["away"]), len(ST["home"]))
for k in reversed(range(n)):   # the best last
    a, h = ST["away"][k], ST["home"][k]
    d = 2.7
    body += sub(t, d, "WHO SCORES MORE?", when) + f'<div class="clip ful" id="d{k}" data-start="{t:.3f}" data-duration="{d:.3f}" {FREE}>{panel(f"a{k}", (50, 296, 980, 622), a, a["pos"], A["name"].upper(), "PROJECTED")}{panel(f"h{k}", (50, 938, 980, 622), h, h["pos"], H["name"].upper(), "PROJECTED")}</div>'
    js += enter(f"#a{k}", t, x=-640, dur=0.24) + enter(f"#h{k}", t, x=640, dur=0.24) + empty(f"a{k}") + empty(f"h{k}")
    va, vh = float(a["proj"]), float(h["proj"])
    r = t + 0.85
    js += run_up(f"a{k}", va, max(va, vh), r, 0.8) + run_up(f"h{k}", vh, max(va, vh), r, 0.8)
    if va != vh:
        w, l = ("a", "h") if va > vh else ("h", "a")
        js += f'tl.to("#{l}{k}z", {{ opacity: 0.45, duration: 0.15 }}, {r + 0.85:.3f});\ntl.set("#{w}{k}", {{ boxShadow: "inset 0 0 0 14px #ffffff" }}, {r + 0.85:.3f});\n'
    ev += [[t, "whoosh", 0.8], [t + 0.24, "impact", 0.9], [r, "riser:0.8", 0.5], [r + 0.85, "stamp", 1.0]]
    t += d
# ── the two calls ──
for key, word, col in (("sneaky", "SNEAKY START", GO), ("fade", "EXPECT LESS", STOP)):
    p = S.get(key)
    if p:
        d = 5.0
        h_, j, e = spot(key, t, d, p, word, col, p["pos"], (A if p["team"] == A["code"] else H)["name"].upper(), [("PROJECTED", p["proj"]), ("USUALLY", p["ppg"])], p["why"], hide=1.1)
        body += h_ + sub(t, d, game, when)
        js += j
        ev += e
        t += d
# ── where the points are, when there is no call for it; who is out, and the weather ──
if S.get("edges") and not (S.get("sneaky") and S.get("fade")):
    text = S["edges"][0]
    d = 4.4
    who, _, rest = text.partition(" allows ")
    body += sub(t, d, game, when) + f'<div class="clip ful" id="ed" data-start="{t:.3f}" data-duration="{d:.3f}" {FREE}><div class="stp bn" id="edw" style="opacity:1; background:{ACC}; color:#0c0b10; font-size:128px">WHERE THE POINTS ARE</div>{say("edt", text, 520, 150, 980, most=5)[0]}</div>'
    js += f'tl.fromTo("#edt", {{ y: 50 }}, {{ y: 0, duration: 0.25, ease: "power3.out", immediateRender: false }}, {t:.3f});\ntl.fromTo("#edw", {{ scale: 1.15 }}, {{ scale: 1, duration: 0.2, immediateRender: false }}, {t:.3f});\n'
    ev += [[t, "whoosh", 0.8], [t + 0.3, "stamp", 0.9]]
    t += d
outs = S.get("outs", [])[:2]
if outs or S.get("weather"):
    d = 2.2 + 1.5 * (len(outs) + (1 if S.get("weather") else 0))
    body += sub(t, d, game, when) + f'<div class="clip ful" id="ou" data-start="{t:.3f}" data-duration="{d:.3f}" {FREE}><div class="stp bn" style="opacity:1; background:{STOP}; font-size:128px">{"NOT PLAYING" if outs else "THE WEATHER"}</div>'
    y = 466
    for i, o in enumerate(outs):
        u = t + i * 0.9
        body += panel(f"o{i}", (50, y, 980, 420), dict(o, number=o.get("number")), o["pos"], (f'NEXT: {last(o["next"])}, {o["nextProj"]}' if o.get("next") else o["why"]).upper())
        js += enter(f"#o{i}", u, x=640, dur=0.24) + f'tl.set("#o{i}b", {{ opacity: 0.25 }}, 0);\n' + (f'tl.set("#o{i}", {{ opacity: 0 }}, 0);\ntl.set("#o{i}", {{ opacity: 1 }}, {u:.3f});\n' if i else "")
        ev += [[u, "whoosh", 0.7], [u + 0.24, "buzz", 0.9]]
        y += 440
    if S.get("weather"):
        body += say("wx", S["weather"].rstrip("."), y + 20, 130, 980, ACC, 2)[0]
        js += f'tl.fromTo("#wx", {{ opacity: 0, y: 40 }}, {{ opacity: 1, y: 0, duration: 0.2 }}, {t + len(outs) * 0.9:.3f});\n' if outs else ""
    body += "</div>"
    t += d
# ── the end ──
END = 4.0
TOTAL = t + END
men = ST["away"][:n], ST["home"][:n]
body += sub(t, END, "WHO ARE YOU STARTING?", when) + f'<div class="clip ful" data-start="{t:.3f}" data-duration="{END:.3f}" {FREE}>'
RH = 720 // n - 14
for i in range(n):
    for s_, p in enumerate((men[0][i], men[1][i])):
        nm = last(p["name"]).upper()
        body += f'<div class="ec" id="e{i}{s_}" style="left:{50 + s_ * 498}px; top:{300 + i * (RH + 14)}px; height:{RH}px; line-height:{RH}px; background:linear-gradient(100deg, {shade(full(p["team"]), 1.1)}, {shade(full(p["team"]), .7)})"><span style="font-size:{gothic(nm, 310, RH * .6)}px">{E(nm)}</span><b style="font-size:{min(110, RH * .6):.0f}px">{float(p["proj"]):.1f}</b></div>'
        js += enter(f"#e{i}{s_}", t + i * 0.08, x=330 if s_ else -330, dur=0.25)
    ev.append([t + i * 0.08 + 0.18, "stamp", 0.7])
body += "</div>"
html, css2, js2, ev2 = app_strip(OUT, "game-day", TOTAL, 1060)
css = panel_css(ACC) + css2 + f"""
.at {{ position:absolute; left:430px; top:818px; width:220px; height:220px; border-radius:110px; background:#fff; border:14px solid #0c0b10; box-sizing:border-box; text-align:center; {GOTHIC} font-size:150px; line-height:196px; color:#0c0b10; }}
.ec {{ position:absolute; width:482px; border-radius:22px; overflow:hidden; {GOTHIC} color:#fff; white-space:nowrap; }} .ec span {{ position:absolute; left:22px; }} .ec b {{ position:absolute; right:20px; font-weight:400; }}
"""
write(OUT, "gd", css, f'<div id="gold"></div>{body}{html}', js + js2, TOTAL, sorted(ev + ev2, key=lambda e: e[0]))
