"""The ending every video gets: the picture it ends on stays and goes dark and soft, and the BB coin comes up with one line
about the app. No separate card. 1.2 seconds, one movement, one quiet sound.

  python3 outro.py <video.mp4> --template <template id>      (render.sh: the line that fits the template)
  python3 outro.py <video.mp4> --line games [--open]         (our own games: "Coming soon to", with --open "Available now in")
  ... --episode <episode.json>   reads gameOpen from it instead: the app puts its one "open to everybody" switch in there
  ... --over 0.6     it starts that many seconds before the end, so the picture still moves under it
  ... --approved     leaves the video alone unless the template is in words.json "approved" (render.sh does this)
  ... --out new.mp4  writes a new file instead of replacing

Only ffmpeg is needed (FFMPEG / FFPROBE may name other programs). The words are finished see-through pictures in lib/outro/,
drawn by outro/make.mjs. If anything goes wrong the video stays exactly as it was."""
import argparse, json, os, re, subprocess, sys

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "outro")
LONG = 1.2
FF, FP = os.environ.get("FFMPEG", "ffmpeg"), os.environ.get("FFPROBE", "ffprobe")


def line_for(words, template=None, line=None, open_=False):
    name = line or words["templates"].get(template, "more")
    if name == "games":
        name = "now" if open_ else "soon"
    return name if name in words["lines"] else "more"


def probe(path):
    """Size, pictures a second, length of the picture, and whether it has sound. (Some PCs have ffmpeg without ffprobe.)"""
    try:
        j = json.loads(subprocess.run([FP, "-v", "error", "-show_entries", "stream=codec_type,width,height,r_frame_rate,duration", "-of", "json", path],
                                      capture_output=True, text=True, timeout=60, check=True).stdout)
        v = next(s for s in j["streams"] if s["codec_type"] == "video")
        a, b = v["r_frame_rate"].split("/")
        return v["width"], v["height"], int(a) / int(b), float(v["duration"]), any(s["codec_type"] == "audio" for s in j["streams"])
    except FileNotFoundError:
        said = subprocess.run([FF, "-hide_banner", "-stats", "-i", path, "-map", "0:v:0", "-f", "null", "-"], capture_output=True, text=True, errors="replace", timeout=300).stderr
        w, h = re.search(r"Video:.*?, (\d{2,5})x(\d{2,5})", said).groups()
        fps = float(re.search(r"([\d.]+) fps", said).group(1))
        return int(w), int(h), fps, int(re.findall(r"frame=\s*(\d+)", said)[-1]) / fps, "Audio:" in said


