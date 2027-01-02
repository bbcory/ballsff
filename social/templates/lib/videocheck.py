"""Looks at a finished video before it can be posted, and stops it (exit 1) for the faults people call "glitchy" (Dec 27, 2026: five posted videos had them):
  gap   the picture empties out for a moment between two full screens (cards that vanish before the next arrives)
  veil  the whole background jumps lighter for a moment (a white flash over a dark screen reads as gray)
  empty nothing but a title for the first second
Usage: videocheck.py <video.mp4>"""
import subprocess, sys
import numpy as np

W, H, FPS = 108, 192, 30


def frames(path, fmt="gray"):
    raw = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", path, "-vf", f"fps={FPS},scale={W}:{H}:flags=area,format={fmt}",
                          "-f", "rawvideo", "-"], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, H, W) if fmt == "gray" else np.frombuffer(raw, np.uint8).reshape(-1, H, W, 3).max(3)


def problems(path):
    f = frames(path).astype(np.int16)
    # How much is on screen: detail in the content area (below the title, above TikTok's own buttons).
    body = f[:, 44:140, 8:82]
    ink = (np.abs(np.diff(body, axis=2)) > 9).mean((1, 2)) + (np.abs(np.diff(body, axis=1)) > 9).mean((1, 2))
    # The background's own brightness: the empty strip down the right side and along the bottom.
    edge = np.concatenate([f[:, 150:186].reshape(len(f), -1), f[:, 20:140, 98:].reshape(len(f), -1)], axis=1)
    back = np.median(edge, axis=1)
    # Near-black in every color: a cut from a dark red screen to a light blue one is no white flash (the bright templates, Jan 2027).
    m = frames(path, "rgb24")
    black = np.maximum(np.median(m[:, 150:186].reshape(len(m), -1), axis=1), np.median(m[:, 20:70, 98:].reshape(len(m), -1), axis=1))   # bottom and top: both
    out, n = [], len(f)
    i = 6
    while i < n - 12:
        for k in range(1, 11):  # up to a third of a second
            before, after, low = ink[i - 6:i].max(), ink[i + k:i + k + 8].max(), ink[i:i + k].max()
            if min(before, after) > 0.05 and low < 0.3 * min(before, after):
                out.append(("gap", i / FPS, f"the screen empties for {k} frame(s)"))
                i += k + 10
                break
        i += 1
    i = 6
    while i < n - 30:
        rise = back[i] - back[i - 1]
        if rise > 25 and back[i - 1] < 60 and black[i - 1] < 75 and (back[i + 3:i + 30] < back[i - 1] + 4).any() :
            out.append(("veil", i / FPS, f"the whole background jumps {int(rise)} lighter, then back"))
            i += 30
        i += 1
    if ink[:FPS].max() < 0.02:
        out.append(("empty", 0.0, "nothing to look at in the first second"))
    return out


if __name__ == "__main__":
    bad = problems(sys.argv[1])
    for kind, t, why in bad:
        print(f"video check: {kind} at {t:.2f}s, {why}", file=sys.stderr)
    sys.exit(1 if bad else 0)
