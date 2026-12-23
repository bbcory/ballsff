"""NFL team colors for the video templates. Mirrors src/lib/post-agent.ts (NFL_COLORS / NFL_ACCENT)."""
NFL = {
    "ARI": "#97233f", "ATL": "#a71930", "BAL": "#241773", "BUF": "#00338d", "CAR": "#0085ca", "CHI": "#0b162a", "CIN": "#fb4f14", "CLE": "#ff3c00",
    "DAL": "#003594", "DEN": "#fb4f14", "DET": "#0076b6", "GB": "#203731", "HOU": "#03202f", "IND": "#002c5f", "JAX": "#006778", "KC": "#e31837",
    "LV": "#a5acaf", "LAC": "#0080c6", "LAR": "#003594", "LA": "#003594", "MIA": "#008e97", "MIN": "#4f2683", "NE": "#002244", "NO": "#d3bc8d",
    "NYG": "#0b2265", "NYJ": "#125740", "PHI": "#004c54", "PIT": "#ffb612", "SF": "#aa0000", "SEA": "#002244", "TB": "#d50a0a", "TEN": "#4b92db",
    "WAS": "#5a1414", "WSH": "#5a1414",
}
# Readable on a near-black background: teams whose main color is too dark use their bright secondary.
ACCENT = dict(NFL, **{
    "BAL": "#9e7c0c", "CHI": "#c83803", "GB": "#ffb612", "HOU": "#a71930", "IND": "#a2aaad", "NE": "#c60c30", "NYG": "#a71930",
    "SEA": "#69be28", "PHI": "#a5acaf", "WAS": "#ffb612", "WSH": "#ffb612", "DAL": "#869397", "LAR": "#ffa300", "LA": "#ffa300", "JAX": "#d7a22a",
})


class _Colors(dict):
    def __missing__(self, key):
        return "#8a93a3"


COL = _Colors(ACCENT)
# Full-screen backgrounds: the near-black colors brightened and the pale ones deepened, so white text always reads.
FULL = dict(NFL, **{
    "HOU": "#a71930", "CHI": "#c83803", "NE": "#c60c30", "SEA": "#3f8f1a", "GB": "#2c7a45", "NYG": "#1d46b8", "LAR": "#1f50c8", "LA": "#1f50c8", "DAL": "#1f50b8",
    "BAL": "#4a35b5", "IND": "#1a5cb0", "PHI": "#00747f", "WAS": "#8f2222", "WSH": "#8f2222", "PIT": "#b57c00", "NO": "#94794a", "LV": "#5f666b", "NYJ": "#1a7a56",
})
