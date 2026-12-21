/**
 * Jump In sounds, synthesized (no audio files). Nothing plays until the first
 * touch on the field (browsers require that) and nothing plays at all when the
 * Sound setting is off. Every call is safe on the server and never throws.
 */
let ctx: AudioContext | null = null;
let on = true;
let bed: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
let noiseBuf: AudioBuffer | null = null;

export function setGameSound(enabled: boolean) {
  on = enabled;
  if (!enabled) crowdBed(false);
}

/** Call from a touch handler: starts (or wakes) the audio engine. */
export function unlockGameSound() {
  if (!on || typeof window === "undefined") return;
  try {
    const Ctor = (window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) as typeof AudioContext | undefined;
    if (!ctx && Ctor) ctx = new Ctor();
    // The phone can refuse to start audio: stay quiet rather than leave an unhandled error.
    if (ctx && ctx.state !== "running") void Promise.resolve(ctx.resume()).catch(() => undefined);
  } catch {
    ctx = null;
  }
}

const ac = (): AudioContext | null => (on && ctx && ctx.state === "running" ? ctx : null);

function noise(a: AudioContext): AudioBuffer {
  if (!noiseBuf || noiseBuf.sampleRate !== a.sampleRate) {
    noiseBuf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

/** A burst of filtered noise: whooshes, hits, the crowd. */
function hiss(type: BiquadFilterType, f0: number, f1: number, dur: number, vol: number, attack = 0.01, q = 0.8, delay = 0) {
  const a = ac();
  if (!a) return;
  try {
    const t = a.currentTime + delay;
    const src = a.createBufferSource();
    src.buffer = noise(a);
    src.loop = true;
    const f = a.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(a.destination);
    src.start(t, Math.random());
    src.stop(t + dur + 0.05);
  } catch {
    /* audio engine went away */
  }
}

function tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0, tremolo = 0) {
  const a = ac();
  if (!a) return;
  try {
    const t = a.currentTime + delay;
    const o = a.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    const g = a.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.setValueAtTime(vol, t + dur * 0.75);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    if (tremolo) {
      const l = a.createOscillator();
      const lg = a.createGain();
      l.frequency.value = tremolo;
      lg.gain.value = vol * 0.6;
      l.connect(lg).connect(g.gain);
      l.start(t);
      l.stop(t + dur);
    }
    o.connect(g).connect(a.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  } catch {
    /* audio engine went away */
  }
}

const thud = (vol: number, low = 95) => (tone("sine", low, low * 0.45, 0.2, vol), hiss("lowpass", 900, 200, 0.12, vol * 0.7, 0.004));

export const sfx = {
  snap: () => (thud(0.3, 120), hiss("bandpass", 1800, 900, 0.09, 0.12, 0.004, 1.2)),
  throw: (lob: boolean) => hiss("bandpass", lob ? 500 : 800, lob ? 1600 : 2600, lob ? 0.34 : 0.2, 0.16, 0.03, 1.4),
  catch: () => (tone("sine", 210, 130, 0.09, 0.28), hiss("highpass", 2500, 2000, 0.05, 0.1, 0.003)),
  juke: () => hiss("bandpass", 2600, 1200, 0.13, 0.1, 0.01, 2),
  hit: () => thud(0.42),
  bigHit: () => (thud(0.6, 80), hiss("bandpass", 1500, 500, 0.2, 0.2, 0.004)),
  whistle: () => (tone("square", 2850, 2850, 0.32, 0.05, 0.1, 34), tone("square", 3080, 3080, 0.32, 0.04, 0.1, 34)),
  /** The crowd likes it: bigger for touchdowns. */
  cheer: (big: boolean) => (hiss("bandpass", 700, 1500, big ? 2.4 : 1.2, big ? 0.3 : 0.18, big ? 0.35 : 0.2, 0.5), hiss("highpass", 2400, 3600, big ? 2 : 1, big ? 0.08 : 0.05, 0.4, 0.5)),
  /** The crowd doesn't. */
  groan: () => hiss("lowpass", 520, 260, 1.1, 0.22, 0.15, 0.7),
  /** A signature ability showed up. */
  star: () => (tone("triangle", 1320, 1320, 0.14, 0.14), tone("triangle", 1760, 1760, 0.3, 0.14, 0.1), tone("sine", 2640, 2640, 0.35, 0.06, 0.1)),
  tick: () => tone("sine", 900, 700, 0.04, 0.08),
};

/** A quiet stadium murmur under the play. */
export function crowdBed(play: boolean) {
  try {
    if (!play) {
      if (bed && ctx) {
        bed.gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.3);
        bed.src.stop(ctx.currentTime + 1.2);
      }
      bed = null;
      return;
    }
    const a = ac();
    if (!a || bed) return;
    const src = a.createBufferSource();
    src.buffer = noise(a);
    src.loop = true;
    const f = a.createBiquadFilter();
    f.type = "bandpass";
    f.frequency.value = 620;
    f.Q.value = 0.4;
    const gain = a.createGain();
    gain.gain.setValueAtTime(0.0001, a.currentTime);
    gain.gain.setTargetAtTime(0.035, a.currentTime, 0.8);
    src.connect(f).connect(gain).connect(a.destination);
    src.start();
    bed = { src, gain };
  } catch {
    bed = null;
  }
}
