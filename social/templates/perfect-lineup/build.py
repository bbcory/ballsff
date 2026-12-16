"""Perfect Lineup: the highest-scoring lineup you could have started this week, slot by slot with a running
total, then the worst lineup of guys people actually started, then the one player (or the smallest group)
who outscored that whole worst lineup by himself."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, L, W, GOLD, RED, GREEN, load, write, header, art, fmt, need

OUT, S = load(__file__)
best, worst, beat = S["best"], S["worst"], S["beater"]
need(len(best["slots"]) == len(worst["slots"]) and 6 <= len(best["slots"]) <= 10, "best and worst need the same 6-10 slots")
need(1 <= len(beat["players"]) <= 3, "beater: 1 to 3 players")
N = len(best["slots"])
Y0 = 560
RH = min(80, (1236 - Y0) // N)

T_HOOK = 2.2
BSTEP = 0.95
T_BTOT = T_HOOK + BSTEP * N + 0.2
T_FLIP = T_BTOT + 2.2
WSTEP = 0.55
T_WTOT = T_FLIP + 0.6 + WSTEP * N + 0.2
T_BEAT = T_WTOT + 2.4
T_CTA = T_BEAT + 4.6
TOTAL = T_CTA + 4.0


def rows(tag, slots, cls):
    out = []
    for i, p in enumerate(slots):
        note = f'<div class="nt">{E(p["note"])}</div>' if p.get("note") else ""
        out.append(f'<div class="row {cls}" id="{tag}{i}" style="top:{Y0 + i * RH}px; height:{RH - 8}px">'
                   f'<div class="sl lg">{E(p["slot"])}</div><img src="{art(p)}" alt="">'
                   f'<div class="nm"><div class="n1">{E(p["name"])}</div>{note}</div>'
                   f'<div class="pt lg">{fmt(p["pts"])}</div></div>')
    return "".join(out)


bp = "".join(f'<div class="bpl"><img src="{art(p)}" alt=""><div><div class="b1">{E(p["name"])}</div><div class="b2">{E(p["pos"])} · {E(p["team"])}</div></div><div class="b3 lg">{fmt(p["pts"])}</div></div>' for p in beat["players"])
body = f"""
  {header(S.get("eyebrow", ""), f'<span id="tt_best">{E(S.get("title_best", "PERFECT LINEUP"))}</span><span id="tt_worst" style="color:{RED}">{E(S.get("title_worst", "WORST LINEUP"))}</span>')}
  <div id="sub">{E(best.get("label", ""))}</div><div id="sub2">{E(worst.get("label", ""))}</div>
  <div id="tot"><span id="tl">TOTAL</span><span id="tv" class="lg">0</span></div>
  {rows("b", best["slots"], "best")}
  {rows("w", worst["slots"], "worst")}
  <div id="beat" class="clip" data-start="{T_BEAT:.3f}" data-duration="{TOTAL - T_BEAT:.3f}" data-layout-allow-occlusion>
    <div id="bh">{E(beat["line"])}</div>{bp}
    <div id="bvs"><span class="lg" style="color:{GREEN}">{fmt(beat["total"])}</span><span class="vs">vs</span><span class="lg" style="color:{RED}">{fmt(worst["total"])}</span></div>
  </div>
  <div id="cta" class="clip" data-start="{T_CTA:.3f}" data-duration="{TOTAL - T_CTA:.3f}" data-layout-allow-occlusion><div id="c1">{E(S["cta"])}</div><div id="c2">{E(S.get("cta_sub", ""))}</div></div>
