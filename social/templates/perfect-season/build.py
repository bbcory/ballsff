"""Perfect Season: eight random real team-seasons, one player from each, then all 17 games.

The run comes from the in-app game (src/lib/games/perfect.ts botRun + finishRun) with the app's own season sim. No reels or
spin visuals (Games rule: no slot-machine look). No projected record: it gave the ending away (Cory, Dec 16 2026). Each pick
stays up long enough to read (same day: the first version "goes way too fast")."""
import os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import load, need
from bold import E, X, W, YELLOW, GREEN, RED, INK, FREE, full, trim, last, first, gothic, sans, typed, paint, turf, screen, write

OUT, S = load(__file__)
PICKS, GAMES = S["picks"], S["games"]
NP, NG, PERFECT = len(PICKS), len(GAMES), S.get("perfect", False)
need(4 <= NP <= 9 and NG >= 10, "perfect season needs its picks and games")
PICK = 1.75
pt = [k * PICK for k in range(NP)]
T_S = NP * PICK
gt, t, wins = [], T_S + 0.5, 0
for k, g in enumerate(GAMES):
    if k == NG - 1 and wins == NG - 1:
        t += 1.6   # one game from perfect: hold it
    gt.append(t)
    t += (0.34 if k < 10 else 0.42) + (0.0 if g["win"] else 1.0)
    wins += 1 if g["win"] else 0
T_END = t + 0.25
TOTAL = T_END + 3.4
losses = [k for k, g in enumerate(GAMES) if not g["win"]]


def nick(team):
    w = team.split()
    return " ".join(w[-2:]) if len(w) > 1 and w[-1].lower() == "team" else w[-1]


def tag(p):
    return f"{first(p['name'])}, {p['season']} {nick(p['team'])}"


def words(line):
    """4,110 YDS · 31 TD  ->  4,110 yds, 31 td"""
    return ", ".join(x.strip().lower() for x in line.split("\u00b7")[:3])


def pick(k, p):
    big = last(p["name"]).upper()
    return screen(f"s{k}", pt[k], PICK, paint(full(p["abbr"]), trim(p["abbr"])) +
                  f'<div class="fn" style="top:330px; font-size:{sans(tag(p), W, 66)}px">{E(tag(p))}</div>'
                  f'<div class="ln" id="ln{k}" style="top:415px; font-size:{gothic(big, 860, 430)}px">{E(big)}</div>' + typed(f"st{k}", words(p["line"]), 812, 50))


CW, CH = 410, 112
SLOT = {"RUSHER": "EDGE"}
chips = "".join(f'<div class="cp" style="left:{X + (k % 2) * (CW + 20)}px; top:{930 + (k // 2) * (CH + 14)}px; width:{CW}px; height:{CH}px" {FREE}></div>'
                f'<div class="cp on" id="c{k}" style="left:{X + (k % 2) * (CW + 20)}px; top:{930 + (k // 2) * (CH + 14)}px; width:{CW}px; height:{CH}px" {FREE}><b>{E(SLOT.get(p["slot"], p["slot"]))}</b><span style="font-size:{sans(last(p["name"]), CW - 150, 44)}px">{E(last(p["name"]))}</span></div>' for k, p in enumerate(PICKS))
GW = (W - 8 * 10) // 9
dots = "".join(f'<div class="gm" id="g{k}" style="left:{X + (k % 9) * (GW + 10)}px; top:{1090 + (k // 9) * 150}px; width:{GW}px; background:{GREEN if g["win"] else RED}"><i>{"W" if g["win"] else "L"}</i><u>{g["us"]}-{g["them"]}</u></div>'
               f'<div class="gm no" style="left:{X + (k % 9) * (GW + 10)}px; top:{1090 + (k // 9) * 150}px; width:{GW}px"></div>' for k, g in enumerate(GAMES))
told = [x.strip().rstrip(".").lower() for x in re.split(r"(?<=\.)\s+", S.get("endLine", "")) if x.strip()][:2]
rec = S["record"]
slips = "".join(typed(f"L{k}", [f"lost {GAMES[k]['them']}-{GAMES[k]['us']} to the {GAMES[k]['opp']}"], 830, 62, "y", clip=(gt[k] + 0.12, 1.15)) for k in losses)
body = ("".join(pick(k, p) for k, p in enumerate(PICKS)) +
        screen("ss", T_S, TOTAL - T_S, turf() + f'<div class="paint" id="red" style="background:#b3202a; opacity:0"></div><div class="rc" id="rc">0-0</div>' + dots) +
        f'<div class="clip" id="cps" data-start="0" data-duration="{T_S:.3f}" {FREE}>{chips}</div>' +
        typed("rule", ["8 random real seasons. can they go 17-0?".replace("8", str(NP), 1)], 190, 50, clip=(0, T_END)) + slips +
        typed("fin", ["17-0. every single game."] if PERFECT else ["not 17-0."], 190, 64, "y", clip=(T_END, TOTAL - T_END)) +
        (typed("end", told[-1:], 850, 54, clip=(T_END + 0.5, TOTAL - T_END - 0.5)) if told else ""))
