#!/usr/bin/env python3
"""Trade chain: one phone held upright. The whole screen is the league chat; messages pop in and it scrolls, he types and
deletes, and the number of his guy sits large at the top. build.py <out_dir> [episode.json]"""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, load, need, write

out, ep = load(__file__)
S, start, ask = ep["steps"], ep["start"], ep["ask"]
need(len(S) == 3, "three trades, the second is the one that goes wrong")

A = 'data-layout-allow-overlap data-layout-allow-occlusion data-layout-allow-overflow'
AREA_TOP, AREA_H = 560, 880
AV = {"marcus": "#0a9d6a", "big nick": "#c66a00", "jay": "#7b2fd6", "my cousin": "#d12b4a", "sam": "#0a6fa8"}

css = """
#root { background:#ffffff; }
#glow, #grain, #flash { display:none; }
.f { position:absolute; font-family:"Inter", sans-serif; white-space:nowrap; color:#0b0b0d; }
#bar { position:absolute; left:0; top:0; width:1080px; height:560px; background:#f6f6f8; border-bottom:3px solid #d8d8dd; z-index:5; }
#area { position:absolute; left:0; top:560px; width:1080px; height:880px; overflow:hidden; }
.col { position:absolute; left:0; top:0; width:1080px; }
.m { position:absolute; opacity:0; }
.b { position:absolute; border-radius:46px; font-family:"Inter", sans-serif; font-size:54px; font-weight:500; line-height:70px; padding:18px 38px; white-space:nowrap; }
.them { left:150px; background:#e9e9ee; color:#0b0b0d; }
.me { right:40px; background:#0a84ff; color:#fff; }
.av { position:absolute; left:40px; width:90px; height:90px; border-radius:50%; color:#fff; font:800 44px/90px "Inter", sans-serif; text-align:center; }
.nm { position:absolute; left:170px; top:0; font:600 34px/42px "Inter", sans-serif; color:#77777f; white-space:nowrap; }
.tc { position:absolute; left:150px; width:800px; height:232px; border:3px solid #d8d8dd; border-radius:40px; background:#fff; box-sizing:border-box; color:#0b0b0d; }
.tc div { position:absolute; white-space:nowrap; font-family:"Inter", sans-serif; }
.sys { position:absolute; left:0; width:1080px; text-align:center; font:700 38px/60px "Inter", sans-serif; color:#0a9d45; white-space:nowrap; }
#input { position:absolute; left:0; top:1440px; width:1080px; height:150px; background:#f6f6f8; border-top:3px solid #d8d8dd; z-index:5; }
#field { position:absolute; left:40px; top:24px; width:860px; height:100px; border:3px solid #cfcfd6; border-radius:52px; background:#fff; box-sizing:border-box; }
.typ { position:absolute; color:#0b0b0d; left:36px; top:10px; font:500 50px/74px "Inter", sans-serif; white-space:nowrap; display:none; }
.typ i { display:inline-block; width:5px; height:54px; background:#0a84ff; vertical-align:-10px; margin-left:4px; }
#send { position:absolute; left:932px; top:24px; width:100px; height:100px; border-radius:50%; background:#0a84ff; color:#fff; font:800 60px/96px "Inter", sans-serif; text-align:center; }
#intro { position:absolute; left:0; top:0; width:1080px; height:1920px; background:#fff; z-index:9; }
.full { position:absolute; left:0; top:0; width:1080px; height:1920px; z-index:8; display:none; }
#kb { position:absolute; left:0; top:1590px; width:1080px; height:330px; background:#d3d5db; z-index:5; }
.key { position:absolute; height:88px; border-radius:14px; background:#fff; box-shadow:0 4px 0 #9a9ca3; font:500 46px/88px "Inter", sans-serif; text-align:center; color:#0b0b0d; }
.st { display:none; }
"""

cues, js = [], []
def show(sel, t): js.append(f'tl.set("{sel}", {{ display:"block" }}, {t:.3f});')
def gone(sel, t): js.append(f'tl.set("{sel}", {{ display:"none" }}, {t:.3f});')
def fx(sel, frm, to, t, dur, ease="power3.out"):
    js.append(f'tl.fromTo("{sel}", {{ {frm} }}, {{ {to}, duration:{dur}, ease:"{ease}", immediateRender:false }}, {t:.3f});')

