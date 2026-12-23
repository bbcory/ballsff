"""Game Day Breakdown: one game before kickoff. Opens on the best player from each side, "who scores more?", then the players to know on each side, where the points
are, a sneaky start, a fade, who's not playing, then the call to action. Scenes with nothing in them are skipped."""
import os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from frame import E, L, W, GOLD, RED, GREEN, BLUE, load, write, header, need, art
from info import BAR, OPEN_CSS, open_script, CSS, player_head, chips, stagger, cta, color, DECK_Y, px_for
from teams import COL, FULL

OUT, S = load(__file__)
A, H = S["away"], S["home"]
ST = S["stars"]
need(len(ST["away"]) >= 2 and len(ST["home"]) >= 2, "game-day needs two players a side")

scenes = []   # (id, duration, html, staggered child ids)
EDGE_GAP, EDGE_HOLD = 3.3, 4.3


def stars_col(side, team):
    rows = "".join(f'<div class="sr" id="s{side}{i}"><span class="sp">{E(p["pos"])}</span><span class="sn" style="font-size:{min(36, px_for(p["name"], 420, 36, 26, 0.6))}px">{E(p["name"])}</span><span class="sv lg">{E(p["proj"])}</span></div>' for i, p in enumerate(ST[side]))
    return f'<div class="col" style="--c:{color(team["code"])}"><div class="ch">{E(team["name"])}</div>{rows}</div>'


scenes.append(("players", 6.0, f'<div class="box"><div class="kick">PLAYERS TO KNOW</div><div class="sub2">Projected PPR points</div>{stars_col("away", A)}{stars_col("home", H)}</div>',
               [f"s{side}{i}" for i in range(3) for side in ("away", "home") if i < len(ST[side])]))
if S.get("edges"):
    lines = "".join(f'<div class="ln" id="e{i}">{E(t)}</div>' for i, t in enumerate(S["edges"]))
    # Each matchup line is about 17 words. One comes in, gets read (EDGE_GAP), then the next; the last one holds
    # EDGE_HOLD. Both at once for 7 seconds was more than anyone could read.
    scenes.append(("edges", 0.7 + EDGE_GAP * (len(S["edges"]) - 1) + EDGE_HOLD + 0.24, f'<div class="box" style="min-height:0"><div class="kick">WHERE THE POINTS ARE</div>{lines}</div>', [f"e{i}" for i in range(len(S["edges"]))]))
# Never "FADE HIM": "fade" is betting slang and street slang for a fight, so over a real player's name it reads
# as gambling or a threat to a moderation system. TikTok removed the Dec 20, 2026 Lions-Vikings video.
for key, label, col in (("sneaky", "SNEAKY START", GREEN), ("fade", "EXPECT LESS", RED)):
    p = S.get(key)
    if p:
        scenes.append((key, 5.0, f'<div class="box" style="--k:{col}"><div class="kick">{label}</div>{player_head(p)}<div class="why" id="w{key}">{E(p["why"])}</div>'
                       f'<div id="c{key}">{chips([{"label": "PROJECTED", "value": p["proj"]}, {"label": "SEASON PPG", "value": p["ppg"]}])}</div></div>', [f"w{key}", f"c{key}"]))
if S.get("outs") or S.get("weather"):
    outs = "".join(f'<div class="ln" id="o{i}"><b>{E(o["name"])}</b> ({E(o["pos"])}, {E(o["team"])}, {E(o["ppg"])} PPG): {E(o["why"])}'
                   + (f'<div class="nx">Next up: {E(o["next"])}, projected {E(o["nextProj"])}</div>' if o.get("next") else "") + '</div>' for i, o in enumerate(S.get("outs", [])))
    wx = f'<div class="ln" id="wx">{E(S["weather"])}</div>' if S.get("weather") else ""
    ids = [f"o{i}" for i in range(len(S.get("outs", [])))] + (["wx"] if S.get("weather") else [])
    scenes.append(("outs", 3.6 + 1.6 * len(ids), f'<div class="box" style="--k:{RED}; min-height:0"><div class="kick">{"NOT PLAYING" if S.get("outs") else "CONDITIONS"}</div>{outs}{wx}</div>', ids))

T_ASK = 1.7
T_HOOK = 3.0
starts, t = [], T_HOOK
for _, d, _, _ in scenes:
    starts.append(t)
    t += d
T_CTA = t
TOTAL = T_CTA + 2.8



def half(side, team, cls):
    p = ST[side][0]
    a, _, b = p["name"].partition(" ")
    names = "".join(f'<div style="font-size:{px_for(t, 400, big, 50, 0.42)}px">{E(t)}</div>' for t, big in ((a, 74), (b, 128)) if t)
    return (f'<div class="hf {cls}" style="--c:{FULL.get(team["code"], "#1f50c8")}"><div class="hin"><img class="ha" src="{art(p)}" alt=""><div class="ht">'
            f'<div class="hm">{E(p["pos"])} · {E(team["name"])}</div><div class="hn lg">{names}</div>'
            f'<div class="hv lg" id="hv{cls}">{E(p["proj"])}<span>PROJECTED</span></div></div></div></div>')


