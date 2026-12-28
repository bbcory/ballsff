"""App Spotlight: one feature of the app being used for real. The render job records the live app first
(scripts/post-render/capture.mjs) and hands this the screens in order: what to say over each, where the finger
taps, and which ones stop so the viewer can play along. Opens on the first screen with the challenge on top,
ends on where to get the app. Every word comes from the episode; the app's own screens carry the rest."""
import os, re, shutil, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "lib"))
from frame import E, L, W, GOLD, load, write, need
from info import px_for

OUT, S = load(__file__)
SH = S["shots"]
need(len(SH) >= 3, "app-spotlight needs 3 screens or more")
src_dir = S.get("dir") or os.path.join(HERE, "sample")
os.makedirs(f"{OUT}/assets/shots", exist_ok=True)
for s in SH:
    need(re.fullmatch(r"shot-\d+\.png", s["src"]), "a screen has an odd file name")
    shutil.copy(os.path.join(src_dir, s["src"]), f"{OUT}/assets/shots/{s['src']}")

C1, C2 = S.get("colors", ["#5b21b6", "#0b1b4d"])
# Five backdrops and three endings, so two days running never look alike.
BACKDROP = [
    "repeating-linear-gradient(115deg, rgba(255,255,255,.07) 0 90px, transparent 90px 180px)",
    "radial-gradient(circle, rgba(255,255,255,.13) 0 13px, transparent 14px) 0 0/76px 76px",
    "repeating-conic-gradient(from 0deg at 50% 45%, rgba(255,255,255,.07) 0 7.5deg, transparent 7.5deg 15deg)",
    "repeating-linear-gradient(0deg, rgba(255,255,255,.08) 0 3px, transparent 3px 94px), repeating-linear-gradient(90deg, rgba(255,255,255,.08) 0 3px, transparent 3px 94px)",
    "repeating-radial-gradient(circle at 50% 42%, rgba(255,255,255,.075) 0 46px, transparent 46px 118px)",
][int(S.get("backdrop", 0)) % 5]
ENDING = int(S.get("ending", 0)) % 3
PANEL_Y, PANEL_H = 480, 760       # the recorded screen sits here, whole, inside the safe area
SCALE = min(W / SH[0]["w"], min(PANEL_H / s["h"] for s in SH))


def hold(i, s):
    if s.get("end"):
        return 3.0
    if s.get("run"):
        return 0.3    # one of a string of pictures that play as motion
    if s.get("think"):
        return 2.9 if i == 0 else 2.3   # long enough to call it before the tap
    if s.get("reveal"):
        return 1.35
    return 0.75 if s.get("picked") else 1.9


starts, t = [], 0.0
for i, s in enumerate(SH):
    starts.append(t)
    t += hold(i, s)
T_END = t
TOTAL = T_END + 3.0

# What's said over the screens: a line stays up until the next one.
says, now = [], None
for i, s in enumerate(SH):
    text = S["hook"] if i == 0 else s.get("say")
    if text and text != now:
        says.append([starts[i], text])
        now = text
says = [(a, says[k + 1][0] if k + 1 < len(says) else T_END, x) for k, (a, x) in enumerate(says)]


def size(text):
    """Two lines at most, as big as fits."""
    one = px_for(text, W, 132, 40, 0.42)
    return one if one >= 96 else min(96, int(px_for(text, W * 1.75, 96, 56, 0.42)))


panel = ""
for i, s in enumerate(SH):
    w, h = s["w"] * SCALE, s["h"] * SCALE
    tap = s.get("tap")
    ring = f'<div class="tap" id="p{i}" style="left:{tap["x"] * w - 60:.0f}px; top:{tap["y"] * h - 60:.0f}px"></div>' if tap else ""
    panel += f'<div class="sc" id="s{i}" style="left:{(W - w) / 2:.0f}px; width:{w:.0f}px; height:{h:.0f}px"><img src="assets/shots/{s["src"]}" alt="" style="width:{w:.0f}px; height:{h:.0f}px">{ring}</div>'
