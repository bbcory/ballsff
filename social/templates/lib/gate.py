"""Quality gate for a built episode: reads the newest `hyperframes check` report and fails on any error in
lint, runtime or layout (broken script, missing audio, text cut off, text under TikTok's buttons).
Craft warnings (small type, short holds) are printed but do not fail the run."""
import glob, json, os, sys
d = sys.argv[1]
reps = sorted(glob.glob(os.path.join(d, ".hyperframes/artifacts/checks/*.json")), key=os.path.getmtime)
if not reps:
    sys.exit("gate: no check report found")
r = json.load(open(reps[-1]))
bad = []
for sec in ("lint", "runtime", "layout", "audio"):
    for f in (r.get(sec) or {}).get("findings", []):
        if f.get("severity") == "error":
            bad.append(f'{sec}: {f.get("code")} {f.get("selector", "")} {str(f.get("message", ""))[:140]}')
for f in (r.get("craft") or {}).get("findings", []):
    if f.get("severity") == "warning":
        print("note:", str(f.get("message", ""))[:160])
if bad:
    print("\n".join("FAIL " + b for b in bad))
    sys.exit(1)
print("gate: passed")