# --- the chat, as columns of messages whose heights are fixed here, so the scroll is exact
cols = {"a": [], "b": []}
def add(col, html, h, mine=False):
    i = len(cols[col])
    y = sum(m[1] for m in cols[col])
    ident = f"{col}{i}"
    cols[col].append((f'<div class="m" id="{ident}" style="top:{y}px;left:0;width:1080px;height:{h}px;transform-origin:{"100%" if mine else "0%"} 100%">{html}</div>', h))
    return ident, y + h

def them(col, who, lines):
    h = 70 * len(lines) + 36
    return add(col, f'<div class="nm" {A}>{E(who)}</div><div class="av" style="top:{44 + h - 90}px;background:{AV.get(who, "#555")}">{E(who[0].upper())}</div>'
                    f'<div class="b them" style="top:44px" {A}>{"<br>".join(map(E, lines))}</div>', h + 70)
def me(col, text):
    return add(col, f'<div class="b me" style="top:0" {A}>{E(text)}</div>', 130, True)
def card(col, get, give):
    rows = (f'<div style="left:38px;top:22px;font-size:32px;font-weight:700;color:#0a9d45" {A}>YOU GET</div>'
            f'<div style="left:38px;top:62px;font-size:52px;font-weight:800" {A}>{E(get["short"])} <span style="color:#77777f;font-weight:600">{get["ppg"]:.1f}</span></div>'
            f'<div style="left:38px;top:132px;font-size:30px;font-weight:700;color:#c7243a" {A}>YOU GIVE</div>'
            f'<div style="left:38px;top:168px;font-size:38px;font-weight:600;line-height:46px;color:#55555c" {A}>{E(give["short"])} {give["ppg"]:.1f}</div>')
    return add(col, f'<div class="tc" style="top:0">{rows}</div>', 256)
def system(col, text, color="#0a9d45"):
    return add(col, f'<div class="sys" style="top:6px;color:{color}" {A}>{E(text)}</div>', 100)

def pop(ident, bottom, col, t, kind="popup", gain=0.9):
    js.append(f'tl.set("#{ident}", {{ opacity:1 }}, {t:.3f});')
    fx(f"#{ident}", "scale:0.86", "scale:1", t, 0.16, "back.out(2.5)")
    js.append(f'tl.to("#col{col}", {{ y:{min(0, AREA_H - 20 - bottom)}, duration:0.2, ease:"power2.out" }}, {t:.3f});')
    if kind:
        cues.append([t, kind, gain])

# --- the big number at the top
states = []
def number(name, ppg, prev, t, loud=False):
    k = len(states)
    color = "#0b0b0d" if prev is None else ("#0a9d45" if ppg >= prev else "#d70022")
    arrow = "" if prev is None else ("▲" if ppg >= prev else "▼")
    states.append(f'<div class="st" id="n{k}"><div class="f" style="left:60px;top:262px;font-size:40px;font-weight:700;color:#77777f" {A}>MY GUY</div>'
                  f'<div class="f" style="left:60px;top:318px;font-size:62px;font-weight:800;line-height:80px" {A}>{E(name)}</div>'
                  f'<div class="f" style="left:60px;top:424px;font-size:36px;font-weight:600;color:#77777f" {A}>points a game</div>'
                  f'<div class="f num" id="v{k}" style="right:50px;top:264px;font-size:190px;font-weight:900;line-height:220px;letter-spacing:-.04em;color:{color};transform-origin:100% 50%" {A}>{ppg:.1f}</div>'
                  f'<div class="f" style="right:60px;top:490px;font-size:40px;font-weight:900;line-height:48px;color:{color}" {A}>{arrow} {"" if prev is None else f"{abs(ppg - prev):.1f}"}</div></div>')
    if k:
        gone(f"#n{k - 1}", t)
    show(f"#n{k}", t)
    fx(f"#v{k}", "scale:0.6", "scale:1", t, 0.22, "back.out(3)")
    if loud:
        fx("#area", "x:-24", "x:0", t, 0.4, "elastic.out(1,0.2)")

typed = []
def typing(text, t, dur, erase=False):
    """He types it a few letters at a time; returns when the last letter is there."""
    steps = [text[:j] for j in range(2, len(text), 3)] + [text]
    if erase:
        steps += [text[:j] for j in range(len(text) - 3, 0, -4)] + [""]
    each = dur / len(steps)
    for j, part in enumerate(steps):
        k = len(typed)
        typed.append(f'<div class="typ" id="y{k}" {A}>{E(part)}<i></i></div>')
        show(f"#y{k}", t + j * each)
        gone(f"#y{k}", t + (j + 1) * each)
        if j % 2 == 0:
            cues.append([t + j * each, "tick", 0.35])
    return t + dur

