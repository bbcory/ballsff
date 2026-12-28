"""Shared pieces for the informative TikToks (game-day, intel-report, start-sit, waiver-wire; Dec 2026).

Layout: header (eyebrow + title) at the top of the safe area, a counter top right, then one card at a time in
the "deck" (y 500-1180), then a call to action. Every word and number comes from the episode JSON; nothing
here may name a position, a season or a player."""
from frame import E, L, W, TOP, BOT, GOLD, RED, GREEN, BLUE, art
from teams import COL, FULL

DECK_Y = 500


def px_for(text, width, big, small, em=0.45):
    """Largest font size from big down to small at which `text` fits `width` (League Gothic is about 0.45 em a char)."""
    n = max(1, len(text))
    size = big
    while size > small and n * size * em > width:
        size -= 2
    return size


def meta(*parts):
    return " · ".join(str(p) for p in parts if p not in (None, ""))


def player_head(p, extra=""):
    """Art + name + one meta line, sized to fit the card."""
    name = p["name"]
    return (f'<div class="ph"><img class="pa" src="{art(p)}" alt="">'
            f'<div class="pt"><div class="pn lg" style="font-size:{px_for(name, W - 240, 88, 50)}px">{E(name)}</div>'
            f'<div class="pm">{E(meta(p.get("pos"), p.get("team"), extra))}</div></div></div>')


def chips(items):
    return '<div class="chips">' + "".join(
        f'<div class="chip"><div class="cl">{E(c["label"])}</div><div class="cv lg">{E(c["value"])}</div></div>' for c in items) + "</div>"


CSS = f"""
#title {{ font-size:84px; }}
#n {{ position:absolute; left:{L}px; top:330px; width:{W}px; text-align:right; font-size:60px; color:#fff; }}
#deck {{ position:absolute; inset:0; }}
.cd {{ position:absolute; left:{L}px; top:{DECK_Y}px; width:{W}px; visibility:hidden; opacity:0; }}
.cd::before {{ content:""; position:absolute; left:-{L + 300}px; top:-{DECK_Y + 60}px; width:1680px; height:2040px; background:repeating-linear-gradient(115deg, rgba(255,255,255,.05) 0 90px, transparent 90px 180px), linear-gradient(180deg, color-mix(in srgb, var(--bg, var(--c)) 40%, #08080a), color-mix(in srgb, var(--bg, var(--c)) 22%, #08080a)); }}
#hdr, #n {{ z-index:5; }}
#eye {{ color:#fff; }}
.box {{ position:relative; min-height:660px; display:flex; flex-direction:column; border-radius:28px; background:#131317; border:4px solid var(--c); padding:30px 30px 32px; box-shadow:0 0 60px color-mix(in srgb, var(--c) 25%, transparent); }}
.kick {{ align-self:flex-start; padding:8px 18px; border-radius:12px; background:var(--k, {GOLD}); color:#0a0a0c; font-size:30px; font-weight:900; letter-spacing:.1em; margin-bottom:16px; }}
.ph {{ display:flex; align-items:center; gap:22px; }}
.pa {{ width:150px; height:150px; object-fit:contain; flex:none; }}
.pt {{ min-width:0; }}
.pn {{ line-height:.95; white-space:nowrap; }}
.pm {{ font-size:32px; font-weight:800; color:rgba(255,255,255,.7); margin-top:6px; white-space:nowrap; }}
.why {{ font-size:44px; font-weight:800; line-height:1.2; margin-top:30px; }}
.ln {{ font-size:38px; font-weight:800; line-height:1.22; margin-top:20px; padding-left:20px; border-left:5px solid var(--c); }}
.take {{ font-size:42px; font-weight:900; line-height:1.2; margin-top:auto; padding-top:24px; color:{GOLD}; }}
.chips {{ display:flex; gap:16px; margin-top:auto; padding-top:26px; }}
.chip {{ flex:1; border-radius:18px; background:#1c1c22; padding:16px 14px 10px; text-align:center; }}
.cl {{ font-size:28px; font-weight:900; letter-spacing:.08em; color:{GOLD}; white-space:nowrap; }}
.cv {{ font-size:96px; line-height:1.02; }}
#sub {{ position:absolute; left:{L}px; top:560px; width:{W}px; font-size:52px; font-weight:900; line-height:1.15; color:rgba(255,255,255,.92); }}
#cta {{ position:absolute; left:{L}px; top:620px; width:{W}px; height:300px; border-radius:26px; border:3px solid {GOLD}; background:#16140c; display:flex; flex-direction:column; justify-content:center; text-align:center; padding:0 30px; }}
#c1 {{ text-wrap:balance; font-family:"League Gothic", sans-serif; font-size:72px; line-height:1; }}
#c2 {{ font-size:28px; font-weight:800; color:rgba(255,255,255,.7); margin-top:14px; }}
"""


# ---- the opening (Dec 23, 2026) ----
# These videos used to open on a black title card and lost most viewers inside two seconds. Now the first frame
# is already the content: full team color, one huge thing to read, one question, and the answer lands before
# anyone can leave. The header and the cards come in after it.

