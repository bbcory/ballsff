"""Random Week Bracket: a big gold reel spins a week, the two men's points race up in their own panels, the bracket fills below.

Cory, Jan 2 2027: the best of his TikToks, so the name and the gold stay. New: the first picture is already a spin, everything is
large and uses the whole height above TikTok's bar, every matchup has its own pace (a close one slow, a blowout short), one pause
before the final to call it, and a week somebody didn't play says why (`off` in the spec: bye, out, or no stats on record)."""
import json, os, random, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import load, need
from bold import E, FREE, full, trim, shade, last, first, gothic, shirt, write

OUT, S = load(__file__)
P, LOG, CH = S["players"], S["log"], S["champ"]
OFF = S.get("off") or [None] * 7
POS, SEASON = str(S["position"]).upper(), str(S.get("season", ""))
need(len(P) == 8 and len(LOG) == 7 and LOG[6][5] == CH, "the bracket needs eight players and seven matchups")
LASTWEEK = int(S.get("through") or max([g[2] for g in LOG] + [14]))
GOLD, NIGHT = "#f2c230", "#0c0b10"
SAID = {"bye": "ON BYE", "out": "WAS OUT", "none": "NO STATS"}
ORDER1 = [0, 7, 3, 4, 1, 6, 2, 5]   # the bracket from top to bottom
ROUND = ["ROUND 1"] * 4 + ["SEMIFINAL"] * 2 + ["FINAL"]
rnd = random.Random(sum(g[2] * (k + 3) * 977 for k, g in enumerate(LOG)))


def kind(k):
    """What sort of matchup it is: that decides how long it takes and what is said at the end."""
    _, _, _, pa, pb, _ = LOG[k]
    gap = abs(pa - pb)
    return "off" if OFF[k] else "close" if gap < 3.05 else "rout" if gap > 14.95 else "fair"


KIND = [kind(k) for k in range(7)]
SPIN = [1.15] + [0.95] * 3 + [1.1] * 2 + [1.7]
RACE = {"close": 1.45, "fair": 0.9, "rout": 0.6, "off": 0.6}
HOLD = {"close": 1.05, "fair": 0.95, "rout": 0.85, "off": 1.2}
LEAD, CALL, CHAMP = 0.12, 2.0, 2.7


def plan(f):
    """Where everything is, with races and pauses times f."""
    t, at = 0.0, []
    for k in range(7):
        if k == 6:
            call = t
            t += CALL
        lead = 0.0 if k == 0 else LEAD
        stop = t + lead + SPIN[k]
        race = stop + 0.18
        done = race + RACE[KIND[k]] * f * (1.15 if k == 6 else 1)
        at.append(dict(t=t, spin=t + lead, stop=stop, race=race, done=done))
        t = done + HOLD[KIND[k]] * f * (1.1 if k == 6 else 1) + (0.5 if k == 6 else 0)
        at[-1]["end"] = t
    return at, call, t, t + CHAMP


f = 1.0
while plan(f)[3] > 29.0 and f > 0.8:   # several close ones in one bracket: still under 30 s with the ending
    f -= 0.02
AT, T_CALL, T_CH, TOTAL = plan(f)

# ── the reel ──
RH = 280
strips, cues = "", []
for k, (_, _, w, *_r) in enumerate(LOG):
    n = [15, 14, 14, 14, 15, 15, 20][k]
    seq = []
    for i in range(n):
        seq.append(rnd.choice([x for x in range(1, LASTWEEK + 1) if x != (seq[-1] if seq else 0) and not (i == n - 1 and x == w)]))
    seq += [w, rnd.randint(1, LASTWEEK)]
    strips += f'<div class="strip" id="rl{k}">' + "".join(f"<div>WEEK {x}</div>" for x in seq) + "</div>"
    a = AT[k]
    AT[k]["n"] = n
    # each number that goes by clicks; slower and slower (power3.out: part = 1 - (1 - u) ^ 4)
    cues += [round(a["spin"] + (1 - (1 - i / n) ** 0.25) * SPIN[k], 3) for i in range(1, n)]
strips += '<div class="strip call" id="rlq"><div>WHO WINS IT?</div></div>'


def number(p):
    return "" if p.get("number") in (None, "") else p["number"]   # (0 is a number somebody wears)


