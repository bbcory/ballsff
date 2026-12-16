"""Stat by Stat: two players, one stat line at a time, a running score. In blind mode both stay hidden as
Player A and Player B until the end, so viewers commit to a pick before the reveal."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, L, W, GOLD, RED, GREEN, load, write, header, art, fmt, need
from teams import COL

OUT, S = load(__file__)
A, B, rows = S["a"], S["b"], S["rows"]
need(4 <= len(rows) <= 7, "stat-by-stat needs 4 to 7 rows")
blind = bool(S.get("blind"))
CA, CB = COL[A["team"]], COL[B["team"]]
if CA.lower() == CB.lower():
    CB = "#e8e8e8"
TA, TB = CA, CB
if blind:               # team colors would give the players away
    CA, CB = "#4ea1ff", "#f5a524"

T_HOOK = 2.4
RH = min(48, 288 // len(rows))
STEP = 1.7
row_t = [T_HOOK + 0.4 + i * STEP for i in range(len(rows))]
T_SCORE = row_t[-1] + STEP
T_REV = T_SCORE + 2.0
T_CTA = T_REV + (3.4 if blind else 2.0)
TOTAL = T_CTA + 4.0

wins = []
for r in rows:
    a, b = r["a"], r["b"]
    if a == b:
        wins.append(0)
    else:
        hi = r.get("better", "high") == "high"
        wins.append(1 if (a > b) == hi else 2)
sa, sb = wins.count(1), wins.count(2)


def card(tag, p, col, label):
    face = f'<img class="real" src="{art(p)}" alt="">'
    hid = f'<div class="hid lg">?</div>' if blind else ""
    nm = f'<div class="cn lg" id="n{tag}">{E(label if blind else p["name"])}</div>'
    real = f'<div class="cn lg real2" id="r{tag}">{E(p["name"])}</div>' if blind else ""
    # Blind: the meta line stays empty until the reveal (the eyebrow already says position and season).
    meta = f'<div class="cm" id="m{tag}">{E(p["meta"]) if not blind else ""}</div>'
    meta2 = f'<div class="cm real2" id="mm{tag}">{E(p["meta"])}</div>' if blind else ""
    return f'<div class="card" id="c{tag}" style="border-color:{col}"><div class="face">{face}{hid}</div>{nm}{real}{meta}{meta2}</div>'


ledger = "".join(
    f'<div class="lr" id="r{i}"><div class="lv {"w" if wins[i] == 1 else ""}" style="--c:{CA}">{fmt(r["a"])}{E(r.get("unit", ""))}</div>'
    f'<div class="ll">{E(r["label"])}</div><div class="lv {"w" if wins[i] == 2 else ""}" style="--c:{CB}">{fmt(r["b"])}{E(r.get("unit", ""))}</div></div>'
    for i, r in enumerate(rows))
body = f"""
  {header(S.get("eyebrow", ""), f'{E(S["title_top"])}<br><b>{E(S["title_gold"])}</b>')}
  <div id="cards">{card("a", A, CA, S.get("label_a", "PLAYER A"))}<div id="vs" class="lg">VS</div>{card("b", B, CB, S.get("label_b", "PLAYER B"))}</div>
  <div id="score"><span id="sa" class="lg" style="color:{CA}">0</span><span id="sl">STAT WINS</span><span id="sb" class="lg" style="color:{CB}">0</span></div>
  <div id="ledger">{ledger}</div>
  <div id="verdict" class="clip" data-start="{T_SCORE:.3f}" data-duration="{TOTAL - T_SCORE:.3f}" data-layout-allow-occlusion><div>{E(S["verdict"])}</div></div>
  <div id="cta" class="clip" data-start="{T_CTA:.3f}" data-duration="{TOTAL - T_CTA:.3f}"><div id="c1">{E(S["cta"])}</div><div id="c2">{E(S.get("footnote", ""))}</div></div>
