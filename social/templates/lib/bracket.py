"""The two random brackets in one look: Random Week (one reel, one week for both men) and Random Year (a reel each, a year of his own
career each). A reel spins, the two men's points race up in their own panels, the bracket fills below, a pause to call the final.

Cory, Jan 2 2027: the best of his TikToks, so the names and the gold stay. The first picture is already a spin, everything is large and
above TikTok's bar, every matchup has its own pace (a close one slow, a blowout short). After the reviews the same day: the rule stands
large where the bracket will be for the first two seconds, a number only ever climbs to its result, both names beside WHO WINS IT?, the
champion stays sharp with the app's name as a strip under him, and confetti falls only where nothing is written."""
import json, os, random, shutil, sys
import teams
from frame import need
from bold import E, FREE, full, trim, shade, last, first, gothic, shirt, fonts, write

HERE = os.path.dirname(os.path.abspath(__file__))
GOLD, INK, GREY = "#f2c230", "#15120a", "#33322f"
SAID = {"bye": "ON BYE", "out": "WAS OUT", "none": "NO STATS"}
ORDER1 = [0, 7, 3, 4, 1, 6, 2, 5]   # the bracket from top to bottom
LEAD, CALL, STRIP = 0.12, 1.5, 1.5   # the pause before the final; how long the app's name stands at the end
RH = 280

# How a number runs up. It only climbs, and it never shows more than the result (tests/post-agent-templates-lint.test.ts runs this).
RUSH = """const rush = (kind, u, me, other) => {
  if (u >= 1) return me;
  const x = 1 - u, out = 1 - Math.pow(x, 2.4);
  const part = kind === "close" ? out + 0.06 * Math.sin(u * 11) * x * x * (me > other ? -1 : 1)
    : kind === "rout" && me <= other ? Math.min(1, out * 1.9) : me > other ? Math.pow(out, 1.15) : out;
  return Math.max(0, Math.min(me, me * part));
};
"""