def panel(k, side, p, pts):
    m, c = P[p], full(P[p]["team"])
    nm = last(m["name"]).upper()
    out = OFF[k] and OFF[k]["who"] == p
    stamp = f'<div class="stamp" id="st{k}{side}">{SAID.get(OFF[k]["why"], "NO STATS")}</div>' if out else ""
    return (f'<div class="pn {side}" id="p{k}{side}" style="background:{shade(c, .34)}"><div class="bar" id="b{k}{side}" style="background:linear-gradient(180deg, {shade(c, 1.22)}, {c})"></div>'
            f'<div class="js2">{shirt(m["team"], m["name"], number(m), 214)}</div><div class="sd2">#{p + 1}</div>'
            f'<div class="nm2" style="font-size:{gothic(nm, 440, 104)}px">{E(nm)}</div><div class="pg" id="g{k}{side}">{m["ppg"]:.1f} A GAME</div><div class="pt2" id="s{k}{side}">0.0</div><div class="veil" id="v{k}{side}"></div>{stamp}</div>')


def verdict(k):
    """The word on the loser when it stops: how close, how far, or who nobody had."""
    a, b, _, pa, pb, win = LOG[k]
    if OFF[k]:
        return ""
    gap = abs(pa - pb)
    if gap < 0.05:
        return f"TIE. #{min(a, b) + 1} GOES ON"
    lose = b if win == a else a
    if min(pa, pb) == 0:
        return "PLAYED. GOT 0"
    return f"BY {gap:.1f}" if KIND[k] in ("close", "rout") else "UPSET" if win > lose else ""


duels = ""
for k, (a, b, _, pa, pb, win) in enumerate(LOG):
    until = T_CH if k == 6 else AT[k + 1]["t"] if k < 5 else T_CALL
    from_ = T_CALL if k == 6 else AT[k]["t"]
    word, side = verdict(k), "r" if win == a else "l"
    duels += (f'<div class="du clip" id="d{k}" data-start="{from_:.3f}" data-duration="{until - from_:.3f}" {FREE}>{panel(k, "l", a, pa)}{panel(k, "r", b, pb)}' +
              (f'<div class="word {side} {"up" if word == "UPSET" else ""}" id="w{k}" style="font-size:{gothic(word, 400, 132)}px">{word}</div>' if word else "") + "</div>")

# ── the bracket below ──
Y0, RW = 1038, 66
y1 = {p: Y0 + i * RW for i, p in enumerate(ORDER1)}
y2 = [(y1[ORDER1[2 * i]] + y1[ORDER1[2 * i + 1]]) / 2 - 4 for i in range(4)]
y3 = [(y2[0] + y2[1]) / 2, (y2[2] + y2[3]) / 2]
C1, C2, C3 = (50, 318), (408, 262), (708, 246)
won = [g[5] for g in LOG]


def cell(id_, p, x, w, y, h, seed=True):
    nm, c = last(P[p]["name"]).upper(), full(P[p]["team"])
    return (f'<div class="ce" id="{id_}" style="left:{x}px; top:{y:.0f}px; width:{w}px; height:{h}px; background:{shade(c, .62)}; border-left:10px solid {trim(P[p]["team"]) if trim(P[p]["team"]) != "#ffffff" else shade(c, 1.3)}">' +
            (f'<i>{p + 1}</i>' if seed else "") + f'<span style="font-size:{gothic(nm, w - (84 if seed else 34), h - 5)}px">{E(nm)}</span></div>')


r1, m2, r2 = C1[0] + C1[1], (C1[0] + C1[1] + C2[0]) // 2, C2[0] + C2[1]
m3 = (r2 + C3[0]) // 2
lines = "".join(f'<path d="M{r1} {y1[ORDER1[2 * i]] + 29} H{m2} V{y1[ORDER1[2 * i + 1]] + 29} H{r1} M{m2} {y2[i] + 33} H{C2[0]}"/>' for i in range(4))
lines += "".join(f'<path d="M{r2} {y2[2 * i] + 33} H{m3} V{y2[2 * i + 1] + 33} H{r2} M{m3} {y3[i] + 33} H{C3[0]}"/>' for i in range(2))
below = (f'<svg id="ln" viewBox="0 0 1080 1920" width="1080" height="1920"><g fill="none" stroke="{GOLD}" stroke-opacity=".6" stroke-width="5">{lines}</g></svg>' +
         "".join(cell(f"a{p}", p, C1[0], C1[1], y1[p], 59) for p in ORDER1) +
         "".join(f'<div class="ho" style="left:{C2[0]}px; top:{y:.0f}px; width:{C2[1]}px; height:67px"></div>' for y in y2) + "".join(f'<div class="ho" style="left:{C3[0]}px; top:{y:.0f}px; width:{C3[1]}px; height:67px"></div>' for y in y3) +
         "".join(cell(f"n{i}", won[i], C2[0], C2[1], y2[i], 67, False) for i in range(4)) + "".join(cell(f"n{4 + i}", won[4 + i], C3[0], C3[1], y3[i], 67, False) for i in range(2)))

