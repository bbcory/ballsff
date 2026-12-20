"""Swap the finished sound into a rendered video: python3 mux.py <video.mp4> <mix.wav>

The renderer's own audio encode turns loud mixes down by a different amount on every video (see the delivery
notes in synthlib.py). This puts the mastered mix in with the encode master() already checked, and leaves the
picture untouched (stream copy). If anything goes wrong the video is left exactly as the renderer made it."""
import json, os, subprocess, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from synthlib import AAC_ARGS


def probe(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-show_entries", "stream=codec_type,codec_name,duration:format=duration", "-of", "json", path],
                         capture_output=True, text=True, timeout=60, check=True).stdout
    j = json.loads(out)
    kinds = {s["codec_type"]: s for s in j.get("streams", [])}
    return kinds, float(j["format"]["duration"])


def main(video, wav):
    tmp = video + ".mux.mp4"
    try:
        kinds, dur = probe(video)
        if "video" not in kinds:
            raise RuntimeError("no picture in the render")
        vdur = float(kinds["video"].get("duration") or dur)
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", video, "-i", wav, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy",
                        "-af", "apad", *AAC_ARGS, "-t", f"{vdur:.3f}", "-movflags", "+faststart", tmp], check=True, timeout=300)
        k2, d2 = probe(tmp)
        if "video" not in k2 or "audio" not in k2 or abs(d2 - dur) > 0.08 or os.path.getsize(tmp) < 100_000:
            raise RuntimeError(f"the swapped file looks wrong (duration {d2:.2f} vs {dur:.2f})")
        os.replace(tmp, video)
        print("sound swapped in")
    except Exception as e:
        print("sound swap skipped, keeping the renderer's audio:", str(e)[:200])
        if os.path.exists(tmp):
            os.remove(tmp)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
