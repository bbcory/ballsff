/**
 * Jump In sounds, synthesized (no audio files). Nothing plays until the first
 * touch on the field (browsers require that) and nothing plays at all when the
 * Sound setting is off. Every call is safe on the server and never throws.
 */
import { arcadeOn } from "@/lib/rebuild/arcade";
import { joinSwitches } from "@/lib/switches";
import { Keeper } from "./audio/keeper";
import { hushMade, playCrowd, playOne, giveEngine } from "./audio/play";

let ctx: AudioContext | null = null;
// (Football's saved switch from the start: a kick or an end screen can be the first thing after a restart. Basketball says its own.)
let on = keptOn();
function keptOn(): boolean {
  if (!arcadeOn()) return true;
  joinSwitches();
  try {
    return (JSON.parse(localStorage.getItem("bb-jumpin-prefs") ?? "{}") as { sound?: unknown }).sound !== false;
  } catch {
    return true;
  }
}
let bed: { src: AudioBufferSourceNode; gain: GainNode } | null = null;
let noiseBuf: AudioBuffer | null = null;

export function setGameSound(enabled: boolean) {
  on = enabled;
  if (!enabled) crowdBed(false);
}
/** The arcade look's sounds (audio/) play on this same engine, and only while it runs. */
// (Asked for from a game's first frame on: from then any tap counts, wherever on the screen it lands.)
giveEngine(() => (on && typeof window !== "undefined" ? kept().get() : null));

