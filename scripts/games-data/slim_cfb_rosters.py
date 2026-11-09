"""One row per player-team from an ESPN college football game-roster file (position, size, hometown, draft, headshot)."""
import csv, sys
src, dst = sys.argv[1], sys.argv[2]
keep = ["athlete_id","athlete_display_name","jersey","weight","height","headshot_href","position_href","team_id","game_id","season","birth_place_state","draft_round","draft_year","draft_selection","experience_abbreviation"]
with open(src, newline="", encoding="utf-8") as f, open(dst, "w", newline="", encoding="utf-8") as o:
    r = csv.DictReader(f); w = csv.writer(o); w.writerow(keep)
    seen = set()
    for row in r:
        k = (row.get("athlete_id"), row.get("team_id"))
        if k in seen: continue
        seen.add(k)
        row["position_href"] = (row.get("position_href") or "").split("/positions/")[-1].split("?")[0]
        w.writerow([row.get(c, "") for c in keep])
