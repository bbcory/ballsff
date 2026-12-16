"""Odd One Out: four players, three share something, one doesn't. Five seconds to find him, then the reveal
with every player's real number. Three rounds, any category the data can prove."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, L, W, GOLD, RED, GREEN, load, write, header, art, need

OUT, S = load(__file__)
R = S["rounds"]
need(2 <= len(R) <= 4, "odd-one-out needs 2 to 4 rounds")
for r in R:
    need(len(r["players"]) == 4 and 0 <= r["odd"] < 4, "each round: 4 players and the odd one's index")

T_HOOK = 0.9
INTRO, CLOCK, REVEAL = 1.2, 5.0, 2.6
RD = INTRO + CLOCK + REVEAL
rt = [T_HOOK + i * RD for i in range(len(R))]
T_CTA = rt[-1] + RD
TOTAL = T_CTA + 4.0
GX, GY, CWD, CHT, GAP = L, 600, (W - 20) // 2, 270, 20


def round_html(i, r):
    cards = []
    for j, p in enumerate(r["players"]):
        x = GX + (j % 2) * (CWD + GAP)
        y = GY + (j // 2) * (CHT + GAP)
        nm = p["name"]
        cards.append(f'<div class="cd" id="c{i}{j}" style="left:{x}px; top:{y}px"><img src="{art(p)}" alt="">'
                     f'<div class="cn" style="font-size:{34 if len(nm) <= 14 else 30 if len(nm) <= 17 else 28}px">{E(nm)}</div>'
                     f'<div class="cm">{E(p.get("pos", ""))} · {E(p.get("team", ""))}</div>'
                     f'<div class="cs lg" id="s{i}{j}">{E(str(p["stat"]))}</div></div>')
    return (f'<div class="rd" id="r{i}" data-layout-allow-occlusion>'
            f'<div class="pr">{E(r["prompt"])}</div>{"".join(cards)}'
            f'<div class="tm"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="50" fill="#131317" stroke="rgba(255,255,255,.12)" stroke-width="10"/>'
            f'<circle id="ring{i}" cx="60" cy="60" r="50" fill="none" stroke="{GOLD}" stroke-width="10" stroke-linecap="round" stroke-dasharray="314" transform="rotate(-90 60 60)"/></svg>'
            f'<div class="tn lg" id="tn{i}">5</div></div>'
            f'<div class="rv" id="rv{i}">{E(r["reveal"])}</div></div>')


body = f"""
  {header(S.get("eyebrow", ""), f'{E(S.get("title_top", "ODD ONE"))} <b>{E(S.get("title_gold", "OUT"))}</b>')}
  <div id="n" class="lg">1/{len(R)}</div>
  <div id="deck" class="clip" data-start="{rt[0]:.3f}" data-duration="{rt[-1] + RD - 0.05 - rt[0]:.3f}" data-layout-allow-occlusion>{"".join(round_html(i, r) for i, r in enumerate(R))}</div>
  <div id="cta" class="clip" data-start="{T_CTA:.3f}" data-duration="{TOTAL - T_CTA:.3f}"><div id="c1">{E(S["cta"])}</div><div id="c2">{E(S.get("cta_sub", ""))}</div></div>
