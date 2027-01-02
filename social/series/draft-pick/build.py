"""One story file -> a HyperFrames composition plus cues.json for the sound and the empty voice track.

    python3 build.py <out_dir> stories/<story>.json

A story is data only: a spinner (optional) and one beat per line {sec, scene, args, text, mood, push, sfx}."""
import base64, json, os, random, sys

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = ["/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf"]


def ticks(spin):
    """The spinner's ticks, slowing down to the landing: [[second, pick, year], ...]. The same list drives the sound."""
    land, gap, t, times = spin["land"], 0.46, spin["land"], []
    while t - gap > 0:
        t -= gap
        times.append(round(t, 3))
        gap = max(0.07, gap * 0.87)
    times.append(0.0)
    rnd, out = random.Random(spin["pick"] * 100 + spin["year"]), []
    for i, at in enumerate(sorted(set(times))):
        out.append([at, rnd.choice([p for p in range(1, 13) if not out or p != out[-1][1]]), rnd.randint(2012, 2025)])
    return out


def main(out, path):
    story = json.load(open(path, encoding="utf-8"))
    spin = story.get("spin")
    at, lines, sfx = 0.0, [], []
    if spin:
        spin["ticks"] = ticks(spin)
        at = spin["sec"]
        lines.append([0.0, spin["land"], " ".join(spin["title"])])
        lines.append([spin["land"], spin["sec"], f"Pick {spin['pick']}. {spin['year']}."])
        sfx += [["tick", x[0]] for x in spin["ticks"][1:]] + [["land", spin["land"]], ["drain", spin["drain"]]]
    for b in story["beats"]:
        if b.get("text"):
            lines.append([round(at, 3), round(at + b["sec"], 3), b["text"].replace(" / ", " ")])
        sfx += [[name, round(at + off, 3)] for name, off in b.get("sfx", [])]
        at += b["sec"]
    total = round(at, 3)
    os.makedirs(out, exist_ok=True)
    font = next((f for f in FONTS if os.path.exists(f)), None)
    face = f'@font-face {{ font-family:Story; src:url(data:font/ttf;base64,{base64.b64encode(open(font, "rb").read()).decode()}); }}' if font else ""
    js = "".join(open(os.path.join(HERE, f), encoding="utf-8").read() for f in ("kit.js", "engine.js"))
    data = json.dumps(story).replace("</", "<\\/")
    open(os.path.join(out, "index.html"), "w", encoding="utf-8").write(f'''<!doctype html>
<html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=1080, height=1920" />
<script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
<style>{face} * {{ margin:0; padding:0; }} html,body {{ width:1080px; height:1920px; overflow:hidden; background:#0f1a33; }} text {{ font-weight:bold; }}</style></head>
<body><div id="main" data-composition-id="main" data-start="0" data-duration="{total}" data-width="1080" data-height="1920">
<svg id="art" width="1080" height="1920" viewBox="0 0 1080 1920" style="font-family:Story, serif"></svg></div>
<script>{js}</script>
<script>
const S = {data};
const svg = document.getElementById("art");
let now = 0;
const clock = {{ get t() {{ return now; }}, set t(v) {{ now = v; ENGINE.draw(svg, S, v); }} }};
const tl = gsap.timeline({{ paused: true }});
tl.fromTo(clock, {{ t: 0 }}, {{ t: {total}, duration: {total}, ease: "none" }}, 0);
ENGINE.draw(svg, S, 0);
document.fonts.ready.then(() => ENGINE.draw(svg, S, now));
window.__timelines = window.__timelines || {{}};
window.__timelines["main"] = tl;
</script></body></html>''')
    json.dump({"total": total, "lines": lines, "sfx": sfx}, open(os.path.join(out, "cues.json"), "w"), indent=1)
    print("total", total, "lines", len(lines))


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
