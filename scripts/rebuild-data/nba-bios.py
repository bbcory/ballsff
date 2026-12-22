"""Rebuild NBA: fetch ESPN's public player pages (age, size, draft, experience).
Usage: python3 nba-bios.py <raw dir>. Writes athletes.json (rostered players + recent players with no team)
and bios_hist.json (every other player in the app's NBA history pack, for past eras)."""
import csv, glob, json, os, sys, urllib.request, concurrent.futures as cf

RAW = sys.argv[1] if len(sys.argv) > 1 else "/tmp/nba-raw"
HERE = os.path.dirname(os.path.abspath(__file__))
URL = "https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/athletes/%s"

def get(i):
    err = ""
    for _ in range(3):
        try:
            req = urllib.request.Request(URL % i, headers={"user-agent": "curl/8.5.0"})
            with urllib.request.urlopen(req, timeout=25) as r:
                a = json.load(r).get("athlete", {})
            col = a.get("college") or {}
            return {"id": i, "n": a.get("displayName"), "age": a.get("age"), "dob": a.get("displayDOB"), "ht": a.get("displayHeight"),
                    "wt": a.get("displayWeight"), "draft": a.get("displayDraft"), "exp": a.get("displayExperience"), "bp": a.get("displayBirthPlace"),
                    "col": col.get("shortName") or col.get("name"), "pos": (a.get("position") or {}).get("abbreviation"), "debut": a.get("debutYear"),
                    "active": a.get("active"), "team": (a.get("team") or {}).get("abbreviation"), "status": (a.get("status") or {}).get("name"), "jersey": a.get("jersey")}
        except Exception as e:
            err = str(e)
    return {"id": i, "err": err}

rostered = []
for f in sorted(glob.glob(os.path.join(RAW, "rosters", "*.json"))):
    rostered += [a["id"] for a in json.load(open(f)).get("athletes", [])]
on = set(rostered)
# Recent players on no roster: enough minutes over the last two seasons to matter as free agents.
mins = {}
for y, w in ((2026, 1.0), (2027, 2.0)):
    with open(os.path.join(RAW, "box_%d.csv" % y), newline="") as fh:
        for r in csv.DictReader(fh):
            if r["season_type"] != "2" or not r["minutes"]:
                continue
            try:
                mins[r["athlete_id"]] = mins.get(r["athlete_id"], 0) + float(r["minutes"]) * w
            except ValueError:
                pass
fa = [i for i, m in sorted(mins.items(), key=lambda kv: -kv[1]) if i not in on and m >= 250][:170]
with cf.ThreadPoolExecutor(12) as ex:
    rows = list(ex.map(get, rostered + fa))
json.dump({"fa": fa, "rows": rows}, open(os.path.join(RAW, "athletes.json"), "w"))
have = {r["id"] for r in rows if "err" not in r}
pack = json.load(open(os.path.join(HERE, "..", "..", "public", "games-data", "nba.v1.json")))
rest = [p["id"] for p in pack["players"] if p["id"] not in have]
with cf.ThreadPoolExecutor(12) as ex:
    hist = list(ex.map(get, rest))
json.dump(hist, open(os.path.join(RAW, "bios_hist.json"), "w"))
print("current", len(rows), "free agents", len(fa), "past players", len(hist))
