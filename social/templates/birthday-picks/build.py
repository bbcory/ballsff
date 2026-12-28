"""Birthday Picks: "your birthday picks your RB1". Every day (or month, or last phone digit) maps to the
real player at that position who wears that number, then the best and worst draws get called out."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, L, W, GOLD, RED, GREEN, load, write, header, art, last_name, need

OUT, S = load(__file__)
cells = S["cells"]
mode = S.get("mode", "birthday")
need(len(cells) in (31, 12, 10), "cells must be 31 (birthday), 12 (month) or 10 (phone digit)")
COLS = {31: 4, 12: 3, 10: 2}[len(cells)]
ROWS = -(-len(cells) // COLS)
GY0, GY1 = 592, 1236
CW = W // COLS
CH = (GY1 - GY0) // ROWS
big = len(cells) <= 12
tight = len(cells) == 10   # five rows: number, name and stat have to share a shorter box

T_HOOK = 2.0
STEP = 0.2 if len(cells) == 31 else 0.42
rev = [T_HOOK + i * STEP for i in range(len(cells))]
T_DONE = rev[-1] + 0.6
best, worst = S["best"], S["worst"]       # indexes into cells (the builder picks them)
need(0 <= best < len(cells) and 0 <= worst < len(cells), "best/worst must index cells")
T_BEST = T_DONE + 0.8
T_WORST = T_BEST + 3.4
T_CTA = T_WORST + 3.4
TOTAL = T_CTA + 4.6


def name_px(n, box):
    return max(20, min(29 if tight else 34 if big else 26, int(box / max(4, len(n)) * 1.7)))


def cell(i, c):
    x = L + (i % COLS) * CW
    y = GY0 + (i // COLS) * CH
    nm = c["name"] if c.get("none") else last_name(c["name"])
    img = "" if c.get("none") else f'<img class="jz" src="{art(c)}" alt="">'
    stat = f'<div class="cs">{E(c.get("stat", ""))}</div>' if big and c.get("stat") else ""
    # A 31-day grid is a lookup table people pause on; its small type is marked as such for the checker.
    ig = "" if big else " data-layout-ignore"
    return (f'<div class="cell {"none" if c.get("none") else ""}" id="c{i}" style="left:{x + 4}px; top:{y + 4}px; width:{CW - 8}px; height:{CH - 8}px">'
            f'<div class="ck lg"{ig}>{E(str(c["key"]))}</div>{img}'
            f'<div class="cn"{ig} style="font-size:{name_px(nm, CW - 24)}px">{E(nm)}</div>{stat}</div>')


grid = "".join(cell(i, c) for i, c in enumerate(cells))
jz = 34 if tight else 52 if big else 33   # small enough to sit above the name, never under it
callout = lambda id_, c, line, col: (
    f'<div class="call clip" id="{id_}" data-start="{T_BEST if id_ == "best" else T_WORST:.3f}" data-duration="3.4" data-layout-allow-occlusion>'
    f'<img class="cimg" src="{art(c)}" alt=""><div><div class="cl1" style="color:{col}">{E(line[0])}</div>'
    f'<div class="cl2">{E(line[1])}</div><div class="cl3">{E(line[2])}</div></div></div>')

css = f"""
.cell {{ position:absolute; border-radius:14px; background:#131317; border:2px solid rgba(255,255,255,.08); overflow:hidden; opacity:0; }}
.cell.none {{ background:#0f0f12; border-style:dashed; }}
.ck {{ position:absolute; left:10px; top:2px; font-size:{38 if tight else 50 if big else 34}px; line-height:1; color:{GOLD}; }}
.jz {{ position:absolute; right:8px; top:{8 if big and not tight else 3}px; width:{jz}px; height:{jz}px; object-fit:contain; }}
.cn {{ position:absolute; left:10px; right:6px; bottom:{39 if tight else 44 if big else 6}px; line-height:1.2; font-weight:900; white-space:nowrap; overflow:hidden; text-overflow:clip; }}
.none .cn {{ color:rgba(255,255,255,.55); }}
.cs {{ position:absolute; left:12px; bottom:{5 if tight else 10}px; font-size:28px; font-weight:800; color:rgba(255,255,255,.7); }}
#sub {{ position:absolute; left:{L}px; top:508px; width:{W}px; font-size:28px; font-weight:800; color:rgba(255,255,255,.75); }}
#grid {{ position:absolute; inset:0; }}
.call {{ position:absolute; left:{L}px; top:700px; width:{W}px; height:300px; border-radius:24px; background:#121216; border:3px solid {GOLD}; display:flex; align-items:center; gap:26px; padding:0 30px; }}
#worst {{ border-color:{RED}; }}
.cimg {{ width:170px; height:170px; object-fit:contain; flex:none; }}
.cl1 {{ font-size:30px; font-weight:900; letter-spacing:.06em; }}
.cl2 {{ font-family:"League Gothic", sans-serif; font-size:74px; line-height:1; margin-top:4px; }}
.cl3 {{ font-size:30px; font-weight:800; color:rgba(255,255,255,.75); margin-top:6px; }}
#cta {{ position:absolute; left:{L}px; top:506px; width:{W}px; height:76px; border-radius:14px; border:2px solid {GOLD}; background:#16140c; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }}
#cta1 {{ font-size:30px; line-height:1.05; font-weight:900; color:{GOLD}; white-space:nowrap; }}
#cta2 {{ font-size:28px; line-height:1.1; font-weight:800; color:rgba(255,255,255,.8); white-space:nowrap; }}
"""
body = f"""
  {header(S.get("eyebrow", ""), f'{E(S["title_top"])} <b>{E(S["title_gold"])}</b>')}
  <div id="sub">{E(S.get("note", ""))}</div>
  <div id="grid">{grid}</div>
  {callout("best", cells[best], S["best_line"], GREEN)}
  {callout("worst", cells[worst], S["worst_line"], RED)}
  <div id="cta" class="clip" data-start="{T_CTA:.3f}" data-duration="{TOTAL - T_CTA:.3f}"><div id="cta1">{E(S["cta"])}</div><div id="cta2">{E(S.get("cta_sub", ""))}</div></div>
"""
script = f"""
const REV = {rev};
tl.fromTo("#title", {{ scale: 1.1, transformOrigin: "0% 50%" }}, {{ scale: 1, duration: 0.4, ease: "back.out(2)" }}, 0);
tl.fromTo("#sub", {{ opacity: 0, y: 12 }}, {{ opacity: 1, y: 0, duration: 0.3 }}, 0.5);
REV.forEach((t, i) => tl.fromTo("#c" + i, {{ opacity: 0, scale: 0.6 }}, {{ opacity: 1, scale: 1, duration: 0.22, ease: "back.out(2.4)" }}, t));
tl.to("#c{best}", {{ borderColor: "{GREEN}", duration: 0.2 }}, {T_DONE:.3f});
tl.to("#c{worst}", {{ borderColor: "{RED}", duration: 0.2 }}, {T_DONE + 0.3:.3f});
tl.set("#grid", {{ visibility: "hidden" }}, {T_BEST:.3f});
tl.fromTo("#best", {{ scale: 1.12 }}, {{ scale: 1, duration: 0.25, ease: "power3.out" }}, {T_BEST:.3f});
tl.fromTo("#worst", {{ scale: 1.12 }}, {{ scale: 1, duration: 0.25, ease: "power3.out" }}, {T_WORST:.3f});
tl.fromTo("#redflash", {{ opacity: 0 }}, {{ opacity: 0.2, duration: 0.05, immediateRender: false }}, {T_WORST + 0.3:.3f});
tl.to("#redflash", {{ opacity: 0, duration: 0.35 }}, {T_WORST + 0.35:.3f});
tl.set("#grid", {{ visibility: "visible" }}, {T_CTA:.3f});
tl.to("#sub", {{ opacity: 0, duration: 0.2 }}, {T_CTA - 0.2:.3f});
tl.fromTo("#cta", {{ opacity: 0, y: 30 }}, {{ opacity: 1, y: 0, duration: 0.35, ease: "back.out(2)" }}, {T_CTA:.3f});
"""
ev = [[t, "tick", 0.7] for t in rev] + [[T_BEST, "ding"], [T_WORST, "buzz"], [T_WORST + 0.3, "stamp"], [T_CTA, "pop"]]
write(OUT, "bp", css, body, script, TOTAL, {"events": ev})
