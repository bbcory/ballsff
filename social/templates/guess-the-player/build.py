"""Guess the Player episode builder (spec-driven)."""
import json, sys, os, html
OUT = sys.argv[1]
SPEC_PATH = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "example.json")
SPEC_IN = json.load(open(SPEC_PATH))
SPEC = SPEC_IN
T_C = [1.6, 7.2, 12.8]; CL = 5.0
T_REV = T_C[-1] + CL + 0.4
T_END = T_REV + 3.6
TOTAL = T_END + 4.2
clues = "".join(f'<div class="cl clip" id="c{i}" data-start="{T_C[i]:.3f}" data-duration="{TOTAL - T_C[i]:.3f}"><div class="cn">CLUE {i+1}<span>{3-i} PTS</span></div><div class="ck">{html.escape(k)}</div><div class="cv">{html.escape(v)}</div></div>' for i, (k, v) in enumerate(SPEC["clues"]))
scene = f'''<template>
<style>
#root {{ position:absolute; inset:0; background:#08080a; font-family:Inter, sans-serif; color:#fff; overflow:hidden; }}
#bg1 {{ position:absolute; left:-300px; top:-250px; width:1680px; height:1100px; background:radial-gradient(ellipse at center, rgba(212,175,55,.22), rgba(0,0,0,0) 60%); }}
#bg2 {{ position:absolute; inset:0; background:repeating-radial-gradient(circle at 50% 33%, rgba(255,255,255,.03) 0 2px, transparent 2px 60px); }}
#flash {{ position:absolute; inset:0; background:radial-gradient(circle at 42% 38%, rgba(255,214,102,.95), rgba(212,175,55,.4) 34%, rgba(212,175,55,0) 66%); opacity:0; }}
#hdr {{ position:absolute; left:120px; top:298px; width:660px; }}
#eye {{ display:flex; justify-content:space-between; gap:20px; white-space:nowrap; font-size:26px; font-weight:800; letter-spacing:.14em; color:#d4af37; }}
#title {{ font-family:"League Gothic", sans-serif; font-size:96px; line-height:.92; margin-top:4px; }}
#title b {{ color:#d4af37; font-weight:400; }}
#sub {{ margin-top:6px; font-size:26px; font-weight:800; color:rgba(255,255,255,.75); }}
#face {{ position:absolute; left:340px; top:488px; width:220px; height:220px; border-radius:50%; overflow:hidden; background:#1d1d22; border:6px solid #d4af37; }}
#face img {{ position:absolute; inset:0; width:100%; height:100%; object-fit:cover; object-position:center 12%; }}
#sil {{ filter:brightness(0); }}
#qm {{ position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-family:"League Gothic", sans-serif; font-size:130px; color:#d4af37; }}
#timer {{ position:absolute; left:610px; top:528px; width:150px; height:150px; }}
#timer svg {{ position:absolute; inset:0; }}
#tnum {{ position:absolute; inset:0; display:flex; align-items:center; justify-content:center; font-family:"League Gothic", sans-serif; font-size:84px; color:#fff; font-variant-numeric:tabular-nums; }}
.cl {{ position:absolute; left:120px; width:660px; height:132px; border-radius:18px; background:#141418; border:2px solid rgba(212,175,55,.5); padding:12px 20px; }}
.lock {{ position:absolute; left:120px; width:660px; height:132px; border-radius:18px; border:2px dashed rgba(255,255,255,.18); display:flex; justify-content:space-between; align-items:center; padding:0 24px; font-size:26px; font-weight:900; letter-spacing:.1em; color:rgba(255,255,255,.28); }}
#l0 {{ top:736px; }} #l1 {{ top:880px; }} #l2 {{ top:1024px; }}
#c0 {{ top:736px; }} #c1 {{ top:880px; }} #c2 {{ top:1024px; }}
.cn {{ display:flex; justify-content:space-between; font-size:22px; font-weight:900; letter-spacing:.12em; color:#d4af37; }}
.cn span {{ color:rgba(255,255,255,.5); }}
.ck {{ font-size:22px; font-weight:800; color:rgba(255,255,255,.6); margin-top:2px; }}
.cv {{ font-size:34px; font-weight:900; line-height:1.15; margin-top:2px; }}
#rev {{ position:absolute; left:120px; top:736px; width:660px; height:420px; border-radius:22px; background:#0f0f12; border:3px solid #d4af37; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }}
#rn {{ font-family:"League Gothic", sans-serif; font-size:120px; line-height:1; color:#d4af37; }}
#rm {{ font-size:28px; font-weight:800; margin-top:6px; }}
#rk {{ margin-top:26px; font-size:30px; font-weight:900; }}
#rk2 {{ margin-top:8px; font-size:26px; font-weight:800; color:rgba(255,255,255,.7); }}
#foot {{ position:absolute; left:120px; top:1186px; width:660px; height:58px; border-radius:14px; border:2px solid rgba(212,175,55,.6); display:flex; align-items:center; justify-content:center; font-size:26px; font-weight:900; }}
</style>
<div id="root" data-composition-id="gp" data-width="1080" data-height="1920">
  <div id="bg1" data-layout-allow-overflow></div><div id="bg2"></div>
  <div id="hdr"><div id="eye"><span>GUESS THE PLAYER · DAY {SPEC.get("day", 1)}</span><span>BB SPORTS</span></div>
    <div id="title">WHO IS <b>HE?</b></div><div id="sub">3 clues. 5 seconds each. Earlier = more points.</div></div>
  <div id="face"><img id="real" src="{SPEC["img"]}" alt=""><img id="sil" src="{SPEC["img"]}" alt=""><div id="qm">?</div></div>
  <div id="timer" class="clip" data-start="{T_C[0]:.3f}" data-duration="{T_REV - T_C[0]:.3f}">
    <svg viewBox="0 0 150 150"><circle cx="75" cy="75" r="64" fill="#141418" stroke="rgba(255,255,255,.12)" stroke-width="10"/><circle id="ring" cx="75" cy="75" r="64" fill="none" stroke="#d4af37" stroke-width="10" stroke-linecap="round" stroke-dasharray="402" stroke-dashoffset="0" transform="rotate(-90 75 75)"/></svg>
    <div id="tnum">5</div></div>
  {"".join(f'<div class="lock" data-layout-allow-occlusion id="l{i}"><span data-layout-allow-occlusion>CLUE {i+1}</span><span data-layout-allow-occlusion>LOCKED</span></div>' for i in range(3))}
  {clues}
  <div id="rev" class="clip" data-start="{T_REV:.3f}" data-duration="{TOTAL - T_REV:.3f}" data-layout-allow-occlusion><div id="rn">{SPEC["name"]}</div><div id="rm">{SPEC["meta"]}</div>
    <div id="rk">Got him on clue 1? You know ball.</div><div id="rk2">Comment which clue you got it on.</div></div>
  <div id="foot" class="clip" data-start="{T_END:.3f}" data-duration="{TOTAL - T_END:.3f}">New player every day. Follow so you don't miss it.</div>
  <div id="flash"></div>
</div>
<script>
const tl = gsap.timeline({{ paused: true }});
const TC = {json.dumps(T_C)}, CL = {CL};
tl.fromTo("#title", {{ scale: 1.08, transformOrigin: "0% 50%" }}, {{ scale: 1, duration: 0.35, ease: "back.out(2)" }}, 0);
tl.fromTo("#face", {{ scale: 1 }}, {{ scale: 1.06, duration: 0.6, yoyo: true, repeat: 1, ease: "sine.inOut" }}, 0.1);
TC.forEach((t0, i) => {{
  tl.fromTo("#c" + i, {{ x: 140, opacity: 0, scale: 0.9 }}, {{ x: 0, opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2)" }}, t0);
  const r = {{ v: 0 }};
  tl.fromTo(r, {{ v: 0 }}, {{ v: 1, duration: CL, ease: "none", immediateRender: false, onUpdate: () => {{
    document.getElementById("ring").setAttribute("stroke-dashoffset", String(402 * r.v));
    document.getElementById("tnum").textContent = String(Math.max(0, Math.ceil(5 * (1 - r.v) - 1e-6)));
    document.getElementById("ring").setAttribute("stroke", r.v > 0.6 ? "#e5484d" : "#d4af37");
  }} }}, t0);
  tl.fromTo("#timer", {{ scale: 1 }}, {{ scale: 1.1, duration: 0.12, yoyo: true, repeat: 1 }}, t0 + CL - 1.0);
  tl.to("#l" + i, {{ opacity: 0, duration: 0.15 }}, t0);
  if (i > 0) tl.to("#c" + (i - 1), {{ borderColor: "rgba(255,255,255,.12)", duration: 0.2 }}, t0);
}});
// reveal
tl.to(".cl, .lock", {{ opacity: 0, y: 20, duration: 0.15 }}, {T_REV - 0.12:.3f});
tl.to("#qm", {{ opacity: 0, duration: 0.1 }}, {T_REV:.3f});
tl.to("#sil", {{ opacity: 0, duration: 0.25 }}, {T_REV:.3f});
tl.fromTo("#flash", {{ opacity: 0 }}, {{ opacity: 0.5, duration: 0.05 }}, {T_REV:.3f});
tl.to("#flash", {{ opacity: 0, duration: 0.4 }}, {T_REV + 0.05:.3f});
tl.fromTo("#face", {{ scale: 1.25 }}, {{ scale: 1, duration: 0.4, ease: "back.out(2)", immediateRender: false }}, {T_REV:.3f});
tl.to("#face", {{ borderColor: "{SPEC["color"]}", duration: 0.2 }}, {T_REV:.3f});
tl.fromTo("#rev", {{ y: 40 }}, {{ y: 0, duration: 0.3, ease: "back.out(2)" }}, {T_REV:.3f});
tl.fromTo("#rn", {{ scale: 1.2 }}, {{ scale: 1, duration: 0.25, ease: "power3.out" }}, {T_REV:.3f});
tl.fromTo("#rk, #rk2", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.3, stagger: 0.6 }}, {T_REV + 1.4:.3f});
tl.fromTo("#foot", {{ opacity: 0, y: 20 }}, {{ opacity: 1, y: 0, duration: 0.3 }}, {T_END:.3f});
window.__timelines["gp"] = tl;
</script>
</template>'''
os.makedirs(f"{OUT}/compositions", exist_ok=True)
open(f"{OUT}/compositions/gp.html", "w").write(scene)
open(f"{OUT}/index.html", "w").write(f'''<!doctype html>
<html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=1080, height=1920" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>* {{ margin:0; padding:0; box-sizing:border-box; }} html,body {{ width:1080px; height:1920px; overflow:hidden; background:#08080a; }} #main {{ position:relative; width:100%; height:100%; }}</style></head>
<body><div id="main" data-composition-id="main" data-start="0" data-duration="{TOTAL:.3f}" data-width="1080" data-height="1920">
  <div id="gp" data-composition-id="gp" data-composition-src="compositions/gp.html" data-start="0" data-duration="{TOTAL:.3f}" data-track-index="1" data-track-kind="graphics" data-width="1080" data-height="1920"></div>
  <audio id="mix" src="assets/mix.wav" data-start="0" data-duration="{TOTAL:.3f}" data-track-index="2" data-volume="1"></audio>
</div><script>window.__timelines = window.__timelines || {{}}; window.__timelines["main"] = gsap.timeline({{ paused: true }});</script></body></html>''')
json.dump({"total": TOTAL, "clues": T_C, "cl": CL, "rev": T_REV, "end": T_END}, open(f"{OUT}/cues.json", "w"))
print("total", TOTAL)