def loudest(path):
    """The highest peak of the finished sound in dB, as it is heard (the encoder can go over what it was given)."""
    said = subprocess.run([FF, "-hide_banner", "-nostats", "-i", path, "-map", "0:a", "-af", "ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True, errors="replace", timeout=300).stderr
    m = re.findall(r"Peak:\s+(-?[\d.]+) dBFS", said)
    return float(m[-1]) if m else -99.0


def add(video, out, name, over=0.0, limit=0.7):
    w, h, fps, end, sound = probe(video)
    at = end - over
    hold = LONG - over
    total = at + LONG
    # A dark picture is hardly dimmed, a white one well: the words are white (Jan 1: "over the bright court, less dark").
    seen = subprocess.run([FF, "-v", "error", "-ss", f"{max(0, at - 0.1):.3f}", "-i", video, "-frames:v", "1", "-vf", "scale=1:1:flags=area,format=gray", "-f", "rawvideo", "-"], capture_output=True).stdout
    dim = min(0.72, max(0.42, 60 / max(1, seen[0] if seen else 140)))
    soft = f"gblur=sigma={w / 1080 * 16:.1f},lutyuv=y='16+(val-16)*{dim:.2f}':u='128+(val-128)*0.5':v='128+(val-128)*0.5'"
    rise = f"{h / 1920 * 40:.1f}*pow(1-min(1,max(0,(t-{at + 0.1:.3f})/0.32)),3)"
    # (All of it in the video's own color format: in RGB this ffmpeg left a black strip down the right edge, Jan 1 2027.)
    graph = ";".join([
        f"[0:v]fps={fps:g},format=yuv420p,tpad=stop_mode=clone:stop_duration={hold + .2:.3f},split[still][under]",
        f"[under]trim=start={at:.3f},{soft},format=yuva420p,fade=in:st={at:.3f}:d=0.2:alpha=1[dark]",
        f"[still][dark]overlay=eof_action=pass:format=yuv420[base]",
        f"[1:v]scale={w}:{h}:out_color_matrix=bt709:out_range=tv,format=yuva420p,fade=in:st={at + 0.1:.3f}:d=0.2:alpha=1[words]",
        f"[base][words]overlay=x=0:y='{rise}':enable='gte(t,{at + 0.1:.3f})':format=yuv420,format=yuv420p,setsar=1[v]",
        # The video's own sound runs out under it instead of stopping dead.
        (f"[0:a]aresample=48000,apad,afade=t=out:st={max(0, at - .05):.3f}:d=0.6[own]" if sound else "anullsrc=r=48000:cl=stereo[own]"),
        f"[2:a]aresample=48000,pan=stereo|c0=c0|c1=c0,adelay={int((at + 0.08) * 1000)}:all=1,apad[tone]",
        f"[own][tone]amix=inputs=2:normalize=0:duration=longest,alimiter=limit={limit:.3f}:attack=2:release=40:level=false[a]",
    ])
    tmp = out + ".outro.mp4"
    subprocess.run([FF, "-v", "error", "-y", "-i", video, "-loop", "1", "-framerate", f"{fps:g}", "-i", os.path.join(HERE, f"{name}.png"), "-i", os.path.join(HERE, "sound.wav"),
                    "-filter_complex", graph, "-map", "[v]", "-map", "[a]", "-t", f"{total:.3f}", "-c:v", "libx264", "-preset", "medium", "-crf", "17", "-maxrate", "11M", "-bufsize", "22M",
                    "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-aac_pns", "0",
                    "-movflags", "+faststart", tmp], check=True, timeout=900)
    made = probe(tmp)[3]
    if abs(made - total) > 0.1:
        raise RuntimeError(f"{made:.2f} s long, not {total:.2f}")
    top = loudest(tmp)
    if top > -1.0 and limit > 0.4:   # a hard hit in the first second came out at +1.1 once (Jan 2 2027): again, with that much less room
        return add(video, out, name, over, max(0.4, limit * 10 ** (-(top + 1.6) / 20)))
    os.replace(tmp, out)
    return total


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("video"); p.add_argument("--template"); p.add_argument("--line"); p.add_argument("--over", type=float, default=0.0); p.add_argument("--out"); p.add_argument("--open", action="store_true"); p.add_argument("--episode"); p.add_argument("--approved", action="store_true")
    o = p.parse_args()
    is_open = o.open or (bool(o.episode) and json.load(open(o.episode, encoding="utf-8")).get("gameOpen") is True)
    name = line_for(json.load(open(os.path.join(HERE, "words.json"), encoding="utf-8")), o.template, o.line, is_open)
    if o.approved and o.template not in json.load(open(os.path.join(HERE, "words.json"), encoding="utf-8"))["approved"]:
        print(f"no outro: {o.template} isn't on the approved list"); sys.exit(0)   # the video stays as it is
    try:
        print(f"outro {name}: {add(o.video, o.out or o.video, name, o.over):.2f} s in all")
    except Exception as e:
        err = getattr(e, "stderr", None) or e
        print("outro left out, the video stays as it was:", str(err)[:400], file=sys.stderr)
        for f in [(o.out or o.video) + ".outro.mp4"]:
            if os.path.exists(f):
                os.remove(f)
        sys.exit(1 if o.out else 0)