"""
css = f"""
#n {{ position:absolute; left:{L}px; top:326px; width:{W}px; text-align:right; font-size:64px; color:rgba(255,255,255,.55); }}
#deck {{ position:absolute; inset:0; }}
.rd {{ position:absolute; left:0; top:0; width:1080px; height:1920px; visibility:hidden; opacity:0; }}
.pr {{ position:absolute; left:{L}px; top:440px; width:{W - 140}px; font-size:34px; font-weight:900; line-height:1.15; }}
.cd {{ position:absolute; width:{CWD}px; height:{CHT}px; border-radius:20px; background:#131317; border:3px solid rgba(255,255,255,.1); text-align:center; padding:14px 0 10px; display:flex; flex-direction:column; align-items:center; }}
.cd img {{ width:96px; height:96px; object-fit:contain; }}
.cn {{ font-weight:900; line-height:1.2; margin-top:4px; padding:0 10px; white-space:nowrap; overflow:hidden; max-width:100%; }}
.cm {{ font-size:28px; font-weight:800; color:rgba(255,255,255,.6); margin-top:2px; }}
.cs {{ margin-top:auto; font-size:44px; line-height:1; opacity:0; }}
.tm {{ position:absolute; left:{L + W - 120}px; top:430px; width:120px; height:120px; }}
.tm svg {{ position:absolute; inset:0; }}
.tn {{ position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-size:60px; }}
.rv {{ position:absolute; left:{L}px; top:{GY + 2 * CHT + GAP + 24}px; width:{W}px; text-align:center; font-family:"League Gothic", sans-serif; font-size:54px; line-height:1.05; color:{GOLD}; opacity:0; }}
#cta {{ position:absolute; left:{L}px; top:640px; width:{W}px; height:280px; border-radius:26px; border:3px solid {GOLD}; background:#16140c; display:flex; flex-direction:column; justify-content:center; text-align:center; padding:0 30px; }}
#c1 {{ font-family:"League Gothic", sans-serif; font-size:80px; line-height:1; }}
#c2 {{ font-size:30px; font-weight:800; color:rgba(255,255,255,.75); margin-top:14px; }}
"""
odd = [r["odd"] for r in R]
script = f"""
const RT = {rt}, ODD = {odd}, N = {len(R)};
tl.fromTo("#title", {{ scale: 1.12, transformOrigin: "0% 50%" }}, {{ scale: 1, duration: 0.4, ease: "back.out(2)" }}, 0);
RT.forEach((t, i) => {{
  tl.set("#r" + i, {{ autoAlpha: 1 }}, t);
  tl.set("#r" + i, {{ autoAlpha: 0 }}, t + {RD - 0.05:.3f});
  tl.fromTo({{ v: 0 }}, {{ v: 0 }}, {{ v: 1, duration: 0.01, immediateRender: false, onUpdate: () => document.getElementById("n").textContent = (i + 1) + "/" + N }}, t);
  tl.fromTo("#r" + i + " .pr", {{ opacity: 0, y: 14 }}, {{ opacity: 1, y: 0, duration: 0.3 }}, t);
  for (let j = 0; j < 4; j++) tl.fromTo("#c" + i + j, {{ opacity: 0, scale: 0.7 }}, {{ opacity: 1, scale: 1, duration: 0.25, ease: "back.out(2.4)" }}, t + 0.3 + j * 0.15);
  const o = {{ v: 0 }};
  tl.fromTo(o, {{ v: 0 }}, {{ v: 1, duration: {CLOCK}, ease: "none", immediateRender: false, onUpdate: () => {{
    document.getElementById("ring" + i).setAttribute("stroke-dashoffset", String(314 * o.v));
    document.getElementById("ring" + i).setAttribute("stroke", o.v > 0.6 ? "{RED}" : "{GOLD}");
    document.getElementById("tn" + i).textContent = String(Math.max(0, Math.ceil(5 * (1 - o.v) - 1e-6)));
  }} }}, t + {INTRO});
  const r = t + {INTRO + CLOCK};
  for (let j = 0; j < 4; j++) {{
    const isOdd = j === ODD[i];
    tl.to("#c" + i + j, {{ borderColor: isOdd ? "{RED}" : "{GREEN}", filter: isOdd ? "none" : "brightness(0.6)", duration: 0.25 }}, r);
    tl.fromTo("#s" + i + j, {{ opacity: 0, y: 10 }}, {{ opacity: 1, y: 0, duration: 0.25 }}, r + 0.1);
  }}
  tl.fromTo("#c" + i + ODD[i], {{ scale: 1 }}, {{ scale: 1.08, duration: 0.18, yoyo: true, repeat: 1 }}, r);
  tl.fromTo("#rv" + i, {{ opacity: 0, y: 14 }}, {{ opacity: 1, y: 0, duration: 0.3 }}, r + 0.3);
}});
tl.fromTo("#cta", {{ opacity: 0, scale: 1.1 }}, {{ opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2)" }}, {T_CTA:.3f});
"""
ev = []
for t in rt:
    ev += [[t, "whoosh"]] + [[t + 0.3 + j * 0.15, "pop", 0.7] for j in range(4)] + [[t + INTRO + k, "tick"] for k in range(5)] + [[t + INTRO + CLOCK, "buzz"], [t + INTRO + CLOCK + 0.3, "ding"]]
ev += [[T_CTA, "impact"]]
write(OUT, "oo", css, body, script, TOTAL, {"events": ev, "quiet": [[t + INTRO, t + INTRO + CLOCK] for t in rt]})