# ── the champion ──
c, cc = P[CH], full(P[CH]["team"])
fa, fb, fw, fpa, fpb, _ = LOG[6]
big = last(c["name"]).upper()
conf = "".join(f'<i class="cf" id="cf{q}" style="left:{(q * 389) % 1060}px; background:{(GOLD, "#fff", shade(cc, 1.5))[q % 3]}"></i>' for q in range(34))
champ = (f'<div class="clip" id="ch" data-start="{T_CH:.3f}" data-duration="{TOTAL - T_CH:.3f}" {FREE}><div class="cb" style="background:linear-gradient(160deg, {shade(cc, 1.2)}, {shade(cc, .5)})">'
         f'<div class="cj" id="cj">{shirt(c["team"], c["name"], number(c), 430)}</div><div class="c1">CHAMPION</div><div class="c0">#{CH + 1} SEED</div>'
         f'<div class="c2" id="c2" style="font-size:{gothic(big, 920, 290)}px">{E(big)}</div><div class="c3">{max(fpa, fpb):.1f} TO {min(fpa, fpb):.1f} IN WEEK {fw}</div></div>{conf}</div>')

name = f"{SEASON} {POS}s".strip()
subs = f'<div class="sub clip" id="sb0" data-start="0" data-duration="{AT[1]["t"]:.3f}">ONE RANDOM WEEK. MORE POINTS WINS.</div>'
spans = [(AT[1]["t"], AT[4]["t"], "ROUND 1"), (AT[4]["t"], T_CALL, "SEMIFINALS"), (T_CALL, TOTAL, "THE FINAL")]
subs += "".join(f'<div class="sub clip" id="sb{i + 1}" data-start="{x:.3f}" data-duration="{y - x:.3f}"><span>{name}</span><b>{t}</b></div>' for i, (x, y, t) in enumerate(spans))
body = (f'<div id="gold"></div><div id="ttl">RANDOM WEEK <b>BRACKET</b></div>{subs}'
        f'<div id="reel" {FREE}><div id="win" {FREE}>{strips}</div><div id="shd"></div><div class="ar l"></div><div class="ar r"></div></div>{duels}{below}{champ}')
