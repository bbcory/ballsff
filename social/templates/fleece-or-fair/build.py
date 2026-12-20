"""Fleece or Fair episode builder (spec-driven)."""
import json, sys, os
OUT = sys.argv[1]
SPEC_PATH = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "example.json")
SPEC_IN = json.load(open(SPEC_PATH))
S = SPEC_IN
# Post Agent fields (optional; the sample episode keeps its old look): the math label and whether values get a "+".
LAST = lambda n: n.replace(" Jr.", "").replace(" III", "").replace(" II", "").split()[-1]
MATH_LABEL = S.get("math_label", "Points over a waiver-level starter, next 4 weeks")
PLUS = "+" if S.get("plus", "math_label" not in S) else ""
T_TIMER, TL = 1.4, 5.0
T_MATH = T_TIMER + TL + 0.3
T_STAMP = T_MATH + 3.6
T_WHY = T_STAMP + 2.6
T_CTA = T_WHY + 2.4
TOTAL = T_CTA + 4.0
MX = max(S["get"][4], S["give"][4])
def side(k, lab):
    n, m, img, c, v = S[k]
    return f'<div class="side" id="{k}"><div class="lab">{lab}</div><div class="hd" style="border-color:{c}"><img src="{img}" alt=""></div><div class="nm">{n}</div><div class="mt">{m}</div></div>'
