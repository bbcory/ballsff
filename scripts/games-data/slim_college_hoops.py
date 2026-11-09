"""Keeps only the columns build.ts reads from ESPN college basketball player box scores (box_<y>.csv -> box_<y>.slim.csv)."""
import csv, sys, os
src_dir, = sys.argv[1:]
keep = ["game_id","season_type","game_date","athlete_id","athlete_display_name","team_id","team_abbreviation","team_display_name","team_color","team_alternate_color","home_away","team_score","opponent_team_id","opponent_team_score","team_winner","minutes","field_goals_made","field_goals_attempted","three_point_field_goals_made","three_point_field_goals_attempted","free_throws_made","free_throws_attempted","offensive_rebounds","defensive_rebounds","assists","steals","blocks","turnovers","fouls","points","starter","did_not_play","athlete_jersey","athlete_headshot_href","athlete_position_abbreviation","plus_minus"]
for name in sorted(os.listdir(src_dir)):
    if not name.startswith("box_") or name.endswith(".slim.csv"): continue
    src = os.path.join(src_dir, name); dst = src.replace(".csv", ".slim.csv")
    if os.path.exists(dst): continue
    with open(src, newline="", encoding="utf-8") as f, open(dst + ".part", "w", newline="", encoding="utf-8") as o:
        r = csv.DictReader(f); w = csv.writer(o); w.writerow(keep)
        for row in r:
            w.writerow([row.get(c, "") for c in keep])
    os.replace(dst + ".part", dst)
    os.remove(src)
    print("slim", dst, flush=True)
