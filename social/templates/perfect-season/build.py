"""Perfect Season: eight random real team-seasons, one player from each, then all 17 games.

The run comes from the in-app game (src/lib/games/perfect.ts botRun + finishRun) with the app's own season sim. No reels or
spin visuals (Games rule: no slot-machine look). No projected record: it gave the ending away (Cory, Dec 16 2026). Each pick
stays up long enough to read (same day: the first version "goes way too fast")."""
import os, re, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import load, need
from bold import E, X, W, YELLOW, GREEN, RED, INK, FREE, full, trim, shade, last, first, sans, typed, shirt, fonts, write

OUT, S = load(__file__)
PICKS, GAMES = S["picks"], S["games"]
NP, NG, PERFECT = len(PICKS), len(GAMES), S.get("perfect", False)
need(4 <= NP <= 9 and NG >= 10, "perfect season needs its picks and games")
CHAMP = S.get("champion", "title" in S.get("endLine", "").lower() and "lost" not in S.get("endLine", "").lower())
T_IN = 1.35   # it opens on how it ended, and then shows how


def verdict(p):
    """What you'd say when he is dealt: 1 a star's season, -1 nobody's, 0 nothing to say. From his own stat line."""
    n = [float(x.replace(",", "")) for x in re.findall(r"[\d,]+(?:\.\d+)?", p["line"])] + [0, 0]
    bar = {"QB": (4200, 3000), "RB": (1300, 700), "WR": (95, 55), "TE": (75, 40)}.get(p["pos"])
    return 0 if not bar else 1 if n[0] >= bar[0] else -1 if n[0] < bar[1] else 0


say, left = {}, {1: ["ok {} is cooking", "{}. good."], -1: ["{}?? we're cooked", "{}. oh no"]}
for k, p in enumerate(PICKS):
    v = verdict(p)
    if v and left[v]:
        say[k] = left[v].pop(0).format(re.sub(r"\s+(Jr\.?|Sr\.?|II|III|IV)$", "", p["name"]).split()[-1].lower())
LONG = [0.95 if k in say else 0.62 for k in range(NP)]
pt = [T_IN + sum(LONG[:k]) for k in range(NP)]
T_S = T_IN + sum(LONG)
gt, t, wins = [], T_S + 0.6, 0
for k, g in enumerate(GAMES):
    if k == NG - 1 and wins == NG - 1:
        t += 1.5   # one game from perfect: hold it
    gt.append(t)
    t += (0.36 if wins == k else 0.24) + (0.0 if g["win"] else 1.5 if len([x for x in GAMES[:k] if not x["win"]]) == 0 else 0.7)
    wins += 1 if g["win"] else 0
T_END = t + 0.2
# What the playoffs did is its own beat: a last line about a game nobody saw looked like a mistake (graders, Jan 1 2027).
told = [x.strip().rstrip(".").lower() for x in re.split(r"(?<=\.)\s+", S.get("endLine", "")) if x.strip()]
after = told[-1] if told and not told[-1].startswith(("first loss", "perfect regular")) else ""
T_PO = T_END + 1.5
T_OUT = T_PO + (1.0 if after else 0)
TOTAL = T_OUT + 2.3
END = S.get("last")
losses = [k for k, g in enumerate(GAMES) if not g["win"]]
won_it = after.startswith(("won", "champ")) or "title game" in after and after.startswith("won")


def halves(line):
    """One long line as two, so it can be big."""
    w = line.split()
    cut = min(range(1, len(w)), key=lambda i: abs(len(" ".join(w[:i])) - len(" ".join(w[i:])))) if len(w) > 3 else 0
    return [" ".join(w[:cut]), " ".join(w[cut:])] if cut else [line]


def nick(team):
    w = team.split()
    return " ".join(w[-2:]) if len(w) > 1 and w[-1].lower() == "team" else w[-1]


def words(line):
    """4,110 YDS · 31 TD  ->  4,110 yds, 31 td"""
    return ", ".join(x.strip().lower() for x in line.split("\u00b7")[:3])


rec = S["record"]


def pick(k, p):
    """A football card, on the table."""
    c, e = full(p["abbr"]), trim(p["abbr"])
    return (f'<div class="card clip" id="s{k}" data-start="{pt[k]:.3f}" data-duration="{LONG[k] + (0.3 if k < NP - 1 else 0):.3f}" {FREE}><div class="ph" style="background:radial-gradient(circle at 50% 40%, {shade(c, 1.45)}, {shade(c, .62)})">'
            f'{shirt(p["abbr"], p["name"], "", 560)}<div class="yr" style="background:{INK}">{p["season"]}</div></div>'
            f'<div class="nm" {FREE} style="font-size:{min(132, int(668 / (len(p["name"]) * .43)))}px">{E(p["name"].upper())}</div></div>')


