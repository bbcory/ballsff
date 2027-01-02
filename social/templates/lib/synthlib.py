import numpy as np
from scipy.signal import butter, sosfilt
SR = 44100
rng = np.random.default_rng(7)
N = 0; L = None; R = None
def init(total):
    global N, L, R
    N = int(SR * (total + 0.5)); L = np.zeros(N); R = np.zeros(N)

def bp(x, lo, hi, order=2): return sosfilt(butter(order, [lo, hi], "band", fs=SR, output="sos"), x)
def hp(x, f, order=2): return sosfilt(butter(order, f, "high", fs=SR, output="sos"), x)
def lp(x, f, order=2): return sosfilt(butter(order, f, "low", fs=SR, output="sos"), x)
def env(n, a, d):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / d)
    return e
def put(sig, t, gain=1.0, pan=0.0):
    global L, R
    i = int(t * SR)
    if i >= N or i + len(sig) <= 0: return
    if i < 0: sig, i = sig[-i:], 0   # it began before the video does: its rest (this stopped two renders, Jan 2 2027)
    s = sig[: N - i] * gain
    L[i:i + len(s)] += s * (1 - max(0, pan))
    R[i:i + len(s)] += s * (1 + min(0, pan))
def midi(m): return 440 * 2 ** ((m - 69) / 12)

# ---------- instruments ----------
def kick808(f0, dur=0.9):
    n = int(SR * dur); t = np.arange(n) / SR
    f = f0 + (f0 * 3.2) * np.exp(-t / 0.03)
    ph = 2 * np.pi * np.cumsum(f) / SR
    s = np.sin(ph) * np.exp(-t / (dur * 0.45))
    click = hp(rng.standard_normal(n), 2000) * np.exp(-t / 0.004) * 0.3
    return np.tanh(2.2 * (s + click)) * 0.8

def snare():
    n = int(SR * 0.35); t = np.arange(n) / SR
    noise = bp(rng.standard_normal(n), 1200, 8000) * np.exp(-t / 0.09)
    tone = np.sin(2 * np.pi * 190 * t) * np.exp(-t / 0.05)
    clap = np.zeros(n)
    for k, off in enumerate([0, 0.011, 0.022]):
        j = int(off * SR); clap[j:] += bp(rng.standard_normal(n - j), 900, 3500) * np.exp(-np.arange(n - j) / SR / (0.012 if k < 2 else 0.12))
    return np.tanh(1.5 * (noise * 0.7 + tone * 0.5 + clap * 0.6)) * 0.55

def hat(dec=0.035, amp=0.18):
    n = int(SR * 0.12); t = np.arange(n) / SR
    return hp(rng.standard_normal(n), 7000, 4) * np.exp(-t / dec) * amp

def pluck(m, dur=0.5, amp=0.12):
    n = int(SR * dur); t = np.arange(n) / SR; f = midi(m)
    s = sum(np.sin(2 * np.pi * f * k * t + k) / k ** 1.3 for k in range(1, 7))
    s = lp(s, 3200) * env(n, 0.003, dur * 0.3)
    return s * amp

def bell(m, dur=1.2, amp=0.1):
    n = int(SR * dur); t = np.arange(n) / SR; f = midi(m)
    s = np.sin(2 * np.pi * f * t + 1.8 * np.sin(2 * np.pi * f * 3.5 * t) * np.exp(-t / 0.4))
    return s * env(n, 0.002, dur * 0.35) * amp

def pad(ms, dur, amp=0.05):
    n = int(SR * dur); t = np.arange(n) / SR
    s = np.zeros(n)
    for m in ms:
        for det in (-0.12, 0.0, 0.12):
            f = midi(m + det)
            s += 2 * ((f * t) % 1) - 1
    s = lp(s, 1400) / (len(ms) * 3)
    e = np.minimum(1, t / 0.4) * np.minimum(1, (dur - t) / 0.4)
    return s * e * amp

# ---------- SFX ----------
def tick():
    n = int(SR * 0.05); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * 1700 * t) * 0.6 + bp(rng.standard_normal(n), 2000, 6000) * 0.4) * np.exp(-t / 0.008) * 0.22
