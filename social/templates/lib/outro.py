"""The ending every video gets: the picture it ends on stays and goes dark and soft, and the BB coin comes up with one line
about the app. No separate card. 1.8 seconds, one movement, one quiet sound.

  python3 outro.py <video.mp4> --template <template id>      (render.sh: the line that fits the template)
  python3 outro.py <video.mp4> --line games                  (our own games: "Coming soon to", or "All this and more in"
                                                              once games_open in outro/words.json is true: one switch)
  ... --over 0.6     it starts that many seconds before the end, so the picture still moves under it
  ... --out new.mp4  writes a new file instead of replacing

Only ffmpeg is needed (FFMPEG / FFPROBE may name other programs). The words are finished see-through pictures in lib/outro/,
drawn by outro/make.mjs. If anything goes wrong the video stays exactly as it was."""
import argparse, json, os, subprocess, sys

HERE = os.path.join(os.path.dirname(os.path.abspath(__file__)), "outro")
LONG = 1.8
FF, FP = os.environ.get("FFMPEG", "ffmpeg"), os.environ.get("FFPROBE", "ffprobe")


def line_for(words, template=None, line=None):
    name = line or words["templates"].get(template, "more")
    if name == "games":
        name = "more" if words["games_open"] else "soon"
    return name if name in words["lines"] else "more"


def probe(path):
    j = json.loads(subprocess.run([FP, "-v", "error", "-show_entries", "stream=codec_type,width,height,r_frame_rate,nb_frames,duration", "-of", "json", path],
                                  capture_output=True, text=True, timeout=60, check=True).stdout)
    v = next(s for s in j["streams"] if s["codec_type"] == "video")
    a, b = v["r_frame_rate"].split("/")
    return v, int(a) / int(b), any(s["codec_type"] == "audio" for s in j["streams"])


def add(video, out, name, over=0.0):
    v, fps, sound = probe(video)
    end = float(v["duration"])
    at = end - over
    w, h = v["width"], v["height"]
    hold = LONG - over
    total = at + LONG
    soft = f"gblur=sigma={w / 1080 * 16:.1f},lutyuv=y='16+(val-16)*0.3':u='128+(val-128)*0.3':v='128+(val-128)*0.3'"
    rise = f"{h / 1920 * 40:.1f}*pow(1-min(1,max(0,(t-{at + 0.2:.3f})/0.55)),3)"
    # (All of it in the video's own color format: in RGB this ffmpeg left a black strip down the right edge, Jan 1 2027.)
    graph = ";".join([
        f"[0:v]fps={fps:g},format=yuv420p,tpad=stop_mode=clone:stop_duration={hold + .2:.3f},split[still][under]",
        f"[under]trim=start={at:.3f},{soft},format=yuva420p,fade=in:st={at:.3f}:d=0.34:alpha=1[dark]",
        f"[still][dark]overlay=eof_action=pass:format=yuv420[base]",
        f"[1:v]scale={w}:{h}:out_color_matrix=bt709:out_range=tv,format=yuva420p,fade=in:st={at + 0.2:.3f}:d=0.34:alpha=1[words]",
        f"[base][words]overlay=x=0:y='{rise}':enable='gte(t,{at + 0.2:.3f})':format=yuv420,format=yuv420p,setsar=1[v]",
        # The video's own sound runs out under it instead of stopping dead.
        (f"[0:a]aresample=48000,apad,afade=t=out:st={max(0, at - .05):.3f}:d=0.6[own]" if sound else "anullsrc=r=48000:cl=stereo[own]"),
        f"[2:a]aresample=48000,pan=stereo|c0=c0|c1=c0,adelay={int((at + 0.16) * 1000)}:all=1,apad[tone]",
        "[own][tone]amix=inputs=2:normalize=0:duration=longest[a]",
    ])
    tmp = out + ".outro.mp4"
    subprocess.run([FF, "-v", "error", "-y", "-i", video, "-loop", "1", "-framerate", f"{fps:g}", "-i", os.path.join(HERE, f"{name}.png"), "-i", os.path.join(HERE, "sound.wav"),
                    "-filter_complex", graph, "-map", "[v]", "-map", "[a]", "-t", f"{total:.3f}", "-c:v", "libx264", "-preset", "medium", "-crf", "17",
                    "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-aac_pns", "0",
                    "-movflags", "+faststart", tmp], check=True, timeout=900)
    made = float(probe(tmp)[0]["duration"])
    if abs(made - total) > 0.1:
        raise RuntimeError(f"{made:.2f} s long, not {total:.2f}")
    os.replace(tmp, out)
    return total


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("video"); p.add_argument("--template"); p.add_argument("--line"); p.add_argument("--over", type=float, default=0.0); p.add_argument("--out")
    o = p.parse_args()
    name = line_for(json.load(open(os.path.join(HERE, "words.json"), encoding="utf-8")), o.template, o.line)
    try:
        print(f"outro {name}: {add(o.video, o.out or o.video, name, o.over):.2f} s in all")
    except Exception as e:
        err = getattr(e, "stderr", None) or e
        print("outro left out, the video stays as it was:", str(err)[:400], file=sys.stderr)
        for f in [(o.out or o.video) + ".outro.mp4"]:
            if os.path.exists(f):
                os.remove(f)
        sys.exit(1 if o.out else 0)
