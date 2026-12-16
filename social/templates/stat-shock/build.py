"""Stat Shock: one ridiculous real stat. Two to four columns race up from zero, the one that shouldn't win
wins, a stamp hits, then the punchline. Short and loopable."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, L, W, GOLD, RED, GREEN, load, write, header, badge, art, fmt, need
from teams import COL

OUT, S = load(__file__)
bars = S["bars"]
need(2 <= len(bars) <= 4, "stat-shock needs 2 to 4 bars")
need(sum(1 for b in bars if b.get("hero")) == 1, "exactly one bar is the hero (the shocking one)")
MX = max(b["value"] for b in bars) or 1
N = len(bars)
GAP = 24
CW = (W - GAP * (N - 1)) // N
BASE_Y, MAX_H = 980, 300
STAMP = S.get("stamp", "NOT A TYPO")
STAMP_PX = 64 if len(STAMP) <= 11 else 50 if len(STAMP) <= 16 else 42   # the stamp sits top right, beside the title

T_HOOK, T_RISE, RISE = 0.0, 2.4, 3.2
T_STAMP = T_RISE + RISE + 0.3
T_PUNCH = T_STAMP + 1.6
T_FOOT = T_PUNCH + 3.0
TOTAL = T_FOOT + 4.6


def col(i, b):
    x = L + i * (CW + GAP)
    h = max(24, int(MAX_H * b["value"] / MX))
    c = COL[b["team"]] if b.get("team") else "#8a93a3"
    img = art(b) if b.get("player") else badge(b.get("team"), b["label"])
    return (f'<div class="bar" style="left:{x}px; width:{CW}px; top:{BASE_Y - h}px; height:{h}px; background:linear-gradient(180deg, {c}, {c}55)" id="b{i}"></div>'
            f'<div class="val lg" id="v{i}" style="left:{x}px; width:{CW}px; top:{BASE_Y - h - 86}px">0</div>'
            f'<div class="lab" style="left:{x}px; width:{CW}px"><img src="{img}" alt=""><div class="ln" style="font-size:{30 if len(b["label"]) < 14 else 28}px">{E(b["label"])}</div></div>')


body = f"""
  {header(S.get("eyebrow", ""), f'STAT <b>SHOCK</b>')}
  <div id="setup">{E(S["setup"])}</div>
  <div id="head" class="lg">{E(S["headline"])}</div>
  <div id="axis"></div>
  {"".join(col(i, b) for i, b in enumerate(bars))}
  <div id="stamp" class="clip" data-start="{T_STAMP:.3f}" data-duration="{TOTAL - T_STAMP:.3f}" data-layout-allow-occlusion data-layout-allow-overlap><div>{E(S.get("stamp", "NOT A TYPO"))}</div></div>
  <div id="punch" class="clip lg" data-start="{T_PUNCH:.3f}" data-duration="{TOTAL - T_PUNCH:.3f}">{E(S["punch"])}</div>
  <div id="foot" class="clip" data-start="{T_FOOT:.3f}" data-duration="{TOTAL - T_FOOT:.3f}"><div id="f1">{E(S["cta"])}</div><div id="f2">{E(S.get("footnote", ""))}</div></div>
