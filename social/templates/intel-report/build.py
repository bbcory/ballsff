"""Intel Report: three things a fantasy manager needs to know this week, one card each: what kind of news it is,
the player, two or three lines of numbers that show it, and what it means."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, L, W, GOLD, RED, GREEN, BLUE, load, write, header, need
from info import CSS, player_head, deck_script, stagger, cta, color

OUT, S = load(__file__)
I = S["items"]
need(len(I) == 3, "intel-report needs 3 items")
KC = {"rise": GREEN, "next": BLUE, "slip": RED, "boom": GREEN, "bust": RED, "sleeper": BLUE}

T_HOOK = 2.6
D = 6.6
starts = [T_HOOK + i * D for i in range(len(I))]
T_CTA = starts[-1] + D
TOTAL = T_CTA + 3.8


def card(i, it):
    lines = "".join(f'<div class="ln" id="x{i}_{j}">{E(t)}</div>' for j, t in enumerate(it["lines"]))
    return (f'<div class="cd" id="d{i}" style="--c:{color(it["team"])}; --k:{KC.get(it.get("kind"), GOLD)}"><div class="box">'
            f'<div class="kick">{E(it["kicker"])}</div>{player_head(it)}{lines}<div class="take" id="t{i}">{E(it["take"])}</div></div></div>')


body = f"""
  {header(S.get("eyebrow", ""), f'{E(S["title_top"])}<br><b>{E(S["title_gold"])}</b>')}
  <div id="sub" class="clip" data-start="0" data-duration="{T_HOOK:.3f}">{E(", ".join(it["name"] for it in I))}</div>
  <div id="n" class="lg"></div>
  <div id="deck" class="clip" data-start="{starts[0]:.3f}" data-duration="{T_CTA - starts[0]:.3f}" data-layout-allow-occlusion>{"".join(card(i, it) for i, it in enumerate(I))}</div>
  <div id="cta" class="clip" data-start="{T_CTA:.3f}" data-duration="{TOTAL - T_CTA:.3f}">{cta(S["cta"], S.get("footnote", ""))}</div>
"""
css = CSS + "#sub { font-size:46px; }\n"
script = deck_script(starts, D)
for i, (t, it) in enumerate(zip(starts, I)):
    script += stagger([f"x{i}_{j}" for j in range(len(it["lines"]))] + [f"t{i}"], t + 1.0, 0.9)
script += 'tl.set("#n", { opacity: 0 }, %.3f);\n' % T_CTA
script += f'tl.fromTo("#cta", {{ opacity: 0, scale: 1.1 }}, {{ opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2)" }}, {T_CTA:.3f});\n'
ev = [[0.3, "impact"]] + [[t, "whoosh"] for t in starts] + [[t + 1.0 + j * 0.9, "tick"] for t, it in zip(starts, I) for j in range(len(it["lines"]))] + \
     [[t + 1.0 + len(it["lines"]) * 0.9, "ding"] for t, it in zip(starts, I)] + [[T_CTA, "impact"]]
write(OUT, "ir", css, body, script, TOTAL, {"events": ev, "quiet": []})
