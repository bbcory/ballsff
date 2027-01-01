"""Blind Rank, in a locker room: one jersey at a time on the hook, and it goes into one of five lockers before the next is seen.
Then the lockers show the real numbers and the jerseys change places until they hang in the real order."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import load, need
from bold import E, X, W, YELLOW, GREEN, RED, INK, FREE, last, first, gothic, sans, typed, shirt, screen, write

OUT, S = load(__file__)
D, ORDER, POS = S["players"], S["order"], str(S["position"]).upper()
need(len(ORDER) == 5 and sorted(o[1] for o in ORDER) == [1, 2, 3, 4, 5], "blind rank needs five players in five places")
truth = sorted(D, key=lambda n: -D[n]["ppg"])
TRUE = {n: i + 1 for i, n in enumerate(truth)}
score = sum(1 for n, s, _ in ORDER if TRUE[n] == s)
ORD = {1: "1st", 2: "2nd", 3: "3rd", 4: "4th", 5: "5th"}
PER = [1.9, 1.5, 1.5, 1.5, 1.5]
rev = [sum(PER[:k]) for k in range(5)]
lock = [rev[k] + PER[k] - 0.5 for k in range(5)]
T_TRUTH = sum(PER)
told = {n: T_TRUTH + 0.45 for n in D}   # all five at once: one hit
T_SORT = T_TRUTH + 0.45 + 1.35
T_END = T_SORT + 1.05
T_ASK = T_END + 1.5
TOTAL = T_ASK + 1.2
LX, LW, LY, LH = 60, 176, 960, 560      # the lockers


def hook(k, n, say):
    return screen(f"s{k}", rev[k], PER[k], f'<div class="hang" id="j{k}">{shirt(D[n]["team"], n, D[n].get("number", ""), 720)}</div>'
                  f'<div class="who" id="w{k}" style="font-size:{sans(n, 620, 50)}px"><span>{E(n)}</span></div>')


best = truth[0]; put = next(s for n, s, _ in ORDER if n == best)
closing = [f"{last(best).lower()} was #1 all along.", "i had him " + ORD[put] + "."] if put > 1 else [f"at least i got {last(best).lower()} right."]
if score < 3:   # it ends on the worst miss
    off = max((o for o in ORDER), key=lambda o: abs(TRUE[o[0]] - o[1]))
    closing = [f"had {last(off[0]).lower()} {ORD[off[1]]}.", f"he's {ORD[TRUE[off[0]]]}."]
if score == 5:
    closing = ["all five. without seeing one."]
lockers = "".join(f'<div class="lk" style="left:{LX + i * (LW + 12)}px"><div class="in"></div><div class="pl">{i + 1}</div><div class="vent"></div></div>' for i in range(5))
hung = "".join(f'<div class="hg" id="r{k}" style="left:{LX + (s - 1) * (LW + 12)}px" {FREE}>{shirt(D[n]["team"], n, D[n].get("number", ""), LW - 8)}'
               f'<div class="np" style="font-size:{min(40, gothic(last(n).upper(), LW - 30, 40))}px">{E(last(n).upper())}</div>'
               f'<div class="tr" id="t{k}"><u>{D[n]["ppg"]:g}</u><i style="background:{GREEN if TRUE[n] == s else RED}">{"&#10003;" if TRUE[n] == s else "is #" + str(TRUE[n])}</i></div></div>' for k, (n, s, _) in enumerate(ORDER))
says = "".join(typed(f"say{k}", (o[2] or f"#{o[1]}").lower(), 738, 62, "y", clip=(rev[k] + PER[k] - 1.15, 1.15)) for k, o in enumerate(ORDER))
body = (f'<div id="wall" {FREE}></div><div id="rail"></div><div id="peg"></div>' + lockers + '<div id="bench"></div>' +
        "".join(hook(k, ORDER[k][0], ORDER[k][2]) for k in range(5)) + hung + says +
        typed("rule", f"blind ranking 5 {POS}s. no moving them after", 190, 50, clip=(0, T_TRUTH)) +
        typed("real", ["ok. fantasy points per game, for real"], 190, 52, clip=(T_TRUTH, T_END - T_TRUTH)) +
        typed("ask", ["your order?"], 700, 110, "y", clip=(T_ASK, TOTAL - T_ASK)) +
        typed("hit", [f"{max(p['ppg'] for p in D.values()):g} to {min(p['ppg'] for p in D.values()):g}. that close."], 560, 74, clip=(T_TRUTH + 0.45, T_END - T_TRUTH - 0.45)) +
        f'<div id="sc" class="clip" data-start="{T_END:.3f}" data-duration="{TOTAL - T_END:.3f}">{score}<i>of 5</i></div>' +
        typed("fin", closing, 690, 60, clip=(T_END, T_ASK - T_END)))
css = f"""
#wall {{ position:absolute; inset:0; background-color:#dfe7ee; background-image:linear-gradient(#c3ced9 6px, transparent 6px), linear-gradient(90deg, #c3ced9 6px, transparent 6px), linear-gradient(90deg, #c3ced9 6px, transparent 6px); background-size:100% 120px, 270px 240px, 270px 240px; background-position:0 0, 0 0, 135px 120px; }}
#wall::after {{ content:""; position:absolute; inset:0; background:linear-gradient(180deg, rgba(255,255,255,.55), rgba(255,255,255,0) 30%, rgba(20,34,60,.18) 100%); }}
#rail {{ position:absolute; left:0; right:0; top:262px; height:26px; background:#8b5a2f; box-shadow:0 8px 0 #6c4422; }}
#peg {{ position:absolute; left:466px; top:274px; width:28px; height:56px; border-radius:14px; background:#3a4150; }}
.hang {{ position:absolute; left:120px; top:300px; filter:drop-shadow(14px 18px 0 rgba(20,34,60,.22)); transform-origin:50% 2%; }}
.who {{ position:absolute; left:120px; width:720px; top:826px; text-align:center; font-weight:800; white-space:nowrap; }}
.who span {{ display:inline-block; background:#fff; color:{INK}; padding:6px 26px; border-radius:10px; box-shadow:0 0 0 5px #c9d2dc; }}
.lk {{ position:absolute; top:{LY}px; width:{LW}px; height:{LH}px; background:#234a86; border-radius:10px 10px 0 0; box-shadow:inset 0 0 0 6px #18376a; }}
.in {{ position:absolute; left:14px; right:14px; top:92px; bottom:54px; background:#0f2142; border-radius:6px; }}
.pl {{ position:absolute; left:50%; top:12px; transform:translateX(-50%); width:84px; height:72px; border-radius:10px; background:#f3d27a; color:#2b2208; font-family:"League Gothic", sans-serif; font-size:70px; line-height:72px; text-align:center; }}
.vent {{ position:absolute; left:34px; right:34px; bottom:18px; height:22px; background:repeating-linear-gradient(0deg, #18376a 0 5px, transparent 5px 9px); }}
#bench {{ position:absolute; left:0; right:0; top:{LY + LH}px; bottom:0; background:linear-gradient(180deg, #a86b38 0 70px, #7d4c25 70px 86px, #59657a 86px 100%); }}
.hg {{ position:absolute; top:{LY + 104}px; width:{LW}px; height:390px; text-align:center; opacity:0; }}
.hg svg {{ display:block; margin:0 auto; }}
.np {{ position:absolute; left:12px; right:12px; top:200px; height:52px; line-height:52px; background:#fff; color:{INK}; border-radius:6px; font-family:"League Gothic", sans-serif; white-space:nowrap; }}
.tr {{ position:absolute; left:12px; right:12px; top:262px; opacity:0; }}
.tr u {{ display:block; text-decoration:none; font-family:"League Gothic", sans-serif; font-size:74px; line-height:72px; color:#fff; }}
.tr i {{ display:block; font-style:normal; font-weight:900; font-size:40px; line-height:54px; color:#fff; border-radius:8px; margin-top:2px; }}
.big {{ position:absolute; left:{X}px; top:320px; width:{W}px; color:#18376a; }}
.big b {{ display:block; font-family:"League Gothic", sans-serif; font-weight:400; font-size:400px; line-height:.92; }}
.big span {{ font-weight:900; white-space:nowrap; }}
#sc {{ position:absolute; left:{X}px; top:300px; font-family:"League Gothic", sans-serif; font-size:420px; line-height:.9; color:#18376a; white-space:nowrap; }}
#sc i {{ font-style:normal; font-size:190px; margin-left:26px; color:#5a6c8c; }}
"""
js = ""
for k, (n, slot, _) in enumerate(ORDER):
    t = rev[k]
    js += f'tl.fromTo("#j{k}", {{ rotation: {7 if k % 2 else -7} }}, {{ rotation: 0, duration: 1.1, ease: "elastic.out(1,0.45)" }}, {t:.3f});\n'
    if k:
        js += f'tl.fromTo("#j{k}", {{ y: -560 }}, {{ y: 0, duration: 0.26, ease: "power3.out" }}, {t:.3f});\ntl.fromTo("#w{k}", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.1 }}, {t + 0.16:.3f});\n'
    at, dx = lock[k], 480 - (LX + (slot - 1) * (LW + 12) + LW / 2)
    js += f'tl.set("#j{k}, #w{k}", {{ opacity: 0 }}, {at:.3f});\ntl.set("#r{k}", {{ opacity: 1 }}, {at:.3f});\n'
    js += f'tl.fromTo("#r{k}", {{ x: {dx:.0f}, y: -560, scale: 2.6 }}, {{ x: 0, y: 0, scale: 1, duration: 0.34, ease: "power3.in", immediateRender: false }}, {at:.3f});\n'
    js += f'tl.fromTo("#t{k}", {{ opacity: 0, y: 30 }}, {{ opacity: 1, y: 0, duration: 0.18, ease: "back.out(2)" }}, {told[n]:.3f});\n'
    if TRUE[n] != slot:
        lift = -150 if TRUE[n] < slot else 0
        js += f'tl.to("#r{k}", {{ x: {(TRUE[n] - slot) * (LW + 12)}, duration: 0.8, ease: "power2.inOut" }}, {T_SORT:.3f});\n'
        if lift:
            js += f'tl.to("#r{k}", {{ y: {lift}, duration: 0.4, ease: "power2.out", yoyo: true, repeat: 1 }}, {T_SORT:.3f});\n'
js += f'tl.to(".tr", {{ opacity: 0, duration: 0.08 }}, {T_SORT - 0.02:.3f});\ntl.to(".tr", {{ opacity: 1, duration: 0.12 }}, {T_SORT + 0.82:.3f});\n'
js += f'tl.fromTo("#sc", {{ scale: 1.5, transformOrigin: "20% 50%" }}, {{ scale: 1, duration: 0.22, ease: "power4.in" }}, {T_END:.3f});\n'
js += f'tl.fromTo("#fin", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.15 }}, {T_END + 0.5:.3f});\n'
ev = [[rev[k], "whoosh", 0.7] for k in range(1, 5)] + [[lock[k] + 0.32, "stamp", 0.9] for k in range(5)] + [[T_TRUTH, "impact"]]
ev += [[T_TRUTH + 0.45, "impact"], [T_TRUTH + 0.5, "buzz" if score < 3 else "ding"], [T_ASK, "pop"]] + [[T_SORT + 0.1, "swish"], [T_END + 0.2, "impact"], [T_END + 0.2, "crowd:1.6"]]
write(OUT, "br", css, body, js, TOTAL, ev, [(T_TRUTH, T_SORT)])
