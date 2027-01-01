"""Power Rankings in 12 seconds (plus the riser and the faller): a fast fantasy top 10, counted down 10 to 1,
with arrows for how far each team moved since last week."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, L, W, GOLD, RED, GREEN, load, write, header, badge, fmt, need
from teams import COL

OUT, S = load(__file__)
rows = S["rows"]
need(len(rows) == 10, "power-12 needs exactly 10 rows")
need([r["rank"] for r in rows] == list(range(1, 11)), "rows must be ranks 1-10 in order")
Y0, RH = 520, 62

T_HOOK = 1.6
STEP = 0.95
t_of = {r["rank"]: T_HOOK + (10 - r["rank"]) * STEP for r in rows}
T_ONE = t_of[1]
T_RISE = T_ONE + 2.2
T_FALL = T_RISE + 2.8
T_CTA = T_FALL + 2.8
TOTAL = T_CTA + 3.8


def arrow(m):
    if m is None:
        return '<span class="mv new">NEW</span>'
    if m > 0:
        return f'<span class="mv up">&#9650;{m}</span>'
    if m < 0:
        return f'<span class="mv dn">&#9660;{-m}</span>'
    return '<span class="mv eq">=</span>'


def row(r):
    i = r["rank"] - 1
    c = COL[r["team"]]
    return (f'<div class="row {"one" if r["rank"] == 1 else ""}" id="r{i}" style="top:{Y0 + i * RH}px; border-left-color:{c}">'
            f'<div class="rk lg">{r["rank"]}</div><img src="{badge(r["team"], r["label"])}" alt="">'
            f'<div class="tn">{E(r["label"])}</div>{arrow(r.get("move"))}<div class="tv lg">{fmt(r["value"])}</div></div>')


def call(id_, r, title, col, t0, t1):
    if not r:
        return ""
    return (f'<div class="call clip" id="{id_}" data-start="{t0:.3f}" data-duration="{t1 - t0:.3f}" data-layout-allow-occlusion style="border-color:{col}">'
            f'<div class="ch" style="color:{col}">{E(title)}</div><div class="cn lg">{E(r["label"])} {arrow(r.get("move"))}</div><div class="cl">{E(r.get("note", ""))}</div></div>')


rise = next((r for r in rows if r["rank"] == S.get("riser")), None)
fall = S.get("faller")   # the faller can be outside the top 10 now
body = f"""
  {header(S.get("eyebrow", ""), f'{E(S["title_top"])}<br><b>{E(S["title_gold"])}</b>')}
  <div id="vl">{E(S.get("value_label", ""))}</div>
  <div id="rows">{"".join(row(r) for r in rows)}</div>
  {call("rise", rise, S.get("riser_title", "BIGGEST RISER"), GREEN, T_RISE, T_FALL + 0.15)}
  {call("fall", fall, S.get("faller_title", "BIGGEST FALL"), RED, T_FALL, T_CTA + 0.1)}
  <div id="cta" class="clip" data-start="{T_CTA:.3f}" data-duration="{TOTAL - T_CTA:.3f}" data-layout-allow-occlusion><div id="c1">{E(S["cta"])}</div></div>
