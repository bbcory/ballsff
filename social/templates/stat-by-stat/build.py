"""Stat by Stat: two men without names, A and B. Line after line comes down, the better number lights up and his side gets the point. Then it
waits for your letter, and the two shirts turn into who they are."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, fmt, load, need
from bold import (FREE, GOTHIC, PANEL, app_strip, enter, first, full, gothic, head, last, navy, num, panel_css, shade, shirt, write)

OUT, S = load(__file__)
R, A, B = S["rows"], S["a"], S["b"]
need(4 <= len(R) <= 6, "stat-by-stat needs 4 to 6 lines")
navy()
ACC = "#4fe0b5"
GAP, PAUSE, END = 1.55, 3.0, 4.9
T0 = 0.45
at = [T0 + i * GAP for i in range(len(R))]
T_ASK = at[-1] + GAP
T_WHO = T_ASK + PAUSE
TOTAL = T_WHO + END
same = A["team"] == B["team"]
PY, PH, RY = 296, 520, 836
RH = (1560 - RY) // len(R)
abbr = {"PPR PER GAME": "POINTS", "BEST GAME": "BEST GAME", "TOUCHDOWNS": "TDs", "LAST 3 GAMES PPG": "LAST 3", "TARGETS PER GAME": "TARGETS", "CATCHES PER GAME": "CATCHES", "REC YARDS PER GAME": "REC YARDS", "RUSH YARDS PER GAME": "RUSH YARDS", "CARRIES PER GAME": "CARRIES"}


def side(k, p, x, letter):
    c = full(p["team"])
    nm, fn = last(p["name"]).upper(), first(p["name"]).upper()
    hid = shade(c, .5) if same else PANEL   # two of one team: that much may be seen
    gray = f'<div class="{"" if same else "gr"}" style="right:10px; top:10px">{shirt(p["team"] if same else "XX", letter, "?", 262)}</div>'
    return (f'<div class="pn sd" id="{k}" style="left:{x}px; background:{hid}"><div class="in" id="{k}q">{gray}<div class="lt">{letter}</div></div>'
            f'<div class="in" id="{k}w" style="background:linear-gradient(170deg, {shade(c, 1.2)}, {shade(c, .7)})"><div style="right:10px; top:10px">{shirt(p["team"], p["name"], num(p), 262)}</div><div class="lt">{letter}</div>'
            f'<div class="f3" style="font-size:{gothic(fn, 430, 70)}px">{E(fn)}</div><div class="n3" style="font-size:{gothic(nm, 350, 124)}px">{E(nm)}</div></div><div class="sc" id="{k}s">0</div></div>')


pos = S["blind_meta"].split(" · ")[0]
body = (head("STAT BY", "STAT") + f'<div class="sub clip" data-start="0" data-duration="{T_WHO:.3f}"><span>{"SAME TEAM" if same else "ALMOST THE SAME POINTS"}</span><b>TWO {pos}s</b></div>'
        f'<div class="sub clip" data-start="{T_WHO:.3f}" data-duration="{TOTAL - T_WHO:.3f}"><span>{"DEAD EVEN" if "EVEN" in S["verdict"] else "WERE YOU RIGHT?"}</span><b>{pos} · {S["blind_meta"].split(" · ")[-1]}</b></div>' + side("a", A, 50, "A") + side("b", B, 550, "B"))
js = enter("#a", 0, x=-36, dur=0.3) + enter("#b", 0, x=36, dur=0.3) + 'tl.set("#aw, #bw", { opacity: 0 }, 0);\n'
ev = [[0.05, "whoosh", 0.8], [0.3, "impact", 1.0]]
js += "".join(f'tl.fromTo("#{k}q > div:first-child", {{ rotation: {-3 * d} }}, {{ rotation: {3 * d}, duration: 0.4, yoyo: true, repeat: 1, ease: "sine.inOut", immediateRender: false }}, 0.2);\n' for k, d in (("a", 1), ("b", -1)))
sa = sb = 0
for i, r in enumerate(R):
    t, y = at[i], RY + i * RH
    a, b = r["a"], r["b"]
    low = r.get("better") == "low"
    w = "" if a == b else "a" if (a > b) != low else "b"
    lab = abbr.get(r["label"], r["label"])
    size = min(118, round(RH * .86))
    body += (f'<div class="ro" id="r{i}" style="top:{y}px; height:{RH - 12}px; line-height:{RH - 8}px"><em class="l" id="r{i}a"></em><em class="r" id="r{i}b"></em><b style="left:0; font-size:{size}px">{E(fmt(a))}</b>'
             f'<i style="font-size:{gothic(lab, 372, min(84, round(RH * .62)))}px">{E(lab)}</i><b style="right:0; font-size:{size}px">{E(fmt(b))}</b></div>')
    js += f'tl.fromTo("#r{i}", {{ opacity: 0, y: -70 }}, {{ opacity: 1, y: 0, duration: 0.2, ease: "power3.in" }}, {t:.3f});\n'
    u = t + 0.62
    if w:
        sa, sb = sa + (w == "a"), sb + (w == "b")
        js += f'tl.set("#r{i}{w}", {{ opacity: 1 }}, {u:.3f});\ntl.fromTo("#r{i}{w}", {{ scaleX: 0 }}, {{ scaleX: 1, duration: 0.18, ease: "power3.out", immediateRender: false }}, {u:.3f});\n'
        js += f'{{ const o = {{ u: 0 }}; tl.fromTo(o, {{ u: 0 }}, {{ u: 1, duration: 0.02, immediateRender: false, onUpdate: () => {{ document.getElementById("{w}s").textContent = o.u > 0.5 ? "{sa if w == "a" else sb}" : "{(sa if w == "a" else sb) - 1}"; }} }}, {u:.3f}); }}\n'
        js += f'tl.fromTo("#{w}s", {{ scale: 1.5 }}, {{ scale: 1, duration: 0.25, ease: "power3.out", immediateRender: false }}, {u:.3f});\n'
    ev += [[t + 0.18, "stamp", 0.8], [u, "ding" if w else "pop", 0.8]]
body += f'<div class="clip ful" id="ask" data-start="{T_ASK:.3f}" data-duration="{PAUSE:.3f}" {FREE}><div class="stp aq" id="abq">A OR B?</div>' + "".join(f'<div class="big n3c" id="n{n}">{n}</div>' for n in (3, 2, 1)) + "</div>"
js += f'tl.fromTo("#abq", {{ opacity: 1, scale: 1.3 }}, {{ opacity: 1, scale: 1, duration: 0.2, ease: "power4.in" }}, {T_ASK:.3f});\n'
for j, n in enumerate((3, 2, 1)):
    u = T_ASK + j * PAUSE / 3
    js += f'tl.set("#n{n}", {{ opacity: {1 if j == 0 else 0} }}, {T_ASK:.3f});\ntl.set("#n{n}", {{ opacity: 1 }}, {max(u, T_ASK + 0.01):.3f});\ntl.fromTo("#n{n}", {{ scale: 1.4 }}, {{ scale: 1, duration: 0.2, ease: "power3.out", immediateRender: false }}, {u:.3f});\ntl.set("#n{n}", {{ opacity: 0 }}, {u + PAUSE / 3:.3f});\n'
    ev.append([u, "thump", 1.2])
for k, d in (("a", 0.0), ("b", 0.75)):   # one, and then the other
    u = T_WHO + d
    js += f'tl.set("#{k}w", {{ opacity: 1 }}, {u:.3f});\ntl.set("#{k}q", {{ opacity: 0 }}, {u:.3f});\ntl.fromTo("#{k}", {{ scale: 1.08 }}, {{ scale: 1, duration: 0.25, ease: "power2.out", immediateRender: false }}, {u:.3f});\n'
    ev += [[u, "impact", 1.1], [u + 0.05, "ding", 0.9]]
ev.append([T_WHO + 0.75, "crowd:1.6", 1.1])
if sa != sb:
    js += f'tl.set("#{"a" if sa > sb else "b"}", {{ boxShadow: "0 0 0 10px {ACC}" }}, {T_WHO + 1.3:.3f});\n'
html, css2, js2, ev2 = app_strip(OUT, "stat-by-stat", TOTAL, 82)   # in the title's place: the lines can be read to the last picture
if html:
    js += f'tl.set("#hd, .sub", {{ opacity: 0 }}, {TOTAL - 1.5:.3f});\n'
css = panel_css(ACC) + css2 + f"""
.sd {{ top:{PY}px; width:480px; height:{PH}px; }} .in {{ inset:0; }} .in > div {{ position:absolute; line-height:1; white-space:nowrap; }} .lt {{ left:26px; top:6px; font-size:250px; color:#fff; text-shadow:0 8px 0 rgba(0,0,0,.3); }}
.f3 {{ left:26px; top:292px; text-shadow:0 4px 0 rgba(0,0,0,.35); }} .n3 {{ left:24px; top:360px; text-shadow:0 5px 0 rgba(0,0,0,.35); }} .pn .sc {{ right:26px; bottom:4px; font-size:{200}px; color:{ACC}; text-shadow:0 7px 0 rgba(0,0,0,.4); transform-origin:100% 100%; }}
.ro {{ position:absolute; left:50px; width:980px; border-radius:20px; background:#232228; overflow:hidden; {GOTHIC} color:#fff; white-space:nowrap; opacity:0; }} .ro em {{ position:absolute; top:0; bottom:0; width:292px; background:#12805f; opacity:0; }} .ro em.l {{ left:0; transform-origin:0 50%; }} .ro em.r {{ right:0; transform-origin:100% 50%; }}
.ro b {{ position:absolute; top:0; width:292px; text-align:center; font-weight:400; font-variant-numeric:tabular-nums; }} .ro i {{ position:absolute; left:292px; width:396px; top:0; text-align:center; font-style:normal; color:rgba(255,255,255,.86); }}
.aq {{ left:50px; width:740px; top:576px; height:226px; line-height:236px; font-size:236px; background:#fff; color:#0c0b10; }} .n3c {{ left:806px; width:224px; height:224px; line-height:234px; top:577px; border-radius:112px; background:{ACC}; color:#0c0b10; font-size:210px; opacity:0; }}
"""
write(OUT, "sb", css, f'<div id="gold"></div>{body}{html}', js + js2, TOTAL, sorted(ev + ev2, key=lambda e: e[0]), [(T_ASK, T_WHO)])