"""
css = f"""
#title {{ font-size:76px; }}
#cards {{ position:absolute; left:{L}px; top:500px; width:{W}px; height:276px; display:flex; align-items:center; justify-content:space-between; }}
.card {{ width:296px; height:276px; border-radius:22px; background:#131317; border:3px solid; text-align:center; padding-top:14px; position:relative; }}
.face {{ position:relative; width:120px; height:120px; margin:0 auto; }}
.face img {{ width:120px; height:120px; object-fit:contain; }}
.hid {{ position:absolute; inset:0; border-radius:50%; background:#1d1d22; border:4px solid {GOLD}; display:flex; align-items:center; justify-content:center; font-size:96px; color:{GOLD}; }}
.cn {{ font-size:44px; line-height:1.15; margin-top:6px; padding:0 8px; white-space:nowrap; overflow:hidden; }}
.cm {{ font-size:28px; line-height:1.15; font-weight:800; color:rgba(255,255,255,.65); margin-top:4px; }}
.real2 {{ position:absolute; left:0; right:0; opacity:0; }}
#ra, #rb {{ top:140px; }}
#mma, #mmb {{ top:194px; padding:0 8px; }}
#vs {{ font-size:56px; color:rgba(255,255,255,.5); }}
#score {{ position:absolute; left:{L}px; top:788px; width:{W}px; display:flex; justify-content:space-between; align-items:center; }}
#score .lg {{ font-size:72px; line-height:1; width:120px; text-align:center; }}
#sl {{ font-size:28px; font-weight:900; letter-spacing:.14em; color:rgba(255,255,255,.55); }}
#ledger {{ position:absolute; left:{L}px; top:868px; width:{W}px; }}
.lr {{ display:flex; align-items:center; height:{RH - 2}px; margin-bottom:2px; border-bottom:1px solid rgba(255,255,255,.08); opacity:0; }}
.lv {{ width:160px; text-align:center; font-family:"League Gothic", sans-serif; font-size:{RH - 10}px; line-height:{RH - 6}px; color:rgba(255,255,255,.55); border-radius:10px; }}
.lv.w {{ color:#fff; background:color-mix(in srgb, var(--c) 45%, transparent); }}
.ll {{ flex:1; text-align:center; font-size:28px; font-weight:900; white-space:nowrap; }}
#verdict {{ position:absolute; left:{L}px; top:788px; width:{W}px; height:80px; display:flex; justify-content:center; align-items:center; }}
#verdict div {{ padding:6px 22px; border:5px solid {GOLD}; border-radius:12px; color:{GOLD}; font-family:"League Gothic", sans-serif; font-size:54px; background:rgba(8,8,10,.94); transform:rotate(-3deg); white-space:nowrap; }}
#cta {{ position:absolute; left:{L}px; top:1160px; width:{W}px; height:78px; border-radius:16px; border:2px solid {GOLD}; background:#16140c; display:flex; flex-direction:column; justify-content:center; text-align:center; }}
#c1 {{ font-size:32px; font-weight:900; line-height:1.1; }}
#c2 {{ font-size:28px; font-weight:800; color:rgba(255,255,255,.6); line-height:1.1; }}
"""
script = f"""
const RT = {row_t}, WIN = {wins};
tl.fromTo("#title", {{ scale: 1.1, transformOrigin: "0% 50%" }}, {{ scale: 1, duration: 0.4, ease: "back.out(2)" }}, 0);
tl.fromTo("#ca", {{ x: -80, opacity: 0 }}, {{ x: 0, opacity: 1, duration: 0.35, ease: "back.out(2)" }}, 0.5);
tl.fromTo("#cb", {{ x: 80, opacity: 0 }}, {{ x: 0, opacity: 1, duration: 0.35, ease: "back.out(2)" }}, 0.7);
tl.fromTo("#vs", {{ scale: 2, opacity: 0 }}, {{ scale: 1, opacity: 1, duration: 0.25, ease: "power4.in" }}, 1.1);
let a = 0, b = 0;
RT.forEach((t, i) => {{
  tl.fromTo("#r" + i, {{ opacity: 0, y: 16 }}, {{ opacity: 1, y: 0, duration: 0.25 }}, t);
  if (WIN[i] === 1) a++; if (WIN[i] === 2) b++;
  const na = a, nb = b, w = WIN[i];
  tl.fromTo({{ v: 0 }}, {{ v: 0 }}, {{ v: 1, duration: 0.01, immediateRender: false, onUpdate: () => {{ document.getElementById("sa").textContent = na; document.getElementById("sb").textContent = nb; }} }}, t + 0.5);
  if (w) tl.fromTo(w === 1 ? "#sa" : "#sb", {{ scale: 1 }}, {{ scale: 1.35, duration: 0.15, yoyo: true, repeat: 1 }}, t + 0.5);
  if (w) tl.fromTo(w === 1 ? "#ca" : "#cb", {{ scale: 1 }}, {{ scale: 1.04, duration: 0.15, yoyo: true, repeat: 1 }}, t + 0.5);
}});
tl.to("#score", {{ opacity: 0, duration: 0.2 }}, {T_SCORE - 0.2:.3f});
tl.fromTo("#verdict div", {{ scale: 2.4, opacity: 0 }}, {{ scale: 1, opacity: 1, duration: 0.22, ease: "power4.in" }}, {T_SCORE:.3f});
{"" if not blind else f'''
tl.to(".hid", {{ opacity: 0, scale: 0.4, duration: 0.3 }}, {T_REV:.3f});
tl.to("#na, #nb, #ma, #mb", {{ opacity: 0, duration: 0.2 }}, {T_REV:.3f});
tl.to(".real2", {{ opacity: 1, duration: 0.3 }}, {T_REV + 0.15:.3f});
tl.to("#ca", {{ borderColor: "{TA}", duration: 0.3 }}, {T_REV:.3f});
tl.to("#cb", {{ borderColor: "{TB}", duration: 0.3 }}, {T_REV:.3f});
tl.fromTo("#flash", {{ opacity: 0 }}, {{ opacity: 0.35, duration: 0.05 }}, {T_REV:.3f});
tl.to("#flash", {{ opacity: 0, duration: 0.4 }}, {T_REV + 0.05:.3f});'''}
tl.fromTo("#cta", {{ opacity: 0, y: 20 }}, {{ opacity: 1, y: 0, duration: 0.3 }}, {T_CTA:.3f});
"""
ev = [[0.5, "whoosh"], [1.1, "impact"]] + [[t, "tick"] for t in row_t] + [[t + 0.5, "pop" if w else "tick"] for t, w in zip(row_t, wins)] + \
     [[T_SCORE, "stamp"]] + ([[T_REV - 1.6, "roll:1.6"], [T_REV, "ding"], [T_REV, "impact"]] if blind else []) + [[T_CTA, "swish"]]
write(OUT, "sb", css, body, script, TOTAL, {"events": ev, "quiet": [[T_REV - 1.6, T_REV]] if blind else []})
