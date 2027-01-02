"""Blind Rank, in a locker room: one jersey at a time on the hook, and its name plate goes onto the board before the next is
seen. Calm enough to argue along. Then the real order from the 5th up to the 1st, each plate going to its place, and the question goes to you."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import load, need
from bold import E, X, W, YELLOW, GREEN, INK, FREE, MAIN, READ, SOURCE, last, sans, typed, shirt, full, screen, app_strip, write

OUT, S = load(__file__)
D, ORDER, POS = S["players"], S["order"], str(S["position"]).upper()
need(len(ORDER) == 5 and sorted(o[1] for o in ORDER) == [1, 2, 3, 4, 5], "blind rank needs five players in five places")
truth = sorted(D, key=lambda n: -D[n]["ppg"])
TRUE = {n: i + 1 for i, n in enumerate(truth)}
score = sum(1 for n, s, _ in ORDER if TRUE[n] == s)
ORD = {1: "1st", 2: "2nd", 3: "3rd", 4: "4th", 5: "5th"}
PER = [2.6, 2.2, 2.2, 2.2, 2.2]
rev = [sum(PER[:k]) for k in range(5)]
lock = [rev[k] + PER[k] - 0.6 for k in range(5)]
T_TRUTH = sum(PER)
T_HIT = T_TRUTH + 0.8
ONE = 0.68   # the real order from the 5th up to the 1st, one at a time
T_SORT = T_HIT + 5 * ONE
T_END = T_SORT + 0.7
T_ASK = T_END + 2.2
TOTAL = T_ASK + 1.8
Y0, RH = 900, 120
off = max(ORDER, key=lambda o: abs(TRUE[o[0]] - o[1]))
him, was, is_ = last(off[0]).lower(), ORD[off[1]], ORD[TRUE[off[0]]]
# Two lines are free between the score and the board, never three: the first way of saying it that fits is taken. (5 of 5 said "without
# seeing one.", which broke into a third line over the board's number 1 and stopped a real post, Jan 2 2027.)
ways = [["all five.", "no peeking."]] if score == 5 else [[f"had {him} {was}.", f"he's {is_}."], [f"{him}:", f"not {was}. {is_}."], [f"not {was}.", f"he's {is_}."]]
closing = next((w for w in ways if all(sans(t, 930, MAIN) >= 96 for t in w)), ways[-1])


def hook(k, n):
    return screen(f"s{k}", rev[k], PER[k], f'<div class="hang" id="j{k}">{shirt(D[n]["team"], n, D[n].get("number", ""), 460)}</div>')


def plate(k, n, slot):
    ok = TRUE[n] == slot
    return (f'<div class="pt in" id="r{k}" style="top:{Y0 + (slot - 1) * RH}px" {FREE}><b id="n{k}">{slot}</b><div class="sw">{shirt(D[n]["team"], n, "", 88)}</div>'
            f'<span style="font-size:{max(56, sans(last(n), 415, 82))}px">{E(last(n))}</span><u id="t{k}" style="background:{GREEN if ok else "#18376a"}">{D[n]["ppg"]:.1f}</u></div>')


body = ('<div id="wall"></div><div id="rail"></div><div id="peg"></div>' + "".join(hook(k, o[0]) for k, o in enumerate(ORDER)) +
        "".join(f'<div class="pt no" style="top:{Y0 + i * RH}px"><b>{i + 1}</b></div>' for i in range(5)) + "".join(plate(k, o[0], o[1]) for k, o in enumerate(ORDER)) +
        typed("rule", [f"rank 5 {POS}s blind,", "by points a game"], 84, MAIN, clip=(0, rev[1])) +
        typed("rule2", ["no moving them"], 150, MAIN, clip=(rev[1], T_TRUTH - rev[1])) +
        "".join(typed(f"say{k}", (o[2] or f"#{o[1]}").lower(), 870, 84, "y", clip=(rev[k] + 0.75, PER[k] - 0.75), up=True) for k, o in enumerate(ORDER)) +
        typed("real", ["the real order"], 480, 112, clip=(T_TRUTH, T_END - T_TRUTH)) +
        typed("src", f"{S.get('season', '')}, ppr" + (f", through week {S['through']}" if S.get("through") else ""), 670, SOURCE, clip=(T_TRUTH, T_END - T_TRUTH)) +
        f'<div id="sc" class="clip" data-start="{T_END:.3f}" data-duration="{T_ASK - T_END:.3f}">{score}<i>of 5</i></div>' +
        typed("fin", closing, 622, MAIN, clip=(T_END + 0.4, T_ASK - T_END - 0.4)) + typed("ask", ["your order?"], 520, 150, "y", clip=(T_ASK, TOTAL - T_ASK)))
css = f"""
#wall {{ position:absolute; inset:0; background-color:#dfe7ee; background-image:linear-gradient(#c3ced9 6px, transparent 6px), linear-gradient(90deg, #c3ced9 6px, transparent 6px), linear-gradient(90deg, #c3ced9 6px, transparent 6px); background-size:100% 120px, 270px 240px, 270px 240px; background-position:0 0, 0 0, 135px 120px; }}
#wall::after {{ content:""; position:absolute; inset:0; background:linear-gradient(180deg, rgba(255,255,255,.55), rgba(255,255,255,0) 30%, rgba(20,34,60,.2) 100%); }}
#rail {{ position:absolute; left:0; right:0; top:366px; height:26px; background:#8b5a2f; box-shadow:0 8px 0 #6c4422; }}
#peg {{ position:absolute; left:486px; top:378px; width:28px; height:50px; border-radius:14px; background:#3a4150; }}
.hang {{ position:absolute; left:270px; top:396px; filter:drop-shadow(14px 18px 0 rgba(20,34,60,.22)); transform-origin:50% 2%; }}
.pt {{ position:absolute; left:{X}px; width:{W}px; height:{RH - 10}px; border-radius:16px; box-sizing:border-box; display:flex; align-items:center; white-space:nowrap; }}
.pt b {{ width:96px; text-align:center; font-family:"League Gothic", sans-serif; font-weight:400; font-size:104px; line-height:{RH - 6}px; }}
.pt.no {{ background:#234a86; box-shadow:inset 0 0 0 6px #18376a; color:#f3d27a; }}
.pt.in {{ background:#fff; color:{INK}; box-shadow:inset 0 0 0 6px #18376a; opacity:0; }} .pt.in b {{ background:#18376a; color:#f3d27a; border-radius:16px 0 0 16px; height:100%; }}
.sw {{ width:104px; text-align:center; }} .sw svg {{ display:inline-block; vertical-align:middle; }}
.pt span {{ flex:1; font-weight:900; letter-spacing:-.02em; }}
.pt u {{ text-decoration:none; color:#fff; border-radius:12px; margin-right:14px; padding:0 18px; font-family:"League Gothic", sans-serif; font-size:92px; line-height:{RH - 26}px; opacity:0; }}
#sc {{ position:absolute; left:{X}px; top:392px; font-family:"League Gothic", sans-serif; font-size:240px; line-height:.86; color:#18376a; white-space:nowrap; }} #sc i {{ font-style:normal; font-size:140px; margin-left:26px; color:#5a6c8c; }}
"""
js = ""
for k, (n, slot, _) in enumerate(ORDER):
    t, at = rev[k], lock[k]
    js += f'tl.fromTo("#j{k}", {{ rotation: {6 if k % 2 else -6} }}, {{ rotation: 0, duration: 1.1, ease: "elastic.out(1,0.45)" }}, {t:.3f});\n'
    if k:
        js += f'tl.fromTo("#j{k}", {{ y: -700 }}, {{ y: 0, duration: 0.3, ease: "power3.out" }}, {t:.3f});\n'
    js += f'tl.set("#r{k}", {{ opacity: 1 }}, {at:.3f});\ntl.fromTo("#r{k}", {{ y: {430 - (Y0 + (slot - 1) * RH)}, scale: 1.08 }}, {{ y: 0, scale: 1, duration: 0.32, ease: "power3.in", immediateRender: false }}, {at:.3f});\n'
at_row = {o[1]: k for k, o in enumerate(ORDER)}   # which plate lies in which row
base = {k: o[1] for k, o in enumerate(ORDER)}
index = {o[0]: k for k, o in enumerate(ORDER)}
for j_, row in enumerate((5, 4, 3, 2, 1)):
    t, k = T_HIT + j_ * ONE, index[truth[row - 1]]
    js += f'tl.set("#t{k}", {{ opacity: 1 }}, {t:.3f});\ntl.fromTo("#t{k}", {{ scale: 1.6 }}, {{ scale: 1, duration: 0.18, ease: "power4.in", immediateRender: false }}, {t:.3f});\n'
    was = next(r for r, q in at_row.items() if q == k)
    if was != row:   # he changes places with whoever is in his row
        other = at_row[row]
        js += f'tl.set("#r{k}", {{ zIndex: {20 + j_} }}, {t:.3f});\n'
        for q, to in ((k, row), (other, was)):
            js += f'tl.to("#r{q}", {{ y: {(to - base[q]) * RH}, duration: 0.36, ease: "power2.inOut" }}, {t + 0.1:.3f});\ntl.set("#n{q}", {{ textContent: "{to}" }}, {t + 0.28:.3f});\n'
        at_row[row], at_row[was] = k, other
js += f'tl.fromTo("#sc", {{ scale: 1.4, transformOrigin: "20% 50%" }}, {{ scale: 1, duration: 0.22, ease: "power4.in" }}, {T_END:.3f});\n'
ev = [[rev[k], "whoosh", 0.6] for k in range(1, 5)] + [[lock[k] + 0.3, "stamp", 0.9] for k in range(5)] + [[T_HIT + k * ONE + 0.16, "stamp", 0.7 + 0.07 * k] for k in range(5)] + [[T_HIT + 4 * ONE + 0.2, "ding" if score > 2 else "buzz"], [T_END + 0.2, "impact"], [T_ASK, "pop"]]
html, css2, js2, ev2 = app_strip(OUT, "blind-rank", TOTAL, 110)
write(OUT, "br", css + css2, body + html, js + js2, TOTAL, sorted(ev + ev2, key=lambda e: e[0]), [(T_TRUTH, T_HIT)])
