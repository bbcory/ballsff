"""Can a random roster go 17-0? Slot-machine spins build a roster (one re-spin allowed), then a 17-game sim."""
import os, sys, json, html, math, random
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib"))
from common import load_spec, write_project, E
from art import face, accent, team as team_of, TEAMS, FACE_CSS
OUT, SPEC = load_spec(__file__)
COL = {k: v[0] for k, v in TEAMS.items()}
SLOTS = ["QB", "RB", "WR", "WR2", "TE"]
SP_IN = SPEC["spins"]   # in spin order: {slot, team, name, number, ovr, ppg, note}; note: bad (gets re-spun) | respin | stuck | ""
SPINS = [(x["slot"], x["team"], x["name"], int(x["ovr"]), x["ppg"], x.get("note", ""), x.get("number")) for x in SP_IN]
SLOT_OF, ptr = [], 0
for x in SPINS:
    SLOT_OF.append(ptr)
    if x[5] != "bad": ptr += 1
assert ptr == 5, "spins must fill QB, RB, WR, WR, TE (a 'bad' spin is replaced by the next one)"
BAD = next((i for i, x in enumerate(SPINS) if x[5] == "bad"), None)
STUCK = next((i for i, x in enumerate(SPINS) if x[5] == "stuck"), None)
RESPIN = BAD + 1 if BAD is not None else None
GAMES = [(g["opp"], g["result"], g["score"]) for g in SPEC["games"]]
assert len(GAMES) == 17 and all(g[1] in ("W", "L") for g in GAMES), "need 17 games with result W or L"
OVR = round(sum(s[3] for s in SPINS if s[5] != "bad") / 5)
W16 = sum(1 for g in GAMES[:16] if g[1] == "W"); WINS = sum(1 for g in GAMES if g[1] == "W"); LOSSES = 17 - WINS
END = SPEC.get("end", {})
E2 = END.get("headline") or ("PERFECT SEASON." if WINS == 17 else "ONE GAME AWAY." if WINS == 16 and GAMES[16][1] == "L" else f"{WINS} WINS.")
SUSP = SPEC.get("suspense") or (f"16-0. ONE GAME FROM HISTORY." if W16 == 16 else f"{W16}-{16 - W16}. ONE GAME LEFT.")
LABELS = []; n = 0
for i, x in enumerate(SPINS):
    pos = "WR" if SLOTS[SLOT_OF[i]] == "WR2" else SLOTS[SLOT_OF[i]]
    if i == RESPIN: LABELS.append(f"RE-SPIN · {pos}")
    else: n += 1; LABELS.append(f"SPIN {n} · {pos}")
LAST_SPIN = len(SPINS) - 1
# ---------------- timing ----------------
T_SPIN0, SPIN_LEN, LAND_HOLD = 2.0, 1.75, 1.35
t = T_SPIN0; spin_t = []
for k, s in enumerate(SPINS):
    spin_t.append(t)
    t += SPIN_LEN + LAND_HOLD + (0.9 if s[5] in ("bad", "stuck") else 0)
T_OVR = t; T_SIM = T_OVR + 1.4
game_t = []; g = T_SIM + 0.5
for i in range(17):
    game_t.append(g); g += 0.36 if i < 11 else (0.6 if i < 16 else 0)
T_SUSP = game_t[15] + 0.6           # "16-0. One game from history."
game_t[16] = T_SUSP + 2.2           # final reveal
T_END = game_t[16] + 1.3
TOTAL = T_END + 6.0

def team_cell(tm, cls=""):
    c, txt, _ = team_of(tm)
    return f'<div class="cell {cls}" data-layout-allow-occlusion style="background:{c};color:{txt}">{tm}</div>'

import random
rnd = random.Random(17)
ALL = list(COL.keys())
strips = []; CELL = 220; NCELL = 30
for k, s in enumerate(SPINS):
    cells = [rnd.choice([x for x in ALL if x != s[1]]) for _ in range(NCELL - 1)] + [s[1]]
    strips.append(f'<div class="strip clip" id="s{k}" data-start="{spin_t[k]:.3f}" data-duration="{(spin_t[k+1] if k+1 < len(SPINS) else T_OVR) - spin_t[k]:.3f}" data-layout-allow-overflow><div class="reel" id="reel{k}" data-layout-allow-occlusion>' + "".join(team_cell(x) for x in cells) + "</div></div>")

