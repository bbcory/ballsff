"""Points Replay: one player's big game rebuilt touch by touch. A drawn field (no game footage), the ball
moving on each play, a live stat bug, and fantasy points ticking up, with a big pop on every touchdown."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, L, W, GOLD, RED, GREEN, load, write, header, art, fmt, need
from teams import COL

OUT, S = load(__file__)
P, plays = S["player"], S["plays"]
need(4 <= len(plays) <= 14, "points-replay needs 4 to 14 plays")
C = COL[P["team"]]
_r, _g, _b = (int(C[i:i + 2], 16) / 255 for i in (1, 3, 5))
INK = "#08080a" if 0.2126 * _r + 0.7152 * _g + 0.0722 * _b > 0.45 else "#ffffff"   # end zone lettering readable on any team color
FX, FY, FW, FH = L, 640, W, 250       # field box: own goal line on the left, their end zone on the right
EZ = 50                               # end zone width in px
YD = (FW - 2 * EZ) / 100

T_HOOK = 2.4
times, t = [], T_HOOK + 0.3
for p in plays:
    times.append(t)
    t += 2.5 if p.get("td") else 1.45
T_FINAL = t + 0.4
T_CTA = T_FINAL + 2.6
TOTAL = T_CTA + 4.2
cum, run = [], 0.0
for p in plays:
    run += float(p["pts"])
    cum.append(round(run, 1))


def ballx(yard):   # yard 0 = own goal line, 100 = their goal line
    return FX + EZ + YD * max(0, min(100, yard))


lines = "".join(f'<div class="yl" style="left:{EZ + YD * y:.0f}px"></div>' + (f'<div class="yn" style="left:{EZ + YD * y - 30:.0f}px">{min(y, 100 - y)}</div>' if y % 20 == 0 and 0 < y < 100 else "")
                for y in range(10, 100, 10))
feed = "".join(f'<div class="fd" id="f{i}"><span class="fq">{E(p.get("q", ""))} {E(p.get("clock", ""))}</span><span class="ft">{E(p["text"])}</span>'
               f'<span class="fp" style="color:{GREEN if p.get("td") else GOLD}">+{fmt(p["pts"])}</span></div>' for i, p in enumerate(plays))
body = f"""
  {header(S.get("eyebrow", ""), f'{E(S["title_top"])} <b>{E(S["title_gold"])}</b>')}
  <div id="bug" style="border-color:{C}"><img src="{art(P)}" alt=""><div id="bn"><div id="b1" style="font-size:{36 if len(P["name"]) <= 13 else 30 if len(P["name"]) <= 15 else 28}px">{E(P["name"])}</div><div id="b2">{E(S.get("matchup", ""))}</div></div>
    <div id="bp"><div id="bpv" class="lg">0.0</div><div id="bpl">FANTASY PTS</div></div></div>
  <div id="line"></div>
  <div id="field"><div class="ez l"></div><div class="ez r" style="background:{C}; color:{INK}">{E(S.get("endzone", ""))}</div>{lines}<div id="ball"></div><div id="trail"></div></div>
  <div id="pop" class="lg"></div>
  <div id="feed">{feed}</div>
  <div id="final" class="clip" data-start="{T_FINAL:.3f}" data-duration="{TOTAL - T_FINAL:.3f}" data-layout-allow-occlusion>
    <div id="fl1">{E(S["final"]["label"])}</div><div id="fl2" class="lg">{fmt(S["final"]["pts"])}</div><div id="fl3">{E(S["final"]["line"])}</div></div>
  <div id="cta" class="clip" data-start="{T_CTA:.3f}" data-duration="{TOTAL - T_CTA:.3f}"><div id="c1">{E(S["cta"])}</div></div>
