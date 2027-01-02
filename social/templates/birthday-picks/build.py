"""Birthday Picks: your day (or month, or your phone's last digit) is a jersey number, and whoever wears it is your man. The days run by
one large panel at a time, each waiting to be yours, and fill the calendar below; then the best and the worst draw face each other.
The calendar stays to the end: people stop the video to find theirs."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, load, need
from bold import (FREE, GO, GOTHIC, STOP, app_strip, enter, first, full, gothic, head, hit, last, navy, num, panel_css, shade, shirt, write)

OUT, S = load(__file__)
C, mode = S["cells"], S.get("mode", "birthday")
need(len(C) in (31, 12, 10), "cells must be 31 (birthday), 12 (month) or 10 (phone digit)")
need(sum(1 for c in C if c.get("free")) <= 1 and not any(c.get("none") for c in C), "every day needs a player, one may be a free pick")
best, worst = S["best"], S["worst"]
need(0 <= best < len(C) and 0 <= worst < len(C), "best/worst must index cells")
navy()
ACC = "#ff5fa8"
MONTHS = "JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC".split()
key = lambda c: MONTHS[int(c["key"]) - 1] if mode == "month" else str(c["key"])
ORD = lambda n: f"{n}{'TH' if 10 <= n % 100 <= 20 else {1: 'ST', 2: 'ND', 3: 'RD'}.get(n % 10, 'TH')}"
long = lambda c: {"month": key(c), "digit": f"ENDS IN {key(c)}"}.get(mode, ORD(int(c["key"])))
val = lambda c: f'{float(c["stat"].split()[0]):.1f}'
N = len(C)
STEP = {31: 0.44, 12: 0.95, 10: 1.05}[N]
T0, DUEL, END = 1.5, 3.4, 3.0
T_DUEL = T0 + N * STEP + 0.3
T_END = T_DUEL + DUEL
TOTAL = T_END + END
PY, PH = 296, 700
GY, GH = 1016, 544
COLS = {31: 7, 12: 4, 10: 5}[N]
ROWS = -(-N // COLS)
CW, CH = 980 / COLS, GH / ROWS

what = {"birthday": "BIRTHDAY", "month": "BIRTH MONTH", "digit": "PHONE'S LAST DIGIT"}[mode]
slot = S["title_gold"].replace("= ", "").replace("YOUR ", "")
ask = {"birthday": "WAIT FOR YOUR DAY", "month": "WAIT FOR YOUR MONTH", "digit": "WAIT FOR YOUR DIGIT"}[mode]


def man(i, c, dur):
    if c.get("free"):
        return (f'<div class="pn mn clip" id="m{i}" data-start="{T0 + i * STEP:.3f}" data-duration="{dur:.3f}" style="background:linear-gradient(160deg, {ACC}, {shade(ACC, .55)})" {FREE}><div class="ky" style="font-size:400px">{key(c)}</div>'
                f'<div class="f1" style="font-size:84px">NOBODY WEARS IT</div><div class="l1" style="font-size:{gothic("PICK ANYBODY", 920, 210)}px">PICK ANYBODY</div></div>')
    co, nm, fn = full(c["team"]), last(c["name"]).upper(), first(c["name"]).upper()
    k = key(c)
    big = gothic(nm, 920, 190)
    return (f'<div class="pn mn clip" id="m{i}" data-start="{T0 + i * STEP:.3f}" data-duration="{dur:.3f}" style="background:linear-gradient(160deg, {shade(co, 1.18)}, {shade(co, .62)})" {FREE}>'
            f'<div style="right:20px; top:-6px">{shirt(c["team"], c["name"], num(c), 380)}</div><div class="ky" style="font-size:{gothic(k, 500, 400)}px">{k}</div>'
            f'<div class="f1" style="font-size:{gothic(fn, 480, 84)}px">{E(fn)}</div><div class="l1" style="font-size:{big}px">{E(nm)}</div><div class="s1">{val(c)}<i>PPR A GAME</i></div></div>')


body, js, ev = head(f"YOUR {what}", f"= YOUR {slot}"), "", []
spin = [C[(i * 7 + 3) % N] for i in range(7)]
body += (f'<div class="sub clip" data-start="0" data-duration="{T_DUEL:.3f}"><span>{ask}</span><b>{E(S.get("league", ""))} NUMBERS</b></div>'
         f'<div class="pn mn clip" id="ro" data-start="0" data-duration="{T0:.3f}" style="background:#26242c" {FREE}><div class="gr" style="right:20px; top:-6px">{shirt("XX", slot, "?", 380)}</div><div class="roll"><div id="rl">' +
         "".join(f'<div style="font-size:{gothic(key(c), 500, 400)}px">{key(c)}</div>' for c in spin) + '</div></div><div class="l1" style="font-size:190px">WHO IS IT?</div></div>')
js += f'tl.fromTo("#rl", {{ y: -150 }}, {{ y: {-6 * 400}, duration: {T0 - 0.1:.2f}, ease: "power2.out" }}, 0);\n'
ev += [[0.1 + (T0 - 0.2) * (i / 6) ** 1.5, "tick", 1.0] for i in range(7)]
cells = ""
for i, c in enumerate(C):
    t = T0 + i * STEP
    dur = STEP if i < N - 1 else T_DUEL - t
    body += man(i, c, dur)
    x, y = 50 + (i % COLS) * CW, GY + (i // COLS) * CH
    nm = last(c["name"]).upper()
    shade_ = shade(ACC if c.get("free") else full(c["team"]), .85)
    ks = min(CH * .46, 120)
    cells += (f'<div class="ce" style="left:{x + 3:.1f}px; top:{y + 3:.1f}px; width:{CW - 6:.1f}px; height:{CH - 6:.1f}px"><u id="u{i}" style="background:{shade_}"></u><b style="font-size:{min(ks, gothic(key(c), CW - 20, 200)):.0f}px; line-height:{ks:.0f}px">{key(c)}</b>'
              f'<span id="k{i}" style="font-size:{gothic(nm, CW - 18, CH * .36)}px" {"data-layout-ignore" if N == 31 else ""}>{E(nm)}</span></div>')
    js += f'tl.fromTo("#m{i}", {{ scale: 1.05 }}, {{ scale: 1, duration: {min(.2, STEP * .45):.2f}, ease: "power2.out" }}, {t:.3f});\ntl.set("#u{i}, #k{i}", {{ opacity: 1 }}, {t:.3f});\n'
    ev.append([t, "pop" if N < 20 else "tick", 0.9])
body += f'<div id="cal" {FREE}>{cells}</div>'


def half(id_, i, left, word, col):
    c = C[i]
    co, nm = full(c["team"]), last(c["name"]).upper()
    return (f'<div class="pn hv" id="{id_}" style="left:{left}px; background:linear-gradient(170deg, {shade(co, 1.15)}, {shade(co, .55)})"><div style="right:14px; top:206px">{shirt(c["team"], c["name"], num(c), 236)}</div>'
            f'<div class="wd" style="background:{col}">{word}</div><div class="d1" style="font-size:{gothic(long(c), 430, 132)}px">{long(c)}</div><div class="l2" style="font-size:{gothic(nm, 436, 124)}px">{E(nm)}</div><div class="s2">{val(c)}</div></div>')


body += (f'<div class="clip ful" id="du" data-start="{T_DUEL:.3f}" data-duration="{TOTAL - T_DUEL:.3f}" {FREE}><div class="sub clip" data-start="{T_DUEL:.3f}" data-duration="{TOTAL - T_DUEL:.3f}"><span>WHO DID YOU GET?</span></div>'
         f'{half("hb", best, 50, "BEST DRAW", GO)}{half("hw", worst, 550, "WORST DRAW", STOP)}</div>')
js += enter("#hb", T_DUEL, x=-540, dur=0.28) + enter("#hw", T_DUEL + 0.9, x=540, dur=0.28) + f'tl.set("#hw", {{ opacity: 0 }}, 0);\ntl.set("#hw", {{ opacity: 1 }}, {T_DUEL + 0.9:.3f});\n'
for i, col, t in ((best, GO, T_DUEL + 0.2), (worst, STOP, T_DUEL + 1.1)):
    js += f'tl.set("#u{i}", {{ boxShadow: "inset 0 0 0 8px {col}" }}, {t:.3f});\n'
ev += [[T_DUEL, "whoosh", 0.8], [T_DUEL + 0.26, "ding", 1.1], [T_DUEL + 0.28, "crowd:1.2", 1.0], [T_DUEL + 0.9, "whoosh", 0.8], [T_DUEL + 1.16, "buzz", 1.1], [T_DUEL + 1.18, "impact", 0.9]]
# The strip takes the title's place, so that the calendar can be read to the last picture.
html, css2, js2, ev2 = app_strip(OUT, "birthday-picks", TOTAL, 82)
css = panel_css(ACC) + css2 + f"""
.ful {{ position:absolute; left:0; top:0; width:1080px; height:1920px; }}
.mn {{ left:50px; top:{PY}px; width:980px; height:{PH}px; }} .gr svg path {{ fill:#6b6a66; }}
.pn .ky {{ left:34px; top:14px; line-height:400px; height:400px; color:#fff; text-shadow:0 10px 0 rgba(0,0,0,.3); }} .roll {{ left:34px; top:14px; width:560px; height:400px; overflow:hidden; }} #rl div {{ height:400px; line-height:400px; color:{ACC}; }}
.f1 {{ left:36px; top:418px; }} .l1 {{ left:34px; bottom:14px; height:176px; line-height:182px !important; text-shadow:0 8px 0 rgba(0,0,0,.3); }} .s1 {{ font-size:120px; text-align:right; }} .s1 i {{ font-style:normal; font-size:52px; margin-left:14px; }} .mn .s1 {{ right:24px; top:388px; background:rgba(8,7,10,.62); border-radius:18px; padding:2px 22px 0; }}
#cal {{ position:absolute; left:0; top:0; width:1080px; height:1920px; }} .ce {{ position:absolute; border-radius:10px; overflow:hidden; background:#26242c; {GOTHIC} color:#fff; white-space:nowrap; }} .ce u {{ position:absolute; inset:0; opacity:0; border-radius:10px; }} .ce b {{ position:absolute; left:10px; top:4px; font-weight:400; }} .ce span {{ position:absolute; left:9px; bottom:5px; line-height:1; opacity:0; }}
.hv {{ top:{PY}px; width:480px; height:{PH}px; }} .hv .wd {{ left:0; right:0; top:0; height:112px; line-height:114px; font-size:96px; text-align:center; }} .hv .d1 {{ left:26px; top:128px; text-shadow:0 5px 0 rgba(0,0,0,.35); }} .hv .l2 {{ left:24px; bottom:166px; text-shadow:0 5px 0 rgba(0,0,0,.35); }} .hv .s2 {{ left:24px; bottom:8px; font-size:170px; text-shadow:0 6px 0 rgba(0,0,0,.35); }}
"""
js += f'tl.to("#hd", {{ opacity: 0, duration: 0.15 }}, {TOTAL - 1.55:.3f});\ntl.to("#du .sub", {{ opacity: 0, duration: 0.15 }}, {TOTAL - 1.55:.3f});\n' if html else ""
write(OUT, "bp", css, f'<div id="gold"></div>{body}{html}', js + js2, TOTAL, sorted(ev + ev2, key=lambda e: e[0]))
