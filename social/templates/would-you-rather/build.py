"""Would You Rather, fantasy edition: red option on top, blue on the bottom, a 3-second clock, then what the
numbers say (with the winning side lit up). Every round is labeled redraft or dynasty and never mixes them."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, L, W, GOLD, RED, GREEN, load, write, header, art, fmt, need

OUT, S = load(__file__)
R = S["rounds"]
need(3 <= len(R) <= 4, "would-you-rather needs 3 or 4 rounds (keeps it under 40 seconds)")
for r in R:
    need(r["answer"] in ("a", "b", "even"), "answer must be a, b or even")
TOP_C, BOT_C = "#c8323a", "#1f6fd1"

T_HOOK = 1.2
INTRO, CLOCK, REVEAL = 0.9, 3.0, 3.4
RD = INTRO + CLOCK + REVEAL
rt = [T_HOOK + i * RD for i in range(len(R))]
T_CTA = rt[-1] + RD
TOTAL = T_CTA + 4.2
PY0, PH = 470, 352     # option panels: top at PY0, bottom at PY0 + PH + 30


def side(i, k, o, top):
    y = PY0 if top else PY0 + PH + 30
    imgs = "".join(f'<img src="{art(p)}" alt="">' for p in o.get("players", [])[:3])
    return (f'<div class="opt {"top" if top else "bot"}" id="o{i}{k}" style="top:{y}px; height:{PH}px">'
            f'<div class="imgs">{imgs}</div><div class="ot lg" style="font-size:{72 if len(o["text"]) <= 18 else 58 if len(o["text"]) <= 28 else 46}px">{E(o["text"])}</div>'
            f'<div class="os">{E(o.get("sub", ""))}</div>'
            f'<div class="val" id="v{i}{k}"><span class="vn lg">{fmt(o["value"])}</span> <span class="vl">{E(R[i]["value_label"])}</span></div>'
            f'<div class="chk lg" id="k{i}{k}">&#10003;</div></div>')


rounds = "".join(
    f'<div class="rd" id="r{i}" data-layout-allow-occlusion>'
    f'<div class="tag">{E(r["tag"])}</div>{side(i, "a", r["a"], True)}{side(i, "b", r["b"], False)}'
    f'<div class="or lg">OR</div><div class="clock"><div class="cf" id="cf{i}"></div></div><div class="why" id="w{i}">{E(r.get("why", ""))}</div></div>'
    for i, r in enumerate(R))
body = f"""
  {header(S.get("eyebrow", ""), f'WOULD YOU <b>RATHER</b>')}
  <div id="n" class="lg">1/{len(R)}</div>
  <div id="deck" class="clip" data-start="{rt[0]:.3f}" data-duration="{rt[-1] + RD - 0.05 - rt[0]:.3f}" data-layout-allow-occlusion>{rounds}</div>
  <div id="cta" class="clip" data-start="{T_CTA:.3f}" data-duration="{TOTAL - T_CTA:.3f}"><div id="c1">{E(S["cta"])}</div><div id="c2">{E(S.get("cta_sub", ""))}</div></div>