MW = (W - 7 * 10) // 8 if NP <= 8 else (W - 8 * 8) // 9
minis = "".join(f'<div class="mi" id="c{k}" style="left:{X + k * (MW + 10)}px; width:{MW}px" {FREE}><div style="background:{full(p["abbr"])}">{shirt(p["abbr"], p["name"], "", MW - 10)}</div><b style="font-size:{min(28, int((MW - 6) / (len(last(p["name"])) * .46)))}px">{E(last(p["name"]))}</b></div>' for k, p in enumerate(PICKS))
GW = (W - 8 * 8) // 9
tix = "".join(f'<div class="tk" id="g{k}" style="left:{X + (k % 9) * (GW + 8)}px; top:{1120 + (k // 9) * 130}px; width:{GW}px; color:{GREEN if g["win"] else RED}">{"W" if g["win"] else "L"}</div>' for k, g in enumerate(GAMES))
said = "".join(typed(f"r{k}", [f"{'beat' if g['win'] else 'lost to'} {g['opp']}, {max(g['us'], g['them'])}-{min(g['us'], g['them'])}"], 960, 66, "" if g["win"] else "y",
                     clip=(gt[k], (gt[k + 1] if k + 1 < NG else T_END) - gt[k])) for k, g in enumerate(GAMES))
body = ('<div id="wood"></div>' + "".join(pick(k, p) for k, p in enumerate(PICKS)) +
        f'<div class="clip" id="s0b" data-start="0" data-duration="{T_IN + 0.3:.3f}" {FREE}><div class="bd"><div class="fl" style="font-size:330px">{rec.split("-")[0]}</div><div class="ds"></div><div class="fl">{rec.split("-")[1]}</div></div></div><div class="clip" id="ss" data-start="{T_S:.3f}" data-duration="{TOTAL - T_S:.3f}" {FREE}><div id="bd" class="bd"><div class="fl" id="fw">0</div><div class="ds"></div><div class="fl" id="fl">0</div></div>{tix}</div>' + minis + said +
        typed("open", ([f"{S['record']} and", "STILL no ring?"] if not CHAMP else ["17-0. with THIS team?"] if PERFECT else [f"{S['record']} and a ring.", "with THIS team?"]), 130, 96, "y", clip=(0, T_IN)) +
        typed("rule", [f"{NP} random real seasons, one team"], 190, 54, clip=(T_IN, T_S - T_IN)) +
        "".join(typed(f"sy{k}", [line], 1150, 66, "y", clip=(pt[k] + 0.2, LONG[k] - 0.2)) for k, line in say.items()) +
        typed("rule2", ["can it go 17-0?"], 170, 62, clip=(T_S, T_END - T_S)) +
        typed("sim", ["played out in our season simulator"], 262, 38, clip=(T_S, T_END - T_S)) +
        typed("fin", ["17-0. every single game."] if PERFECT else [f"{S['record']}. so close." if len(losses) == 1 else f"{S['record']}. nope."], 170, 72, "y", clip=(T_END, (T_PO if after else TOTAL) - T_END)) +
        (typed("po", ["then the playoffs..."], 170, 72, clip=(T_PO, T_OUT - T_PO)) + typed("end", [f"lost {END['them']}-{END['us']} to the {END['opp']}", after.replace("lost in", "in") + "."] if END else halves(after + "."), 140, 84, "y", clip=(T_OUT, TOTAL - T_OUT)) if after else "") +
        f'<div id="red"></div>')