"""
css = f"""
#title {{ font-size:72px; line-height:.95; }}
#rows {{ position:absolute; inset:0; }}
#vl {{ position:absolute; left:{L}px; top:{Y0 - 36}px; width:{W}px; text-align:right; font-size:28px; font-weight:900; letter-spacing:.02em; color:rgba(255,255,255,.55); }}
.row {{ position:absolute; left:{L}px; width:{W}px; height:{RH - 8}px; display:flex; align-items:center; gap:14px; border-radius:12px; background:#131317; border-left:8px solid; padding:0 16px 0 10px; opacity:0; }}
.row.one {{ background:linear-gradient(90deg, rgba(212,175,55,.35), #131317 70%); box-shadow:0 0 0 3px {GOLD}; }}
.rk {{ width:52px; text-align:center; font-size:46px; color:{GOLD}; }}
.row img {{ width:46px; height:46px; object-fit:contain; }}
.tn {{ flex:1; font-size:32px; font-weight:900; white-space:nowrap; overflow:hidden; }}
.mv {{ font-size:28px; font-weight:900; width:84px; text-align:right; }}
.mv.up {{ color:{GREEN}; }} .mv.dn {{ color:#ff6b6b; }} .mv.eq {{ color:rgba(255,255,255,.4); }} .mv.new {{ color:{GOLD}; }}
.tv {{ width:100px; text-align:right; font-size:44px; }}
.call {{ position:absolute; left:{L}px; top:{Y0 + 2 * RH}px; width:{W}px; height:260px; border-radius:22px; background:#0a0a0d; border:3px solid; padding:24px 28px; opacity:0; }}
.ch {{ font-size:28px; font-weight:900; letter-spacing:.12em; }}
.cn {{ font-size:84px; line-height:1.05; }}
.cn .mv {{ font-family:Inter, sans-serif; font-size:40px; width:auto; margin-left:10px; }}
.cl {{ font-size:30px; font-weight:800; color:rgba(255,255,255,.8); margin-top:6px; }}
#cta {{ position:absolute; left:{L}px; top:1160px; width:{W}px; min-height:72px; padding:10px 24px; line-height:1.2; box-sizing:border-box; border-radius:16px; border:2px solid {GOLD}; background:#16140c; display:flex; align-items:center; justify-content:center; text-align:center; }}
#c1 {{ font-size:32px; font-weight:900; }}
"""
order = [t_of[r["rank"]] for r in rows]
script = f"""
const T = {order};
tl.fromTo("#title", {{ scale: 1.1, transformOrigin: "0% 50%" }}, {{ scale: 1, duration: 0.4, ease: "back.out(2)" }}, 0);
tl.fromTo("#vl", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.3 }}, 0.6);
T.forEach((t, i) => tl.fromTo("#r" + i, {{ opacity: 0, x: 120 }}, {{ opacity: 1, x: 0, duration: 0.28, ease: "back.out(2)" }}, t));
tl.fromTo("#r0", {{ scale: 1.12 }}, {{ scale: 1, duration: 0.35, ease: "power4.in", immediateRender: false }}, {T_ONE:.3f});
tl.fromTo("#flash", {{ opacity: 0 }}, {{ opacity: 0.3, duration: 0.05 }}, {T_ONE + 0.3:.3f});
tl.to("#flash", {{ opacity: 0, duration: 0.4 }}, {T_ONE + 0.35:.3f});
// The next thing is on screen before the last one leaves: the rows go only once a card is there to replace them, and a card
// is a clean cut, solid at once (its scale does the landing). Fading both on a slow start left the screen empty for two frames.
tl.to("#rows", {{ autoAlpha: 0, duration: 0.15 }}, {(T_RISE if rise else T_FALL if fall else T_CTA) + 0.1:.3f});
["#rise", "#fall"].forEach((c, i) => {{
  const t = [{T_RISE:.3f}, {T_FALL:.3f}][i];
  tl.set(c, {{ opacity: 1 }}, t);
  tl.fromTo(c, {{ scale: 1.15 }}, {{ scale: 1, duration: 0.3, ease: "power4.in" }}, t);
}});
tl.to("#rows", {{ autoAlpha: 1, duration: 0.2 }}, {T_CTA - 0.1:.3f});
tl.fromTo("#cta", {{ opacity: 0, y: 20 }}, {{ opacity: 1, y: 0, duration: 0.3 }}, {T_CTA:.3f});
"""
ev = [[t, "pop"] for t in order[1:]] + [[T_ONE - 0.9, "riser:0.9"], [T_ONE, "impact"], [T_RISE, "ding"], [T_FALL, "buzz"], [T_CTA, "swish"]]
write(OUT, "pw", css, body, script, TOTAL, {"events": ev, "quiet": [[T_ONE - 0.9, T_ONE]]})
