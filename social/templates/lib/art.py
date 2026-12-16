"""Shared look for the TikTok templates: NFL team colors and the jersey badge that stands in for a player
photo (team color, jersey number, team code). No headshots: brand-account copyright risk.

face(team, number) returns HTML that fills whatever round frame it is put in. FACE_CSS goes in the
template's <style>. Sizes come from CSS container units, so one badge works from 40 px to 300 px."""
import html

# code: (jersey color, number color, trim color)
TEAMS = {
    "ARI": ("#97233f", "#ffffff", "#ffb612"), "ATL": ("#a71930", "#ffffff", "#000000"),
    "BAL": ("#241773", "#ffffff", "#9e7c0c"), "BUF": ("#00338d", "#ffffff", "#c60c30"),
    "CAR": ("#0085ca", "#ffffff", "#101820"), "CHI": ("#0b162a", "#ffffff", "#c83803"),
    "CIN": ("#fb4f14", "#000000", "#ffffff"), "CLE": ("#311d00", "#ff3c00", "#ffffff"),
    "DAL": ("#041e42", "#ffffff", "#869397"), "DEN": ("#fb4f14", "#ffffff", "#002244"),
    "DET": ("#0076b6", "#ffffff", "#b0b7bc"), "GB": ("#203731", "#ffffff", "#ffb612"),
    "HOU": ("#03202f", "#ffffff", "#a71930"), "IND": ("#002c5f", "#ffffff", "#a2aaad"),
    "JAX": ("#006778", "#ffffff", "#d7a22a"), "KC": ("#e31837", "#ffffff", "#ffb81c"),
    "LV": ("#000000", "#ffffff", "#a5acaf"), "LAC": ("#0080c6", "#ffffff", "#ffc20e"),
    "LA": ("#003594", "#ffffff", "#ffd100"), "MIA": ("#008e97", "#ffffff", "#fc4c02"),
    "MIN": ("#4f2683", "#ffffff", "#ffc62f"), "NE": ("#002244", "#ffffff", "#c60c30"),
    "NO": ("#101820", "#d3bc8d", "#ffffff"), "NYG": ("#0b2265", "#ffffff", "#a71930"),
    "NYJ": ("#125740", "#ffffff", "#000000"), "PHI": ("#004c54", "#ffffff", "#a5acaf"),
    "PIT": ("#101820", "#ffb612", "#ffffff"), "SF": ("#aa0000", "#ffffff", "#b3995d"),
    "SEA": ("#002244", "#ffffff", "#69be28"), "TB": ("#d50a0a", "#ffffff", "#34302b"),
    "TEN": ("#0c2340", "#ffffff", "#4b92db"), "WAS": ("#5a1414", "#ffffff", "#ffb612"),
}
ALIASES = {"LAR": "LA", "JAC": "JAX", "WSH": "WAS", "OAK": "LV", "SD": "LAC", "STL": "LA"}


def team(code):
    code = (code or "").upper()
    code = ALIASES.get(code, code)
    return TEAMS.get(code, ("#2a2a30", "#ffffff", "#d4af37"))


def _lum(hex_):
    h = hex_.lstrip("#")
    r, g, b = (int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def accent(code):
    """A team color that shows up on the near-black background (for borders, bars, glows)."""
    bg, num, trim = team(code)
    for c in (bg, trim, num):
        if _lum(c) > 0.12:
            return c
    return "#d4af37"


def face(code, number, show_code=True):
    bg, num, trim = team(code)
    n = html.escape(str(number if number not in (None, "") else "?"))
    tc = html.escape((code or "").upper())
    return (f'<div class="jz" style="--jbg:{bg};--jnum:{num};--jtrim:{trim}">'
            f'<div class="jzs"></div><div class="jzn">{n}</div>'
            + (f'<div class="jzt">{tc}</div>' if show_code else "") + '</div>')


FACE_CSS = """
.jz { position:relative; width:100%; height:100%; container-type:size; overflow:hidden;
  background:radial-gradient(circle at 50% 30%, color-mix(in srgb, var(--jbg) 70%, #fff 30%), var(--jbg) 62%); }
.jzs { position:absolute; inset:0; background:repeating-linear-gradient(90deg, transparent 0 34cqw, var(--jtrim) 34cqw 37cqw, transparent 37cqw 63cqw, var(--jtrim) 63cqw 66cqw, transparent 66cqw); opacity:.28; }
.jzn { position:absolute; left:0; right:0; top:14cqh; text-align:center; font-family:"League Gothic", sans-serif;
  font-size:58cqh; line-height:1; color:var(--jnum); -webkit-text-stroke:1.6cqh var(--jtrim); paint-order:stroke fill; }
.jzt { position:absolute; left:0; right:0; bottom:9cqh; text-align:center; font-family:Inter, sans-serif; font-weight:900;
  font-size:13cqh; letter-spacing:.08em; color:var(--jnum); opacity:.85; }
"""

# A plain player bust (helmet + shoulder pads) for Guess the Player's hidden state.
SILHOUETTE_SVG = """<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:100%;display:block">
<rect width="200" height="200" fill="#1d1d22"/>
<path fill="#000" d="M100 38c-26 0-45 18-45 44 0 9 2 17 6 24l-3 8c-2 6 3 10 8 8l9-3c7 5 16 8 25 8s18-3 25-8l9 3c5 2 10-2 8-8l-3-8c4-7 6-15 6-24 0-26-19-44-45-44z"/>
<path fill="#000" d="M22 200c2-34 22-54 48-60l30 14 30-14c26 6 46 26 48 60z"/>
</svg>"""
