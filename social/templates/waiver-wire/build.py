"""Waiver Wire Rundown: opens on how few leagues have the #1 add, then counts down to him. One card each (rank, rostered %, why he's worth a claim, last-3
and projection), then the list on one screen and the call to action."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, L, W, GOLD, load, write, header, need
from info import BAR, OPEN_CSS, open_script, opener, px_for, CSS, player_head, chips, deck_script, stagger, cta, color, DECK_Y

OUT, S = load(__file__)
P = S["picks"]
need(3 <= len(P) <= 4, "waiver-wire needs 3 or 4 picks")
TOPP = P[0]
DECK = P[::-1]   # counts down, so the #1 add the opening teased is the last one shown

T_HOOK = 2.4
D = 4.6
starts = [T_HOOK + i * D for i in range(len(P))]
T_LIST = starts[-1] + D
T_CTA = T_LIST + 3.0
TOTAL = T_CTA + 2.8


def card(i, p):
    c = color(p["team"])
    return (f'<div class="cd" id="d{i}" style="--c:{c}"><div class="box">'
            f'<div class="top"><span class="rk lg">#{p["rank"]}</span><span class="ro">{E(p["rostered"])}</span></div>'
            f'{player_head(p)}<div class="why" id="w{i}">{E(p["why"])}</div><div id="h{i}">{chips(p["chips"])}</div></div></div>')


rows = "".join(f'<div class="lr" id="l{i}" style="--c:{color(p["team"])}"><span class="lk lg">#{p["rank"]}</span><span class="lnm" style="font-size:{px_for(p["name"], 400, 42, 28, 0.62)}px">{E(p["name"])}</span><span class="lro">{E(p["rostered"].split(" ")[0])}</span></div>' for i, p in enumerate(P))
body = f"""
  {header(S.get("eyebrow", ""), f'{E(S["title_top"])}<br><b>{E(S["title_gold"])}</b>')}
  <div id="deck" class="clip" data-start="{starts[0]:.3f}" data-duration="{T_LIST - starts[0]:.3f}" data-layout-allow-occlusion>{"".join(card(i, p) for i, p in enumerate(DECK))}</div>
  <div id="list" class="clip" data-start="{T_LIST:.3f}" data-duration="{T_CTA - T_LIST:.3f}">{rows}</div>
  <div id="cta" class="clip" data-start="{T_CTA:.3f}" data-duration="{TOTAL - T_CTA:.3f}">{cta(S["cta"], S.get("footnote", ""))}</div>
  {opener(TOPP["team"], f'<div class="oey">{E(S["title_gold"])}</div><div class="olab">THE #1 ADD IS ONLY</div><div class="obig lg">{E(TOPP["rostered"].split(" ")[0])}</div><div class="olab">ROSTERED</div><div class="oq lg">WHO IS HE?</div>{BAR}', T_HOOK)}
"""
css = CSS + OPEN_CSS + f"""
.obig {{ font-size:430px; line-height:.86; margin-top:10px; text-shadow:0 12px 40px rgba(0,0,0,.5); }}
.olab {{ font-size:58px; font-weight:900; margin-top:30px; text-shadow:0 4px 16px rgba(0,0,0,.6); }}
.top {{ display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; }}
.rk {{ font-size:96px; line-height:1; color:{GOLD}; }}
.ro {{ font-size:32px; font-weight:900; letter-spacing:.06em; padding:8px 16px; border-radius:12px; background:color-mix(in srgb, var(--c) 40%, #131317); }}
#list {{ position:absolute; left:{L}px; top:{DECK_Y + 20}px; width:{W}px; }}
.lr {{ display:flex; align-items:center; gap:18px; height:140px; border-radius:18px; background:#131317; border-left:8px solid var(--c); padding:0 22px; margin-bottom:16px; }}
.lk {{ font-size:72px; color:{GOLD}; width:70px; }}
.lnm {{ flex:1; font-size:44px; font-weight:900; white-space:nowrap; overflow:hidden; }}
.lro {{ font-size:36px; font-weight:900; color:rgba(255,255,255,.75); }}
"""
script = deck_script(starts, D, False) + open_script(T_HOOK - 0.1, T_HOOK) + "".join(stagger([f"w{i}", f"h{i}"], t + 0.7, 0.6) for i, t in enumerate(starts)) + f"""
""" + "".join(f'tl.fromTo("#l{i}", {{ x: 80 }}, {{ x: 0, duration: 0.3, ease: "back.out(2)" }}, {T_LIST + i * 0.05:.3f});\n' for i in range(len(P))) + f"""
tl.fromTo("#cta", {{ scale: 1.1 }}, {{ scale: 1, duration: 0.3, ease: "back.out(2)" }}, {T_CTA:.3f});
"""
ev = [[0.05, "impact"], [0.1, f"riser:{T_HOOK - 0.1:.2f}"], [starts[-1], "impact"], [starts[-1], "ding"]] + [[t, "whoosh"] for t in starts] + [[t + 0.9, "pop"] for t in starts] + [[T_LIST, "swish"]] + [[T_LIST + 0.05 + i * 0.05, "tick"] for i in range(len(P))] + [[T_CTA, "impact"]]
write(OUT, "ww", css, body, script, TOTAL, {"events": ev, "quiet": []})
