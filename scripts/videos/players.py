"""Real numbers for the fantasy videos, matched by nflverse player id (never by name: two Justin Jeffersons play).
  python scripts/videos/players.py <folder with stats_player_week_2026.csv and roster_2026.csv> "Name|TEAM|POS" ..."""
import csv, collections, sys
d = sys.argv[1]
rows = [x for x in csv.DictReader(open(f"{d}/stats_player_week_2026.csv", encoding="utf-8")) if x["season_type"] == "REG"]
T, G, M = collections.defaultdict(float), collections.Counter(), {}
for x in rows:
    i = x["player_id"]; T[i] += float(x["fantasy_points_ppr"] or 0); G[i] += 1; M[i] = (x["player_display_name"], x["team"], x["position"])
num = {x["gsis_id"]: x["jersey_number"] for x in csv.DictReader(open(f"{d}/roster_2026.csv", encoding="utf-8"))}
for want in sys.argv[2:]:
    name, pos = want.split("|")
    hit = [i for i in M if M[i][0] == name and M[i][2] == pos]
    if len(hit) != 1:
        print("NOT ONE:", want, [(i, M[i]) for i in hit]); continue
    i = hit[0]
    print(f"{name} {M[i][1]} {pos} #{num.get(i)} games {G[i]} total {T[i]:.1f} ppg {T[i]/G[i]:.1f}  {i}")
