/**
 * Card sounds, synthesized — no audio files. Off until the person turns them
 * on (see card-motion.ts); every call is a no-op before that or on the server.
 */
let ctx: AudioContext | null = null;
let enabled = false;

export function setCardSound(on: boolean) {
  enabled = on;
  if (on) {
    try {
      const Ctor = (window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext) as typeof AudioContext | undefined;
      if (!ctx && Ctor) ctx = new Ctor();
      // The phone can refuse to start audio ("Failed to start the audio device"): stay quiet, don't throw.
      if (ctx) void Promise.resolve(ctx.resume()).catch(() => undefined);
    } catch { ctx = null; }
  }
}

export function cardSoundOn() { return enabled && !!ctx; }

function ac(): AudioContext | null { return enabled && ctx ? ctx : null; }

/** A crystalline tick: the sound of a facet catching a light. */
export function tick(vol = 0.25) {
  const a = ac(); if (!a) return;
  const t = a.currentTime;
  const o = a.createOscillator(), g = a.createGain();
  o.type = "sine"; o.frequency.setValueAtTime(5200, t); o.frequency.exponentialRampToValueAtTime(2600, t + 0.07);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + 0.1);
  const n = a.createBufferSource(), b = a.createBuffer(1, Math.floor(a.sampleRate * 0.04), a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i += 1) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  n.buffer = b; const f = a.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 6000; const g2 = a.createGain(); g2.gain.value = vol * 0.5;
  n.connect(f).connect(g2).connect(a.destination); n.start(t);
}

/** A soft glass clink: a new material settling. */
export function clink() {
  const a = ac(); if (!a) return;
  const t = a.currentTime;
  ([[1760, 0.6], [2640, 0.35], [3520, 0.2]] as const).forEach(([fq, v], i) => {
    const o = a.createOscillator(), g = a.createGain();
    o.type = "sine"; o.frequency.value = fq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * 0.4, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.9 - i * 0.15);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t + 1);
  });
}

/** Rising hum while a card charges before it cracks. */
export function charge() {
  const a = ac(); if (!a) return;
  const t = a.currentTime;
  const o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain();
  o.type = "sawtooth"; o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(900, t + 1.2);
  f.type = "lowpass"; f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(5000, t + 1.2);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + 0.3); g.gain.setValueAtTime(0.25, t + 1.1); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3);
  o.connect(f).connect(g).connect(a.destination); o.start(t); o.stop(t + 1.35);
}

/** The shatter: a filtered noise burst, a sub drop and a scatter of ticks. */
export function boom() {
  const a = ac(); if (!a) return;
  const t = a.currentTime;
  const n = a.createBufferSource(), b = a.createBuffer(1, Math.floor(a.sampleRate * 0.9), a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i += 1) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.5);
  n.buffer = b; const f = a.createBiquadFilter(); f.type = "lowpass"; f.frequency.setValueAtTime(4000, t); f.frequency.exponentialRampToValueAtTime(200, t + 0.8);
  const g = a.createGain(); g.gain.value = 0.6; n.connect(f).connect(g).connect(a.destination); n.start(t);
  const o = a.createOscillator(), g3 = a.createGain(); o.type = "sine"; o.frequency.setValueAtTime(160, t); o.frequency.exponentialRampToValueAtTime(35, t + 0.7);
  g3.gain.setValueAtTime(0.5, t); g3.gain.exponentialRampToValueAtTime(0.0001, t + 0.8); o.connect(g3).connect(a.destination); o.start(t); o.stop(t + 0.85);
  for (let k = 0; k < 8; k += 1) setTimeout(() => tick(0.1), 80 + k * 60 + Math.random() * 80);
}

/** Five rising notes when the new tier lands. */
export function chime() {
  const a = ac(); if (!a) return;
  const t = a.currentTime;
  [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((fq, i) => {
    const o = a.createOscillator(), g = a.createGain(); o.type = "sine"; o.frequency.value = fq;
    const st = t + i * 0.07; g.gain.setValueAtTime(0.0001, st); g.gain.exponentialRampToValueAtTime(0.22, st + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, st + 1.4);
    o.connect(g).connect(a.destination); o.start(st); o.stop(st + 1.5);
  });
}

/** Short buzz through the phone, when it allows. */
export function buzz(pattern: number | number[]) {
  try { if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(pattern); } catch { /* not allowed */ }
}

/** A wrapper tearing: a short noise sweep that brightens as it rips. */
export function rip(length = 0.34) {
  const a = ac(); if (!a) return;
  const t = a.currentTime;
  const n = a.createBufferSource(), b = a.createBuffer(1, Math.floor(a.sampleRate * length), a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i += 1) d[i] = (Math.random() * 2 - 1) * (0.55 + 0.45 * Math.sin(i / 37));
  n.buffer = b;
  const f = a.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 0.9;
  f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(5200, t + length);
  const g = a.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.32, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  n.connect(f).connect(g).connect(a.destination); n.start(t);
}

/** The shared audio context when sound is on (for card-sound3.ts), else null. */
export function cardAudio(): AudioContext | null { return ac(); }
