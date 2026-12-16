"""Fleece or Fair: one trade, a 5-second vote, the value math, a verdict stamp."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from common import load_spec, write_project, E
from art import face, accent, FACE_CSS
OUT, S = load_spec(__file__)
T_TIMER, TL = 1.4, 5.0
T_MATH = T_TIMER + TL + 0.3
T_STAMP = T_MATH + 3.6
T_WHY = T_STAMP + 2.6
T_CTA = T_WHY + 2.4
TOTAL = T_CTA + 4.0
G, V = S["get"], S["give"]
MX = max(G["value"], V["value"], 0.1)
WIN = "give" if V["value"] > G["value"] else "get"     # the side worth more glows
LOSE = "get" if WIN == "give" else "give"
last = lambda n: n.replace(" III", "").replace(" Jr.", "").split(" ")[-1]
def side(k, lab):
    p = S[k]
    return (f'<div class="side" id="{k}"><div class="lab">{lab}</div><div class="hd" style="border-color:{accent(p["team"])}">{face(p["team"], p.get("number"))}</div>'
            f'<div class="nm">{E(p["name"])}</div><div class="mt">{E(p["pos"])} · {E(p["team"])} · {p["ppg"]:.1f} PPG</div></div>')
CTA = S.get("cta") or ["Got a trade? Comment it.", "We judge one every day."]
scene = f'''<template>
<style>
#root {{ position:absolute; inset:0; background:#08080a; font-family:Inter, sans-serif; color:#fff; overflow:hidden; }}
#bg1 {{ position:absolute; left:-300px; top:-250px; width:1680px; height:1100px; background:radial-gradient(ellipse at center, rgba(212,175,55,.22), rgba(0,0,0,0) 60%); }}
#bg2 {{ position:absolute; inset:0; background:repeating-linear-gradient(135deg, rgba(255,255,255,.025) 0 2px, transparent 2px 64px); }}
#flash {{ position:absolute; inset:0; background:#e5484d; opacity:0; }}
#hdr {{ position:absolute; left:120px; top:298px; width:660px; }}
#eye {{ display:flex; justify-content:space-between; font-size:26px; font-weight:800; letter-spacing:.14em; color:#d4af37; }}
#title {{ font-family:"League Gothic", sans-serif; font-size:100px; line-height:.92; margin-top:4px; }}
#title b {{ color:#d4af37; font-weight:400; }}
#card {{ position:absolute; left:120px; top:470px; width:660px; height:360px; border-radius:24px; background:#131317; border:3px solid rgba(212,175,55,.7); }}
.side {{ position:absolute; top:22px; width:300px; text-align:center; }}
#get {{ left:10px; }} #give {{ right:10px; }}
.lab {{ font-size:24px; font-weight:900; letter-spacing:.14em; color:#d4af37; }}
.hd {{ width:150px; height:150px; margin:10px auto 0; border-radius:50%; border:6px solid; overflow:hidden; background:#1d1d22; }}
{FACE_CSS}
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
  <div id="math" class="clip" data-start="{T_MATH:.3f}" data-duration="{TOTAL - T_MATH:.3f}"><div id="mh">THE MATH</div><div id="mh2">{E(S.get("math_label", "Points over a waiver-level starter, next 4 weeks"))}</div>
    <div class="mrow"><div class="mn">{E(last(G["name"]))}</div><div class="mb"><div class="mf" id="fa" style="width:{max(60, 370 * G["value"] / MX):.0f}px; background:{accent(G["team"])}"></div><div class="mv" id="va">+0.0</div></div></div>
    <div class="mrow"><div class="mn">{E(last(V["name"]))}</div><div class="mb"><div class="mf" id="fg" style="width:{max(60, 370 * V["value"] / MX):.0f}px; background:{accent(V["team"])}"></div><div class="mv" id="vg">+0.0</div></div></div></div>
  <div id="stamp" class="clip" data-start="{T_STAMP:.3f}" data-duration="{T_CTA - T_STAMP:.3f}" data-layout-allow-occlusion><div>{E(S["verdict"])}</div></div>
  <div id="call" class="clip" data-start="{T_STAMP + 0.4:.3f}" data-duration="{T_WHY - T_STAMP - 0.4:.3f}">{E(S["call"])}</div>
  <div id="why" class="clip" data-start="{T_WHY:.3f}" data-duration="{T_CTA - T_WHY:.3f}">{E(S["why"])}</div>
  <div id="cta" class="clip" data-start="{T_CTA:.3f}" data-duration="{TOTAL - T_CTA:.3f}"><div id="cta1">{E(CTA[0])}</div><div id="cta2">{E(CTA[1] if len(CTA) > 1 else "")}</div></div>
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
tl.fromTo(va, {{ v: 0 }}, {{ v: {G["value"]}, duration: 1.0, ease: "power2.out", immediateRender: false, onUpdate: () => document.getElementById("va").textContent = "+" + va.v.toFixed(1) }}, {T_MATH + 0.5:.3f});
tl.fromTo(vg, {{ v: 0 }}, {{ v: {V["value"]}, duration: 1.6, ease: "power2.out", immediateRender: false, onUpdate: () => document.getElementById("vg").textContent = "+" + vg.v.toFixed(1) }}, {T_MATH + 1.6:.3f});
tl.fromTo("#stamp div", {{ scale: 3, opacity: 0 }}, {{ scale: 1, opacity: 1, duration: 0.22, ease: "power4.in" }}, {T_STAMP:.3f});
tl.fromTo("#card", {{ x: 0 }}, {{ x: 14, duration: 0.05, yoyo: true, repeat: 7, ease: "none", immediateRender: false }}, {T_STAMP + 0.22:.3f});
tl.fromTo("#flash", {{ opacity: 0 }}, {{ opacity: 0.25, duration: 0.05 }}, {T_STAMP + 0.22:.3f});
tl.to("#flash", {{ opacity: 0, duration: 0.4 }}, {T_STAMP + 0.27:.3f});
tl.to("#{LOSE}", {{ opacity: 0.35, duration: 0.3 }}, {T_STAMP + 0.25:.3f});
tl.to("#{WIN} .hd", {{ boxShadow: "0 0 0 6px #7ee787, 0 0 40px rgba(126,231,135,.6)", duration: 0.3 }}, {T_STAMP + 0.25:.3f});
tl.fromTo("#call", {{ opacity: 0, scale: 1.3 }}, {{ opacity: 1, scale: 1, duration: 0.25, ease: "back.out(2)" }}, {T_STAMP + 0.4:.3f});
tl.fromTo("#why", {{ opacity: 0, y: 10 }}, {{ opacity: 1, y: 0, duration: 0.3 }}, {T_WHY:.3f});
tl.fromTo("#cta", {{ opacity: 0, y: 30 }}, {{ opacity: 1, y: 0, duration: 0.35, ease: "back.out(2)" }}, {T_CTA:.3f});
window.__timelines["ff"] = tl;
</script>
</template>'''
write_project(OUT, "ff", scene, TOTAL, {"timer": T_TIMER, "tl": TL, "math": T_MATH, "stamp": T_STAMP, "why": T_WHY, "cta": T_CTA})