def row(k, s):
    return (f'<div class="pick" id="p{k}"><div class="ph" style="border-color:{accent(s[1])}">{face(s[1], s[6], False)}</div>'
            f'<div class="pn"><div class="pnm">{html.escape(s[2])}</div><div class="pmeta">{s[1]} · {s[4]} PPG</div></div>'
            f'<div class="ovr {"low" if s[3] < 80 else ""}">{s[3]}</div></div>')

slot_rows = "".join(f'<div class="slot" id="slot{i}"><div class="pos">{"WR" if n == "WR2" else n}</div><div class="empty" data-layout-allow-occlusion>?</div></div>' for i, n in enumerate(SLOTS))
picks = "".join(row(k, s) for k, s in enumerate(SPINS))
tiles = "".join(f'<div class="tile" id="g{i}"><div class="go">{GAMES[i][0]}</div><div class="gr {GAMES[i][1]}">{GAMES[i][1]} {GAMES[i][2]}</div></div>' for i in range(17))

BAD_JS = "" if BAD is None else f"""// bad pick: shake + red, then the row slides out before the re-spin
tl.fromTo("#p{BAD}", {{ x: 0 }}, {{ x: 10, duration: 0.05, yoyo: true, repeat: 5, ease: "none", immediateRender: false }}, SP[{BAD}] + LEN + 0.6);
tl.fromTo("#redflash", {{ opacity: 0 }}, {{ opacity: 0.22, duration: 0.05, immediateRender: false }}, SP[{BAD}] + LEN + 0.9);
tl.to("#redflash", {{ opacity: 0, duration: 0.35 }}, SP[{BAD}] + LEN + 0.95);
tl.fromTo("#bad .stampbox", {{ scale: 2.2, opacity: 0 }}, {{ scale: 1, opacity: 1, duration: 0.22, ease: "power4.in" }}, SP[{BAD}] + LEN + 0.9);
tl.to("#p{BAD}", {{ opacity: 0, x: -120, duration: 0.3, ease: "power2.in" }}, SP[{BAD + 1}] - 0.3);
"""
STUCK_JS = "" if STUCK is None else f"""tl.fromTo("#stuck .stampbox", {{ scale: 2.2, opacity: 0 }}, {{ scale: 1, opacity: 1, duration: 0.22, ease: "power4.in" }}, SP[{STUCK}] + LEN + 0.9);
tl.fromTo("#p{STUCK}", {{ x: 0 }}, {{ x: 10, duration: 0.05, yoyo: true, repeat: 5, ease: "none", immediateRender: false }}, SP[{STUCK}] + LEN + 0.6);
tl.fromTo("#redflash", {{ opacity: 0 }}, {{ opacity: 0.22, duration: 0.05, immediateRender: false }}, SP[{STUCK}] + LEN + 0.9);
tl.to("#redflash", {{ opacity: 0, duration: 0.35 }}, SP[{STUCK}] + LEN + 0.95);
"""
FINAL_JS = (f"""tl.fromTo("#redflash", {{ opacity: 0 }}, {{ opacity: 0.35, duration: 0.05, immediateRender: false }}, GT[16]);
tl.to("#redflash", {{ opacity: 0, duration: 0.5 }}, GT[16] + 0.05);""" if GAMES[16][1] == "L" else
            f"""tl.fromTo("#flash", {{ opacity: 0 }}, {{ opacity: 0.45, duration: 0.05, immediateRender: false }}, GT[16]);
tl.to("#flash", {{ opacity: 0, duration: 0.6 }}, GT[16] + 0.05);""")
scene = f'''<template>
<style>
#root {{ position:absolute; inset:0; background:#08080a; font-family:Inter, sans-serif; color:#fff; overflow:hidden; }}
#bg1 {{ position:absolute; left:-300px; top:-200px; width:1680px; height:1100px; background:radial-gradient(ellipse at center, rgba(212,175,55,.22), rgba(0,0,0,0) 60%); }}
#bg2 {{ position:absolute; inset:0; background:repeating-linear-gradient(90deg, rgba(255,255,255,.03) 0 2px, transparent 2px 90px); }}
#flash {{ position:absolute; inset:0; background:#fff; opacity:0; }}
#redflash {{ position:absolute; inset:0; background:#e5484d; opacity:0; }}
#hdr {{ position:absolute; left:120px; top:298px; width:660px; }}
#eye {{ display:flex; justify-content:space-between; font-size:26px; font-weight:800; letter-spacing:.14em; color:#d4af37; }}
#title {{ font-family:"League Gothic", sans-serif; font-size:88px; line-height:.92; margin-top:4px; }}
#title b {{ color:#d4af37; font-weight:400; }}
#spinlbl {{ position:absolute; left:120px; top:494px; width:660px; display:flex; justify-content:space-between; font-size:28px; font-weight:800; }}
#spinlbl .r {{ color:#d4af37; }}
#win {{ position:absolute; left:120px; top:536px; width:660px; height:250px; border-radius:22px; overflow:hidden; background:#121215; box-shadow:inset 0 0 0 3px rgba(212,175,55,.7), 0 0 50px rgba(212,175,55,.18); }}
.strip {{ position:absolute; left:0; top:0; width:660px; height:250px; }}
.reel {{ position:absolute; left:0; top:15px; width:660px; }}
.cell {{ height:220px; display:flex; align-items:center; justify-content:center; font-family:"League Gothic", sans-serif; font-size:190px; letter-spacing:.04em; border-bottom:4px solid #08080a; }}
#shade {{ position:absolute; inset:0; background:linear-gradient(180deg, rgba(8,8,10,.85) 0%, rgba(8,8,10,0) 26%, rgba(8,8,10,0) 74%, rgba(8,8,10,.85) 100%); pointer-events:none; }}
#roster {{ position:absolute; left:120px; top:806px; width:660px; }}
.slot {{ position:relative; height:66px; margin-bottom:8px; display:flex; align-items:center; border-radius:14px; background:#141418; border:2px solid rgba(255,255,255,.08); }}
.pos {{ width:74px; text-align:center; font-family:"League Gothic", sans-serif; font-size:44px; color:#d4af37; }}
.empty {{ font-size:30px; font-weight:900; color:rgba(255,255,255,.25); }}
.pick {{ position:absolute; left:120px; width:660px; height:66px; display:flex; align-items:center; padding-left:84px; padding-right:12px; opacity:0; }}
{''.join(f'#p{k} {{ top:{806 + SLOT_OF[k] * 74}px; }} ' for k in range(len(SPINS)))}
.ph {{ width:56px; height:56px; border-radius:50%; overflow:hidden; background:#202024; flex:none; border:2px solid #d4af37; }}
{FACE_CSS}
.pn {{ margin-left:14px; flex:1; }}
.pnm {{ font-size:30px; font-weight:900; line-height:1.05; }}
.pmeta {{ font-size:22px; font-weight:700; color:rgba(255,255,255,.6); }}
.ovr {{ width:84px; height:52px; border-radius:12px; background:#d4af37; color:#111; display:flex; align-items:center; justify-content:center; font-family:"League Gothic", sans-serif; font-size:46px; }}
.ovr.low {{ background:#e5484d; color:#fff; }}
#bad {{ position:absolute; left:120px; top:596px; width:660px; height:130px; display:flex; align-items:center; justify-content:center; }}
.stampbox {{ padding:10px 26px; border:6px solid #e5484d; border-radius:14px; color:#e5484d; font-family:"League Gothic", sans-serif; font-size:84px; background:rgba(8,8,10,.86); transform:rotate(-6deg); }}
#stuck {{ position:absolute; left:120px; top:596px; width:660px; height:130px; display:flex; align-items:center; justify-content:center; }}
#foot {{ position:absolute; left:120px; top:1182px; width:660px; display:flex; justify-content:space-between; align-items:center; }}
#recbox {{ position:absolute; left:0; top:-6px; font-size:28px; font-weight:800; opacity:0; }}
#recbox span {{ font-family:"League Gothic", sans-serif; font-size:64px; color:#fff; margin-left:10px; vertical-align:-6px; font-variant-numeric:tabular-nums; }}
#rs {{ font-size:28px; font-weight:800; padding:8px 18px; border-radius:999px; border:2px solid #d4af37; color:#d4af37; }}
#teamovr {{ font-size:28px; font-weight:800; }}
#teamovr span {{ font-family:"League Gothic", sans-serif; font-size:64px; color:#d4af37; margin-left:10px; vertical-align:-6px; }}
#sim {{ position:absolute; left:120px; top:494px; width:660px; height:300px; }}
#simhdr {{ display:flex; justify-content:space-between; align-items:baseline; }}
#simlbl {{ font-size:26px; font-weight:800; color:#d4af37; letter-spacing:.08em; }}
#rec {{ font-family:"League Gothic", sans-serif; font-size:80px; line-height:.9; font-variant-numeric:tabular-nums; }}
#grid {{ margin-top:10px; display:grid; grid-template-columns:repeat(6, 1fr); gap:6px; }}
.tile {{ height:76px; border-radius:8px; background:#141418; border:1px solid rgba(255,255,255,.1); position:relative; overflow:hidden; }}
.gw {{ position:absolute; left:7px; top:3px; font-size:20px; font-weight:800; color:rgba(255,255,255,.4); }}
.go {{ position:absolute; left:0; right:0; text-align:center; top:6px; font-size:19px; font-weight:800; color:rgba(255,255,255,.55); }}
.gr {{ position:absolute; left:0; right:0; bottom:6px; text-align:center; white-space:nowrap; font-size:22px; font-weight:900; opacity:0; }}
.gr.W {{ color:#7ee787; }} .gr.L {{ color:#ff6b6b; }}
#susp {{ position:absolute; left:120px; top:1178px; width:660px; height:66px; display:flex; align-items:center; justify-content:center; text-align:center; font-size:36px; font-weight:900; color:#d4af37; background:#08080a; }}
#end {{ position:absolute; left:120px; top:494px; width:660px; height:300px; border-radius:24px; background:#0e0e11; border:3px solid {'#d4af37' if WINS == 17 else '#e5484d'}; text-align:center; padding-top:16px; }}
#e1 {{ font-family:"League Gothic", sans-serif; font-size:150px; line-height:.95; color:#fff; }}
#e2 {{ font-size:36px; font-weight:900; color:{'#d4af37' if WINS == 17 else '#ff6b6b'}; letter-spacing:.06em; }}
#e3 {{ font-size:26px; font-weight:700; color:rgba(255,255,255,.7); margin-top:6px; }}
#cta {{ position:absolute; left:120px; top:1180px; width:660px; height:64px; border-radius:16px; background:linear-gradient(90deg, rgba(212,175,55,.3), rgba(212,175,55,.08)); border:2px solid #d4af37; display:flex; flex-direction:column; justify-content:center; text-align:center; }}
#cta1 {{ font-size:28px; font-weight:900; }}
#e4 {{ font-size:24px; font-weight:800; color:#d4af37; margin-top:10px; }}
#cta2 {{ font-size:22px; font-weight:700; color:rgba(255,255,255,.7); }}
</style>
<div id="root" data-composition-id="ep" data-width="1080" data-height="1920">
  <div id="bg1" data-layout-allow-overflow></div><div id="bg2"></div>
  <div id="hdr"><div id="eye"><span>{E(SPEC.get("label", "EPISODE " + str(SPEC.get("episode", 1))))}</span><span>BB SPORTS</span></div>
    <div id="title">CAN A RANDOM ROSTER<br>GO <b>17-0</b>?</div></div>
  <div id="spinlbl" class="clip" data-start="0" data-duration="{T_OVR:.3f}"><span id="spinwhat">SPIN 1 · QB</span><span class="r">1 RE-SPIN · NO TAKE-BACKS</span></div>
  <div id="win" class="clip" data-start="0" data-duration="{T_SIM:.3f}" data-layout-allow-overlap data-layout-allow-occlusion>
    <div class="strip clip" id="s_idle" data-start="0" data-duration="{T_SPIN0:.3f}"><div class="reel" id="reel_idle">{"".join(team_cell(x) for x in ["KC","DET","PHI","DAL","GB","BUF","SF","MIA","BAL","CIN","SEA","MIN","LAC","HOU"])}</div></div>
    {"".join(strips)}
    <div id="shade"></div>
  </div>
  <div id="roster">{slot_rows}</div>
  {picks}
  {f'<div id="bad" class="clip" data-start="{spin_t[BAD] + SPIN_LEN + 0.9:.3f}" data-duration="1.2" data-layout-allow-occlusion><div class="stampbox">{E(SPEC.get("bad_stamp") or f"{SPINS[BAD][3]} OVR? RE-SPIN.")}</div></div>' if BAD is not None else ""}
  {f'<div id="stuck" class="clip" data-start="{spin_t[STUCK] + SPIN_LEN + 0.9:.3f}" data-duration="1.25" data-layout-allow-occlusion><div class="stampbox">{E(SPEC.get("stuck_stamp") or "NO RE-SPINS LEFT")}</div></div>' if STUCK is not None else ""}
  <div id="foot" class="clip" data-start="0" data-duration="{T_SUSP:.3f}"><div id="rs">RE-SPINS: <span id="rsn">1</span></div><div id="recbox">RECORD <span id="rec">0-0</span></div><div id="teamovr">TEAM OVR<span id="ovrn">?</span></div></div>
  <div id="sim" class="clip" data-start="{T_SIM:.3f}" data-duration="{T_END - T_SIM:.3f}">
    <div id="simhdr"><span id="simlbl">SIMMING THE SEASON · 17 GAMES</span></div>
    <div id="grid">{tiles}</div>
  </div>
  <div id="susp" class="clip" data-start="{T_SUSP:.3f}" data-duration="{game_t[16] - T_SUSP:.3f}" data-layout-allow-occlusion>{E(SUSP)}</div>
  <div id="end" class="clip" data-start="{T_END:.3f}" data-duration="{TOTAL - T_END:.3f}" data-layout-allow-occlusion>
    <div id="e1">{WINS}-{LOSSES}</div><div id="e2">{E(E2)}</div><div id="e3">{E(END.get("detail", ""))}</div><div id="e4">{E(END.get("tease", ""))}</div></div>
  <div id="cta" class="clip" data-start="{T_END + 1.6:.3f}" data-duration="{TOTAL - T_END - 1.6:.3f}"><div id="cta1">{E(SPEC.get("cta", "Comment a team. We spin your roster next."))}</div></div>
  <div id="redflash"></div><div id="flash"></div>
</div>
<script>
const tl = gsap.timeline({{ paused: true }});
const SP = {json.dumps(spin_t)}, LEN = {SPIN_LEN}, CELL = {CELL}, NC = {NCELL};
const labels = {json.dumps(LABELS)};
// idle reel drift during hook
tl.fromTo("#reel_idle", {{ y: 0 }}, {{ y: -CELL * 9, duration: {T_SPIN0:.2f}, ease: "none" }}, 0);
tl.fromTo("#title", {{ scale: 1.08 }}, {{ scale: 1, duration: 0.35, ease: "back.out(2)", transformOrigin: "0% 50%" }}, 0);
SP.forEach((t0, k) => {{
  tl.fromTo("#reel" + k, {{ y: 0 }}, {{ y: -CELL * (NC - 1), duration: LEN, ease: "power4.out" }}, t0);
  tl.fromTo("#reel" + k + " .cell:last-child", {{ scale: 1 }}, {{ scale: 1.08, duration: 0.18, ease: "power2.out", yoyo: true, repeat: 1 }}, t0 + LEN);
  tl.fromTo("#flash", {{ opacity: 0 }}, {{ opacity: 0.18, duration: 0.05 }}, t0 + LEN);
  tl.to("#flash", {{ opacity: 0, duration: 0.3 }}, t0 + LEN + 0.05);
  tl.fromTo("#p" + k, {{ opacity: 0, x: 80, scale: 0.9 }}, {{ opacity: 1, x: 0, scale: 1, duration: 0.32, ease: "back.out(2)" }}, t0 + LEN + 0.25);
}});
// label text swaps (deterministic onUpdate reading timeline time)
const lab = document.getElementById("spinwhat");
const ctl = {{ v: 0 }};
tl.fromTo(ctl, {{ v: 0 }}, {{ v: 1, duration: {T_OVR:.3f}, ease: "none", onUpdate: () => {{
  const t = tl.time(); let k = 0; SP.forEach((s, i) => {{ if (t >= s - 0.05) k = i; }}); lab.textContent = labels[k];
  document.getElementById("rsn").textContent = {"t >= SP[%d] - 0.05 ? \"0\" : \"1\"" % RESPIN if RESPIN is not None else "\"1\""};
}} }}, 0);
{BAD_JS}{STUCK_JS}// team ovr count
const ov = {{ v: 0 }};
tl.fromTo(ov, {{ v: 0 }}, {{ v: {OVR}, duration: 0.9, ease: "power2.out", immediateRender: false, onUpdate: () => document.getElementById("ovrn").textContent = Math.round(ov.v) }}, {T_OVR:.3f});
tl.fromTo("#teamovr span", {{ scale: 1 }}, {{ scale: 1.25, duration: 0.15, yoyo: true, repeat: 1, ease: "power2.out", transformOrigin: "50% 60%" }}, {T_OVR + 0.9:.3f});
tl.to("#win", {{ opacity: 0, y: -30, duration: 0.3, ease: "power2.in" }}, {T_SIM - 0.32:.3f});
tl.to("#spinlbl", {{ opacity: 0, duration: 0.2 }}, {T_OVR - 0.2:.3f});
// sim
const GT = {json.dumps(game_t)}, RES = {json.dumps([g_[1] for g_ in GAMES])};
tl.to("#rs", {{ opacity: 0, duration: 0.2 }}, {T_SIM - 0.2:.3f});
tl.fromTo("#recbox", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.25 }}, {T_SIM:.3f});
tl.fromTo("#sim", {{ opacity: 0, y: 30 }}, {{ opacity: 1, y: 0, duration: 0.35, ease: "power3.out" }}, {T_SIM:.3f});
GT.forEach((t0, i) => {{
  tl.fromTo("#g" + i, {{ scale: 0.7, backgroundColor: "#141418" }}, {{ scale: 1, backgroundColor: RES[i] === "W" ? "#123a1d" : "#4a1416", duration: 0.2, ease: "back.out(3)", immediateRender: false }}, t0);
  tl.fromTo("#g" + i + " .gr", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.12 }}, t0);
}});
const rc = {{ v: 0 }};
tl.fromTo(rc, {{ v: 0 }}, {{ v: 1, duration: {T_END - T_SIM:.3f}, ease: "none", onUpdate: () => {{
  const t = tl.time(); let w = 0, l = 0; GT.forEach((g, i) => {{ if (t >= g) RES[i] === "W" ? w++ : l++; }});
  document.getElementById("rec").textContent = w + "-" + l;
}} }}, {T_SIM:.3f});
tl.fromTo("#susp", {{ opacity: 0, scale: 0.9 }}, {{ opacity: 1, scale: 1, duration: 0.3, ease: "back.out(2)" }}, {T_SUSP:.3f});
tl.fromTo("#g16", {{ boxShadow: "0 0 0 0 rgba(212,175,55,0)" }}, {{ boxShadow: "0 0 0 4px rgba(212,175,55,1)", duration: 0.25, yoyo: true, repeat: 7, ease: "sine.inOut" }}, {T_SUSP:.3f});

{FINAL_JS}
// end
tl.fromTo("#end", {{ opacity: 0, scale: 1.3 }}, {{ opacity: 1, scale: 1, duration: 0.3, ease: "power4.in" }}, {T_END:.3f});
tl.fromTo("#e2", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.25 }}, {T_END + 0.5:.3f});
tl.fromTo("#e3", {{ opacity: 0 }}, {{ opacity: 1, duration: 0.25 }}, {T_END + 0.9:.3f});
tl.fromTo("#cta", {{ opacity: 0, y: 30 }}, {{ opacity: 1, y: 0, duration: 0.35, ease: "back.out(2)" }}, {T_END + 1.6:.3f});
window.__timelines["ep"] = tl;
</script>
</template>'''
# cell-pass ticks for power4.out: p = 1-(1-u)^4 ; cell k passes when p = k/(NC-1)
ticks = []
for t0 in spin_t:
    for k in range(1, NCELL):
        u = 1 - (1 - k / (NCELL - 1)) ** 0.25
        ticks.append(round(t0 + u * SPIN_LEN, 4))
cues = {"total": TOTAL, "spins": spin_t, "len": SPIN_LEN, "ticks": ticks, "bad": [spin_t[i] + SPIN_LEN + 0.9 for i in (BAD, STUCK) if i is not None],
        "ovr": T_OVR, "sim": T_SIM, "games": game_t, "res": [g_[1] for g_ in GAMES], "susp": T_SUSP, "end": T_END}
cues.pop("total"); write_project(OUT, "ep", scene, TOTAL, cues)