css = fonts(OUT, ("bebas-neue-latin-400.woff2", "Bebas Neue", 400), ("barlow-latin-600.woff2", "Barlow", 600)) + f"""
#wood {{ position:absolute; inset:0; background-color:#c48a52; background-image:repeating-linear-gradient(90deg, rgba(94,52,20,.5) 0 6px, transparent 6px 216px), repeating-linear-gradient(91deg, rgba(255,226,180,.16) 0 9px, transparent 9px 31px, rgba(94,52,20,.1) 31px 37px, transparent 37px 58px); }}
#wood::after {{ content:""; position:absolute; inset:0; background:radial-gradient(circle at 45% 36%, rgba(255,240,210,.38), rgba(60,28,6,.34) 82%); }}
.card {{ position:absolute; left:130px; top:330px; width:720px; height:800px; background:#fbf6e6; border-radius:26px; padding:26px; box-sizing:border-box; box-shadow:0 26px 46px rgba(50,22,4,.5); }}
.ph {{ position:relative; height:620px; border-radius:14px; overflow:hidden; text-align:center; }}
.ph svg {{ margin-top:16px; }}
.yr {{ position:absolute; left:0; bottom:0; padding:2px 26px; border-radius:0 18px 0 0; color:#fff; font-family:"Bebas Neue"; font-size:190px; line-height:.98; }}
.card .nm {{ margin-top:16px; height:120px; line-height:130px; font-family:"Bebas Neue"; color:{INK}; white-space:nowrap; }}
.st {{ font-family:"Barlow"; font-weight:600; font-size:34px; color:#4a4436; white-space:nowrap; }}
.mi {{ position:absolute; top:1260px; height:170px; background:#fbf6e6; border-radius:10px; padding:5px; box-sizing:border-box; text-align:center; opacity:0; box-shadow:0 8px 14px rgba(50,22,4,.45); }}
.mi div {{ height:118px; border-radius:6px; overflow:hidden; }} .mi svg {{ margin-top:6px; }}
.mi b {{ display:block; line-height:40px; font-family:"Bebas Neue"; font-weight:400; color:{INK}; white-space:nowrap; }}
#ss {{ position:absolute; inset:0; }}
.bd {{ position:absolute; left:{X}px; top:350px; width:{W}px; height:570px; background:#15171c; border-radius:30px; box-shadow:0 26px 46px rgba(50,22,4,.5), inset 0 0 0 12px #2b2f38; display:flex; align-items:center; justify-content:center; gap:34px; }}
#s0b .bd {{ top:450px; }}
.fl {{ width:330px; height:450px; border-radius:20px; background:linear-gradient(180deg, #343944 0 49.4%, #0c0d10 49.4% 50.6%, #2a2e37 50.6%); color:#fff; font-family:"Bebas Neue"; font-size:430px; line-height:480px; text-align:center; letter-spacing:-.03em; }}
.ds {{ width:60px; height:22px; background:#fff; border-radius:6px; }}
.tk {{ position:absolute; height:116px; background:#fbf6e6; border-radius:12px; font-family:"Bebas Neue"; font-size:100px; line-height:122px; text-align:center; opacity:0; box-shadow:0 6px 10px rgba(50,22,4,.4); }}
#red {{ position:absolute; inset:0; background:{RED}; opacity:0; }}
"""
js, ev = "", []
for k in range(NP):
    lean = (-2.4, 1.8, -1.2, 2.6)[k % 4]
    if k:
        js += f'tl.fromTo("#s{k}", {{ x: 1000, rotation: 16 }}, {{ x: 0, rotation: {lean}, duration: 0.26, ease: "power3.out" }}, {pt[k]:.3f});\n'
        ev.append([pt[k], "swish", 0.8])
    else:
        js += f'tl.fromTo("#s0", {{ x: 1000, rotation: 16 }}, {{ x: 0, rotation: {lean}, duration: 0.26, ease: "power3.out" }}, {pt[0]:.3f});\n'
    at = pt[k] + LONG[k] - 0.24
    js += f'tl.set("#c{k}", {{ opacity: 1 }}, {at:.3f});\ntl.fromTo("#c{k}", {{ y: -420, scale: 2.4 }}, {{ y: 0, scale: 1, duration: 0.26, ease: "power3.in", immediateRender: false }}, {at:.3f});\n'
    ev.append([at + 0.24, "stamp", 0.6])
js += f'tl.to(".mi", {{ y: 700, duration: 0.35, ease: "power2.in", stagger: 0.02 }}, {T_S + 0.02:.3f});\n'
js += f'tl.fromTo("#bd", {{ y: -900 }}, {{ y: 0, duration: 0.4, ease: "back.out(1.4)" }}, {T_S:.3f});\n'
w = l = 0
for k, g in enumerate(GAMES):
    w, l = w + (1 if g["win"] else 0), l + (0 if g["win"] else 1)
    el, v = ("fw", w) if g["win"] else ("fl", l)
    js += f'tl.set("#{el}", {{ textContent: "{v}"{", fontSize: 330" if v > 9 else ""} }}, {gt[k] + 0.06:.3f});\ntl.fromTo("#{el}", {{ scaleY: 0.4 }}, {{ scaleY: 1, duration: 0.14, ease: "power2.out", immediateRender: false }}, {gt[k] + 0.04:.3f});\n'
    js += f'tl.set("#g{k}", {{ opacity: 1 }}, {gt[k]:.3f});\ntl.fromTo("#g{k}", {{ scale: 1.7, rotation: {(-5, 4, -2, 6)[k % 4]} }}, {{ scale: 1, duration: 0.14, ease: "power3.in", immediateRender: false }}, {gt[k]:.3f});\n'
    if g["win"]:
        ev.append([gt[k] + 0.1, "tick", 1.0])
    else:
        js += f'tl.fromTo("#red", {{ opacity: 0.75 }}, {{ opacity: 0, duration: 0.5, immediateRender: false }}, {gt[k] + 0.08:.3f});\ntl.fromTo("#bd", {{ x: 0 }}, {{ x: 22, duration: 0.05, yoyo: true, repeat: 7, immediateRender: false }}, {gt[k] + 0.08:.3f});\n'
        ev += [[gt[k] + 0.1, "buzz"], [gt[k] + 0.1, "impact"]]
if after and not won_it:
    js += f'tl.fromTo("#red", {{ opacity: 0.8 }}, {{ opacity: 0, duration: 0.6, immediateRender: false }}, {T_OUT:.3f});\ntl.to("#bd", {{ rotation: -3, y: 24, duration: 0.3, ease: "bounce.out" }}, {T_OUT:.3f});\n'
    ev += [[T_OUT, "buzz"]]
ev += [[T_S + 0.3, "impact", 0.8], [T_END, "ding"], [T_OUT, "impact"]] + ([[T_PO, "riser:1.3", 0.7]] if after else []) + ([[T_OUT, "crowd:2.2"]] if PERFECT or won_it else [])
write(OUT, "ps", css, body, js, TOTAL, ev, [(T_S, T_S + 0.5), (T_PO, T_OUT)])