"""
css = f"""
#bug {{ position:absolute; left:{L}px; top:470px; width:{W}px; height:140px; border-radius:20px; background:#131317; border:3px solid; display:flex; align-items:center; padding:0 20px; gap:16px; }}
#bug img {{ width:100px; height:100px; object-fit:contain; }}
#bn {{ flex:1; min-width:0; }}
#b1 {{ font-weight:900; line-height:1.08; }}
#b2 {{ font-size:28px; font-weight:800; color:rgba(255,255,255,.65); }}
#bp {{ text-align:right; }}
#bpv {{ font-size:84px; line-height:1; color:{GOLD}; font-variant-numeric:tabular-nums; }}
#bpl {{ font-size:28px; font-weight:900; letter-spacing:.1em; color:rgba(255,255,255,.6); }}
#line {{ position:absolute; left:{L}px; top:{FY - 26}px; width:{W}px; text-align:center; font-size:0; }}
#field {{ position:absolute; left:{FX}px; top:{FY}px; width:{FW}px; height:{FH}px; border-radius:16px; overflow:hidden;
  background:repeating-linear-gradient(90deg, #1f6b34 0 {YD * 10:.1f}px, #1c6230 {YD * 10:.1f}px {YD * 20:.1f}px); background-position:{EZ}px 0; }}
.ez {{ position:absolute; top:0; bottom:0; width:{EZ}px; }}
.ez.l {{ left:0; background:#17532a; }}
.ez.r {{ right:0; display:flex; align-items:center; justify-content:flex-start; padding-top:10px; writing-mode:vertical-rl; font-family:"League Gothic", sans-serif; font-size:30px; letter-spacing:.1em; }}
.yl {{ position:absolute; top:0; bottom:0; width:2px; background:rgba(255,255,255,.45); }}
.yn {{ position:absolute; bottom:10px; width:60px; text-align:center; font-family:"League Gothic", sans-serif; font-size:34px; color:rgba(255,255,255,.7); }}
#ball {{ position:absolute; top:{FH / 2 - 14:.0f}px; left:-14px; width:28px; height:28px; border-radius:50%; background:{GOLD}; box-shadow:0 0 0 4px rgba(0,0,0,.35), 0 0 24px {GOLD}; }}
#trail {{ position:absolute; top:{FH / 2 - 3:.0f}px; left:0; height:6px; width:0; background:linear-gradient(90deg, rgba(212,175,55,0), {GOLD}); border-radius:3px; }}
#pop {{ position:absolute; left:{L}px; top:{FY + 40}px; width:{W}px; text-align:center; font-size:150px; line-height:1; color:{GREEN}; opacity:0; text-shadow:0 6px 30px rgba(0,0,0,.6); }}
#feed {{ position:absolute; left:{L}px; top:{FY + FH + 24}px; width:{W}px; height:{1236 - FY - FH - 24}px; overflow:hidden; }}
.fd {{ display:flex; align-items:center; gap:12px; height:56px; border-bottom:1px solid rgba(255,255,255,.08); opacity:0; }}
.fq {{ width:150px; font-size:28px; font-weight:800; color:rgba(255,255,255,.5); white-space:nowrap; }}
.ft {{ flex:1; font-size:28px; font-weight:800; white-space:nowrap; overflow:hidden; }}
.fp {{ font-family:"League Gothic", sans-serif; font-size:40px; }}
#final {{ position:absolute; left:{L}px; top:{FY}px; width:{W}px; height:{FH}px; border-radius:16px; background:rgba(8,8,10,.92); border:3px solid {GOLD}; text-align:center; padding-top:12px; }}
#fl1 {{ font-size:28px; font-weight:900; letter-spacing:.12em; color:{GOLD}; }}
#fl2 {{ font-size:140px; line-height:1; }}
#fl3 {{ font-size:30px; font-weight:900; color:rgba(255,255,255,.8); }}
#cta {{ position:absolute; left:{L}px; top:1150px; width:{W}px; height:84px; border-radius:16px; border:2px solid {GOLD}; background:#16140c; display:flex; align-items:center; justify-content:center; text-align:center; }}
#c1 {{ font-size:34px; font-weight:900; }}
"""
starts = [ballx(p.get("from", 35)) - FX for p in plays]
ends = [ballx(p.get("from", 35) + p.get("yards", 0)) - FX for p in plays]
tds = [1 if p.get("td") else 0 for p in plays]
pts = [float(p["pts"]) for p in plays]
script = f"""
const T = {times}, S0 = {starts}, S1 = {ends}, TD = {tds}, PT = {pts}, CUM = {cum};
tl.fromTo("#title", {{ scale: 1.1, transformOrigin: "0% 50%" }}, {{ scale: 1, duration: 0.4, ease: "back.out(2)" }}, 0);
tl.fromTo("#bug", {{ opacity: 0, y: 30 }}, {{ opacity: 1, y: 0, duration: 0.35, ease: "back.out(2)" }}, 0.5);
tl.fromTo("#field", {{ opacity: 0, scaleX: 0.9 }}, {{ opacity: 1, scaleX: 1, duration: 0.4, ease: "power3.out" }}, 1.0);
const feedH = 56, maxRows = Math.floor(document.getElementById("feed").clientHeight / feedH) || 5;
T.forEach((t, i) => {{
  tl.set("#ball", {{ x: S0[i] }}, t);
  tl.set("#trail", {{ x: S0[i], width: 0 }}, t);
  tl.to("#ball", {{ x: S1[i], duration: TD[i] ? 0.9 : 0.6, ease: "power2.out" }}, t + 0.05);
  tl.to("#trail", {{ width: Math.max(0, S1[i] - S0[i]), duration: TD[i] ? 0.9 : 0.6, ease: "power2.out" }}, t + 0.05);
  tl.fromTo("#f" + i, {{ opacity: 0, x: 40 }}, {{ opacity: 1, x: 0, duration: 0.25 }}, t + 0.2);
  if (i >= maxRows) {{
    tl.set("#f" + (i - maxRows), {{ autoAlpha: 0 }}, t + 0.2);
    tl.to("#feed .fd", {{ y: -(i - maxRows + 1) * feedH, duration: 0.25 }}, t + 0.2);
  }}
  const from = i ? CUM[i - 1] : 0, o = {{ v: from }};
  tl.fromTo(o, {{ v: from }}, {{ v: CUM[i], duration: 0.5, ease: "power2.out", immediateRender: false, onUpdate: () => document.getElementById("bpv").textContent = o.v.toFixed(1) }}, t + 0.5);
  if (TD[i]) {{
    const txt = "+" + PT[i].toFixed(1);
    tl.fromTo({{ v: 0 }}, {{ v: 0 }}, {{ v: 1, duration: 0.01, immediateRender: false, onUpdate: () => document.getElementById("pop").textContent = txt }}, t + 0.85);
    tl.fromTo("#pop", {{ opacity: 0, scale: 0.4 }}, {{ opacity: 1, scale: 1, duration: 0.25, ease: "back.out(3)" }}, t + 0.9);
    tl.to("#pop", {{ opacity: 0, y: -40, duration: 0.35 }}, t + 2.0);
    tl.fromTo("#flash", {{ opacity: 0 }}, {{ opacity: 0.22, duration: 0.05, immediateRender: false }}, t + 0.9);
    tl.to("#flash", {{ opacity: 0, duration: 0.35 }}, t + 0.95);
  }}
}});
tl.to("#field, #pop", {{ autoAlpha: 0, duration: 0.15 }}, {T_FINAL - 0.05:.3f});
tl.fromTo("#final", {{ opacity: 0, scale: 1.15 }}, {{ opacity: 1, scale: 1, duration: 0.3, ease: "power4.in" }}, {T_FINAL:.3f});
tl.to("#feed", {{ autoAlpha: 0, duration: 0.2 }}, {T_CTA - 0.15:.3f});
tl.fromTo("#cta", {{ opacity: 0, y: 20 }}, {{ opacity: 1, y: 0, duration: 0.3 }}, {T_CTA:.3f});
"""
ev = [[1.0, "whoosh"]] + [[t, "swish"] for t in times] + [[t + 0.5, "tick"] for t, d in zip(times, tds) if not d] + \
     [[t + 0.9, "impact"] for t, d in zip(times, tds) if d] + [[t + 0.9, "crowd:1.4"] for t, d in zip(times, tds) if d] + [[T_FINAL, "ding"], [T_CTA, "pop"]]
write(OUT, "pr", css, body, script, TOTAL, {"events": ev})
