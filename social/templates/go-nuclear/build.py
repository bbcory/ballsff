"""About to Go Nuclear: five players (not the obvious studs) with the best shot at a monster week, counted
down 5 to 1. Each gets the reasons and a nuclear meter, then a recap of all five."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, L, W, GOLD, RED, GREEN, load, write, header, art, fmt, need
from teams import COL

OUT, S = load(__file__)
P = S["players"]
need(len(P) == 5, "go-nuclear needs exactly 5 players, listed 5 down to 1")
need([p["rank"] for p in P] == [5, 4, 3, 2, 1], "players must be in countdown order 5, 4, 3, 2, 1")
for p in P:
    need(1 <= len(p["chips"]) <= 3, "each player needs 1 to 3 reason chips")
    need(0 <= p["meter"] <= 100, "meter is a percent")

T_HOOK = 2.0
CARD = 4.2
ct = [T_HOOK + i * CARD for i in range(5)]
T_RECAP = ct[-1] + CARD
T_CTA = T_RECAP + 3.4
TOTAL = T_CTA + 4.0


def card(i, p):
    c = COL[p["team"]]
    chips = "".join(f'<div class="chip" id="ch{i}{j}">{E(x)}</div>' for j, x in enumerate(p["chips"]))
    return (f'<div class="card" id="k{i}" data-layout-allow-occlusion>'
            f'<div class="rk lg">#{p["rank"]}</div>'
            f'<div class="who"><img src="{art(p)}" alt="" style="border-color:{c}"><div><div class="nm lg">{E(p["name"])}</div>'
            f'<div class="mt">{E(p["pos"])} · {E(p["team"])} · {E(p.get("opp", ""))}</div></div></div>'
            f'<div class="chips">{chips}</div>'
            f'<div class="meter"><div class="mh"><span>{E(S.get("meter_label", "CHANCE OF A HUGE WEEK"))}</span><span class="mv lg" id="mv{i}">0</span></div>'
            f'<div class="bar"><div class="fill" id="mf{i}" style="width:{p["meter"]}%"></div></div>'
            f'<div class="nums"><span>Projected <b>{fmt(p["proj"])}</b></span><span>Ceiling <b>{fmt(p["ceiling"])}</b></span></div></div></div>')


recap = "".join(f'<div class="rr" id="rr{i}"><span class="rrk lg">{p["rank"]}</span><img src="{art(p)}" alt=""><span class="rrn">{E(p["name"])}</span><span class="rrm lg">{p["meter"]}</span></div>'
                for i, p in enumerate(reversed(P)))
body = f"""
  {header(S.get("eyebrow", ""), f'{E(S["title_top"])} <b>{E(S["title_gold"])}</b>')}
  <div id="sub">{E(S.get("sub", ""))}</div>
  <div id="deck" class="clip" data-start="{ct[0]:.3f}" data-duration="{ct[-1] + CARD - 0.05 - ct[0]:.3f}" data-layout-allow-occlusion>{"".join(card(i, p) for i, p in enumerate(P))}</div>
  <div id="recap" class="clip" data-start="{T_RECAP:.3f}" data-duration="{TOTAL - T_RECAP:.3f}" data-layout-allow-occlusion>{recap}</div>
  <div id="cta" class="clip" data-start="{T_CTA:.3f}" data-duration="{TOTAL - T_CTA:.3f}"><div id="c1">{E(S["cta"])}</div><div id="c2">{E(S.get("footnote", ""))}</div></div>
