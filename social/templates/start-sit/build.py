"""Start/Sit in 30 Seconds: opens straight on the first player and the question, the verdict slams down, then one
player at a time: verdict, the stat behind it, his projection against his season average. Ends on all the calls."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, L, W, GOLD, RED, GREEN, art, load, write, header, need
from info import BAR, OPEN_CSS, open_script, opener, two_line, px_for, CSS, player_head, chips, deck_script, stagger, cta, color, DECK_Y

OUT, S = load(__file__)
C = S["calls"]
need(4 <= len(C) <= 5, "start-sit needs 4 or 5 calls")
for c in C:
    need(c["verdict"] in ("START", "SIT"), "verdict is START or SIT")
VC = {"START": GREEN, "SIT": RED}

T_ASK = 1.5      # the first question gets this long before the verdict slams
T_HOOK = 2.5
D = 5.6          # the reason line stays up about 3.5 s (12 words read in a little over 3)
FIRST = 4.4      # the first player's verdict already landed in the opening: straight to why
STAMP = 1.4
starts = [T_HOOK] + [T_HOOK + FIRST + i * D for i in range(len(C) - 1)]
T_LIST = starts[-1] + D
T_CTA = T_LIST + 3.0
TOTAL = T_CTA + 2.6


def card(i, c):
    return (f'<div class="cd" id="d{i}" style="--c:{color(c["team"])}"><div class="box">'
            f'{player_head(c, c["opp"])}'
            f'<div class="vd lg" id="v{i}" style="color:{VC[c["verdict"]]}; border-color:{VC[c["verdict"]]}">{E(c["verdict"])}</div>'
            f'<div class="why" id="w{i}">{E(c["why"])}</div>'
            f'<div id="h{i}">{chips([{"label": "PROJECTED", "value": c["proj"]}, {"label": "SEASON PPG", "value": c["ppg"]}])}</div></div></div>')


rows = "".join(f'<div class="lr" id="l{i}" style="--c:{color(c["team"])}"><span class="lnm" style="font-size:{px_for(c["name"], 400, 42, 28, 0.62)}px">{E(c["name"])}</span><span class="lv lg" style="color:{VC[c["verdict"]]}">{E(c["verdict"])}</span></div>' for i, c in enumerate(C))
body = f"""
  {header(S.get("eyebrow", ""), f'{E(S["title_top"])}<br><b>{E(S["title_gold"])}</b>')}
  <div id="n" class="lg"></div>
  <div id="deck" class="clip" data-start="{starts[0]:.3f}" data-duration="{T_LIST - starts[0]:.3f}" data-layout-allow-occlusion>{"".join(card(i, c) for i, c in enumerate(C))}</div>
  <div id="list" class="clip" data-start="{T_LIST:.3f}" data-duration="{T_CTA - T_LIST:.3f}">{rows}</div>
  <div id="cta" class="clip" data-start="{T_CTA:.3f}" data-duration="{TOTAL - T_CTA:.3f}">{cta(S["cta"], S.get("footnote", ""))}</div>
  {opener(C[0]["team"], f'<div class="oey">{E(S["title_gold"])} · {E(C[0]["opp"])}</div><img class="oart" src="{art(C[0])}" alt=""><div class="onm lg">{two_line(C[0]["name"])}</div><div class="oq lg">START OR SIT?</div>{BAR}', T_HOOK,
          f'<div class="ohit" id="oh" style="top:390px"><span class="ovd lg" style="background:{VC[C[0]["verdict"]]}">{E(C[0]["verdict"])}</span></div>')}
"""
css = CSS + OPEN_CSS + f"""
.ovd {{ display:inline-block; font-size:250px; line-height:.95; padding:14px 50px 0; border-radius:30px; color:#0a0a0c; transform:rotate(-6deg); box-shadow:0 30px 80px rgba(0,0,0,.6); }}
.vd {{ align-self:flex-start; margin-top:26px; padding:4px 30px; border:7px solid; border-radius:16px; font-size:110px; line-height:1; transform:rotate(-4deg); background:rgba(8,8,10,.6); }}
#list {{ position:absolute; left:{L}px; top:{DECK_Y + 10}px; width:{W}px; }}
.lr {{ display:flex; align-items:center; gap:16px; height:118px; border-radius:18px; background:#131317; border-left:8px solid var(--c); padding:0 24px; margin-bottom:14px; }}
.lnm {{ flex:1; font-size:42px; font-weight:900; white-space:nowrap; overflow:hidden; }}
.lv {{ font-size:64px; }}
"""
script = deck_script(starts, [FIRST] + [D] * (len(C) - 1)) + open_script(T_ASK, T_HOOK)
script += stagger(["w0", "h0"], T_HOOK + 0.25, 0.6)
for i, t in list(enumerate(starts))[1:]:
    script += f'tl.fromTo("#v{i}", {{ opacity: 0, scale: 2.6 }}, {{ opacity: 1, scale: 1, duration: 0.22, ease: "power4.in" }}, {t + STAMP:.3f});\n'
    script += stagger([f"w{i}", f"h{i}"], t + STAMP + 0.4, 0.6)
script += 'tl.set("#n", { opacity: 0 }, %.3f);\n' % T_LIST + "".join(f'tl.fromTo("#l{i}", {{ x: 80 }}, {{ x: 0, duration: 0.3, ease: "back.out(2)" }}, {T_LIST + i * 0.05:.3f});\n' for i in range(len(C)))
script += f'tl.fromTo("#cta", {{ scale: 1.1 }}, {{ scale: 1, duration: 0.3, ease: "back.out(2)" }}, {T_CTA:.3f});\n'
ev = [[0.05, "impact"], [0.1, f"roll:{T_ASK - 0.1:.2f}"], [T_ASK, "stamp"], [T_ASK + 0.16, "impact"]] + [[t, "whoosh"] for t in starts] + [[t + STAMP, "stamp"] for t in starts[1:]] + [[t + STAMP + 0.2, "impact", 0.7] for t in starts[1:]] + \
     [[T_LIST, "swish"]] + [[T_LIST + 0.05 + i * 0.05, "tick"] for i in range(len(C))] + [[T_CTA, "impact"]]
write(OUT, "st", css, body, script, TOTAL, {"events": ev, "quiet": [[0.1, T_ASK]] + [[t + 0.2, t + STAMP] for t in starts[1:]]})