OPEN_CSS = f"""
#hdr {{ opacity:0; }}
#op {{ position:absolute; inset:0; overflow:hidden; background:var(--o1); }}
.obg {{ position:absolute; left:-400px; top:-200px; width:1880px; height:2320px; background:repeating-linear-gradient(115deg, rgba(255,255,255,.10) 0 90px, rgba(0,0,0,.10) 90px 180px); }}
.osh {{ position:absolute; inset:0; background:linear-gradient(180deg, rgba(0,0,0,.42), rgba(0,0,0,.05) 38%, rgba(0,0,0,.62)); }}
.oin {{ position:absolute; left:{L}px; top:{TOP + 10}px; width:{W}px; height:{BOT - TOP - 20}px; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; }}
.oey {{ font-size:34px; font-weight:900; letter-spacing:.1em; padding:10px 22px; border-radius:12px; background:rgba(0,0,0,.55); white-space:nowrap; }}
.oart {{ width:360px; height:360px; object-fit:contain; margin-top:14px; filter:drop-shadow(0 22px 34px rgba(0,0,0,.5)); }}
.onm {{ line-height:.86; margin-top:6px; text-shadow:0 8px 28px rgba(0,0,0,.5); }}
.oq {{ font-size:112px; line-height:1; color:{GOLD}; margin-top:26px; padding:10px 34px 4px; border-radius:20px; background:rgba(0,0,0,.66); white-space:nowrap; }}
.obar {{ width:{W - 120}px; height:18px; border-radius:9px; background:rgba(0,0,0,.45); margin-top:26px; overflow:hidden; }}
.obar i {{ display:block; width:100%; height:100%; background:{GOLD}; transform-origin:0 50%; }}
.ohit {{ position:absolute; left:{L}px; top:660px; width:{W}px; text-align:center; opacity:0; }}
"""


def opener(team, inner, end, hit=""):
    """The full-color opening scene. `hit` is what slams down over it (a verdict, a name)."""
    return (f'<div id="op" class="clip" data-start="0" data-duration="{end:.3f}" style="--o1:{FULL.get((team or "").upper(), "#1f50c8")}" data-layout-allow-occlusion data-layout-allow-overflow>'
            f'<div class="obg" id="obg" data-layout-allow-overflow></div><div class="osh"></div><div class="oin" id="oin">{inner}</div>{hit}</div>')


def two_line(name, big=230):
    """First name over last name, each as big as fits."""
    a, _, b = name.partition(" ")
    return "".join(f'<div style="font-size:{px_for(t, W, big if k else int(big * .62), 70, 0.44)}px">{E(t)}</div>' for k, t in enumerate((a, b)) if t)


def open_script(ask_end, end, clear=False):
    """Motion from frame 0: the background slides, everything pushes in, the bar runs out at ask_end, then the hit.
    clear: the question leaves when the hit lands (a revealed name takes its place)."""
    return f"""
tl.fromTo("#obg", {{ x: 0 }}, {{ x: 260, duration: {end:.3f}, ease: "none" }}, 0);
tl.fromTo("#oin", {{ scale: 1.1 }}, {{ scale: 1, duration: 0.28, ease: "power3.out" }}, 0);
tl.to("#oin", {{ scale: 1.05, duration: {ask_end - 0.3:.3f}, ease: "none" }}, 0.3);
if (document.getElementById("obi")) tl.fromTo("#obi", {{ scaleX: 1 }}, {{ scaleX: 0, duration: {ask_end - 0.05:.3f}, ease: "none" }}, 0.05);
if (document.getElementById("oh")) {{
  tl.fromTo("#oh", {{ opacity: 0, scale: 3 }}, {{ opacity: 1, scale: 1, duration: 0.16, ease: "power4.in" }}, {ask_end:.3f});
  tl.fromTo("#flash", {{ opacity: 0.55 }}, {{ opacity: 0, duration: 0.3, immediateRender: false }}, {ask_end + 0.16:.3f});
}}
{f"tl.set('#oin', {{ opacity: 0 }}, {ask_end:.3f});" if clear else ""}
tl.set("#hdr", {{ opacity: 1 }}, {end:.3f});
"""


BAR = '<div class="obar"><i id="obi"></i></div>'


def deck_script(starts, dur, n_label=True):
    """Show card i from starts[i] for dur seconds (one number, or one per card), with a counter "i/N" top right."""
    durs = dur if isinstance(dur, list) else [dur] * len(starts)
    return f"""
const CT = {[round(t, 3) for t in starts]}, CD = {[round(d, 3) for d in durs]}, N = {len(starts)};
tl.fromTo("#title", {{ scale: 1.1, transformOrigin: "0% 50%" }}, {{ scale: 1, duration: 0.4, ease: "back.out(2)" }}, 0);
CT.forEach((t, i) => {{
  // One clean cut: the next card is whole on the frame the old one goes, then settles. No black gap, no doubled text.
  tl.set("#d" + i, {{ visibility: "visible", opacity: 1 }}, t);
  tl.fromTo("#d" + i, {{ x: 44 }}, {{ x: 0, duration: 0.24, ease: "power3.out" }}, t);
  tl.set("#d" + i, {{ visibility: "hidden" }}, i + 1 < N ? CT[i + 1] : t + CD[i]);
  {"tl.fromTo({ v: 0 }, { v: 0 }, { v: 1, duration: 0.01, immediateRender: false, onUpdate: () => document.getElementById('n').textContent = (i + 1) + '/' + N }, t);" if n_label else ""}
}});
"""


def stagger(sel_ids, t0, gap=0.45):
    """Fade lines in one after another (ids without #)."""
    return "".join(f'tl.fromTo("#{s}", {{ opacity: 0, y: 14 }}, {{ opacity: 1, y: 0, duration: 0.25 }}, {t0 + i * gap:.3f});\n' for i, s in enumerate(sel_ids))


def cta(text, sub=""):
    return f'<div id="c1">{E(text)}</div><div id="c2">{E(sub)}</div>'


def color(team):
    return COL[team] if team else GOLD