"""
css = f"""
#sub {{ position:absolute; left:{L}px; top:432px; width:{W}px; font-size:28px; font-weight:800; color:rgba(255,255,255,.75); }}
#deck {{ position:absolute; inset:0; }}
.card {{ position:absolute; left:{L}px; top:500px; width:{W}px; height:700px; visibility:hidden; opacity:0; }}
.rk {{ font-size:150px; line-height:.9; color:{GOLD}; text-shadow:0 0 40px rgba(212,175,55,.45); }}
.who {{ display:flex; align-items:center; gap:20px; margin-top:6px; }}
.who img {{ width:130px; height:130px; object-fit:contain; border-radius:50%; border:4px solid; background:#131317; }}
.nm {{ font-size:72px; line-height:1; }}
.mt {{ font-size:28px; font-weight:800; color:rgba(255,255,255,.7); margin-top:4px; }}
.chips {{ margin-top:22px; display:flex; flex-direction:column; gap:10px; }}
.chip {{ align-self:flex-start; padding:10px 18px; border-radius:12px; background:#17171c; border:2px solid rgba(255,255,255,.12); font-size:30px; font-weight:900; }}
.meter {{ margin-top:26px; }}
.mh {{ display:flex; justify-content:space-between; align-items:baseline; font-size:28px; font-weight:900; letter-spacing:.08em; color:rgba(255,255,255,.7); }}
.mv {{ font-size:64px; color:#ff8a3d; letter-spacing:0; }}
.bar {{ height:30px; border-radius:15px; background:#17171c; overflow:hidden; margin-top:6px; }}
.fill {{ height:100%; border-radius:15px; background:linear-gradient(90deg, {GREEN}, #ffd23f, #ff8a3d, {RED}); transform-origin:0 50%; box-shadow:0 0 24px rgba(255,138,61,.6); }}
.nums {{ display:flex; justify-content:space-between; font-size:28px; font-weight:800; color:rgba(255,255,255,.75); margin-top:10px; }}
.nums b {{ color:#fff; }}
#recap {{ position:absolute; left:{L}px; top:500px; width:{W}px; }}
.rr {{ display:flex; align-items:center; gap:14px; height:96px; margin-bottom:10px; border-radius:16px; background:#131317; border:2px solid rgba(255,255,255,.08); padding:0 18px; }}
.rrk {{ width:44px; font-size:56px; color:{GOLD}; }}
.rr img {{ width:70px; height:70px; object-fit:contain; }}
.rrn {{ flex:1; font-size:32px; font-weight:900; white-space:nowrap; overflow:hidden; }}
.rrm {{ font-size:52px; color:#ff8a3d; }}
#cta {{ position:absolute; left:{L}px; top:1060px; width:{W}px; height:150px; border-radius:18px; border:2px solid {GOLD}; background:#16140c; display:flex; flex-direction:column; justify-content:center; text-align:center; padding:0 20px; }}
#c1 {{ font-size:36px; font-weight:900; }}
#c2 {{ font-size:28px; font-weight:800; color:rgba(255,255,255,.65); margin-top:6px; }}
"""
meters = [p["meter"] for p in P]
nch = [len(p["chips"]) for p in P]
script = f"""
const CT = {ct}, M = {meters}, NC = {nch};
tl.fromTo("#title", {{ scale: 1.12, transformOrigin: "0% 50%" }}, {{ scale: 1, duration: 0.4, ease: "back.out(2)" }}, 0);
tl.fromTo("#sub", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.3 }}, 0.6);
CT.forEach((t, i) => {{
  tl.set("#k" + i, {{ autoAlpha: 1 }}, t);
  tl.set("#k" + i, {{ autoAlpha: 0 }}, t + {CARD - 0.05:.3f});
  tl.fromTo("#k" + i + " .rk", {{ scale: 2.2, opacity: 0 }}, {{ scale: 1, opacity: 1, duration: 0.25, ease: "power4.in", transformOrigin: "0% 50%" }}, t);
  tl.fromTo("#k" + i + " .who", {{ x: 100, opacity: 0 }}, {{ x: 0, opacity: 1, duration: 0.3, ease: "back.out(2)" }}, t + 0.2);
  for (let j = 0; j < NC[i]; j++) tl.fromTo("#ch" + i + j, {{ x: -40, opacity: 0 }}, {{ x: 0, opacity: 1, duration: 0.22 }}, t + 0.6 + j * 0.35);
  tl.fromTo("#mf" + i, {{ scaleX: 0 }}, {{ scaleX: 1, duration: 1.1, ease: "power2.out" }}, t + 1.7);
  const o = {{ v: 0 }};
  tl.fromTo(o, {{ v: 0 }}, {{ v: M[i], duration: 1.1, ease: "power2.out", immediateRender: false, onUpdate: () => document.getElementById("mv" + i).textContent = Math.round(o.v) }}, t + 1.7);
}});
tl.fromTo("#flash", {{ opacity: 0 }}, {{ opacity: 0.3, duration: 0.05 }}, {ct[-1]:.3f});
tl.to("#flash", {{ opacity: 0, duration: 0.4 }}, {ct[-1] + 0.05:.3f});
for (let i = 0; i < 5; i++) tl.fromTo("#rr" + i, {{ opacity: 0, x: 80 }}, {{ opacity: 1, x: 0, duration: 0.25, ease: "back.out(2)" }}, {T_RECAP} + i * 0.18);
tl.fromTo("#cta", {{ opacity: 0, y: 20 }}, {{ opacity: 1, y: 0, duration: 0.3 }}, {T_CTA:.3f});
"""
ev = []
for t, n in zip(ct, nch):
    ev += [[t, "impact"], [t + 0.2, "whoosh"]] + [[t + 0.6 + j * 0.35, "tick"] for j in range(n)] + [[t + 1.7, "riser:1.1"], [t + 2.8, "ding"]]
ev += [[T_RECAP, "swish"], [T_CTA, "pop"]]
write(OUT, "gn", css, body, script, TOTAL, {"events": ev})