# --- in order: where it started, then three trades
first = ep["intro"]
number(start["name"], start["ppg"], None, 0)
t = 1.4
gone("#intro", t)
cues.extend([[0.05, "impact", 0.9], [t, "whoosh", 0.8]])

have = start
for n, s in enumerate(S):
    get = s["get"]
    i, b = them("b", s["from"], s["offer"]); pop(i, b, "b", t)
    t += 0.6
    i, b = card("b", get, have); pop(i, b, "b", t, "pop", 0.7)
    t += 0.65
    if s.get("undo"):
        t = typing(s["undo"], t, 0.5, True)
    t = typing(s["say"], t, 0.35)
    i, b = me("b", s["say"]); pop(i, b, "b", t, "popup")
    t += 0.45
    number(get["name"], get["ppg"], have["ppg"], t, n == len(S) - 1)
    cues.append([t, "buzz" if get["ppg"] < have["ppg"] else "ding", 0.9])
    if get["ppg"] < have["ppg"]:
        # the one that hurts takes the whole screen
        on_ = f'tl.set("#hurt", {{ display:"block" }}, {t + 0.15:.3f});'
        js.append(on_); gone("#hurt", t + 1.15)
        fx("#hurtnum", "scale:0.6", "scale:1", t + 0.15, 0.2, "back.out(2.5)")
        fx("#hurt", "x:-34", "x:0", t + 0.35, 0.5, "elastic.out(1,0.2)")
        cues.extend([[t + 0.15, "impact", 1.0], [t + 0.2, "buzz", 0.8]])
        hurt = (have, get)
        t += 1.15
        end = typing(s["after"], t, 0.5)
        i, b = me("b", s["after"]); pop(i, b, "b", end, "pop")
        t = end + 0.55
    else:
        t += 0.6
    have = get

# --- the ask, the dots, the answer
end = typing(ask["text"], t, 0.35)
i, b = me("b", ask["text"]); pop(i, b, "b", end, "pop", 1.0)
t = end + 0.25
dots, dbot = add("b", f'<div class="b them" style="top:0;letter-spacing:.18em" {A}>●●●</div>', 130)
pop(dots, dbot, "b", t, "tick", 0.8)
quiet = [[t + 0.05, t + 0.75]]
t += 0.8
js.append(f'tl.set("#{dots}", {{ opacity:0 }}, {t:.3f});')
cols["b"].pop()  # the answer takes the dots' place
js.append(f'tl.set("#lol", {{ display:"block" }}, {t:.3f});')
fx("#loltext", "scale:0.55", "scale:1", t, 0.2, "back.out(2.6)")
fx("#lol", "x:-40", "x:0", t + 0.2, 0.55, "elastic.out(1,0.2)")
cues.extend([[t, "impact", 1.0], [t + 0.05, "popup", 1.0]])
t += 1.15
gone("#lol", t)
i, b = them("b", ask["who"], [ask["answer"].lower()]); pop(i, b, "b", t, None)
t += 0.15
end = typing(ask["reply"], t, 0.4)
i, b = me("b", ask["reply"]); pop(i, b, "b", end, "pop", 1.0)
t = end + 0.6
# --- the league votes
poll = (f'<div class="tc" style="top:0;left:90px;width:900px;height:420px">'
        f'<div style="left:44px;top:18px;font-size:44px;font-weight:800;line-height:56px" {A}>{E(ep["poll"][0])}</div>'
        f'<div style="left:44px;top:74px;font-size:56px;font-weight:900;line-height:66px" {A}>{E(ep["poll"][1])}</div>'
        f'<div style="left:44px;top:144px;width:806px;height:104px;border:3px solid #0a84ff;border-radius:26px" ></div>'
        f'<div style="left:76px;top:164px;font-size:48px;font-weight:700;line-height:64px" {A}>veto</div>'
        f'<div style="left:44px;top:272px;width:806px;height:104px;border:3px solid #0a84ff;border-radius:26px"></div>'
        f'<div style="left:76px;top:292px;font-size:48px;font-weight:700;line-height:64px" {A}>legit</div></div>')
i, b = add("b", poll, 460)
gone("#n" + str(len(states) - 1), t)
states.append(f'<div class="st" id="fin"><div class="f" style="left:0;width:1080px;text-align:center;top:268px;font-size:170px;font-weight:900;line-height:200px;letter-spacing:-.04em" {A}>'
              f'{start["ppg"]:.1f} → <span style="color:#0a9d45">{have["ppg"]:.1f}</span></div>'
              f'<div class="f" style="left:0;width:1080px;text-align:center;top:482px;font-size:36px;font-weight:600;color:#77777f" {A}>{E(ep["through"])}</div></div>')