def pop(up=True):
    n = int(SR * 0.16); t = np.arange(n) / SR
    f = 500 + (900 if up else -200) * (t / 0.16)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env(n, 0.002, 0.05) * 0.32
def whoosh(dur=0.5, rev=False):
    n = int(SR * dur); t = np.arange(n) / SR
    noise = rng.standard_normal(n)
    out = np.zeros(n); chunks = 24
    for c in range(chunks):
        a, b = c * n // chunks, (c + 1) * n // chunks
        fc = 400 + 5000 * (c / chunks if not rev else 1 - c / chunks)
        out[a:b] = bp(noise, fc * 0.7, min(fc * 1.4, 18000))[a:b]
    e = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.5
    return out * e * 0.5
def impact(big=1.0):
    n = int(SR * 1.6); t = np.arange(n) / SR
    f = 55 + 140 * np.exp(-t / 0.04)
    boom = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.5)
    crash = hp(rng.standard_normal(n), 3000) * np.exp(-t / 0.35)
    # The crash rides on top of the clipped boom instead of being clipped with it. Clipped together, the hiss
    # only showed between the boom's flat tops; the video encoder then smeared it back over them and the hit
    # came out up to 6 dB over the mix's peak (see deliver below).
    return (np.tanh(2.5 * boom) * 0.62 + crash * 0.085) * big
def riser(dur):
    n = int(SR * dur); t = np.arange(n) / SR
    noise = rng.standard_normal(n); out = np.zeros(n); chunks = 40
    for c in range(chunks):
        a, b = c * n // chunks, (c + 1) * n // chunks
        fc = 300 + 7000 * (c / chunks) ** 2
        out[a:b] = bp(noise, fc * 0.8, min(fc * 1.3, 18000))[a:b]
    tone = np.sin(2 * np.pi * np.cumsum(200 + 600 * (t / dur) ** 2) / SR) * 0.25
    return (out * 0.6 + tone) * (t / dur) ** 2 * 0.6
def swish():
    n = int(SR * 0.2); t = np.arange(n) / SR
    return bp(rng.standard_normal(n), 2500, 9000) * np.sin(np.pi * t / 0.2) * 0.35


# ---------- delivery: one loudness for every video ----------
# The renderer (HyperFrames, delivery quality) encodes the sound itself and, when the encoded true peak passes
# -1 dBFS, turns the WHOLE mix down. Its encoder (ffmpeg's AAC with noise substitution on) smears hiss over
# clipped drum hits, so that happened on every video, by 3 to 7 dB, and by a different amount each time.
# So the sound is finished here instead: master() brings the mix to TARGET_LUFS under a true-peak ceiling,
# checks it against the exact encode lib/mux.py will make, and render.sh swaps that track into the video.
AAC_ARGS = ["-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-aac_pns", "0"]   # noise substitution off: no smear
DELIVERY_TP = 10 ** (-1.5 / 20)   # leaves room for the app's own re-encode after upload


