"""Blind Rank: five players, one at a time, each locked in before the next is seen. Then the list sorts itself into the real order."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import load, need
from bold import E, X, W, YELLOW, GREEN, RED, INK, FREE, full, trim, last, first, gothic, sans, typed, paint, screen, write

OUT, S = load(__file__)
D, ORDER, POS = S["players"], S["order"], str(S["position"]).upper()
need(len(ORDER) == 5 and sorted(o[1] for o in ORDER) == [1, 2, 3, 4, 5], "blind rank needs five players in five places")
truth = sorted(D, key=lambda n: -D[n]["ppg"])
TRUE = {n: i + 1 for i, n in enumerate(truth)}
score = sum(1 for n, s, _ in ORDER if TRUE[n] == s)
ORD = {1: "1st", 2: "2nd", 3: "3rd", 4: "4th", 5: "5th"}

PER = [2.5, 2.1, 2.1, 2.1, 2.4]
rev = [sum(PER[:k]) for k in range(5)]
lock = [rev[k] + PER[k] - 0.62 for k in range(5)]
T_TRUTH = sum(PER)
tell = [T_TRUTH + 0.75 + (5 - s) * 0.5 for s in range(1, 6)]   # from the bottom up: the top of the list last
T_SORT = T_TRUTH + 0.75 + 5 * 0.5 + 0.35
T_END = T_SORT + 0.95
TOTAL = T_END + 2.5
Y0, RH = 934, 104


def face(k, n, say):
    p = D[n]; big = last(n).upper()
    return screen(f"s{k}", rev[k], PER[k], paint(full(p["team"]), trim(p["team"])) +
                  f'<div class="fn" style="top:290px; font-size:{sans(first(n), W, 78)}px">{E(first(n))}</div>'
                  f'<div class="ln" id="ln{k}" style="top:378px; font-size:{gothic(big, 860, 450)}px">{E(big)}</div>' +
                  typed(f"say{k}", (say or f"#{ORDER[k][1]}").lower(), 812, 58, "y"))


def row(k, n, slot):
    ok = TRUE[n] == slot
    return (f'<div class="rw in" id="r{k}" style="top:{Y0 + (slot - 1) * RH}px; height:{RH - 12}px" {FREE}><div class="no" id="n{k}">{slot}</div>'
            f'<div class="nm" style="font-size:{sans(n, 480, 48)}px">{E(n)}</div>'
            f'<div class="tr" id="t{k}"><span class="vl" style="font-size:54px">{D[n]["ppg"]:g}</span><span class="mk" style="background:{GREEN if ok else RED}">{"&#10003;" if ok else "#" + str(TRUE[n])}</span></div></div>')


best = truth[0]; put = next(s for n, s, _ in ORDER if n == best)
closing = [f"{last(best).lower()} was #1 all along.", "i had him " + ORD[put] + "."] if put > 1 else [f"at least i got {last(best).lower()} right."]
if score == 5:
    closing = ["all five. without seeing one."]
body = ("".join(face(k, *(ORDER[k][0], ORDER[k][2])) for k in range(5)) +
        screen("st", T_TRUTH, TOTAL - T_TRUTH, f'<div class="paint" style="background:{YELLOW}"><div class="lit"></div></div>') +
        typed("rule", f"blind ranking 5 {POS}s. no moving them after", 190, 50) +
        typed("real", "ok. points per game so far", 560, 64, clip=(T_TRUTH, T_END - T_TRUTH)) +
        f'<div id="sc" class="clip" data-start="{T_END:.3f}" data-duration="{TOTAL - T_END:.3f}">{score}<i>/5</i></div>' +
        typed("fin", closing, 716, 58, clip=(T_END, TOTAL - T_END)) +
        "".join(f'<div class="slot" id="e{i}" style="top:{Y0 + (i - 1) * RH}px; height:{RH - 12}px" {FREE}>{i}</div>' for i in range(1, 6)) +
        "".join(row(k, o[0], o[1]) for k, o in enumerate(ORDER)))
css = f"""
.slot {{ position:absolute; left:{X}px; width:{W}px; border-radius:20px; background:rgba(0,0,0,.34); color:#fff; font-family:"League Gothic", sans-serif; font-size:72px; line-height:{RH - 12}px; padding-left:26px; box-sizing:border-box; }}
.rw.in {{ opacity:0; }}
.no {{ width:46px; font-family:"League Gothic", sans-serif; font-size:72px; line-height:1; }}
.tr {{ display:flex; align-items:center; gap:14px; opacity:0; }}
.mk {{ min-width:78px; height:66px; border-radius:14px; color:#fff; font-weight:900; font-size:42px; display:flex; align-items:center; justify-content:center; }}
#sc {{ position:absolute; left:{X}px; top:262px; font-family:"League Gothic", sans-serif; font-size:470px; line-height:.92; color:{INK}; }}
#sc i {{ font-style:normal; font-size:230px; opacity:.55; }}
"""
js = ""
for k, (n, slot, _) in enumerate(ORDER):
    t = rev[k]
    if k:
        js += f'tl.fromTo("#ln{k}", {{ x: 160 }}, {{ x: 0, duration: 0.28, ease: "power3.out" }}, {t:.3f});\n'
    js += f'tl.fromTo("#say{k}", {{ opacity: 0, scale: 0.7, transformOrigin: "0% 50%" }}, {{ opacity: 1, scale: 1, duration: 0.2, ease: "back.out(2)" }}, {t + PER[k] - 1.3:.3f});\n'
    js += f'tl.set("#r{k}", {{ opacity: 1 }}, {lock[k]:.3f});\n'
    js += f'tl.fromTo("#r{k}", {{ y: {470 - (Y0 + (slot - 1) * RH)}, scale: 1.1 }}, {{ y: 0, scale: 1, duration: 0.3, ease: "power3.in", immediateRender: false }}, {lock[k]:.3f});\n'
    at = tell[slot - 1]
    js += f'tl.fromTo("#t{k}", {{ opacity: 0, x: 40 }}, {{ opacity: 1, x: 0, duration: 0.2, ease: "back.out(2)" }}, {at:.3f});\n'
    if TRUE[n] != slot:
        js += f'tl.to("#r{k}", {{ y: {(TRUE[n] - slot) * RH}, duration: 0.7, ease: "power3.inOut" }}, {T_SORT:.3f});\n'
        js += f'tl.set("#n{k}", {{ textContent: "{TRUE[n]}" }}, {T_SORT + 0.35:.3f});\n'
js += f'tl.fromTo("#sc", {{ scale: 1.5, transformOrigin: "20% 50%" }}, {{ scale: 1, duration: 0.22, ease: "power4.in" }}, {T_END:.3f});\n'
js += f'tl.fromTo("#fin", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.15 }}, {T_END + 0.5:.3f});\n'
ev = [[rev[k], "whoosh", 0.7] for k in range(1, 5)] + [[lock[k] + 0.28, "stamp", 0.8] for k in range(5)] + [[T_TRUTH, "impact"]]
ev += [[tell[o[1] - 1], "ding" if TRUE[o[0]] == o[1] else "buzz", 0.8] for o in ORDER] + [[T_SORT + 0.1, "swish"], [T_END + 0.2, "impact"], [T_END + 0.2, "crowd:1.6"]]
write(OUT, "br", css, body, js, TOTAL, ev, [(T_TRUTH, T_SORT)])