"""
css = f"""
#title {{ font-size:84px; }}
#n {{ position:absolute; left:{L}px; top:330px; width:{W}px; text-align:right; font-size:64px; color:rgba(255,255,255,.55); }}
#deck {{ position:absolute; inset:0; }}
.rd {{ position:absolute; left:0; top:0; width:1080px; height:1920px; visibility:hidden; opacity:0; }}
.tag {{ position:absolute; left:{L}px; top:426px; width:{W}px; font-size:28px; font-weight:900; letter-spacing:.12em; color:{GOLD}; }}
.opt {{ position:absolute; left:{L}px; width:{W}px; border-radius:24px; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; padding:0 26px; }}
.opt.top {{ background:linear-gradient(180deg, {TOP_C}, #7d1a20); }}
.opt.bot {{ background:linear-gradient(180deg, {BOT_C}, #123f7a); }}
.imgs {{ display:flex; gap:10px; }}
.imgs img {{ width:96px; height:96px; object-fit:contain; }}
.ot {{ line-height:1; margin-top:8px; }}
.os {{ font-size:28px; font-weight:800; color:rgba(255,255,255,.85); margin-top:6px; }}
.val {{ margin-top:12px; opacity:0; }}
.vn {{ font-size:56px; }}
.vl {{ font-size:28px; font-weight:900; letter-spacing:.06em; color:rgba(255,255,255,.85); }}
.chk {{ position:absolute; right:24px; top:18px; width:76px; height:76px; border-radius:50%; background:{GREEN}; color:#0b2a12; font-size:60px; display:flex; align-items:center; justify-content:center; opacity:0; }}
.or {{ position:absolute; left:{540 - 50}px; top:{PY0 + PH - 35}px; width:100px; height:100px; border-radius:50%; background:#08080a; border:4px solid #fff; display:flex; align-items:center; justify-content:center; font-size:52px; }}
.clock {{ position:absolute; left:{L}px; top:{PY0 + PH + 4}px; width:{W}px; height:12px; border-radius:6px; background:rgba(255,255,255,.12); overflow:hidden; }}
.cf {{ width:100%; height:100%; background:{GOLD}; transform-origin:0 50%; }}
.why {{ position:absolute; left:{L}px; top:1182px; white-space:nowrap; overflow:hidden; width:{W}px; text-align:center; font-size:28px; font-weight:900; color:{GOLD}; opacity:0; }}
#cta {{ position:absolute; left:{L}px; top:600px; width:{W}px; height:300px; border-radius:26px; border:3px solid {GOLD}; background:#16140c; display:flex; flex-direction:column; justify-content:center; text-align:center; padding:0 30px; }}
#c1 {{ font-family:"League Gothic", sans-serif; font-size:76px; line-height:1; }}
#c2 {{ font-size:30px; font-weight:800; color:rgba(255,255,255,.75); margin-top:14px; }}
"""
ans = [r["answer"] for r in R]
script = f"""
const RT = {rt}, ANS = {ans}, N = {len(R)};
tl.fromTo("#title", {{ scale: 1.1, transformOrigin: "0% 50%" }}, {{ scale: 1, duration: 0.4, ease: "back.out(2)" }}, 0);
RT.forEach((t, i) => {{
  tl.set("#r" + i, {{ autoAlpha: 1 }}, t);
  tl.set("#r" + i, {{ autoAlpha: 0 }}, t + {RD - 0.05:.3f});
  tl.fromTo({{ v: 0 }}, {{ v: 0 }}, {{ v: 1, duration: 0.01, immediateRender: false, onUpdate: () => document.getElementById("n").textContent = (i + 1) + "/" + N }}, t);
  tl.fromTo("#o" + i + "a", {{ x: -120, opacity: 0 }}, {{ x: 0, opacity: 1, duration: 0.3, ease: "back.out(2)" }}, t);
  tl.fromTo("#o" + i + "b", {{ x: 120, opacity: 0 }}, {{ x: 0, opacity: 1, duration: 0.3, ease: "back.out(2)" }}, t + 0.15);
  tl.fromTo("#cf" + i, {{ scaleX: 1 }}, {{ scaleX: 0, duration: {CLOCK}, ease: "none" }}, t + {INTRO});
  const r = t + {INTRO + CLOCK};
  tl.to("#cf" + i, {{ backgroundColor: "{RED}", duration: 0.2 }}, t + {INTRO + CLOCK * 0.66:.2f});
  tl.fromTo("#v" + i + "a", {{ opacity: 0, y: 10 }}, {{ opacity: 1, y: 0, duration: 0.25 }}, r);
  tl.fromTo("#v" + i + "b", {{ opacity: 0, y: 10 }}, {{ opacity: 1, y: 0, duration: 0.25 }}, r);
  tl.fromTo("#w" + i, {{ opacity: 0 }}, {{ opacity: 1, duration: 0.25 }}, r + 0.3);
  if (ANS[i] !== "even") {{
    const win = ANS[i], lose = win === "a" ? "b" : "a";
    tl.fromTo("#k" + i + win, {{ opacity: 0, scale: 2 }}, {{ opacity: 1, scale: 1, duration: 0.25, ease: "power4.in" }}, r + 0.2);
    tl.to("#o" + i + lose, {{ filter: "saturate(0.15) brightness(0.6)", duration: 0.25 }}, r + 0.2);
  }}
}});
tl.fromTo("#cta", {{ opacity: 0, scale: 1.1 }}, {{ opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2)" }}, {T_CTA:.3f});
"""
ev = []
for t in rt:
    ev += [[t, "whoosh"], [t + INTRO, "roll:%.2f" % CLOCK], [t + INTRO + CLOCK, "ding"], [t + INTRO + CLOCK + 0.2, "stamp", 0.8]]
ev += [[T_CTA, "impact"]]
write(OUT, "wy", css, body, script, TOTAL, {"events": ev, "quiet": [[t + INTRO, t + INTRO + CLOCK] for t in rt]})