hook = (f'<div id="op" class="clip" data-start="0" data-duration="{T_HOOK:.3f}" style="--o1:#08080a" data-layout-allow-occlusion data-layout-allow-overflow>'
        f'{half("away", A, "a")}{half("home", H, "b")}<div id="obg"></div>'
        f'<div class="hq" id="oin"><div class="oq lg">WHO SCORES MORE?</div>{BAR}</div></div>')
deck = "".join(f'<div class="cd" id="d{i}" style="--c:{GOLD}; --bg:{FULL.get((A, H)[i % 2]["code"], "#1f50c8")}">{html}</div>' for i, (_, _, html, _) in enumerate(scenes))
body = f"""
  {header(S.get("eyebrow", ""), f'<b>{E(S["title_top"])}</b><br>{E(A["code"])} @ {E(H["code"])}')}
  <div id="n" class="lg"></div>
  <div id="deck" class="clip" data-start="{T_HOOK:.3f}" data-duration="{T_CTA - T_HOOK:.3f}" data-layout-allow-occlusion>{deck}</div>
  <div id="cta" class="clip" data-start="{T_CTA:.3f}" data-duration="{TOTAL - T_CTA:.3f}">{cta(S["cta"], S["when"])}</div>
  {hook}
"""
css = CSS + OPEN_CSS + f"""
.hf {{ position:absolute; left:0; width:1080px; height:1000px; overflow:hidden; background:repeating-linear-gradient(115deg, rgba(255,255,255,.09) 0 90px, rgba(0,0,0,.09) 90px 180px), var(--c); }}
.hf.a {{ top:0; }} .hf.b {{ top:960px; height:960px; border-top:14px solid {GOLD}; }}
.hin {{ position:absolute; left:{L}px; width:{W}px; height:420px; display:flex; align-items:center; gap:26px; }}
.a .hin {{ top:340px; }} .b .hin {{ top:40px; }}
.ha {{ width:230px; height:230px; object-fit:contain; flex:none; filter:drop-shadow(0 18px 28px rgba(0,0,0,.5)); }}
.ht {{ min-width:0; flex:1; }}
.hm {{ font-size:34px; font-weight:900; letter-spacing:.04em; }}
.hn {{ line-height:.9; text-shadow:0 6px 22px rgba(0,0,0,.5); }}
.hv {{ font-size:120px; line-height:1; color:{GOLD}; text-shadow:0 6px 22px rgba(0,0,0,.6); opacity:0; }}
.hv span {{ font-family:Inter, sans-serif; font-size:28px; font-weight:900; margin-left:14px; color:#fff; }}
.hq {{ position:absolute; left:{L}px; top:860px; width:{W}px; display:flex; flex-direction:column; align-items:center; }}
.hq .oq {{ margin-top:0; background:#0a0a0c; border:5px solid {GOLD}; }}
.sub2 {{ font-size:28px; font-weight:800; color:rgba(255,255,255,.6); margin-top:-6px; }}
.col {{ margin-top:16px; }}
.nx {{ font-size:32px; color:{GREEN}; margin-top:6px; }}
.ch {{ font-size:28px; font-weight:900; letter-spacing:.1em; text-transform:uppercase; color:var(--c); border-bottom:3px solid var(--c); padding-bottom:4px; }}
.sr {{ display:flex; align-items:center; gap:14px; height:74px; border-bottom:1px solid rgba(255,255,255,.08); }}
.sp {{ font-size:28px; font-weight:900; color:{GOLD}; width:54px; flex:none; }}
.sn {{ flex:1; min-width:0; font-weight:900; white-space:nowrap; overflow:hidden; }}
.sv {{ font-size:60px; flex:none; }}
"""
script = open_script(T_ASK, T_HOOK)
script += f'tl.fromTo("#hva, #hvb", {{ opacity: 0, scale: 2.2 }}, {{ opacity: 1, scale: 1, duration: 0.2, ease: "power4.in" }}, {T_ASK:.3f});\n'
script += f'tl.fromTo("#flash", {{ opacity: 0.5 }}, {{ opacity: 0, duration: 0.3, immediateRender: false }}, {T_ASK + 0.2:.3f});\n'
for i, ((sid, d, _, kids), t) in enumerate(zip(scenes, starts)):
    script += f'tl.set("#d{i}", {{ autoAlpha: 1 }}, {t:.3f});\n'
    script += f'tl.fromTo("#d{i}", {{ x: 90, opacity: 0 }}, {{ x: 0, opacity: 1, duration: 0.32, ease: "back.out(1.8)" }}, {t:.3f});\n'
    script += f'tl.to("#d{i}", {{ x: -90, opacity: 0, duration: 0.22 }}, {t + d - 0.24:.3f});\n'
    script += f'tl.set("#d{i}", {{ autoAlpha: 0 }}, {t + d:.3f});\n'
    script += stagger(kids, t + 0.7, EDGE_GAP if sid == "edges" else min(0.9, (d - 2.6) / max(1, len(kids))))
script += f'tl.fromTo("#cta", {{ opacity: 0, scale: 1.1 }}, {{ opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2)" }}, {T_CTA:.3f});\n'
ev = [[0.05, "impact"], [0.1, f"roll:{T_ASK - 0.1:.2f}"], [T_ASK, "stamp"], [T_ASK + 0.2, "impact"]] + [[t, "whoosh"] for t in starts] + [[T_CTA, "impact"]]
write(OUT, "gd", css, body, script, TOTAL, {"events": ev, "quiet": [[0.1, T_ASK]]})