def make(out_dir, s, template, years=False):
    # Navy, as New England plays; the other videos have them in red.
    teams.FULL["NE"], teams.ACCENT["NE"] = "#12356b", "#c8102e"
    P, CH = s["players"], s["champ"]
    LOG = [g[:6] for g in s["log"]]
    need(len(P) == 8 and len(LOG) == 7 and LOG[6][5] == CH, "the bracket needs eight players and seven matchups")
    OFF = s.get("off") or [None] * 7
    WORE = [g[6] for g in s["log"]] if years else [[P[g[0]]["team"], P[g[1]]["team"]] for g in LOG]   # whom each played for
    spins = [g[2] if years else [g[2]] for g in LOG]
    sides = "lr" if years else "m"
    lo, hi = (int(s["since"]), int(s["last"])) if years else (1, int(s.get("through") or max([g[2] for g in LOG] + [14])))
    early = 0.5 if years else 0.0   # his reel stops this much before the other's
    rnd = random.Random(sum(sum(w) * (k + 3) * 977 for k, w in enumerate(spins)))
    near, far = (20, 130) if years else (3.05, 14.95)
    pos = str(s["position"]).upper()
    title = f"{pos}s SINCE {lo}" if years else f'{s.get("season", "")} {pos}s'.strip()

    def kind(k):
        """What sort of matchup it is: that decides how long it takes and what is said at the end."""
        gap = abs(LOG[k][3] - LOG[k][4])
        return "off" if OFF[k] else "close" if gap < near else "rout" if gap > far else "fair"

    KIND = [kind(k) for k in range(7)]
    SPIN = [1.75] + [1.35] * 3 + [1.45] * 2 + [1.9] if years else [1.6] + [0.95] * 3 + [1.1] * 2 + [1.7]
    RACE = {"close": 1.45, "fair": 0.9, "rout": 0.65, "off": 0.6}
    HOLD = {"close": 1.05, "fair": 0.95, "rout": 0.85, "off": 1.2}
    CHAMP = 3.5

    def plan(f):
        """Where everything is, with races and pauses times f."""
        t, at, call = 0.0, [], 0.0
        for k in range(7):
            if k == 6:
                call = t
                t += CALL
            spin = t if k in (0, 6) else t + LEAD
            stop = spin + SPIN[k]
            race = stop + 0.18
            done = race + RACE[KIND[k]] * f * (1.15 if k == 6 else 1)
            at.append(dict(t=t, spin=spin, stop=stop, race=race, done=done))
            t = done + HOLD[KIND[k]] * f * (1.1 if k == 6 else 1) + (0.5 if k == 6 else 0)
        return at, call, t, t + CHAMP

    f = 1.0
    while plan(f)[3] > 29.6 and f > 0.7:   # several close ones in one bracket: still under 30 s
        f -= 0.02
    AT, T_CALL, T_CH, TOTAL = plan(f)
    RULE = 2.3   # the rule is read while the first reel runs

    # ── the reels ──
    strips, cues = {x: "" for x in sides}, []
    for k, values in enumerate(spins):
        a = AT[k]
        for side, y in zip(sides, values):
            dur = SPIN[k] - (early if side == "l" else 0)
            n = round(13 * dur)
            seq = []
            for i in range(n):
                seq.append(rnd.choice([x for x in range(lo, hi + 1) if x != (seq[-1] if seq else 0) and not (i == n - 1 and x == y)]))
            seq += [y, rnd.randint(lo, hi)]
            strips[side] += f'<div class="strip" id="rl{k}{side}">' + "".join(f"<div>{x if years else f'WEEK {x}'}</div>" for x in seq) + "</div>"
            a["n" + side], a["d" + side] = n, dur
            # each one that goes by clicks; slower and slower (power3.out: part = 1 - (1 - u) ^ 4)
            cues += [round(a["spin"] + (1 - (1 - i / n) ** 0.25) * dur, 3) for i in range(1, n)]
    arrows = "" if years else '<div class="ar l"></div><div class="ar r"></div>'
    reels = "".join(f'<div class="reel {x}" id="reel{x}" {FREE}><div class="win" {FREE}>{strips[x]}</div><div class="shd"></div>{arrows}</div>' for x in sides)

    # ── the two panels of a matchup ──
    def back(team, name, number, width):
        svg = shirt(team, name, number, width)
        return svg.replace('font-size="150"', 'font-size="128"') if years else svg   # ('07 is wider than a number)

    short = lambda y: f"'{y % 100:02d}"
    number = lambda m: "" if m.get("number") in (None, "") else m["number"]   # (0 is a number somebody wears)

    def panel(k, side, p):
        m, i = P[p], "lr".index(side)
        c, nm = full(WORE[k][i]), last(m["name"]).upper()
        bar = f'<div class="bar" id="b{k}{side}" style="background:linear-gradient(180deg, {shade(c, 1.22)}, {c})"></div>'
        gone = OFF[k] and OFF[k]["who"] == p
        stamp = f'<div class="stamp" id="st{k}{side}">{SAID.get(OFF[k]["why"], "NO STATS")}</div>' if gone else ""
        if years:   # until the reel stops he is nobody's; then he is the man of that year, in that team's color
            fn = first(m["name"]).upper()
            art = (f'<div class="js2 gr">{back("XX", m["name"], "?", 214)}</div><div class="on" id="o{k}{side}" style="background:{shade(c, .34)}">{bar}'
                   f'<div class="js2">{back(WORE[k][i], m["name"], short(spins[k][i]), 214)}</div></div><div class="fn2" style="font-size:{gothic(fn, 236, 74)}px">{E(fn)}</div>')
        else:
            art = f'{bar}<div class="js2">{back(WORE[k][i], m["name"], number(m), 214)}</div>'
        under = f'{m["years"]} YEARS' if years else f'{m["ppg"]:.1f} A GAME'
        return (f'<div class="pn {side}" id="p{k}{side}" style="background:{GREY if years else shade(c, .34)}">{art}<div class="sd2">#{p + 1}</div>'
                f'<div class="nm2" style="font-size:{gothic(nm, 440, 104)}px">{E(nm)}</div><div class="pg" id="g{k}{side}">{under}</div><div class="pt2" id="s{k}{side}">0.0</div><div class="ag" id="h{k}{side}">PPR</div><div class="veil" id="v{k}{side}"></div>{stamp}</div>')

    def verdict(k):
        """The word on the loser when it stops: how close, how far, or who nobody had."""
        a, b, _, pa, pb, win = LOG[k]
        if OFF[k]:
            return ""
        gap = abs(pa - pb)
        if gap < 0.05:
            return f"TIE. #{min(a, b) + 1} GOES ON"
        if min(pa, pb) == 0:
            return "PLAYED. GOT 0"
        return f"BY {gap:.1f}" if KIND[k] in ("close", "rout") else "UPSET" if win > (b if win == a else a) else ""

    duels = ""
    for k, (a, b, _, pa, pb, win) in enumerate(LOG):
        until = T_CH if k == 6 else AT[k + 1]["t"] if k < 5 else T_CALL
        from_ = T_CALL if k == 6 else AT[k]["t"]
        word, side = verdict(k), "r" if win == a else "l"
        duels += (f'<div class="du clip" id="d{k}" data-start="{from_:.3f}" data-duration="{until - from_:.3f}" {FREE}>{panel(k, "l", a)}{panel(k, "r", b)}' +
                  (f'<div class="word {side} {"up" if word == "UPSET" else ""}" id="w{k}" style="font-size:{gothic(word, 400, 132)}px">{word}</div>' if word else "") + "</div>")

    # ── the bracket below ──
    Y0, RW = 1038, 66
    y1 = {p: Y0 + i * RW for i, p in enumerate(ORDER1)}
    y2 = [(y1[ORDER1[2 * i]] + y1[ORDER1[2 * i + 1]]) / 2 - 4 for i in range(4)]
    y3 = [(y2[0] + y2[1]) / 2, (y2[2] + y2[3]) / 2]
    C1, C2, C3 = ((50, 346), (420, 262), (706, 248)) if years else ((50, 318), (408, 262), (708, 246))
    won = [g[5] for g in LOG]

    def cell(id_, p, x, w, y, h, seed=True):
        whole, c = P[p]["name"], full(P[p]["team"])
        nm = (whole if years and seed else f"{whole[0]}. {last(whole)}" if years else last(whole)).upper()
        edge = trim(P[p]["team"])
        return (f'<div class="ce" id="{id_}" style="left:{x}px; top:{y:.0f}px; width:{w}px; height:{h}px; background:{shade(c, .62)}; border-left:10px solid {edge if edge != "#ffffff" else shade(c, 1.3)}">' +
                (f'<i>{p + 1}</i>' if seed else "") + f'<span style="font-size:{gothic(nm, w - (84 if seed else 34), h - 5)}px">{E(nm)}</span></div>')

    r1, m2, r2 = C1[0] + C1[1], (C1[0] + C1[1] + C2[0]) // 2, C2[0] + C2[1]
    m3 = (r2 + C3[0]) // 2
    lines = "".join(f'<path d="M{r1} {y1[ORDER1[2 * i]] + 29} H{m2} V{y1[ORDER1[2 * i + 1]] + 29} H{r1} M{m2} {y2[i] + 33} H{C2[0]}"/>' for i in range(4))
    lines += "".join(f'<path d="M{r2} {y2[2 * i] + 33} H{m3} V{y2[2 * i + 1] + 33} H{r2} M{m3} {y3[i] + 33} H{C3[0]}"/>' for i in range(2))
    hole = lambda col, y: f'<div class="ho" style="left:{col[0]}px; top:{y:.0f}px; width:{col[1]}px; height:67px"></div>'
    below = (f'<div id="br" {FREE}><svg id="ln" viewBox="0 0 1080 1920" width="1080" height="1920"><g fill="none" stroke="{GOLD}" stroke-opacity=".6" stroke-width="5">{lines}</g></svg>' +
             "".join(cell(f"a{p}", p, *C1, y1[p], 59) for p in ORDER1) + "".join(hole(C2, y) for y in y2) + "".join(hole(C3, y) for y in y3) +
             "".join(cell(f"n{i}", won[i], *C2, y2[i], 67, False) for i in range(4)) + "".join(cell(f"n{4 + i}", won[4 + i], *C3, y3[i], 67, False) for i in range(2)) + "</div>")

    # ── the rule, where the bracket will be ──
    said = [title, f"ONE RANDOM {'YEAR' if years else 'WEEK'}", "EACH" if years else "DECIDES IT"]
    rule = (f'<div class="clip" id="rule" data-start="0" data-duration="{RULE:.3f}" {FREE}>' +
            "".join(f'<div style="top:{20 + i * 160}px; font-size:{gothic(x, 700 if i == 0 else 1040, 168)}px">{x}</div>' for i, x in enumerate(said)) + '<b>PPR</b></div>')

    # ── the pause before the final: who against whom ──
    def tile(p):
        m = P[p]
        rows = [first(m["name"]).upper(), last(m["name"]).upper()] if years else [f"#{p + 1}", last(m["name"]).upper()]
        return (f'<div class="tl" style="background:{GREY if years else full(m["team"])}">' + "".join(f'<u style="font-size:{gothic(x, 276, 116)}px">{E(x)}</u>' for x in rows if x) + "</div>")

    ask = f'<div id="ask" {FREE}>{tile(LOG[6][0])}<div class="q"><b>WHO</b><b>WINS IT?</b></div>{tile(LOG[6][1])}</div>'

    # ── the champion ──
    fa, _, _, fpa, fpb, _ = LOG[6]
    i = 0 if CH == fa else 1
    c, loser, team = P[CH], P[LOG[6][1 - i]], WORE[6][i]
    cc, score = full(team), f"{max(fpa, fpb):.1f} TO {min(fpa, fpb):.1f}"
    if years:   # one sentence from top to bottom: '07 RANDY MOSS / BEAT '15 CALVIN JOHNSON
        c0, big, c3 = score, f"{short(spins[6][i])} {c['name']}".upper(), f"BEAT {short(spins[6][1 - i])} {loser['name']}".upper()
    else:
        c0, big, c3 = f"#{CH + 1} SEED", last(c["name"]).upper(), f"{score} IN WEEK {LOG[6][2]}"
    champ = (f'<div class="clip" id="ch" data-start="{T_CH:.3f}" data-duration="{TOTAL - T_CH:.3f}" {FREE}><div class="cb" style="background:linear-gradient(160deg, {shade(cc, 1.2)}, {shade(cc, .5)})">'
             f'<div class="cj" id="cj">{back(team, c["name"], short(spins[6][i]) if years else number(c), 430)}</div><div class="c1">CHAMPION</div><div class="c0" style="font-size:{gothic(c0, 480, 118)}px">{c0}</div>'
             f'<div class="c2" id="c2" style="font-size:{gothic(big, 916, 290)}px">{E(big)}</div><div class="c3" style="font-size:{gothic(c3, 916, 104)}px">{E(c3)}</div></div></div>')
    # Confetti only where nothing is written: the two edges, right of the bracket, and the floor.
    falls = [(4 + (q * 7) % 16 if q % 2 else 1042 + (q * 5) % 12, -60 - (q * 211) % 1100) for q in range(16)] + [(964 + (q * 31) % 90, 700 - (q * 173) % 900) for q in range(8)]
    pops = [(40 + (q * 389) % 980, 1590 + (q * 71) % 190) for q in range(22)]
    conf = "".join(f'<i class="cf" id="cf{q}" style="left:{x}px; background:{(GOLD, "#fff", shade(cc, 1.5))[q % 3]}"></i>' for q, (x, _) in enumerate(falls + pops))
    conf = f'<div class="clip" id="cfs" data-start="{T_CH:.3f}" data-duration="{TOTAL - T_CH:.3f}" {FREE}>{conf}</div>'

    # ── the app's name, a small strip under the champion ──
    words = json.load(open(os.path.join(HERE, "outro", "words.json"), encoding="utf-8"))
    own, strip, T_ST = template in words["strip"], "", TOTAL - STRIP
    if own:
        os.makedirs(f"{out_dir}/assets", exist_ok=True)
        shutil.copy(os.path.join(HERE, "..", "..", "..", "public", "brand", "logo-mark-512.png"), f"{out_dir}/assets/coin.png")
        line = words["lines"][words["templates"][template]]
        strip = (f'<div class="clip" id="app" data-start="{T_ST:.3f}" data-duration="{STRIP:.3f}" {FREE}><img src="assets/coin.png" width="150" height="150" alt=""/>'
                 f'<div><p>{E(line)}</p><h3>{E(words["name"])}</h3><p>{E(words["where"])}</p></div></div>')

    spans = [(0, AT[4]["t"], "ROUND 1"), (AT[4]["t"], T_CALL, "SEMIFINALS"), (T_CALL, TOTAL, "THE FINAL")]
    subs = "".join(f'<div class="sub clip" id="sb{i}" data-start="{x:.3f}" data-duration="{y - x:.3f}"><span>{title}</span><b>{t}</b></div>' for i, (x, y, t) in enumerate(spans))
    body = f'<div id="gold"></div>{conf}<div id="ttl">RANDOM {"YEAR" if years else "WEEK"} <b>BRACKET</b></div>{subs}{reels}{ask}{duels}{below}{rule}{champ}{strip}'
    wide = 480 if years else 980
    G = 'font-family:"League Gothic", sans-serif;'
    css = fonts(out_dir, ("barlow-condensed-latin-700.woff2", "Barlow Condensed", 700)) + f"""
#root {{ background:#0c0b10; }}
#gold {{ position:absolute; inset:0; background:repeating-linear-gradient(118deg, rgba(242,194,48,.075) 0 34px, transparent 34px 92px), linear-gradient(180deg, #2b2208 0%, #14110c 46%, #1d1708 100%); }}
#ttl {{ position:absolute; left:50px; top:84px; white-space:nowrap; {G} font-size:134px; line-height:1; color:#fff; }} #ttl b {{ font-weight:400; color:{GOLD}; }}
.sub {{ position:absolute; left:50px; top:216px; width:980px; height:62px; display:flex; justify-content:space-between; white-space:nowrap; {G} font-size:64px; line-height:62px; color:#fff; letter-spacing:.01em; }} .sub b {{ font-weight:400; color:{GOLD}; }}
.reel {{ position:absolute; left:50px; top:292px; width:{wide}px; height:{RH}px; }} .reel.r {{ left:550px; }}
.win {{ position:absolute; inset:0; overflow:hidden; border-radius:26px; background:#fbf4de; }}
.strip {{ position:absolute; left:0; top:0; width:{wide}px; opacity:0; }} .strip div {{ height:{RH}px; line-height:{RH + 6}px; text-align:center; white-space:nowrap; {G} font-size:262px; color:{INK}; }}
.shd {{ position:absolute; inset:0; border-radius:26px; border:12px solid {GOLD}; box-sizing:border-box; background:linear-gradient(180deg, rgba(20,14,0,.72) 0%, rgba(20,14,0,0) 30%, rgba(255,255,255,.16) 50%, rgba(20,14,0,0) 70%, rgba(20,14,0,.72) 100%); }}
.ar {{ position:absolute; top:{RH // 2 - 38}px; width:0; height:0; border:38px solid transparent; }} .ar.l {{ left:0; border-left-color:{GOLD}; }} .ar.r {{ right:0; border-right-color:{GOLD}; }}
#ask {{ position:absolute; left:50px; top:292px; width:980px; height:{RH}px; border-radius:26px; border:12px solid {GOLD}; box-sizing:border-box; overflow:hidden; opacity:0; display:flex; background:#fbf4de; {G} white-space:nowrap; text-align:center; }}
.tl {{ width:300px; color:#fff; display:flex; flex-direction:column; justify-content:center; align-items:center; }} .tl u {{ text-decoration:none; line-height:1.04; text-shadow:0 4px 0 rgba(0,0,0,.35); }}
.q {{ flex:1; display:flex; flex-direction:column; justify-content:center; color:#8a6400; }} .q b {{ font-weight:400; font-size:132px; line-height:.94; }}
#rule {{ position:absolute; left:50px; top:1030px; width:980px; height:534px; border-radius:26px; background:{GOLD}; color:{INK}; {G} white-space:nowrap; }} #rule div {{ position:absolute; left:34px; height:170px; line-height:172px; }}
#rule b {{ position:absolute; right:30px; top:34px; font-weight:400; font-size:120px; line-height:1; background:{INK}; color:{GOLD}; border-radius:16px; padding:8px 24px; }}
.du {{ position:absolute; left:0; top:590px; width:1080px; height:430px; }}
.pn {{ position:absolute; top:0; width:480px; height:430px; border-radius:26px; overflow:hidden; color:#fff; box-sizing:border-box; }} .pn.l {{ left:50px; }} .pn.r {{ left:550px; }}
.bar {{ position:absolute; left:0; right:0; bottom:0; height:430px; transform-origin:50% 100%; }} .on {{ position:absolute; inset:0; opacity:0; }} .gr svg path {{ fill:#6b6a66; }}
.js2 {{ position:absolute; right:8px; top:-4px; }} .sd2 {{ position:absolute; left:24px; top:14px; {G} font-size:112px; line-height:1; color:{GOLD}; text-shadow:0 4px 0 rgba(0,0,0,.35); }}
.fn2 {{ position:absolute; left:24px; top:128px; height:74px; line-height:78px; white-space:nowrap; {G} text-shadow:0 4px 0 rgba(0,0,0,.35); }}
.nm2 {{ position:absolute; left:24px; top:196px; height:96px; line-height:100px; white-space:nowrap; {G} text-shadow:0 5px 0 rgba(0,0,0,.35); }}
.pg, .pt2, .ag {{ position:absolute; left:24px; white-space:nowrap; {G} line-height:1; }} .pg {{ top:314px; font-size:84px; opacity:.92; }} .pt2 {{ top:280px; font-size:164px; opacity:0; font-variant-numeric:tabular-nums; text-shadow:0 6px 0 rgba(0,0,0,.35); }}
.ag {{ left:auto; right:22px; top:350px; font-size:74px; opacity:0; }}
.veil {{ position:absolute; inset:0; background:#08070a; opacity:0; }}
.stamp, .word {{ position:absolute; {G} line-height:1; white-space:nowrap; opacity:0; }}
.stamp {{ left:50%; top:262px; font-size:134px; padding:4px 26px; background:#e5383b; color:#fff; border-radius:14px; }}
.word {{ top:28px; width:440px; text-align:center; color:{INK}; background:{GOLD}; border-radius:14px; padding:6px 0; box-sizing:border-box; }} .word.l {{ left:70px; }} .word.r {{ left:570px; }} .word.up {{ background:#e5383b; color:#fff; }}
#br, #ln {{ position:absolute; left:0; top:0; width:1080px; height:1920px; }}
.ce {{ position:absolute; box-sizing:border-box; border-radius:10px; color:#fff; display:flex; align-items:center; white-space:nowrap; {G} overflow:hidden; }} .ce i {{ font-style:normal; width:50px; text-align:center; font-size:52px; color:{GOLD}; }} .ce span {{ padding-left:10px; line-height:1; }}
.ho {{ position:absolute; box-sizing:border-box; border-radius:10px; border:4px dashed rgba(242,194,48,.34); }}
#ch {{ position:absolute; left:0; top:0; width:1080px; height:1920px; overflow:hidden; }} .cb {{ position:absolute; left:50px; top:292px; width:980px; height:728px; border-radius:30px; border:12px solid {GOLD}; box-sizing:border-box; overflow:hidden; color:#fff; {G} white-space:nowrap; }}
.cj {{ position:absolute; right:10px; top:-4px; }} .c1 {{ position:absolute; left:28px; top:26px; font-size:152px; line-height:1; color:{GOLD}; text-shadow:0 6px 0 rgba(0,0,0,.35); }} .c0 {{ position:absolute; left:30px; top:190px; line-height:1; }}
.c2 {{ position:absolute; left:26px; top:352px; height:240px; line-height:250px; text-shadow:0 9px 0 rgba(0,0,0,.35); }} .c3 {{ position:absolute; left:30px; bottom:12px; height:104px; line-height:104px; }}
#cfs {{ position:absolute; left:0; top:0; width:1080px; height:1920px; overflow:hidden; clip-path:polygon(0 0, 46px 0, 46px 1570px, 958px 1570px, 958px 1030px, 1034px 1030px, 1034px 0, 1080px 0, 1080px 1920px, 0 1920px); }} .cf {{ position:absolute; top:0; width:24px; height:42px; border-radius:4px; }}
#app {{ position:absolute; left:50px; top:1052px; width:980px; height:200px; box-sizing:border-box; border-radius:26px; background:#0e0d12; border:5px solid rgba(242,194,48,.75); display:flex; align-items:center; gap:28px; padding:0 28px; color:#fff; white-space:nowrap; font-family:"Barlow Condensed", sans-serif; }}
#app p {{ margin:0; font-size:48px; line-height:1.02; color:rgba(255,255,255,.86); }} #app h3 {{ margin:0; font-size:84px; line-height:.98; }}
"""
    ids = {k: (f"a{LOG[k][0]}", f"a{LOG[k][1]}") if k < 4 else (f"n{won[:4].index(LOG[k][0])}", f"n{won[:4].index(LOG[k][1])}") if k < 6 else ("n4", "n5") for k in range(7)}
    js = 'tl.set(".ce[id^=n]", { opacity: 0 }, 0);\n' + RUSH
    js += f'tl.set("#br", {{ opacity: 0 }}, 0);\ntl.set("#br", {{ opacity: 1 }}, {RULE - 0.2:.3f});\n'
    js += f'tl.to("#rule", {{ y: 60, opacity: 0, duration: 0.2, ease: "power2.in" }}, {RULE - 0.2:.3f});\n'
    ev = [[c_, "tick", 0.9] for c_ in cues]
    for k, (a, b, _, pa, pb, win) in enumerate(LOG):
        q, t = AT[k], AT[k]["t"]
        L_, R_ = ids[k]
        top = max(pa, pb, 1) * 1.04
        now = "true" if k == 0 else "false"
        for side in sides:
            reel, stop, dur = f"#rl{k}{side}", q["spin"] + q["d" + side], q["d" + side]
            if k:
                js += f'tl.set("#rl{k - 1}{side}", {{ opacity: 0 }}, {T_CALL if k == 6 else q["spin"]:.3f});\n'
            js += f'tl.set("{reel}", {{ opacity: 1 }}, {q["spin"]:.3f});\n'
            js += f'tl.fromTo("{reel}", {{ y: {-RH * (0.7 if side == "r" else 0.42) if k == 0 else 0:.0f} }}, {{ y: {-q["n" + side] * RH}, duration: {dur:.2f}, ease: "power3.out", immediateRender: {now} }}, {q["spin"]:.3f});\n'
            js += f'tl.fromTo("{reel}", {{ filter: "blur(7px)" }}, {{ filter: "blur(0px)", duration: {dur * .34:.2f}, ease: "none", immediateRender: {now} }}, {q["spin"]:.3f});\n'
            # it stops hard: the whole machine jolts
            js += f'tl.fromTo("#reel{side}", {{ y: 16 }}, {{ y: 0, duration: 0.24, ease: "elastic.out(1, 0.35)", immediateRender: false }}, {stop:.3f});\ntl.fromTo("#reel{side}", {{ scale: 1.05 }}, {{ scale: 1, duration: 0.2, ease: "power2.out", immediateRender: false }}, {stop:.3f});\n'
            if years:   # and there he is, as he was that year
                js += f'tl.set("#o{k}{side}", {{ opacity: 1 }}, {stop + 0.04:.3f});\ntl.fromTo("#p{k}{side}", {{ scale: 1.05 }}, {{ scale: 1, duration: 0.2, ease: "power2.out", immediateRender: false }}, {stop + 0.04:.3f});\n'
            ev += [[stop, "stamp", 1.0], [stop + 0.03, "ding", 0.7]]
        from_ = T_CALL if k == 6 else t
        if k:
            js += f'tl.fromTo("#p{k}l", {{ x: -190 }}, {{ x: 0, duration: 0.22, ease: "power3.out" }}, {from_:.3f});\ntl.fromTo("#p{k}r", {{ x: 190 }}, {{ x: 0, duration: 0.22, ease: "power3.out" }}, {from_:.3f});\n'
            ev.append([from_, "whoosh", 0.55])
        js += f'tl.set("#{L_}, #{R_}", {{ outline: "5px solid {GOLD}" }}, {from_:.3f});\ntl.set("#{L_}, #{R_}", {{ outline: "0px solid {GOLD}" }}, {q["done"]:.3f});\n'
        js += f'tl.set("#b{k}l, #b{k}r", {{ scaleY: 0 }}, 0);\ntl.set("#g{k}l, #g{k}r", {{ opacity: 0 }}, {q["stop"] + 0.06:.3f});\n'
        for side, p, me, other in (("l", a, pa, pb), ("r", b, pb, pa)):
            if OFF[k] and OFF[k]["who"] == p:   # he didn't play: that is said at once, no number runs
                js += f'tl.fromTo("#st{k}{side}", {{ opacity: 0, scale: 2.2, rotation: -7, xPercent: -50 }}, {{ opacity: 1, scale: 1, rotation: -7, xPercent: -50, duration: 0.18, ease: "power4.in" }}, {q["stop"] + 0.1:.3f});\ntl.to("#v{k}{side}", {{ opacity: 0.55, duration: 0.15 }}, {q["stop"] + 0.1:.3f});\n'
                continue
            js += f'tl.set("#s{k}{side}, #h{k}{side}", {{ opacity: 1 }}, {q["stop"] + 0.06:.3f});\n'
            js += (f'{{ const o = {{ u: 0 }}; tl.fromTo(o, {{ u: 0 }}, {{ u: 1, duration: {q["done"] - q["race"]:.3f}, ease: "none", immediateRender: false, onUpdate: () => {{ const v = rush("{KIND[k]}", o.u, {me}, {other});'
                   f' document.getElementById("s{k}{side}").textContent = v.toFixed(1); gsap.set("#b{k}{side}", {{ scaleY: Math.max(0, Math.min(1, v / {top:.3f})) }}); }} }}, {q["race"]:.3f}); }}\n')
        wn, ls = ("l", "r") if win == a else ("r", "l")
        d = q["done"]
        if not OFF[k]:
            js += f'tl.to("#v{k}{ls}", {{ opacity: 0.5, duration: 0.14 }}, {d + 0.06:.3f});\n'
        js += f'tl.set("#p{k}{wn}", {{ boxShadow: "inset 0 0 0 12px {GOLD}" }}, {d:.3f});\n'
        word = verdict(k)
        if word:
            js += f'tl.fromTo("#w{k}", {{ opacity: 0, scale: 1.9, rotation: -5 }}, {{ opacity: 1, scale: 1, rotation: -5, duration: 0.17, ease: "power4.in" }}, {d + 0.1:.3f});\n'
        js += f'tl.to("#{L_ if ls == "l" else R_}", {{ opacity: 0.28, duration: 0.2 }}, {d + 0.2:.3f});\n'
        if k < 6:
            js += f'tl.fromTo("#n{k}", {{ opacity: 0, x: -60 }}, {{ opacity: 1, x: 0, duration: 0.26, ease: "back.out(2)", immediateRender: false }}, {d + 0.22:.3f});\n'
        ev += [[q["stop"] + 0.14, "buzz", 1.1], [q["stop"] + 0.2, "crowd:1.1", 0.9]] if OFF[k] else []
        ev += [[d, "impact" if KIND[k] in ("rout", "close") or k == 6 else "pop", 0.9]] + ([[d + 0.12, "stamp", 0.8]] if word else []) + ([[q["race"], f"riser:{d - q['race']:.2f}", 0.55]] if KIND[k] == "close" else []) + ([[d, "crowd:1.3", 1.0]] if KIND[k] == "close" or word == "UPSET" else [])
    js += f'tl.set("#ask", {{ opacity: 1 }}, {T_CALL:.3f});\ntl.set("#ask", {{ opacity: 0 }}, {AT[6]["spin"]:.3f});\n'
    for i in range(3):
        js += f'tl.fromTo("#ask .q", {{ scale: 1 }}, {{ scale: 1.06, duration: 0.14, yoyo: true, repeat: 1, immediateRender: false }}, {T_CALL + 0.3 + i * 0.4:.3f});\n'
        ev.append([T_CALL + 0.3 + i * 0.4, "thump", 1.2])
    js += f'tl.fromTo("#cj", {{ scale: 1.5, rotation: 12 }}, {{ scale: 1, rotation: 5, duration: 0.34, ease: "power4.in" }}, {T_CH:.3f});\ntl.fromTo("#c2", {{ x: -900 }}, {{ x: 0, duration: 0.3, ease: "power4.out" }}, {T_CH + 0.06:.3f});\ntl.set("#n{won[4:6].index(CH) + 4}", {{ opacity: 1, outline: "7px solid {GOLD}" }}, {T_CH:.3f});\n'
    for n, (_, y) in enumerate(falls):
        js += f'tl.fromTo("#cf{n}", {{ y: {y}, rotation: {n * 40} }}, {{ y: {y + 2100}, rotation: {n * 40 + 520}, duration: {2.3 + (n % 5) * 0.2:.1f}, ease: "none" }}, {T_CH:.3f});\n'
    for n, (_, y) in enumerate(pops, len(falls)):
        js += f'tl.fromTo("#cf{n}", {{ y: 1960, rotation: {n * 40} }}, {{ y: {y}, rotation: {n * 40 + 200}, duration: {0.5 + (n % 4) * 0.08:.2f}, ease: "power2.out" }}, {T_CH + 0.05:.3f});\ntl.to("#cf{n}", {{ y: 1990, rotation: {n * 40 + 520}, duration: {1.1 + (n % 5) * 0.14:.2f}, ease: "power1.in" }}, {T_CH + 0.9:.3f});\n'
    ev += [[T_CH, "impact", 1.1], [T_CH + 0.05, "ding", 1.0], [T_CH, "crowd:2.6", 1.3]]
    if own:
        js += f'tl.to("#br", {{ opacity: 0.12, duration: 0.2 }}, {T_ST:.3f});\ntl.fromTo("#app", {{ y: 70, opacity: 0 }}, {{ y: 0, opacity: 1, duration: 0.24, ease: "power3.out" }}, {T_ST:.3f});\n'
        ev.append([T_ST + 0.04, "pop", 0.7])
    write(out_dir, "yb" if years else "bk", css, body, js, TOTAL, sorted(ev, key=lambda e: e[0]), [(T_CALL, AT[6]["spin"]), (AT[6]["stop"] - 0.35, AT[6]["stop"])])