css = f"""
#root {{ background:{NIGHT}; }}
#gold {{ position:absolute; inset:0; background:repeating-linear-gradient(118deg, rgba(242,194,48,.075) 0 34px, transparent 34px 92px), linear-gradient(180deg, #2b2208 0%, #14110c 46%, #1d1708 100%); }}
#ttl {{ position:absolute; left:50px; top:84px; white-space:nowrap; font-family:"League Gothic", sans-serif; font-size:134px; line-height:1; color:#fff; }} #ttl b {{ font-weight:400; color:{GOLD}; }}
.sub {{ position:absolute; left:50px; top:216px; width:980px; height:62px; display:flex; justify-content:space-between; white-space:nowrap; font-family:"League Gothic", sans-serif; font-size:64px; line-height:62px; color:#fff; letter-spacing:.01em; }} .sub b {{ font-weight:400; color:{GOLD}; }} #sb0 {{ color:{GOLD}; }}
#reel {{ position:absolute; left:50px; top:292px; width:980px; height:{RH}px; }}
#win {{ position:absolute; inset:0; overflow:hidden; border-radius:26px; background:#fbf4de; }}
.strip {{ position:absolute; left:0; top:0; width:980px; opacity:0; }} .strip div {{ height:{RH}px; line-height:{RH + 6}px; text-align:center; white-space:nowrap; font-family:"League Gothic", sans-serif; font-size:262px; color:#15120a; }}
.strip.call div {{ font-size:214px; color:#a87c00; }}
#shd {{ position:absolute; inset:0; border-radius:26px; border:12px solid {GOLD}; box-sizing:border-box; background:linear-gradient(180deg, rgba(20,14,0,.72) 0%, rgba(20,14,0,0) 30%, rgba(255,255,255,.16) 50%, rgba(20,14,0,0) 70%, rgba(20,14,0,.72) 100%); }}
.ar {{ position:absolute; top:{RH // 2 - 38}px; width:0; height:0; border:38px solid transparent; }} .ar.l {{ left:0; border-left-color:{GOLD}; }} .ar.r {{ right:0; border-right-color:{GOLD}; }}
.du {{ position:absolute; left:0; top:590px; width:1080px; height:430px; }}
.pn {{ position:absolute; top:0; width:480px; height:430px; border-radius:26px; overflow:hidden; color:#fff; box-sizing:border-box; }} .pn.l {{ left:50px; }} .pn.r {{ left:550px; }}
.bar {{ position:absolute; left:0; right:0; bottom:0; height:430px; transform-origin:50% 100%; }}
.js2 {{ position:absolute; right:8px; top:-4px; }} .sd2 {{ position:absolute; left:24px; top:14px; font-family:"League Gothic", sans-serif; font-size:112px; line-height:1; color:{GOLD}; text-shadow:0 4px 0 rgba(0,0,0,.35); }}
.nm2 {{ position:absolute; left:24px; top:196px; height:96px; line-height:100px; white-space:nowrap; font-family:"League Gothic", sans-serif; text-shadow:0 5px 0 rgba(0,0,0,.35); }}
.pg, .pt2 {{ position:absolute; left:24px; white-space:nowrap; font-family:"League Gothic", sans-serif; line-height:1; }} .pg {{ top:314px; font-size:84px; opacity:.92; }} .pt2 {{ top:280px; font-size:164px; opacity:0; font-variant-numeric:tabular-nums; text-shadow:0 6px 0 rgba(0,0,0,.35); }}
.veil {{ position:absolute; inset:0; background:#08070a; opacity:0; }}
.stamp, .word {{ position:absolute; font-family:"League Gothic", sans-serif; line-height:1; white-space:nowrap; opacity:0; }}
.stamp {{ left:50%; top:262px; font-size:134px; padding:4px 26px; background:#e5383b; color:#fff; border-radius:14px; }}
.word {{ top:28px; width:440px; text-align:center; color:#15120a; background:{GOLD}; border-radius:14px; padding:6px 0; box-sizing:border-box; }} .word.l {{ left:70px; }} .word.r {{ left:570px; }} .word.up {{ background:#e5383b; color:#fff; }}
#ln {{ position:absolute; left:0; top:0; }}
.ce {{ position:absolute; box-sizing:border-box; border-radius:10px; color:#fff; display:flex; align-items:center; white-space:nowrap; font-family:"League Gothic", sans-serif; overflow:hidden; }} .ce i {{ font-style:normal; width:50px; text-align:center; font-size:52px; color:{GOLD}; }} .ce span {{ padding-left:10px; line-height:1; }}
.ho {{ position:absolute; box-sizing:border-box; border-radius:10px; border:4px dashed rgba(242,194,48,.34); }}
#ch {{ position:absolute; left:0; top:0; width:1080px; height:1920px; overflow:hidden; }} .cb {{ position:absolute; left:50px; top:292px; width:980px; height:728px; border-radius:30px; border:12px solid {GOLD}; box-sizing:border-box; overflow:hidden; color:#fff; font-family:"League Gothic", sans-serif; white-space:nowrap; }}
.cj {{ position:absolute; right:10px; top:-4px; }} .c1 {{ position:absolute; left:28px; top:26px; font-size:152px; line-height:1; color:{GOLD}; text-shadow:0 6px 0 rgba(0,0,0,.35); }} .c0 {{ position:absolute; left:30px; top:190px; font-size:118px; line-height:1; }}
.c2 {{ position:absolute; left:26px; top:352px; height:240px; line-height:250px; text-shadow:0 9px 0 rgba(0,0,0,.35); }} .c3 {{ position:absolute; left:30px; bottom:14px; font-size:98px; line-height:1; }}
.cf {{ position:absolute; top:0; width:24px; height:42px; border-radius:4px; }}
"""
ids = {k: (f"a{LOG[k][0]}", f"a{LOG[k][1]}") if k < 4 else (f"n{won[:4].index(LOG[k][0])}", f"n{won[:4].index(LOG[k][1])}") if k < 6 else ("n4", "n5") for k in range(7)}
js = 'tl.set(".ce[id^=n]", { opacity: 0 }, 0);\n'
js += """const rush = (kind, u, me, other) => {
  // How his number runs: both level until the end, or one stuck early while the other goes on.
  const out = 1 - Math.pow(1 - u, 2.4);
  if (u >= 1) return me;
  if (kind === "close") return Math.max(0, me * out + Math.max(me, other) * 0.07 * Math.sin(u * 11) * (1 - u) * (me > other ? -1 : 1));
  if (kind === "rout") return me > other ? me * out : me * Math.min(1, out * 1.9);
  return me * (me > other ? Math.pow(out, 1.15) : out);
};
"""
ev = [[c_, "tick", 0.9] for c_ in cues]
for k, (a, b, w, pa, pb, win) in enumerate(LOG):
    q, t = AT[k], AT[k]["t"]
    L_, R_ = ids[k]
    top = max(pa, pb, 1) * 1.04
    if k:
        js += f'tl.set("#rl{k - 1}", {{ opacity: 0 }}, {T_CALL if k == 6 else q["spin"]:.3f});\n'
    js += f'tl.set("#rl{k}", {{ opacity: 1 }}, {q["spin"]:.3f});\n'
    js += f'tl.fromTo("#rl{k}", {{ y: {-RH * 0.42 if k == 0 else 0:.0f} }}, {{ y: {-q["n"] * RH}, duration: {SPIN[k]}, ease: "power3.out", immediateRender: {"true" if k == 0 else "false"} }}, {q["spin"]:.3f});\n'
    if True:
        js += f'tl.fromTo("#rl{k}", {{ filter: "blur(7px)" }}, {{ filter: "blur(0px)", duration: {SPIN[k] * .34:.2f}, ease: "none", immediateRender: {"true" if k == 0 else "false"} }}, {q["spin"]:.3f});\n'
    # it stops hard: the whole machine jolts
    js += f'tl.fromTo("#reel", {{ y: 16 }}, {{ y: 0, duration: 0.24, ease: "elastic.out(1, 0.35)", immediateRender: false }}, {q["stop"]:.3f});\ntl.fromTo("#reel", {{ scale: 1.05 }}, {{ scale: 1, duration: 0.2, ease: "power2.out", immediateRender: false }}, {q["stop"]:.3f});\n'
    ev += [[q["stop"], "stamp", 1.0], [q["stop"] + 0.03, "ding", 0.7]]
    from_ = T_CALL if k == 6 else t
    if k:
        js += f'tl.fromTo("#p{k}l", {{ x: -190 }}, {{ x: 0, duration: 0.22, ease: "power3.out" }}, {from_:.3f});\ntl.fromTo("#p{k}r", {{ x: 190 }}, {{ x: 0, duration: 0.22, ease: "power3.out" }}, {from_:.3f});\n'
        ev.append([from_, "whoosh", 0.55])
    js += f'tl.set("#{L_}, #{R_}", {{ outline: "5px solid {GOLD}" }}, {from_:.3f});\ntl.set("#{L_}, #{R_}", {{ outline: "0px solid {GOLD}" }}, {q["done"]:.3f});\n'
    js += f'tl.set("#b{k}l, #b{k}r", {{ scaleY: 0 }}, 0);\ntl.set("#g{k}l, #g{k}r", {{ opacity: 0 }}, {q["stop"] + 0.06:.3f});\n'
    for side, p, me, other in (("l", a, pa, pb), ("r", b, pb, pa)):
        gone = OFF[k] and OFF[k]["who"] == p
        if gone:   # he didn't play: that is said at once, no number runs
            js += f'tl.fromTo("#st{k}{side}", {{ opacity: 0, scale: 2.2, rotation: -7, xPercent: -50 }}, {{ opacity: 1, scale: 1, rotation: -7, xPercent: -50, duration: 0.18, ease: "power4.in" }}, {q["stop"] + 0.1:.3f});\ntl.to("#v{k}{side}", {{ opacity: 0.55, duration: 0.15 }}, {q["stop"] + 0.1:.3f});\n'
            continue
        js += f'tl.set("#s{k}{side}", {{ opacity: 1 }}, {q["stop"] + 0.06:.3f});\n'
        js += (f'{{ const o = {{ u: 0 }}; tl.fromTo(o, {{ u: 0 }}, {{ u: 1, duration: {q["done"] - q["race"]:.3f}, ease: "none", immediateRender: false, onUpdate: () => {{ const v = rush("{KIND[k]}", o.u, {me}, {other});'
               f' document.getElementById("s{k}{side}").textContent = v.toFixed(1); gsap.set("#b{k}{side}", {{ scaleY: Math.max(0, Math.min(1, v / {top:.3f})) }}); }} }}, {q["race"]:.3f}); }}\n')
    wn, ls = ("l", "r") if win == a else ("r", "l")
    d = q["done"]
    if not OFF[k]:
        js += f'tl.to("#v{k}{ls}", {{ opacity: 0.5, duration: 0.14 }}, {d + 0.06:.3f});\n'
    js += f'tl.fromTo("#s{k}{wn}", {{ scale: 1, transformOrigin: "0% 60%" }}, {{ scale: 1.16, duration: 0.13, yoyo: true, repeat: 1, immediateRender: false }}, {d:.3f});\ntl.set("#p{k}{wn}", {{ boxShadow: "inset 0 0 0 12px {GOLD}" }}, {d:.3f});\n'
    word = verdict(k)
    if word:
        js += f'tl.fromTo("#w{k}", {{ opacity: 0, scale: 1.9, rotation: -5 }}, {{ opacity: 1, scale: 1, rotation: -5, duration: 0.17, ease: "power4.in" }}, {d + 0.1:.3f});\n'
    js += f'tl.to("#{L_ if ls == "l" else R_}", {{ opacity: 0.28, duration: 0.2 }}, {d + 0.2:.3f});\n'
    if k < 6:
        js += f'tl.fromTo("#n{k}", {{ opacity: 0, x: -60 }}, {{ opacity: 1, x: 0, duration: 0.26, ease: "back.out(2)", immediateRender: false }}, {d + 0.22:.3f});\n'
    ev += [[q["stop"] + 0.14, "buzz", 1.1], [q["stop"] + 0.2, "crowd:1.1", 0.9]] if OFF[k] else []
    ev += [[d, "impact" if KIND[k] in ("rout", "close") or k == 6 else "pop", 0.9]] + ([[d + 0.12, "stamp", 0.8]] if word else []) + ([[q["race"], f"riser:{d - q['race']:.2f}", 0.55]] if KIND[k] == "close" else []) + ([[d, "crowd:1.3", 1.0]] if KIND[k] == "close" or word == "UPSET" else [])
