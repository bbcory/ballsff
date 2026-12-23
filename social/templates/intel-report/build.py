"""Intel Report: opens on the biggest number of the first story and "who is it?", then the name. Then three things a fantasy manager needs to know this week, one card each: what kind of news it is,
the player, two or three lines of numbers that show it, and what it means."""
import os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, L, W, GOLD, RED, GREEN, BLUE, art, load, write, header, need
from info import BAR, OPEN_CSS, open_script, opener, two_line, px_for, CSS, player_head, deck_script, stagger, cta, color

OUT, S = load(__file__)
I = S["items"]
need(len(I) == 3, "intel-report needs 3 items")
KC = {"rise": GREEN, "next": BLUE, "slip": RED, "boom": GREEN, "bust": RED, "sleeper": BLUE}

T_ASK = 1.9
T_HOOK = 3.0
D = 6.2
starts = [T_HOOK + i * D for i in range(len(I))]
T_CTA = starts[-1] + D
TOTAL = T_CTA + 2.8


def tease(it):
    """The first line that doesn't give the name away, split into its number and what the number is."""
    parts = [w.lower() for w in re.split(r"\W+", it["name"]) if len(w) > 2]
    line = next((t for t in it["lines"] if re.search(r"\d", t) and not any(w in t.lower() for w in parts)), None)
    if not line:
        return None, it["kicker"]
    a, sep, b = line.partition(": ")
    if sep and re.match(r"[\d.]", b):
        return re.split(r" \(|(?<=[\d%]) [A-Z(]", b)[0], a
    m = re.match(r"([\d.]+%?) (.+)", line)
    return (m.group(1), m.group(2)) if m else (None, line)


BIG, LABEL = tease(I[0])
ASK = "WHO STEPS IN?" if I[0].get("kind") == "next" else "WHO IS IT?"
hook = (f'<div class="oey" style="background:{KC.get(I[0].get("kind"), GOLD)}; color:#0a0a0c">{E(I[0]["kicker"])}</div>'
        + (f'<div class="obig lg" style="font-size:{px_for(BIG, W, 330, 120, 0.42)}px">{E(BIG)}</div>' if BIG else "")
        + f'<div class="olab" style="font-size:{54 if BIG else 72}px">{E(LABEL)}</div><div class="oq lg">{E(ASK)}</div>{BAR}')
hit = (f'<div class="ohit" id="oh" style="top:500px"><div class="orev"><img class="oart" src="{art(I[0])}" alt="" style="width:260px;height:260px;margin:0 auto">'
       f'<div class="onm lg">{two_line(I[0]["name"], 200)}</div></div></div>')


def card(i, it):
    lines = "".join(f'<div class="ln" id="x{i}_{j}">{E(t)}</div>' for j, t in enumerate(it["lines"]))
    return (f'<div class="cd" id="d{i}" style="--c:{color(it["team"])}; --k:{KC.get(it.get("kind"), GOLD)}"><div class="box">'
            f'<div class="kick">{E(it["kicker"])}</div>{player_head(it)}{lines}<div class="take" id="t{i}">{E(it["take"])}</div></div></div>')


body = f"""
  {header(S.get("eyebrow", ""), f'{E(S["title_top"])}<br><b>{E(S["title_gold"])}</b>')}
  <div id="n" class="lg"></div>
  <div id="deck" class="clip" data-start="{starts[0]:.3f}" data-duration="{T_CTA - starts[0]:.3f}" data-layout-allow-occlusion>{"".join(card(i, it) for i, it in enumerate(I))}</div>
  <div id="cta" class="clip" data-start="{T_CTA:.3f}" data-duration="{TOTAL - T_CTA:.3f}">{cta(S["cta"], S.get("footnote", ""))}</div>
  {opener(I[0]["team"], hook, T_HOOK, hit)}
"""
css = CSS + OPEN_CSS + """
.obig { line-height:.95; margin-top:34px; white-space:nowrap; text-shadow:0 10px 34px rgba(0,0,0,.5); }
.olab { font-weight:900; line-height:1.1; margin-top:14px; text-shadow:0 4px 16px rgba(0,0,0,.6); }
.orev { padding:34px 24px 30px; border-radius:34px; background:rgba(6,6,9,.93); border:5px solid #d4af37; }
"""
script = deck_script(starts, D) + open_script(T_ASK, T_HOOK, clear=True)
for i, (t, it) in enumerate(zip(starts, I)):
    script += stagger([f"x{i}_{j}" for j in range(len(it["lines"]))] + [f"t{i}"], t + (0.5 if i == 0 else 0.9), 0.85)
script += 'tl.set("#n", { opacity: 0 }, %.3f);\n' % T_CTA
script += f'tl.fromTo("#cta", {{ opacity: 0, scale: 1.1 }}, {{ opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2)" }}, {T_CTA:.3f});\n'
ev = [[0.05, "impact"], [0.1, f"roll:{T_ASK - 0.1:.2f}"], [T_ASK, "stamp"], [T_ASK + 0.16, "impact"]] + [[t, "whoosh"] for t in starts] + [[t + 1.0 + j * 0.9, "tick"] for t, it in zip(starts, I) for j in range(len(it["lines"]))] + \
     [[t + 1.0 + len(it["lines"]) * 0.9, "ding"] for t, it in zip(starts, I)] + [[T_CTA, "impact"]]
write(OUT, "ir", css, body, script, TOTAL, {"events": ev, "quiet": [[0.1, T_ASK]]})