"""
css = f"""
#setup {{ position:absolute; left:{L}px; top:420px; width:{W}px; font-size:34px; font-weight:900; color:rgba(255,255,255,.85); }}
#head {{ position:absolute; left:{L}px; top:464px; width:{W}px; font-size:56px; line-height:1; color:#fff; }}
#axis {{ position:absolute; left:{L}px; top:{BASE_Y}px; width:{W}px; height:4px; background:rgba(255,255,255,.25); }}
.bar {{ position:absolute; border-radius:14px 14px 4px 4px; transform-origin:50% 100%; }}
.val {{ position:absolute; text-align:center; font-size:84px; line-height:1; }}
.lab {{ position:absolute; top:{BASE_Y + 14}px; display:flex; flex-direction:column; align-items:center; text-align:center; }}
.lab img {{ width:56px; height:56px; object-fit:contain; }}
.ln {{ font-weight:900; line-height:1.1; margin-top:4px; }}
#stamp {{ position:absolute; left:{L + 290}px; top:328px; width:{W - 290}px; height:84px; display:flex; justify-content:flex-end; padding-right:8px; align-items:center; }}
#stamp div {{ padding:8px 26px; border:6px solid {RED}; border-radius:14px; color:{RED}; font-family:"League Gothic", sans-serif; font-size:{STAMP_PX}px; line-height:1.05; white-space:nowrap; background:rgba(8,8,10,.88); transform:rotate(-6deg); }}
#punch {{ position:absolute; left:{L}px; top:1140px; width:{W}px; text-align:center; font-size:60px; line-height:1; color:{GOLD}; }}
#foot {{ position:absolute; left:{L}px; top:1130px; width:{W}px; height:100px; border-radius:16px; border:2px solid {GOLD}; background:#16140c; display:flex; flex-direction:column; justify-content:center; text-align:center; }}
#f1 {{ font-size:32px; font-weight:900; }}
#f2 {{ font-size:28px; font-weight:800; color:rgba(255,255,255,.65); margin-top:2px; }}
"""
hero = next(i for i, b in enumerate(bars) if b.get("hero"))
vals = [b["value"] for b in bars]
script = f"""
const V = {vals};
tl.fromTo("#title", {{ scale: 1.12, transformOrigin: "0% 50%" }}, {{ scale: 1, duration: 0.4, ease: "back.out(2)" }}, 0);
tl.fromTo("#setup", {{ opacity: 0, x: -30 }}, {{ opacity: 1, x: 0, duration: 0.3 }}, 0.35);
tl.fromTo("#head", {{ opacity: 0, scale: 1.3, transformOrigin: "0% 50%" }}, {{ opacity: 1, scale: 1, duration: 0.3, ease: "power4.in" }}, 0.9);
V.forEach((v, i) => {{
  tl.fromTo("#b" + i, {{ scaleY: 0 }}, {{ scaleY: 1, duration: {RISE}, ease: "power2.out" }}, {T_RISE});
  const o = {{ n: 0 }};
  const dec = Math.abs(v - Math.round(v)) > 0.001 ? 1 : 0;
  tl.fromTo(o, {{ n: 0 }}, {{ n: v, duration: {RISE}, ease: "power2.out", immediateRender: false, onUpdate: () => document.getElementById("v" + i).textContent = o.n.toFixed(dec) }}, {T_RISE});
  tl.fromTo("#v" + i, {{ y: {MAX_H}, opacity: 0 }}, {{ y: 0, opacity: 1, duration: {RISE}, ease: "power2.out" }}, {T_RISE});
}});
tl.to("#v{hero}", {{ color: "{GOLD}", scale: 1.15, duration: 0.2 }}, {T_STAMP - 0.2:.3f});
tl.fromTo("#stamp div", {{ scale: 3, opacity: 0 }}, {{ scale: 1, opacity: 1, duration: 0.22, ease: "power4.in" }}, {T_STAMP:.3f});
tl.fromTo("#flash", {{ opacity: 0 }}, {{ opacity: 0.25, duration: 0.05 }}, {T_STAMP + 0.22:.3f});
tl.to("#flash", {{ opacity: 0, duration: 0.4 }}, {T_STAMP + 0.27:.3f});
tl.fromTo("#punch", {{ opacity: 0, y: 20 }}, {{ opacity: 1, y: 0, duration: 0.3, ease: "back.out(2)" }}, {T_PUNCH:.3f});
tl.to("#punch", {{ opacity: 0, duration: 0.2 }}, {T_FOOT - 0.2:.3f});
tl.fromTo("#foot", {{ opacity: 0, y: 20 }}, {{ opacity: 1, y: 0, duration: 0.3 }}, {T_FOOT:.3f});
"""
ev = [[0.9, "impact"], [T_RISE - 0.1, "riser:%.2f" % RISE], [T_STAMP, "stamp"], [T_STAMP + 0.2, "impact"], [T_PUNCH, "pop"], [T_FOOT, "swish"]]
write(OUT, "ss", css, body, script, TOTAL, {"events": ev, "quiet": [[T_RISE, T_STAMP]]})
