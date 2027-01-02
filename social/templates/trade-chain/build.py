#!/usr/bin/env python3
"""One question, then three trades in a league chat, one exchange on screen at a time, big enough to read on a phone. The
second trade hurts and takes the whole screen. The last ask is turned down and the end answers the question.
build.py <out_dir> [episode.json]"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, load, need, write
from bold import app_strip

out, ep = load(__file__)
S, start, goal, ask = ep["steps"], ep["start"], ep["goal"], ep["ask"]
need(len(S) == 3, "three trades")
need(S[1]["get"]["ppg"] < S[0]["get"]["ppg"], "the second trade is the one that hurts")

A = 'data-layout-allow-overlap data-layout-allow-occlusion data-layout-allow-overflow'
BLUE, GREEN, RED, INK, GREY = "#0a6cff", "#0f9d3a", "#c1001f", "#0b0b0d", "#6d6d75"
css = f"""
#root {{ background:#fff; }}
#glow, #grain, #flash {{ display:none; }}
.full {{ position:absolute; left:0; top:0; width:1080px; height:1920px; background:#fff; display:none; }}
.t {{ position:absolute; white-space:nowrap; font-family:"Inter", sans-serif; font-weight:800; line-height:1.25; color:{INK}; }}
.c {{ left:0; width:1080px; text-align:center; }}
.in {{ position:absolute; left:50px; background:#e9e9ee; border-radius:60px; padding:34px 52px; max-width:860px; font:800 84px/1.2 "Inter", sans-serif; color:{INK}; }}
.me {{ position:absolute; right:50px; background:{BLUE}; border-radius:60px; padding:34px 52px; max-width:860px; font:800 84px/1.2 "Inter", sans-serif; color:#fff; white-space:nowrap; }}
"""
cues, js, body = [], [], []
def tfit(s, size, w=1000): return min(size, int(w / max(1, len(s)) / 0.58))
def mine(s): return tfit(s, 84, 700)   # my own bubbles stay on one line
def on(sel, t): js.append(f'tl.set("{sel}", {{ display:"block" }}, {t:.3f});')
def off(sel, t): js.append(f'tl.set("{sel}", {{ display:"none" }}, {t:.3f});')
def pop(sel, t, s=0.82, d=0.22):
    on(sel, t)
    js.append(f'tl.fromTo("{sel}", {{ scale:{s} }}, {{ scale:1, duration:{d}, ease:"back.out(2.2)", immediateRender:false }}, {t:.3f});')
def text(s, top, size, color=INK, extra="", cls="c"):
    return f'<div class="t {cls}" style="top:{top}px;font-size:{size}px;color:{color};{extra}" {A}>{E(s)}</div>'
def screen(ident, html, bg="#fff", show=False):
    body.append(f'<div class="full" id="{ident}" style="background:{bg};{"display:block" if show else ""}">{html}</div>')

def head(player, before):
    """who I have now: the name and the points a game, huge"""
    col, arrow = INK, ""
    if before is not None:
        up = player["ppg"] > before
        col, arrow = (GREEN if up else RED), ("▲ " if up else "▼ ")
    return (f'<div style="position:absolute;left:0;top:0;width:1080px;height:860px;background:#f4f4f6" ></div>'
            + text("my guy", 190, 72, GREY) + text(player["name"], 286, tfit(player["name"], 96))
            + text(f'{player["ppg"]:.1f}', 390, 300, col, "letter-spacing:-.05em")
            + text(f'{arrow}points a game', 750, 72, col if arrow else GREY))

# --- the question
screen("q", text(start["short"], 250, tfit(start["short"], 140)) + text(f'{start["ppg"]:.1f}', 400, 380, INK, "letter-spacing:-.05em")
       + text("↓", 850, 160, GREY) + text(goal["short"] + "?", 1040, tfit(goal["short"] + "?", 140))
       + text(f'{goal["ppg"]:.1f}', 1190, 380, BLUE, "letter-spacing:-.05em") + text(ep["through"], 1650, 44, GREY), show=True)
cues.append([0.05, "impact", 0.9])
t = 2.2
off("#q", t); cues.append([t, "whoosh", 0.8])

have = start
before = None
for n, s in enumerate(S):
    get = s["get"]
    ident = f"x{n}"
    screen(ident,
           f'<div id="{ident}a">{head(have, before)}</div><div id="{ident}b" style="display:none">{head(get, have["ppg"])}</div>'
           + text(s["from"], 900, 72, GREY, "left:90px", "")
           + f'<div class="in" id="{ident}i" {A} style="top:1000px">{E(s["offer"])}</div>'
           + f'<div class="me" id="{ident}m" {A} style="font-size:{mine(s["say"])}px;top:1320px;display:none">{E(s["say"])}</div>'
           + (f'<div class="me" id="{ident}m2" {A} style="font-size:{mine(s.get("after", ""))}px;top:1320px;display:none">{E(s["after"])}</div>' if s.get("after") else ""))
    on(f"#{ident}", t)
    if n:
        off(f"#x{n - 1}", t)
    pop(f"#{ident}i", t); cues.append([t, "pop", 1.0])
    pop(f"#{ident}m", t + 1.25); cues.append([t + 1.25, "popup", 1.0])
    u = t + 1.9
    off(f"#{ident}a", u); on(f"#{ident}b", u)
    down = get["ppg"] < have["ppg"]
    cues.append([u, "buzz" if down else "ding", 0.9])
    if down:
        screen("hurt", text(f'{have["ppg"]:.1f} →', 420, 150, "#ffd6da") + text(f'{get["ppg"]:.1f}', 650, 500, "#fff", "letter-spacing:-.05em")
               + text(get["short"] + ". oh no.", 1290, tfit(get["short"] + ". oh no.", 110), "#fff"), bg=RED)
        on("#hurt", u + 0.5); off("#hurt", u + 2.5)
        js.append(f'tl.fromTo("#hurt", {{ x:-34 }}, {{ x:0, duration:0.5, ease:"elastic.out(1,0.2)", immediateRender:false }}, {u + 0.5:.3f});')
        cues.extend([[u + 0.5, "impact", 1.0], [u + 0.55, "buzz", 0.8]])
        off(f"#{ident}m", u + 2.5)
        pop(f"#{ident}m2", u + 2.5); cues.append([u + 2.5, "pop", 0.8])
        t = u + 3.7
    else:
        t = u + 1.5
    before = have["ppg"]
    have = get

# --- the ask, LOL NO, one angry reply
screen("ask", head(have, before) + f'<div id="aw" style="display:none">{text(ask["who"], 1225, 72, GREY, "left:90px", "")}</div>'
       + f'<div class="me" id="am" {A} style="top:910px;white-space:normal;width:720px">{E(ask["text"])}</div>'
       + f'<div class="in" id="ar" {A} style="top:1330px;display:none">{E(ask["reply"])}</div>')
on("#ask", t); off("#x2", t); pop("#am", t); cues.append([t, "popup", 1.0])
t += 1.3
no = ask["answer"].split()
screen("lol", text(ask["who"] + ":", 240, 96, GREY) + text(no[0], 360, 470, INK, "letter-spacing:-.05em") + text(no[1], 900, 560, RED, "letter-spacing:-.05em"))
pop("#lol", t, 0.6); cues.extend([[t, "impact", 1.0], [t + 0.05, "popup", 1.0]])
t += 1.3
off("#am", t); off("#lol", t)
js.append(f'tl.set("#am", {{ display:"none" }}, {t:.3f});')
on("#aw", t); pop("#ar", t); cues.append([t, "pop", 1.0])
t += 1.2

# --- the answer to the question, and nothing else but the vote
screen("end", text("NO.", 330, 460, RED, "letter-spacing:-.04em")
       + text(ep["poll"][0], 1030, min(96, int(1000 / max(1, len(ep["poll"][0])) / 0.56))) + text(ep["poll"][1], 1180, 110, BLUE))
on("#end", t); off("#ask", t); cues.append([t, "impact", 0.9])
TOTAL = t + 3.0

html, css2, js2, ev2 = app_strip(out, "trade-chain", TOTAL, 1350)
write(out, "trade_chain", css + css2, "\n".join(body) + html, "\n".join(js) + "\n" + js2, TOTAL, {"events": cues + ev2, "quiet": []})
