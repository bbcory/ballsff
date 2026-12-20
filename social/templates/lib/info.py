"""Shared pieces for the informative TikToks (game-day, intel-report, start-sit, waiver-wire; Dec 2026).

Layout: header (eyebrow + title) at the top of the safe area, a counter top right, then one card at a time in
the "deck" (y 500-1180), then a call to action. Every word and number comes from the episode JSON; nothing
here may name a position, a season or a player."""
from frame import E, L, W, GOLD, RED, GREEN, BLUE, art
from teams import COL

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
#n {{ position:absolute; left:{L}px; top:330px; width:{W}px; text-align:right; font-size:60px; color:rgba(255,255,255,.5); }}
#deck {{ position:absolute; inset:0; }}
.cd {{ position:absolute; left:{L}px; top:{DECK_Y}px; width:{W}px; visibility:hidden; opacity:0; }}
.box {{ min-height:660px; display:flex; flex-direction:column; border-radius:28px; background:#131317; border:4px solid var(--c); padding:30px 30px 32px; box-shadow:0 0 60px color-mix(in srgb, var(--c) 25%, transparent); }}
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
#c1 {{ font-family:"League Gothic", sans-serif; font-size:72px; line-height:1; }}
#c2 {{ font-size:28px; font-weight:800; color:rgba(255,255,255,.7); margin-top:14px; }}
"""


def deck_script(starts, dur, n_label=True):
    """Show card i from starts[i] for dur seconds, with a counter "i/N" top right."""
    return f"""
const CT = {[round(t, 3) for t in starts]}, N = {len(starts)};
tl.fromTo("#title", {{ scale: 1.1, transformOrigin: "0% 50%" }}, {{ scale: 1, duration: 0.4, ease: "back.out(2)" }}, 0);
CT.forEach((t, i) => {{
  tl.set("#d" + i, {{ autoAlpha: 1 }}, t);
  tl.fromTo("#d" + i, {{ x: 90, opacity: 0 }}, {{ x: 0, opacity: 1, duration: 0.32, ease: "back.out(1.8)" }}, t);
  tl.to("#d" + i, {{ x: -90, opacity: 0, duration: 0.22 }}, t + {dur - 0.24:.3f});
  tl.set("#d" + i, {{ autoAlpha: 0 }}, t + {dur:.3f});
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
