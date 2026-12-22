"""Rebuild NHL data: give every contract and reserve-list player his league (NHL) player id.

A contract page has no league id. A player is tied to his id by facts, never by his name alone:
  1. Players on a team's NHL roster: same team and same birth date (sweater number breaks a tie).
  2. Everyone else: the league's own player search is asked for candidates by name, and a candidate
     only counts when the birth date on his league player page equals the birth date on the contract page.
Anyone who can't be tied that way is left out of the id map and reported; the build gives him an
app-made id and no real stat history.
Writes <raw>/ids.json  {"<team>|<slug>": "<nhl id>"}  and downloads <raw>/player/<id>.json for each.
Usage: python3 -I nhl-ids.py <raw-dir> <season id, e.g. 20262027>
"""
import json, os, sys, time, urllib.parse, urllib.request, datetime
from concurrent.futures import ThreadPoolExecutor

RAW = sys.argv[1]
UA = {"User-Agent": "Mozilla/5.0 (BB Sports data build)"}
MONTHS = {m: i + 1 for i, m in enumerate(["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"])}


def fetch(url, path):
    if os.path.exists(path) and os.path.getsize(path) > 0:
        return json.load(open(path, encoding="utf8"))
    for i in range(4):
        try:
            data = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
            json.loads(data)
            open(path, "wb").write(data)
            return json.loads(data)
        except Exception as e:  # noqa
            if "404" in str(e):
                open(path, "w").write("null")
                return None
            time.sleep(2 * (i + 1))
    return None


def born_iso(text):
    # "Sep. 17, 1997" -> "1997-09-17"
    try:
        mon, day, year = text.replace(".", "").replace(",", "").split()
        return "%04d-%02d-%02d" % (int(year), MONTHS[mon[:3]], int(day))
    except Exception:
        return ""


def landing(pid):
    return fetch("https://api-web.nhle.com/v1/player/%s/landing" % pid, os.path.join(RAW, "player", "%s.json" % pid))


def cw_players(pp):
    out = []
    data = pp.get("data") or {}
    for group in ("roster", "inactive", "non-roster", "dead cap"):
        for _, rows in (data.get(group) or {}).items():
            for r in rows or []:
                out.append((group, r))
    for r in pp.get("reserves") or []:
        out.append(("reserve", r))
    return out


def main():
    teams = [f[:-5] for f in sorted(os.listdir(os.path.join(RAW, "cw"))) if f.endswith(".json")]
    ids, todo, missing = {}, [], []
    for ab in teams:
        pp = json.load(open(os.path.join(RAW, "cw", ab + ".json"), encoding="utf8"))
        roster = json.load(open(os.path.join(RAW, "team", "roster_%s.json" % ab), encoding="utf8"))
        pros = {}
        try:
            pros = json.load(open(os.path.join(RAW, "team", "prospects_%s.json" % ab), encoding="utf8")) or {}
        except Exception:
            pass
        by_born = {}
        for grp in ("forwards", "defensemen", "goalies"):
            for r in (roster.get(grp) or []) + (pros.get(grp) or []):
                by_born.setdefault(r.get("birthDate", ""), []).append(r)
        for group, r in cw_players(pp):
            key = "%s|%s" % (ab, r.get("slug", ""))
            if key in ids:
                continue
            born = born_iso(r.get("born", ""))
            cands = by_born.get(born, []) if born else []
            if len(cands) > 1 and r.get("sweaterNumber") is not None:
                cands = [c for c in cands if c.get("sweaterNumber") == r.get("sweaterNumber")] or cands
            if len(cands) == 1:
                ids[key] = str(cands[0]["id"])
            elif born:
                todo.append((key, r, born))
            else:
                missing.append(key)

    def resolve(item):
        key, r, born = item
        last, _, first = (r.get("name") or "").partition(", ")
        q = urllib.parse.quote(("%s %s" % (first, last)).strip())
        path = os.path.join(RAW, "search", key.replace("|", "_").replace("/", "_") + ".json")
        res = fetch("https://search.d3.nhle.com/api/v1/search/player?culture=en-us&limit=12&q=" + q, path) or []
        for c in res:
            page = landing(c.get("playerId"))
            if page and page.get("birthDate") == born:
                return key, str(c.get("playerId"))
        return key, None

    with ThreadPoolExecutor(8) as ex:
        for key, pid in ex.map(resolve, todo):
            if pid:
                ids[key] = pid
            else:
                missing.append(key)
    with ThreadPoolExecutor(8) as ex:
        list(ex.map(landing, sorted(set(ids.values()))))
    # Rostered players who have no contract page entry still need their page.
    extra = set()
    for ab in teams:
        roster = json.load(open(os.path.join(RAW, "team", "roster_%s.json" % ab), encoding="utf8"))
        for grp in ("forwards", "defensemen", "goalies"):
            for r in roster.get(grp) or []:
                extra.add(str(r["id"]))
    with ThreadPoolExecutor(8) as ex:
        list(ex.map(landing, sorted(extra - set(ids.values()))))
    json.dump(ids, open(os.path.join(RAW, "ids.json"), "w"), indent=0, sort_keys=True)
    json.dump(sorted(missing), open(os.path.join(RAW, "ids-missing.json"), "w"), indent=0)
    print("ids %d, not tied to a league id %d" % (len(ids), len(missing)))


main()