css = f"""
.cp {{ position:absolute; border-radius:20px; background:rgba(0,0,0,.3); box-sizing:border-box; }}
.cp.on {{ background:#fff; color:{INK}; display:flex; align-items:center; gap:14px; padding:0 20px; opacity:0; }}
.cp b {{ font-family:"League Gothic", sans-serif; font-weight:400; font-size:44px; color:#6a7078; min-width:78px; }}
.cp span {{ font-weight:800; white-space:nowrap; }}
.rc {{ position:absolute; left:{X}px; top:290px; font-family:"League Gothic", sans-serif; font-size:560px; line-height:.94; color:#fff; white-space:nowrap; font-variant-numeric:tabular-nums; text-shadow:0 12px 0 rgba(0,0,0,.18); }}
.gm {{ position:absolute; height:136px; border-radius:16px; color:#fff; text-align:center; opacity:0; box-shadow:0 0 0 4px rgba(255,255,255,.9) inset; }}
.gm.no {{ opacity:1; background:rgba(0,0,0,.24); box-shadow:none; z-index:-1; }}
.gm i {{ display:block; font-style:normal; font-family:"League Gothic", sans-serif; font-size:74px; line-height:1; margin-top:12px; }}
.gm u {{ text-decoration:none; font-weight:800; font-size:24px; }}
"""
js, ev = "", []
for k in range(NP):
    if k:
        js += f'tl.fromTo("#ln{k}", {{ x: 160 }}, {{ x: 0, duration: 0.26, ease: "power3.out" }}, {pt[k]:.3f});\n'
        ev.append([pt[k], "whoosh", 0.7])
    at = pt[k] + 0.95
    js += f'tl.set("#c{k}", {{ opacity: 1 }}, {at:.3f});\ntl.fromTo("#c{k}", {{ y: -260, scale: 1.15 }}, {{ y: 0, scale: 1, duration: 0.26, ease: "power3.in", immediateRender: false }}, {at:.3f});\n'
    ev.append([at + 0.24, "stamp", 0.7])
w = l = 0
for k, g in enumerate(GAMES):
    w, l = w + (1 if g["win"] else 0), l + (0 if g["win"] else 1)
    js += f'tl.set("#rc", {{ textContent: "{w}-{l}" }}, {gt[k] + 0.06:.3f});\ntl.set("#g{k}", {{ opacity: 1 }}, {gt[k]:.3f});\ntl.fromTo("#g{k}", {{ scale: 1.6 }}, {{ scale: 1, duration: 0.14, ease: "power3.in", immediateRender: false }}, {gt[k]:.3f});\n'
    if g["win"]:
        ev.append([gt[k] + 0.1, "tick", 1.0])
    else:
        js += f'tl.set("#red", {{ opacity: 1 }}, {gt[k] + 0.08:.3f});\ntl.to("#red", {{ opacity: 0, duration: 0.3 }}, {gt[k] + 1.1:.3f});\ntl.fromTo("#rc", {{ x: 0 }}, {{ x: 22, duration: 0.05, yoyo: true, repeat: 7, immediateRender: false }}, {gt[k] + 0.08:.3f});\n'
        ev += [[gt[k] + 0.1, "buzz"], [gt[k] + 0.1, "impact"]]
js += f'tl.fromTo("#rc", {{ scale: 1, transformOrigin: "0% 50%" }}, {{ scale: 1.1, duration: 0.16, yoyo: true, repeat: 1, immediateRender: false }}, {T_END:.3f});\n'
if rec != f"{w}-{l}":
    js += f'tl.set("#rc", {{ textContent: "{rec}" }}, {T_END:.3f});\n'
ev += [[T_S, "whoosh"], [T_END, "impact"]] + ([[T_END, "crowd:2.4"], [gt[-1] - 1.5, "riser:1.5", 0.7]] if PERFECT or wins >= NG - 1 and gt[-1] - gt[-2] > 1.5 else [])
write(OUT, "ps", css, body, js, TOTAL, ev, [(T_S, T_S + 0.5)])