lines = "".join(f'<div class="say lg" id="y{i}"><span style="font-size:{size(x)}px">{E(x)}</span></div>' for i, (_, _, x) in enumerate(says))
body = f"""
  <div id="bg" data-layout-allow-overflow></div>
  <div id="play" class="clip" data-start="0" data-duration="{T_END:.3f}" data-layout-allow-occlusion data-layout-allow-overlap>
    <div id="tag"><span>{E(S["name"])}</span><span>BB SPORTS</span></div>
    {lines}
    <div id="pn" data-layout-allow-occlusion data-layout-allow-overlap>{panel}</div>
  </div>
  <div id="end" class="clip en{ENDING}" data-start="{T_END:.3f}" data-duration="{TOTAL - T_END:.3f}">
    <div class="e0">{E(S["ask"])}</div>
    <div class="e1 lg">BB SPORTS</div>
    <div class="e2">{E(S["cta"])}</div>
    <div class="e3">{E(S["cta_sub"])}</div>
  </div>
"""
css = f"""
#glow, #grain {{ display:none; }}
#bg {{ position:absolute; left:-400px; top:-200px; width:1880px; height:2320px; background:{BACKDROP}, linear-gradient(160deg, {C1}, {C2}); }}
#play {{ position:absolute; inset:0; }}
#tag {{ position:absolute; left:{L}px; top:268px; width:{W}px; display:flex; justify-content:space-between; font-size:28px; font-weight:900; letter-spacing:.1em; color:#fff; white-space:nowrap; }}
.say {{ position:absolute; left:{L}px; top:308px; width:{W}px; height:164px; display:flex; align-items:center; opacity:0; }}
.say span {{ display:block; width:100%; text-wrap:balance; line-height:.92; color:#fff; text-shadow:0 6px 24px rgba(0,0,0,.45); }}
#pn {{ position:absolute; left:{L}px; top:{PANEL_Y}px; width:{W}px; height:{PANEL_H}px; }}
.sc {{ position:absolute; top:0; border-radius:34px; overflow:hidden; opacity:0; box-shadow:0 0 0 6px rgba(255,255,255,.92), 0 40px 90px rgba(0,0,0,.55); background:#000; }}
.sc img {{ display:block; }}
.tap {{ position:absolute; width:120px; height:120px; border-radius:50%; background:rgba(255,255,255,.38); border:6px solid #fff; opacity:0; }}
#end {{ position:absolute; left:{L}px; top:420px; width:{W}px; height:620px; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }}
.e0 {{ text-wrap:balance; font-size:52px; font-weight:900; line-height:1.15; }}
.e1 {{ white-space:nowrap; font-size:200px; line-height:1; color:{GOLD}; margin-top:24px; }}
.e2 {{ font-size:46px; font-weight:900; margin-top:14px; padding:18px 34px; border-radius:20px; background:#fff; color:#0a0a0c; }}
.e3 {{ font-size:34px; font-weight:800; margin-top:24px; color:rgba(255,255,255,.88); }}
#end.en1 {{ background:#fff; border-radius:44px; color:#0a0a0c; padding:0 48px; box-sizing:border-box; }}
.en1 .e0 {{ font-size:46px; }}
.en1 .e1 {{ color:{C2}; font-size:176px; }}
.en1 .e2 {{ background:{C1}; color:#fff; }}
#end.en2 {{ align-items:flex-start; text-align:left; }}
.en2 .e0 {{ font-size:72px; }}
.en2 .e1 {{ font-size:150px; }}
.en1 .e3 {{ color:#3a3a42; }}
"""
script = f'tl.fromTo("#bg", {{ x: 0 }}, {{ x: 320, duration: {TOTAL:.3f}, ease: "none" }}, 0);\n'
script += 'tl.fromTo("#pn", { scale: 1.05, transformOrigin: "50% 0%" }, { scale: 1, duration: 0.35, ease: "power3.out" }, 0);\n'
ev = [[0.05, "impact"]]
quiet = []
for i, s in enumerate(SH):
    a = starts[i]
    script += f'tl.set("#s{i}", {{ opacity: 1 }}, {a:.3f});\n'
    if i:
        script += f'tl.set("#s{i - 1}", {{ opacity: 0 }}, {a + 0.02:.3f});\n'
        if s.get("reveal") or s.get("end"):
            script += f'tl.fromTo("#s{i}", {{ scale: 1.06 }}, {{ scale: 1, duration: 0.3, ease: "back.out(2)", immediateRender: false }}, {a:.3f});\n'
            ev.append([a, "impact" if s.get("end") else "stamp"])
        elif s.get("run") and SH[i - 1].get("run"):
            ev.append([a, "tick", 0.5])
        elif not s.get("picked"):
            script += f'tl.fromTo("#s{i}", {{ x: 60 }}, {{ x: 0, duration: 0.22, ease: "power3.out", immediateRender: false }}, {a:.3f});\n'
            ev.append([a, "swish"])
    if s.get("tap"):
        b = a + hold(i, s) - 0.34
        script += f'tl.fromTo("#p{i}", {{ opacity: 0, scale: 1.7 }}, {{ opacity: 1, scale: 0.85, duration: 0.2, ease: "power2.in" }}, {b:.3f});\n'
        ev.append([b + 0.2, "pop"])
        if s.get("think"):
            ev.append([a + 0.5, f"roll:{hold(i, s) - 0.9:.2f}", 0.6])
            quiet.append([a + 0.3, b])
for i, (a, b, _) in enumerate(says):
    script += (f'tl.set("#y{i}", {{ opacity: 1 }}, 0);\n' if i == 0 else f'tl.fromTo("#y{i}", {{ opacity: 0, y: 26 }}, {{ opacity: 1, y: 0, duration: 0.2, ease: "back.out(2)" }}, {a:.3f});\n')
    if b < T_END:
        script += f'tl.set("#y{i}", {{ opacity: 0 }}, {b:.3f});\n'
script += f'tl.fromTo("#end", {{ scale: 1.12 }}, {{ scale: 1, duration: 0.3, ease: "back.out(2)" }}, {T_END:.3f});\n'
ev += [[T_END, "impact"], [T_END + 0.1, "ding"]]
write(OUT, "ap", css, body, script, TOTAL, {"events": sorted(ev, key=lambda e: e[0]), "quiet": quiet})
