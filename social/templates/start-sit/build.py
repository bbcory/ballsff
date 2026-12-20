"""Start/Sit in 30 Seconds: one player at a time, the verdict stamps down, then the stat behind it and his
projection against his season average. Ends on all the calls on one screen."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, L, W, GOLD, RED, GREEN, load, write, header, need
from info import px_for, CSS, player_head, chips, deck_script, stagger, cta, color, DECK_Y

OUT, S = load(__file__)
C = S["calls"]
need(4 <= len(C) <= 5, "start-sit needs 4 or 5 calls")
for c in C:
    need(c["verdict"] in ("START", "SIT"), "verdict is START or SIT")
VC = {"START": GREEN, "SIT": RED}

T_HOOK = 2.4
D = 6.0   # the reason line stays up about 3.5 s (12 words read in a little over 3)
starts = [T_HOOK + i * D for i in range(len(C))]
T_LIST = starts[-1] + D
T_CTA = T_LIST + 3.6
TOTAL = T_CTA + 3.6


def card(i, c):
    return (f'<div class="cd" id="d{i}" style="--c:{color(c["team"])}"><div class="box">'
            f'{player_head(c, c["opp"])}'
            f'<div class="vd lg" id="v{i}" style="color:{VC[c["verdict"]]}; border-color:{VC[c["verdict"]]}">{E(c["verdict"])}</div>'
            f'<div class="why" id="w{i}">{E(c["why"])}</div>'
            f'<div id="h{i}">{chips([{"label": "PROJECTED", "value": c["proj"]}, {"label": "SEASON PPG", "value": c["ppg"]}])}</div></div></div>')


rows = "".join(f'<div class="lr" id="l{i}" style="--c:{color(c["team"])}"><span class="lnm" style="font-size:{px_for(c["name"], 400, 42, 28, 0.62)}px">{E(c["name"])}</span><span class="lv lg" style="color:{VC[c["verdict"]]}">{E(c["verdict"])}</span></div>' for i, c in enumerate(C))
body = f"""
  {header(S.get("eyebrow", ""), f'{E(S["title_top"])}<br><b>{E(S["title_gold"])}</b>')}
  <div id="sub" class="clip" data-start="0" data-duration="{T_HOOK:.3f}">{len(C)} calls. Make yours before ours shows.</div>
  <div id="n" class="lg"></div>
  <div id="deck" class="clip" data-start="{starts[0]:.3f}" data-duration="{T_LIST - starts[0]:.3f}" data-layout-allow-occlusion>{"".join(card(i, c) for i, c in enumerate(C))}</div>
  <div id="list" class="clip" data-start="{T_LIST:.3f}" data-duration="{T_CTA - T_LIST:.3f}">{rows}</div>
  <div id="cta" class="clip" data-start="{T_CTA:.3f}" data-duration="{TOTAL - T_CTA:.3f}">{cta(S["cta"], S.get("footnote", ""))}</div>
"""
css = CSS + f"""
.vd {{ align-self:flex-start; margin-top:26px; padding:4px 30px; border:7px solid; border-radius:16px; font-size:110px; line-height:1; transform:rotate(-4deg); background:rgba(8,8,10,.6); }}
#list {{ position:absolute; left:{L}px; top:{DECK_Y + 10}px; width:{W}px; }}
.lr {{ display:flex; align-items:center; gap:16px; height:118px; border-radius:18px; background:#131317; border-left:8px solid var(--c); padding:0 24px; margin-bottom:14px; }}
.lnm {{ flex:1; font-size:42px; font-weight:900; white-space:nowrap; overflow:hidden; }}
.lv {{ font-size:64px; }}
"""
script = deck_script(starts, D)
for i, t in enumerate(starts):
    script += f'tl.fromTo("#v{i}", {{ opacity: 0, scale: 2.6 }}, {{ opacity: 1, scale: 1, duration: 0.22, ease: "power4.in" }}, {t + 1.8:.3f});\n'
    script += stagger([f"w{i}", f"h{i}"], t + 2.2, 0.7)
script += 'tl.set("#n", { opacity: 0 }, %.3f);\n' % T_LIST + stagger([f"l{i}" for i in range(len(C))], T_LIST + 0.1, 0.2)
script += f'tl.fromTo("#cta", {{ opacity: 0, scale: 1.1 }}, {{ opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2)" }}, {T_CTA:.3f});\n'
ev = [[0.3, "impact"]] + [[t, "whoosh"] for t in starts] + [[t + 1.8, "stamp"] for t in starts] + [[t + 2.0, "impact", 0.7] for t in starts] + \
     [[T_LIST, "swish"]] + [[T_LIST + 0.1 + i * 0.2, "tick"] for i in range(len(C))] + [[T_CTA, "impact"]]
write(OUT, "st", css, body, script, TOTAL, {"events": ev, "quiet": [[t + 0.2, t + 1.8] for t in starts]})
