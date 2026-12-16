"""Shared plumbing for the template builders: read the episode JSON, write the HyperFrames project."""
import json, os, sys, html

E = html.escape


def load_spec(build_file):
    """build.py <out_dir> [episode.json]; the episode defaults to the template's example.json."""
    out = sys.argv[1]
    path = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(build_file)), "example.json")
    return out, json.load(open(path))


def write_project(out, comp_id, scene, total, cues):
    os.makedirs(f"{out}/compositions", exist_ok=True)
    os.makedirs(f"{out}/assets", exist_ok=True)
    open(f"{out}/compositions/{comp_id}.html", "w").write(scene)
    open(f"{out}/index.html", "w").write(f'''<!doctype html>
<html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=1080, height=1920" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>* {{ margin:0; padding:0; box-sizing:border-box; }} html,body {{ width:1080px; height:1920px; overflow:hidden; background:#08080a; }} #main {{ position:relative; width:100%; height:100%; }}</style></head>
<body><div id="main" data-composition-id="main" data-start="0" data-duration="{total:.3f}" data-width="1080" data-height="1920">
  <div id="{comp_id}" data-composition-id="{comp_id}" data-composition-src="compositions/{comp_id}.html" data-start="0" data-duration="{total:.3f}" data-track-index="1" data-track-kind="graphics" data-width="1080" data-height="1920"></div>
  <audio id="mix" src="assets/mix.wav" data-start="0" data-duration="{total:.3f}" data-track-index="2" data-volume="1"></audio>
</div><script>window.__timelines = window.__timelines || {{}}; window.__timelines["main"] = gsap.timeline({{ paused: true }});</script></body></html>''')
    cues = dict(cues, total=total)
    json.dump(cues, open(f"{out}/cues.json", "w"), indent=1)
    print("total", round(total, 2))