show("#fin", t)
pop(i, b, "b", t, "pop", 1.0)
TOTAL = t + 1.4

keys = []
for r, (row, x0) in enumerate((("qwertyuiop", 12), ("asdfghjkl", 64), ("zxcvbnm", 172))):
    for c, ch in enumerate(row):
        keys.append(f'<div class="key" style="left:{x0 + c * 106}px;top:{16 + r * 104}px;width:94px" {A}>{ch}</div>')

h0, h1 = hurt
over = (f'<div id="intro"><div class="f" style="left:0;width:1080px;text-align:center;top:300px;font-size:56px;font-weight:700;line-height:76px" {A}>{E(first[0])}</div>'
        f'<div class="f" style="left:0;width:1080px;text-align:center;top:384px;font-size:84px;font-weight:900;line-height:104px" {A}>{E(start["name"])}</div>'
        f'<div class="f" style="left:0;width:1080px;text-align:center;top:540px;font-size:520px;font-weight:900;line-height:600px;letter-spacing:-.05em" {A}>{start["ppg"]:.1f}</div>'
        f'<div class="f" style="left:0;width:1080px;text-align:center;top:1150px;font-size:52px;font-weight:600;color:#77777f;line-height:70px" {A}>points a game</div>'
        f'<div class="f" style="left:340px;width:400px;text-align:center;top:1290px;font-size:84px;font-weight:900;line-height:150px;background:#0a84ff;color:#fff;border-radius:76px" {A}>{E(first[1])}</div></div>'
        f'<div class="full" id="hurt" style="background:#c1001f"><div class="f" style="left:0;width:1080px;text-align:center;top:470px;font-size:130px;font-weight:900;line-height:160px;color:#fff;opacity:.75" {A}>{h0["ppg"]:.1f} →</div>'
        f'<div class="f" id="hurtnum" style="left:0;width:1080px;text-align:center;top:660px;font-size:520px;font-weight:900;line-height:600px;letter-spacing:-.05em;color:#fff" {A}>{h1["ppg"]:.1f}</div>'
        f'<div class="f" style="left:0;width:1080px;text-align:center;top:1300px;font-size:64px;font-weight:800;line-height:84px;color:#fff" {A}>{E(h1["name"])}. oh no.</div></div>'
        f'<div class="full" id="lol" style="background:#fff"><div id="loltext" style="position:absolute;left:0;top:0;width:1080px;height:1920px">'
        f'<div class="f" style="left:0;width:1080px;text-align:center;top:330px;font-size:470px;font-weight:900;line-height:520px;letter-spacing:-.05em" {A}>{E(ask["answer"].split()[0])}</div>'
        f'<div class="f" style="left:0;width:1080px;text-align:center;top:830px;font-size:560px;font-weight:900;line-height:620px;letter-spacing:-.05em;color:#d70022" {A}>{E(ask["answer"].split()[1])}</div></div></div>')
body = (f'{over}<div id="bar"><div class="f" style="left:56px;top:34px;font-size:38px;font-weight:700">9:41</div>'
        f'<div style="position:absolute;right:56px;top:40px;width:76px;height:34px;border:3px solid #0b0b0d;border-radius:10px"><div style="position:absolute;left:4px;top:4px;width:44px;height:20px;background:#0b0b0d;border-radius:4px"></div></div>'
        f'<div class="f" style="left:44px;top:104px;font-size:76px;color:#0a84ff;line-height:90px">‹</div>'
        f'<div class="f" style="left:0;width:1080px;text-align:center;top:100px;font-size:50px;font-weight:800;line-height:62px" {A}>{E(ep["chat"])}</div>'
        f'<div class="f" style="left:0;width:1080px;text-align:center;top:164px;font-size:32px;color:#77777f;line-height:42px" {A}>{E(ep["members"])}</div>'
        f'<div style="position:absolute;left:0;top:232px;width:1080px;height:3px;background:#d8d8dd"></div>{"".join(states)}</div>'
        f'<div id="area"><div class="col" id="colb">{"".join(m[0] for m in cols["b"])}</div><div class="col" id="cola">{"".join(m[0] for m in cols["a"])}</div></div>'
        f'<div id="input"><div id="field">{"".join(typed)}</div><div id="send">↑</div></div><div id="kb">{"".join(keys)}</div>')

write(out, "trade_chain", css, body, "\n".join(js), TOTAL, {"events": cues, "quiet": quiet})