def _aac_peaks(x):
    """True-peak envelope, one value per millisecond, of x after the AAC encode the video will carry."""
    import os, shutil, subprocess, tempfile
    from scipy.io import wavfile
    d = tempfile.mkdtemp(prefix="bbmaster-")
    try:
        wav, m4a = os.path.join(d, "a.wav"), os.path.join(d, "a.m4a")
        wavfile.write(wav, SR, (np.clip(x, -1, 1) * 32767).astype(np.int16))
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", wav, *AAC_ARGS, m4a], check=True, timeout=180)
        raw = subprocess.run(["ffmpeg", "-v", "error", "-i", m4a, "-f", "f32le", "-ac", "2", "-ar", "192000", "-"], check=True, capture_output=True, timeout=180).stdout
    finally:
        shutil.rmtree(d, ignore_errors=True)
    y = np.abs(np.frombuffer(raw, dtype=np.float32).reshape(-1, 2)).max(1)
    return y[: len(y) // 192 * 192].reshape(-1, 192).max(1)


def deliver(mix):
    """Hold the encoded true peak under DELIVERY_TP with short gain dips where the encode overshoots."""
    from scipy.ndimage import minimum_filter1d
    out = mix * min(1.0, DELIVERY_TP / (np.max(np.abs(mix)) + 1e-9))
    gain = np.ones(len(out)); t_ms = np.arange(len(out)) / SR * 1000.0
    try:
        for _ in range(6):
            over = _aac_peaks(out * gain[:, None]) / DELIVERY_TP
            if over.max() <= 1.02:
                return out * gain[:, None]
            need = np.where(over > 1.0, 0.97 / np.maximum(over, 1e-9), 1.0)
            need = minimum_filter1d(need, 25, mode="nearest")                                # hold 12 ms each side
            need = np.convolve(np.pad(need, 4, mode="edge"), np.ones(9) / 9, "valid")        # 9 ms ramps, no clicks
            gain *= np.interp(t_ms, np.arange(len(need)) + 0.5, need)
        over = _aac_peaks(out * gain[:, None]).max() / DELIVERY_TP                           # still over: plain trim
        return out * gain[:, None] * min(1.0, 1.0 / over)
    except Exception as e:  # never lose a video over mastering
        print("deliver skipped:", str(e)[:120])
        return out


TARGET_LUFS = -14.0   # where every video lands: the usual loudness for phone video


def _lufs(x):
    """Integrated loudness by ffmpeg's EBU R128 meter."""
    import os, re, subprocess, tempfile
    from scipy.io import wavfile
    fd, wav = tempfile.mkstemp(prefix="bblufs-", suffix=".wav"); os.close(fd)
    try:
        wavfile.write(wav, SR, (np.clip(x, -1, 1) * 32767).astype(np.int16))
        err = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", wav, "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True, timeout=180).stderr
    finally:
        os.remove(wav)
    return float(re.findall(r"I:\s+(-?[\d.]+) LUFS", err)[-1])


def limit(x, ceiling):
    """Look-ahead peak limiter: turns the whole signal down for a few milliseconds around a peak (no clipping, so
    highs and lows stay in step and the encoder has nothing to smear)."""
    from scipy.ndimage import maximum_filter1d, minimum_filter1d, uniform_filter1d
    hold, ramp = int(SR * 0.010) | 1, int(SR * 0.006) | 1
    env = maximum_filter1d(np.abs(x).max(1), hold, mode="nearest")
    g = np.minimum(1.0, ceiling / np.maximum(env, 1e-9))
    g = uniform_filter1d(minimum_filter1d(g, ramp, mode="nearest"), ramp, mode="nearest")
    return x * g[:, None]


def master(path, total):
    import shutil
    from scipy.io import wavfile
    from scipy.signal import sosfiltfilt
    mix = np.stack([L, R], 1)
    fade = np.ones(N); fl = int(SR * 1.2); fade[-fl:] = np.linspace(1, 0, fl)
    mix *= fade[:, None]
    if not shutil.which("ffmpeg"):  # no encoder to check against: the plain master
        mix = np.tanh(mix * 1.1); mix /= np.max(np.abs(mix)) + 1e-9; mix *= 0.89
        wavfile.write(path, SR, (mix * 32767).astype(np.int16))
        return
    # Soft-clip only the lows and mids; the highs go around the clipper and sit on top (same reason as impact()).
    low = sosfiltfilt(butter(2, 3500, "low", fs=SR, output="sos"), mix, axis=0)
    mix = np.tanh(low * 1.1) + (mix - low)
    mix *= DELIVERY_TP / (np.max(np.abs(mix)) + 1e-9)
    try:  # bring every video to the same loudness, at most 5 dB of limiting
        push = min(5.0, max(0.0, TARGET_LUFS - _lufs(mix) + 0.4))
        if push > 0.05:
            mix = limit(mix * 10 ** (push / 20), DELIVERY_TP)
    except Exception as e:
        print("loudness step skipped:", str(e)[:120])
    mix = deliver(mix)
    wavfile.write(path, SR, (mix * 32767).astype(np.int16))
def ding():
    n = int(SR * 0.9); t = np.arange(n) / SR
    s = sum(np.sin(2*np.pi*f*t) * a for f, a in [(1318, .5), (1976, .3), (2637, .15)])
    return s * np.exp(-t / 0.25) * 0.35
