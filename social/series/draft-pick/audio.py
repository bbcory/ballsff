"""The series' quiet sound: slowing ticks, one low note as the color drains, room sound. All synthesized.
Also writes the empty voice track (silence as long as the film) and the line times, for a voice to be laid in later.

    python3 audio.py cues.json mix.wav voice_empty.wav lines.srt [voice.wav]"""
import json, sys, wave
import numpy as np

SR = 48000
rng = np.random.default_rng(7)


def env(n, attack, decay):
    t = np.arange(n) / SR
    return np.minimum(1, t / max(attack, 1e-4)) * np.exp(-t / decay)


def tone(f, sec, attack, decay, f_end=None):
    n = int(sec * SR)
    freq = np.linspace(f, f_end or f, n)
    return np.sin(2 * np.pi * np.cumsum(freq) / SR) * env(n, attack, decay)


def soft_noise(sec, smooth):
    n = int(sec * SR)
    x = np.convolve(rng.standard_normal(n + smooth), np.ones(smooth) / smooth, "same")[:n]
    return x / (np.abs(x).max() + 1e-9)


SOUNDS = {   # name: (samples, peak)
    "tick": lambda: (tone(1900, 0.05, 0.001, 0.008) + 0.5 * soft_noise(0.05, 4) * env(int(0.05 * SR), 0.001, 0.006), 0.10),
    "land": lambda: (tone(760, 0.35, 0.002, 0.07) + 0.6 * tone(1520, 0.35, 0.001, 0.03), 0.22),
    "drain": lambda: (tone(62, 2.6, 0.06, 0.9, 55) + 0.35 * tone(124, 2.6, 0.08, 0.7, 110) + 0.12 * tone(186, 2.6, 0.1, 0.5, 165), 0.24),
    "tap": lambda: (tone(420, 0.09, 0.002, 0.02), 0.12),
    "buzz": lambda: (np.sign(tone(150, 0.55, 0.01, 9)) * 0.4 + tone(150, 0.55, 0.01, 9), 0.12),
    "soft": lambda: (tone(196, 0.9, 0.03, 0.3), 0.10),
}


def put(mix, x, at, peak):
    i = int(at * SR)
    x = x / (np.abs(x).max() + 1e-9) * peak
    n = min(len(x), len(mix) - i)
    if n > 0:
        mix[i:i + n] += x[:n]


def write(path, x):
    with wave.open(path, "wb") as w:
        w.setnchannels(1), w.setsampwidth(2), w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())


def stamp(s):
    ms = int(round(s * 1000))
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"


def main(cues, mix_path, voice_path, srt_path, voice=None):
    c = json.load(open(cues))
    mix = soft_noise(c["total"], 260) * 0.012 + soft_noise(c["total"], 30) * 0.004   # the room
    for name, at in c["sfx"]:
        x, peak = SOUNDS[name]()
        put(mix, x, at, peak)
    if voice:
        with wave.open(voice) as w:
            v = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(float) / 32768
        n = min(len(v), len(mix))
        mix[:n] = mix[:n] * 0.7 + v[:n]
    edge = int(0.05 * SR)
    mix[-edge:] *= np.linspace(1, 0, edge)
    write(mix_path, mix)
    write(voice_path, np.zeros(int(c["total"] * SR)))
    open(srt_path, "w", encoding="utf-8").write("".join(f"{i}\n{stamp(a)} --> {stamp(b)}\n{t}\n\n" for i, (a, b, t) in enumerate(c["lines"], 1)))


if __name__ == "__main__":
    main(*sys.argv[1:])