"""
css = f"""
#tt_best, #tt_worst {{ display:inline-block; }}
#tt_worst {{ position:absolute; left:0; top:0; opacity:0; }}
#title {{ position:relative; }}
#sub, #sub2 {{ position:absolute; left:{L}px; top:440px; width:{W}px; font-size:28px; font-weight:800; color:rgba(255,255,255,.75); }}
#sub2 {{ opacity:0; color:#ff9a9d; }}
#tot {{ position:absolute; left:{L}px; top:486px; width:{W}px; display:flex; justify-content:flex-end; align-items:baseline; gap:12px; }}
#tl {{ font-size:28px; font-weight:900; letter-spacing:.12em; color:rgba(255,255,255,.6); }}
#tv {{ font-size:72px; line-height:1; color:{GOLD}; font-variant-numeric:tabular-nums; }}
.row {{ position:absolute; left:{L}px; width:{W}px; display:flex; align-items:center; border-radius:14px; background:#131317; border:2px solid rgba(255,255,255,.08); padding:0 16px; opacity:0; }}
.row.worst {{ background:#1a0f10; border-color:rgba(229,72,77,.35); }}
.sl {{ width:80px; font-size:38px; color:{GOLD}; }}
.worst .sl {{ color:#ff9a9d; }}
.row img {{ width:{RH - 22}px; height:{RH - 22}px; object-fit:contain; flex:none; }}
.nm {{ flex:1; margin-left:12px; min-width:0; }}
.n1 {{ font-size:30px; font-weight:900; line-height:1.05; white-space:nowrap; overflow:hidden; }}
.nt {{ font-size:28px; font-weight:900; color:{GOLD}; letter-spacing:.04em; }}
.pt {{ font-size:48px; line-height:1; }}
.worst .pt {{ color:#ff9a9d; }}
#beat {{ position:absolute; left:{L}px; top:560px; width:{W}px; height:520px; border-radius:26px; background:#0d0d10; border:3px solid {GREEN}; padding:30px; }}
#bh {{ font-family:"League Gothic", sans-serif; font-size:64px; line-height:1; }}
.bpl {{ display:flex; align-items:center; gap:16px; margin-top:22px; }}
.bpl img {{ width:96px; height:96px; object-fit:contain; }}
.bpl > div:nth-child(2) {{ flex:1; }}
.b1 {{ font-size:34px; font-weight:900; }}
.b2 {{ font-size:28px; font-weight:800; color:rgba(255,255,255,.6); }}
.b3 {{ font-size:60px; color:{GREEN}; }}
#bvs {{ position:absolute; left:30px; right:30px; bottom:24px; display:flex; justify-content:center; align-items:baseline; gap:24px; font-size:104px; line-height:1; }}
#bvs .vs {{ font-size:36px; font-weight:900; color:rgba(255,255,255,.5); }}
#cta {{ position:absolute; left:{L}px; top:1110px; width:{W}px; height:120px; border-radius:18px; border:2px solid {GOLD}; background:#16140c; display:flex; flex-direction:column; justify-content:center; text-align:center; }}
#c1 {{ font-size:36px; font-weight:900; }}
#c2 {{ font-size:28px; font-weight:800; color:rgba(255,255,255,.65); margin-top:4px; }}
"""
bpts = [p["pts"] for p in best["slots"]]
wpts = [p["pts"] for p in worst["slots"]]
script = f"""
const BP = {bpts}, WP = {wpts};
tl.fromTo("#title", {{ scale: 1.1, transformOrigin: "0% 50%" }}, {{ scale: 1, duration: 0.4, ease: "back.out(2)" }}, 0);
tl.fromTo("#sub", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.3 }}, 0.6);
const tot = {{ v: 0 }};
const setTot = () => document.getElementById("tv").textContent = tot.v.toFixed(1);
let run = 0;
BP.forEach((v, i) => {{
  const t = {T_HOOK} + i * {BSTEP};
  tl.fromTo("#b" + i, {{ opacity: 0, x: 90 }}, {{ opacity: 1, x: 0, duration: 0.28, ease: "back.out(2)" }}, t);
  tl.fromTo(tot, {{ v: run }}, {{ v: run + v, duration: 0.5, ease: "power2.out", immediateRender: false, onUpdate: setTot }}, t + 0.2);
  run += v;
}});
tl.fromTo("#tv", {{ scale: 1 }}, {{ scale: 1.25, duration: 0.18, yoyo: true, repeat: 1, transformOrigin: "100% 50%" }}, {T_BTOT:.3f});
// flip to the worst lineup
tl.to(".row.best", {{ opacity: 0, x: -90, duration: 0.3, stagger: 0.03 }}, {T_FLIP:.3f});
tl.to("#tt_best", {{ opacity: 0, duration: 0.2 }}, {T_FLIP:.3f});
tl.to("#tt_worst", {{ opacity: 1, duration: 0.2 }}, {T_FLIP + 0.2:.3f});
tl.to("#sub", {{ opacity: 0, duration: 0.2 }}, {T_FLIP:.3f});
tl.to("#sub2", {{ opacity: 1, duration: 0.2 }}, {T_FLIP + 0.2:.3f});
tl.to("#tv", {{ color: "#ff9a9d", duration: 0.2 }}, {T_FLIP + 0.2:.3f});
const wt = {{ v: 0 }};
tl.fromTo(wt, {{ v: 0 }}, {{ v: 0, duration: 0.01, immediateRender: false, onUpdate: () => document.getElementById("tv").textContent = "0.0" }}, {T_FLIP + 0.3:.3f});
let wrun = 0;
WP.forEach((v, i) => {{
  const t = {T_FLIP + 0.6} + i * {WSTEP};
  tl.fromTo("#w" + i, {{ opacity: 0, x: 90 }}, {{ opacity: 1, x: 0, duration: 0.24, ease: "back.out(2)" }}, t);
  tl.fromTo(wt, {{ v: wrun }}, {{ v: wrun + v, duration: 0.35, ease: "power2.out", immediateRender: false, onUpdate: () => document.getElementById("tv").textContent = wt.v.toFixed(1) }}, t + 0.15);
  wrun += v;
}});
tl.fromTo("#redflash", {{ opacity: 0 }}, {{ opacity: 0.22, duration: 0.05, immediateRender: false }}, {T_WTOT:.3f});
tl.to("#redflash", {{ opacity: 0, duration: 0.4 }}, {T_WTOT + 0.05:.3f});
tl.to(".row.worst", {{ opacity: 0, duration: 0.2 }}, {T_BEAT - 0.2:.3f});
tl.fromTo("#beat", {{ opacity: 0, scale: 1.15 }}, {{ opacity: 1, scale: 1, duration: 0.3, ease: "power4.in" }}, {T_BEAT:.3f});
tl.fromTo("#bvs", {{ opacity: 0, y: 30 }}, {{ opacity: 1, y: 0, duration: 0.3, ease: "back.out(2)" }}, {T_BEAT + 1.4:.3f});
tl.fromTo("#cta", {{ opacity: 0, y: 30 }}, {{ opacity: 1, y: 0, duration: 0.3 }}, {T_CTA:.3f});
"""
ev = [[T_HOOK + i * BSTEP, "pop"] for i in range(N)] + [[T_BTOT, "ding"], [T_FLIP, "whoosh"]] + \
     [[T_FLIP + 0.6 + i * WSTEP, "tick"] for i in range(N)] + [[T_WTOT, "buzz"], [T_BEAT, "impact"], [T_BEAT + 1.4, "stamp"], [T_CTA, "swish"]]
write(OUT, "pl", css, body, script, TOTAL, {"events": ev, "quiet": [[T_WTOT, T_BEAT]]})