def buzz():
    n = int(SR * 0.55); t = np.arange(n) / SR
    s = np.sign(np.sin(2*np.pi*110*t)) * 0.5 + np.sign(np.sin(2*np.pi*116*t)) * 0.5
    return lp(s, 1800) * np.minimum(1, (0.55 - t) / 0.05) * 0.22
def stamp():
    n = int(SR * 0.5); t = np.arange(n) / SR
    thud = np.sin(2*np.pi*np.cumsum(70 + 120*np.exp(-t/0.02))/SR) * np.exp(-t/0.12)
    return np.tanh(2 * (thud + lp(rng.standard_normal(n), 2500) * np.exp(-t/0.03) * 0.6)) * 0.6
def rolltick(dec=0.02):
    n = int(SR * 0.06); t = np.arange(n) / SR
    return bp(rng.standard_normal(n), 1500, 5000) * np.exp(-t / dec) * 0.3
def crowd(dur, amp=0.12):
    n = int(SR * dur); t = np.arange(n) / SR
    s = bp(rng.standard_normal(n), 300, 2500)
    return s * np.sin(np.pi * np.clip(t / dur, 0, 1)) * amp


# ---------- extra instruments for the background beds (lib/beds.py) ----------
def thump(dur=0.28):
    """Short punchy kick (house, boom-bap, drumline). Not pitched to the key."""
    n = int(SR * dur); t = np.arange(n) / SR
    f = 48 + 110 * np.exp(-t / 0.035)
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (dur * 0.33))
    click = hp(rng.standard_normal(n), 3000) * np.exp(-t / 0.003) * 0.25
    return np.tanh(2.0 * (s + click)) * 0.8
def clap():
    n = int(SR * 0.3); out = np.zeros(n)
    for off in (0, 0.010, 0.021, 0.033):
        j = int(off * SR); out[j:] += bp(rng.standard_normal(n - j), 900, 4200) * np.exp(-np.arange(n - j) / SR / 0.012)
    j = int(0.033 * SR)
    out[j:] += bp(rng.standard_normal(n - j), 1000, 5000) * np.exp(-np.arange(n - j) / SR / 0.09) * 0.8
    return np.tanh(1.4 * out) * 0.5
def rim():
    n = int(SR * 0.08); t = np.arange(n) / SR
    s = np.sin(2 * np.pi * 1750 * t) * 0.6 + np.sin(2 * np.pi * 820 * t) * 0.4
    return (s + bp(rng.standard_normal(n), 2500, 7000) * 0.3) * np.exp(-t / 0.012) * 0.4
def openhat(dec=0.14, amp=0.16):
    n = int(SR * 0.4); t = np.arange(n) / SR
    return hp(rng.standard_normal(n), 6500, 4) * np.exp(-t / dec) * amp
def tom(m, dur=0.4):
    n = int(SR * dur); t = np.arange(n) / SR; f0 = midi(m)
    f = f0 * (1 + 0.5 * np.exp(-t / 0.03))
    s = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (dur * 0.35))
    return np.tanh(1.6 * (s + lp(rng.standard_normal(n), 1800) * np.exp(-t / 0.01) * 0.2)) * 0.6
def bass(m, dur=0.3, amp=0.3):
    """Round bass note with a little edge so a phone speaker can still hear it."""
    n = int(SR * dur); t = np.arange(n) / SR; f = midi(m)
    s = np.sin(2 * np.pi * f * t) + 0.35 * lp(2 * ((f * t) % 1) - 1, 900)
    e = np.minimum(1, t / 0.004) * np.exp(-t / (dur * 0.6)) * np.minimum(1, (dur - t) / 0.01)
    return np.tanh(1.3 * s) * e * amp
def stab(ms, dur=0.35, amp=0.09, bright=2600):
    """Chord hit: detuned saws through a filter. Bright = brass, darker = keys."""
    n = int(SR * dur); t = np.arange(n) / SR; s = np.zeros(n)
    for m in ms:
        for det in (-0.08, 0.08):
            f = midi(m + det); s += 2 * ((f * t) % 1) - 1
    s = lp(s, bright) / (len(ms) * 2)
    e = np.minimum(1, t / 0.008) * np.exp(-t / (dur * 0.45)) * np.minimum(1, (dur - t) / 0.02)
    return s * e * amp * 4