# the pause: their two panels, and the question where the week will be
js += f'tl.set("#rlq", {{ opacity: 1 }}, {T_CALL:.3f});\ntl.set("#rlq", {{ opacity: 0 }}, {AT[6]["spin"]:.3f});\n'
for i in range(3):
    js += f'tl.fromTo("#rlq div", {{ scale: 1 }}, {{ scale: 1.07, duration: 0.15, yoyo: true, repeat: 1, immediateRender: false }}, {T_CALL + 0.35 + i * 0.52:.3f});\n'
    ev.append([T_CALL + 0.35 + i * 0.52, "thump", 1.2])
js += f'tl.fromTo("#cj", {{ scale: 1.5, rotation: 12 }}, {{ scale: 1, rotation: 5, duration: 0.34, ease: "power4.in" }}, {T_CH:.3f});\ntl.fromTo("#c2", {{ x: -900 }}, {{ x: 0, duration: 0.34, ease: "power4.out" }}, {T_CH + 0.12:.3f});\ntl.set("#n{won[4:6].index(CH) + 4}", {{ opacity: 1, outline: "7px solid {GOLD}" }}, {T_CH:.3f});\n'
for q in range(34):
    js += f'tl.fromTo("#cf{q}", {{ y: {-60 - (q * 223) % 900}, rotation: {q * 40} }}, {{ y: {1960 + (q * 97) % 300}, rotation: {q * 40 + 520}, duration: {2.5 + (q % 5) * 0.2:.1f}, ease: "none" }}, {T_CH:.3f});\n'
ev += [[T_CH, "impact", 1.1], [T_CH + 0.05, "ding", 1.0], [T_CH, "crowd:2.6", 1.3]]
write(OUT, "bk", css, body, js, TOTAL, sorted(ev, key=lambda e: e[0]), [(T_CALL, AT[6]["spin"]), (AT[6]["stop"] - 0.35, AT[6]["stop"])])