scene = f'''<template>
<style>
#root {{ position:absolute; inset:0; background:#08080a; font-family:Inter, sans-serif; color:#fff; overflow:hidden; }}
#bg1 {{ position:absolute; left:-300px; top:-250px; width:1680px; height:1100px; background:radial-gradient(ellipse at center, rgba(212,175,55,.22), rgba(0,0,0,0) 60%); }}
#bg2 {{ position:absolute; inset:0; background:repeating-linear-gradient(135deg, rgba(255,255,255,.025) 0 2px, transparent 2px 64px); }}
#flash {{ position:absolute; inset:0; background:#e5484d; opacity:0; }}
#hdr {{ position:absolute; left:120px; top:298px; width:660px; }}
#eye {{ display:flex; justify-content:space-between; gap:20px; white-space:nowrap; font-size:26px; font-weight:800; letter-spacing:.14em; color:#d4af37; }}
#title {{ font-family:"League Gothic", sans-serif; font-size:100px; line-height:.92; margin-top:4px; }}
#title b {{ color:#d4af37; font-weight:400; }}
#card {{ position:absolute; left:120px; top:470px; width:660px; height:360px; border-radius:24px; background:#131317; border:3px solid rgba(212,175,55,.7); }}
.side {{ position:absolute; top:22px; width:300px; text-align:center; }}
#get {{ left:10px; }} #give {{ right:10px; }}
.lab {{ font-size:24px; font-weight:900; letter-spacing:.14em; color:#d4af37; }}
.hd {{ width:150px; height:150px; margin:10px auto 0; border-radius:50%; border:6px solid; overflow:hidden; background:#1d1d22; }}
.hd img {{ width:100%; height:100%; object-fit:cover; object-position:center 12%; }}
.nm {{ margin-top:8px; font-family:"League Gothic", sans-serif; font-size:54px; line-height:1; }}
.mt {{ font-size:22px; font-weight:800; color:rgba(255,255,255,.65); margin-top:4px; }}
#swap {{ position:absolute; left:290px; top:112px; width:80px; height:80px; border-radius:50%; background:#d4af37; color:#111; display:flex; align-items:center; justify-content:center; font-size:46px; font-weight:900; }}
#ask {{ position:absolute; left:120px; top:858px; width:660px; text-align:center; }}
#ask1 {{ font-family:"League Gothic", sans-serif; font-size:84px; line-height:1; }}
#ask1 .a {{ color:#7ee787; }} #ask1 .d {{ color:#ff6b6b; }}
#ask2 {{ font-size:28px; font-weight:800; color:rgba(255,255,255,.75); margin-top:8px; }}
#tbar {{ margin:22px auto 0; width:560px; height:16px; border-radius:8px; background:rgba(255,255,255,.12); overflow:hidden; }}
#tfill {{ width:100%; height:100%; background:#d4af37; transform-origin:left center; }}
#tnum {{ font-family:"League Gothic", sans-serif; font-size:70px; color:#d4af37; margin-top:6px; }}
#math {{ position:absolute; left:120px; top:858px; width:660px; }}
#mh {{ font-size:24px; font-weight:900; letter-spacing:.1em; color:#d4af37; }}
#mh2 {{ font-size:22px; font-weight:700; color:rgba(255,255,255,.6); margin-bottom:14px; }}
.mrow {{ display:flex; align-items:center; margin-top:12px; }}
.mn {{ width:170px; font-size:28px; font-weight:900; }}
.mb {{ position:relative; flex:1; height:56px; }}
.mf {{ position:absolute; left:0; top:0; height:56px; border-radius:10px; transform-origin:left center; }}
.mv {{ position:absolute; right:10px; top:0; height:56px; display:flex; align-items:center; font-family:"League Gothic", sans-serif; font-size:48px; }}
#stamp {{ position:absolute; left:120px; top:1062px; width:660px; height:120px; display:flex; align-items:center; justify-content:center; }}
#stamp div {{ padding:6px 34px; border:9px solid #e5484d; border-radius:18px; color:#e5484d; font-family:"League Gothic", sans-serif; font-size:96px; line-height:1; background:rgba(8,8,10,.88); transform:rotate(-4deg); }}
#call {{ position:absolute; left:120px; top:1196px; width:660px; text-align:center; font-size:32px; font-weight:900; color:#ff6b6b; }}
#why {{ position:absolute; left:120px; top:1200px; width:660px; text-align:center; font-size:24px; font-weight:700; color:rgba(255,255,255,.75); }}
#cta {{ position:absolute; left:120px; top:1080px; width:660px; height:124px; border-radius:18px; background:#131317; border:2px solid #d4af37; display:flex; flex-direction:column; justify-content:center; text-align:center; }}
#cta1 {{ font-size:32px; font-weight:900; }} #cta2 {{ font-size:24px; font-weight:700; color:rgba(255,255,255,.7); margin-top:4px; }}
</style>
<div id="root" data-composition-id="ff" data-width="1080" data-height="1920">
  <div id="bg1" data-layout-allow-overflow></div><div id="bg2"></div>
  <div id="hdr"><div id="eye"><span>TRADE COURT · CASE #{S["case"]}</span><span>BB SPORTS</span></div><div id="title">FLEECE OR <b>FAIR?</b></div></div>
  <div id="card">{side("get", "YOU GET")}<div id="swap">&#8644;</div>{side("give", "YOU GIVE")}</div>
  <div id="ask" class="clip" data-start="0" data-duration="{T_MATH:.3f}"><div id="ask1"><span class="a">ACCEPT</span> OR <span class="d">DECLINE?</span></div>
    <div id="ask2">Lock in your answer before the verdict.</div><div id="tbar"><div id="tfill"></div></div><div id="tnum">5</div></div>
  <div id="math" class="clip" data-start="{T_MATH:.3f}" data-duration="{TOTAL - T_MATH:.3f}"><div id="mh">THE MATH</div><div id="mh2">{MATH_LABEL}</div>
    <div class="mrow"><div class="mn">{LAST(S["get"][0])}</div><div class="mb"><div class="mf" id="fa" style="width:{max(60, 470 * S["get"][4] / MX):.0f}px; background:{S["get"][3]}"></div><div class="mv" id="va">{PLUS}0</div></div></div>
    <div class="mrow"><div class="mn">{LAST(S["give"][0])}</div><div class="mb"><div class="mf" id="fg" style="width:{470 * S["give"][4] / MX:.0f}px; background:{S["give"][3]}"></div><div class="mv" id="vg">{PLUS}0</div></div></div></div>
  <div id="stamp" class="clip" data-start="{T_STAMP:.3f}" data-duration="{T_CTA - T_STAMP:.3f}" data-layout-allow-occlusion><div>{S["verdict"]}</div></div>
  <div id="call" class="clip" data-start="{T_STAMP + 0.4:.3f}" data-duration="{T_WHY - T_STAMP - 0.4:.3f}">{S["call"]}</div>
  <div id="why" class="clip" data-start="{T_WHY:.3f}" data-duration="{T_CTA - T_WHY:.3f}">{S["why"]}</div>
  <div id="cta" class="clip" data-start="{T_CTA:.3f}" data-duration="{TOTAL - T_CTA:.3f}"><div id="cta1">Got a trade? Comment it.</div><div id="cta2">We judge one every day.</div></div>
  <div id="flash"></div>
</div>
<script>
const tl = gsap.timeline({{ paused: true }});
tl.fromTo("#title", {{ scale: 1.08, transformOrigin: "0% 50%" }}, {{ scale: 1, duration: 0.35, ease: "back.out(2)" }}, 0);
tl.fromTo("#get", {{ x: -30 }}, {{ x: 0, duration: 0.4, ease: "power3.out" }}, 0);
tl.fromTo("#give", {{ x: 30 }}, {{ x: 0, duration: 0.4, ease: "power3.out" }}, 0);
tl.fromTo("#swap", {{ rotation: 0 }}, {{ rotation: 360, duration: 0.8, ease: "power2.inOut" }}, 0.2);
const tm = {{ v: 0 }};
tl.fromTo(tm, {{ v: 0 }}, {{ v: 1, duration: {TL}, ease: "none", immediateRender: false, onUpdate: () => {{
  document.getElementById("tfill").style.transform = `scaleX(${{1 - tm.v}})`;
  document.getElementById("tnum").textContent = String(Math.max(0, Math.ceil(5 * (1 - tm.v) - 1e-6)));
  document.getElementById("tfill").style.background = tm.v > 0.6 ? "#e5484d" : "#d4af37";
}} }}, {T_TIMER});
tl.fromTo("#swap", {{ scale: 1 }}, {{ scale: 1.2, duration: 0.25, yoyo: true, repeat: 7, ease: "sine.inOut" }}, {T_TIMER});
tl.fromTo("#math", {{ opacity: 0, y: 30 }}, {{ opacity: 1, y: 0, duration: 0.3, ease: "power3.out" }}, {T_MATH:.3f});
tl.fromTo("#fa", {{ scaleX: 0 }}, {{ scaleX: 1, duration: 1.0, ease: "power2.out" }}, {T_MATH + 0.5:.3f});
tl.fromTo("#fg", {{ scaleX: 0 }}, {{ scaleX: 1, duration: 1.6, ease: "power2.out" }}, {T_MATH + 1.6:.3f});
const va = {{ v: 0 }}, vg = {{ v: 0 }};
tl.fromTo(va, {{ v: 0 }}, {{ v: {S["get"][4]}, duration: 1.0, ease: "power2.out", immediateRender: false, onUpdate: () => document.getElementById("va").textContent = "{PLUS}" + va.v.toFixed({1 if PLUS else 0}) }}, {T_MATH + 0.5:.3f});
tl.fromTo(vg, {{ v: 0 }}, {{ v: {S["give"][4]}, duration: 1.6, ease: "power2.out", immediateRender: false, onUpdate: () => document.getElementById("vg").textContent = "{PLUS}" + vg.v.toFixed({1 if PLUS else 0}) }}, {T_MATH + 1.6:.3f});
tl.fromTo("#stamp div", {{ scale: 3, opacity: 0 }}, {{ scale: 1, opacity: 1, duration: 0.22, ease: "power4.in" }}, {T_STAMP:.3f});
tl.fromTo("#card", {{ x: 0 }}, {{ x: 14, duration: 0.05, yoyo: true, repeat: 7, ease: "none", immediateRender: false }}, {T_STAMP + 0.22:.3f});
tl.fromTo("#flash", {{ opacity: 0 }}, {{ opacity: 0.25, duration: 0.05 }}, {T_STAMP + 0.22:.3f});
tl.to("#flash", {{ opacity: 0, duration: 0.4 }}, {T_STAMP + 0.27:.3f});
tl.to("#get", {{ opacity: 0.35, duration: 0.3 }}, {T_STAMP + 0.25:.3f});
tl.to("#give .hd", {{ boxShadow: "0 0 0 6px #7ee787, 0 0 40px rgba(126,231,135,.6)", duration: 0.3 }}, {T_STAMP + 0.25:.3f});
tl.fromTo("#call", {{ opacity: 0, scale: 1.3 }}, {{ opacity: 1, scale: 1, duration: 0.25, ease: "back.out(2)" }}, {T_STAMP + 0.4:.3f});
tl.fromTo("#why", {{ opacity: 0, y: 10 }}, {{ opacity: 1, y: 0, duration: 0.3 }}, {T_WHY:.3f});
tl.fromTo("#cta", {{ opacity: 0, y: 30 }}, {{ opacity: 1, y: 0, duration: 0.35, ease: "back.out(2)" }}, {T_CTA:.3f});
window.__timelines["ff"] = tl;
</script>
</template>'''
os.makedirs(f"{OUT}/compositions", exist_ok=True)
open(f"{OUT}/compositions/ff.html", "w").write(scene)
open(f"{OUT}/index.html", "w").write(f'''<!doctype html>
<html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=1080, height=1920" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>* {{ margin:0; padding:0; box-sizing:border-box; }} html,body {{ width:1080px; height:1920px; overflow:hidden; background:#08080a; }} #main {{ position:relative; width:100%; height:100%; }}</style></head>
<body><div id="main" data-composition-id="main" data-start="0" data-duration="{TOTAL:.3f}" data-width="1080" data-height="1920">
  <div id="ff" data-composition-id="ff" data-composition-src="compositions/ff.html" data-start="0" data-duration="{TOTAL:.3f}" data-track-index="1" data-track-kind="graphics" data-width="1080" data-height="1920"></div>
  <audio id="mix" src="assets/mix.wav" data-start="0" data-duration="{TOTAL:.3f}" data-track-index="2" data-volume="1"></audio>
</div><script>window.__timelines = window.__timelines || {{}}; window.__timelines["main"] = gsap.timeline({{ paused: true }});</script></body></html>''')
json.dump({"total": TOTAL, "timer": T_TIMER, "tl": TL, "math": T_MATH, "stamp": T_STAMP, "why": T_WHY, "cta": T_CTA}, open(f"{OUT}/cues.json", "w"))
print("total", TOTAL)