/** Arcade: its own engine, looked after (audio/keeper.ts), so a call or another app never leaves a game silent for good. */
let keeper: Keeper | null = null;
function kept(): Keeper {
  if (keeper) return keeper;
  const k = new Keeper({
    make: () => {
      const c = new AudioContext();
      // (Said out loud what is the iPhone's habit anyway: quiet on silent, and never in the way of his own music.)
      const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
      if (session) session.type = "ambient";
      return c;
    },
    now: () => performance.now() / 1000,
    shown: () => document.visibilityState !== "hidden",
  });
  // (An iPhone starts sound for a finger that is lifted, not for one that lands.)
  for (const e of ["pointerup", "touchend", "click", "keydown"]) window.addEventListener(e, () => on && k.tap(), { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => (document.visibilityState === "hidden" ? hushMade() : k.back()));
  window.addEventListener("pageshow", (e) => e.persisted && k.back());
  return (keeper = k);
}

/** Call from a touch handler: starts (or wakes) the audio engine. */
export function unlockGameSound() {
  if (!on || typeof window === "undefined") return;
  if (arcadeOn()) {
    kept().want();
    // (Called from a press that already counts: the one that brought him here may be the only one for a while.)
    if ((navigator as { userActivation?: { isActive: boolean } }).userActivation?.isActive) kept().tap();
    return;
  }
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

const plainSfx = {
  snap: () => (thud(0.3, 120), hiss("bandpass", 1800, 900, 0.09, 0.12, 0.004, 1.2)),
  throw: (lob: boolean) => hiss("bandpass", lob ? 500 : 800, lob ? 1600 : 2600, lob ? 0.34 : 0.2, 0.16, 0.03, 1.4),
  catch: () => (tone("sine", 210, 130, 0.09, 0.28), hiss("highpass", 2500, 2000, 0.05, 0.1, 0.003)),
  juke: () => hiss("bandpass", 2600, 1200, 0.13, 0.1, 0.01, 2),
  hit: () => thud(0.42),
  bigHit: () => (thud(0.6, 80), hiss("bandpass", 1500, 500, 0.2, 0.2, 0.004)),
  /** Arcade, a knockout: a deep thud you feel, and the building going "ooooh". */
  knockout: () => (thud(0.85, 62), tone("sine", 46, 30, 0.42, 0.4), hiss("bandpass", 1300, 380, 0.26, 0.22, 0.004), hiss("bandpass", 430, 300, 1.5, 0.34, 0.28, 3.2, 0.14), hiss("bandpass", 860, 620, 1.3, 0.09, 0.3, 4, 0.16)),
  whistle: () => (tone("square", 2850, 2850, 0.32, 0.05, 0.1, 34), tone("square", 3080, 3080, 0.32, 0.04, 0.1, 34)),
  /** The crowd likes it: bigger for touchdowns. */
  cheer: (big: boolean) => (hiss("bandpass", 700, 1500, big ? 2.4 : 1.2, big ? 0.3 : 0.18, big ? 0.35 : 0.2, 0.5), hiss("highpass", 2400, 3600, big ? 2 : 1, big ? 0.08 : 0.05, 0.4, 0.5)),
  /** The crowd doesn't. */
  groan: () => hiss("lowpass", 520, 260, 1.1, 0.22, 0.15, 0.7),
  /** A signature ability showed up. */
  star: () => (tone("triangle", 1320, 1320, 0.14, 0.14), tone("triangle", 1760, 1760, 0.3, 0.14, 0.1), tone("sine", 2640, 2640, 0.35, 0.06, 0.1)),
  tick: () => tone("sine", 900, 700, 0.04, 0.08),
  /** The shot clock running out on his own team. */
  clock: () => tone("square", 1250, 1250, 0.09, 0.07),
};

/** Basketball's own sounds: leather on hardwood, the net, the rim, sneakers, the horn. */
const plainHoop = {
  /** One dribble. */
  dribble: () => (tone("sine", 150, 62, 0.085, 0.34), hiss("lowpass", 1100, 300, 0.05, 0.16, 0.002)),
  /** Nothing but net. */
  swish: () => (hiss("highpass", 2600, 5200, 0.2, 0.15, 0.01, 0.7), hiss("bandpass", 1500, 900, 0.26, 0.09, 0.05, 1.1, 0.05)),
  /** Through, off the iron or the glass on the way. */
  net: () => (tone("triangle", 430, 380, 0.09, 0.1), hiss("highpass", 2200, 3800, 0.22, 0.12, 0.02, 0.7, 0.04)),
  /** Off the rim. */
  rim: () => (tone("triangle", 540, 505, 0.22, 0.16), tone("square", 812, 790, 0.12, 0.035), thud(0.2, 140)),
  /** A hard plant or cut. */
  squeak: () => tone("sine", 2350 + Math.random() * 500, 3200 + Math.random() * 500, 0.07, 0.035),
  /** A dunk: the rim takes it. */
  slam: () => (thud(0.7, 70), tone("triangle", 320, 180, 0.35, 0.2), hiss("bandpass", 1300, 420, 0.3, 0.22, 0.004)),
  /** End of a quarter, or the shot clock. */
  horn: () => (tone("sawtooth", 233, 233, 0.95, 0.11), tone("sawtooth", 311, 311, 0.95, 0.07), tone("square", 466, 466, 0.95, 0.03)),
  /** The building rising as a shot goes up or a break gets out. */
  swell: () => hiss("bandpass", 500, 1100, 1.1, 0.12, 0.5, 0.5),
  /** "DE-FENSE": two stomps and the building answering, three times round. */
  chant: () => {
    for (let k = 0; k < 3; k++) {
      const t = k * 1.15;
      tone("sine", 92, 60, 0.16, 0.3, t);
      tone("sine", 92, 60, 0.16, 0.3, t + 0.3);
      hiss("bandpass", 900, 700, 0.34, 0.13, 0.03, 0.9, t + 0.58);
    }
  },
  /** The organ's six notes going up, before the home team comes down the floor. */
  organ: () => {
    [392, 523, 659, 784, 659, 784].forEach((f, i) => {
      const t = [0, 0.16, 0.32, 0.48, 0.72, 0.84][i]!;
      const d = i === 5 ? 0.5 : i === 3 ? 0.22 : 0.14;
      tone("square", f, f, d, 0.035, t);
      tone("triangle", f / 2, f / 2, d, 0.05, t);
    });
  },
  /** A near miss at home. */
  ooh: () => hiss("bandpass", 420, 300, 0.9, 0.2, 0.08, 1.6),
};

/**
 * With the arcade look on, whoever still asks for one of these by name (the kick meter, the final card, career's table, the
 * play-by-play screen) gets the made one, or nothing where the old one was a beep. The two games themselves don't come by here.
 */
type Said<F> = F extends (...a: infer A) => unknown ? (...a: A) => void : never;
type Quiet<T> = { [K in keyof T]: Said<T[K]> };
const nothing = () => undefined;
function either<T extends object>(plain: T, made: Partial<Quiet<T>>): Quiet<T> {
  const pick = (k: keyof T) => (...a: unknown[]) => void ((arcadeOn() ? (made[k] ?? nothing) : plain[k]) as (...x: unknown[]) => unknown)(...a);
  return Object.fromEntries(Object.keys(plain).map((k) => [k, pick(k as keyof T)])) as unknown as Quiet<T>;
}
export const sfx = either(plainSfx, {
  catch: () => playOne("hands", 0.12),
  hit: () => playOne("kick", 0.4),
  bigHit: () => playOne("padsHard", 0.5),
  whistle: () => playOne("whistle", 0.1),
  cheer: (big: boolean) => playCrowd(big ? "roar" : "cheer", 0.9),
  groan: () => playCrowd("groan", 0.9),
  tick: () => playOne("tap", 0.12),
});
export const hoopSfx = either(plainHoop, {
  horn: () => playOne("horn", 0.15),
});

/** A quiet stadium murmur under the play. */
export function crowdBed(play: boolean) {
  // (Arcade: the murmur is the game's own, and moves with it. Here it only ends.)
  if (arcadeOn()) return play ? undefined : hushMade();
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
