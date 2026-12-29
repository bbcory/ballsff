/**
 * The one place the arcade games' sounds are played from. Every sound goes the same way out: its own loudness and side, the
 * room's echo beside it, then one gentle compressor and a stop just under full, so a dunk with the whole building up never
 * crackles on a phone's speaker. It never plays more than `MOST` at once. The people's murmur is one loop under it all that
 * rises and falls with the game.
 *
 * Sounds are made a few thousandths of a second at a time after a game is up (bodies.ts), never in the way of a frame, and
 * kept for as long as the app is open. A recording, once there is one, takes a made sound's place (clips.ts).
 */
import { levelOf, LOUDNESS } from "./level";
import { volumeOf } from "./volumes";
import { SWITCHES } from "./switches";
import { making, RATE, TAKES, type SoundId } from "./bodies";
import { bedSound, clip, loudOf, tapeState } from "./clips";
import type { Sport } from "./tapes";
import type { Cue, Venue } from "./ear";
import { familyOf } from "./ear";
import { echo, ROOM } from "./room";
import { houseNow, houseQuiet } from "./house";
import { bedHeight, BEDS } from "./beds";

/** Voices at once. */
const MOST = 14;
/** All of them at once. */
const ROARS = new Set<SoundId>(["roar", "wild", "fenceRoar"]);
/** Milliseconds of making between two breaths. */
const SLICE = 3;

const made = new Map<string, Float32Array<ArrayBuffer>>();
const key = (id: SoundId, take: number) => `${id}:${take}`;
const line: { id: SoundId; take: number }[] = [];
let now: { k: string; g: Generator<void, Float32Array, void> } | null = null;
let pumping = false;
/** Puts the sounds a sport needs in the line to be made, the ones heard first at the front. */
export function prepare(ids: readonly SoundId[]) {
  if (typeof window === "undefined") return;
  for (const id of ids.filter((i) => SWITCHES[i]))
    for (let t = 0; t < TAKES[id]; t++)
      if (
        !made.has(key(id, t)) &&
        now?.k !== key(id, t) &&
        !line.some((l) => l.id === id && l.take === t)
      )
        line.push({ id, take: t });
  // (One take of each first: then everything can be heard, and the others make it livelier.)
  line.sort((a, b) => a.take - b.take);
  if (!pumping && line.length) {
    pumping = true;
    setTimeout(pump, 400);
  }
}
let held = false;
/** While a court is being built nothing is made: that time is the loading's. (The line waits; nothing is lost.) */
export const holdMaking = (on: boolean) => void (held = on);
function pump() {
  if (held) return void setTimeout(pump, 120);
  const t0 = performance.now();
  try {
    while (performance.now() - t0 < SLICE) {
      if (!now) {
        const l = line.shift();
        if (!l) return void (pumping = false);
        now = { k: key(l.id, l.take), g: making(l.id, l.take) };
      }
      const s = now.g.next();
      if (s.done) {
        made.set(now.k, s.value as Float32Array<ArrayBuffer>);
        now = null;
      }
    }
  } catch {
    now = null;
  }
  setTimeout(pump, 24);
}

interface Live {
  id: SoundId;
  src: AudioBufferSourceNode;
  gain: GainNode;
  vol: number;
  at: number;
  end: number;
}

export class Mix {
  private bufs = new Map<string, AudioBuffer>();
  private dry: GainNode;
  private wet: GainNode;
  private room: ConvolverNode;
  private live: Live[] = [];
  /** When the people last went up all together (the engine's clock). */
  private roared = -99;
  /** Seconds since that began. */
  get sinceRoar() {
    return this.ctx.currentTime - this.roared;
  }
  private bed: { gain: GainNode; src: AudioBufferSourceNode[]; out: GainNode } | null = null;
  private venue: Venue | null = null;
  constructor(readonly ctx: AudioContext) {
    const c = ctx;
    this.dry = c.createGain();
    this.wet = c.createGain();
    this.room = c.createConvolver();
    this.room.normalize = false;
    // Nothing a phone can't play anyway: it would only push the rest down.
    const low = c.createBiquadFilter();
    low.type = "highpass";
    low.frequency.value = 110;
    const squeeze = c.createDynamicsCompressor();
    squeeze.threshold.value = -18;
    squeeze.knee.value = 12;
    squeeze.ratio.value = 3;
    squeeze.attack.value = 0.004;
    squeeze.release.value = 0.2;
    const stop = c.createDynamicsCompressor();
    stop.threshold.value = -4;
    stop.knee.value = 0;
    stop.ratio.value = 20;
    stop.attack.value = 0.001;
    stop.release.value = 0.08;
    this.dry.connect(low);
    this.wet.connect(low);
    this.out = c.createGain();
    this.out.gain.value = LOUDNESS * volumeOf("game");
    low.connect(squeeze).connect(stop).connect(this.out).connect(c.destination);
  }

  /** The last thing everything but the bed goes through: the app's own height, and his "Game" slider. */
  private out!: GainNode;

  /** The room they are in now. */
  place(v: Venue) {
    if (v === this.venue) return;
    this.hush();
    this.venue = v;
    const e = echo(v, this.ctx.sampleRate);
    try {
      this.room.disconnect();
      this.dry.disconnect(this.room);
    } catch {
      /* it wasn't joined up yet */
    }
    // (Outdoors the echo isn't even worked out.)
    if (!e) return;
    const b = this.ctx.createBuffer(1, e.length, this.ctx.sampleRate);
    b.getChannelData(0).set(e);
    this.room.buffer = b;
    this.dry.connect(this.room);
    this.room.connect(this.wet);
    this.wet.gain.value = ROOM[v].wet;
  }

  /** The sport being played: once its recordings are here, nothing made is heard in it. */
  sport: Sport | null = null;
  private buffer(id: SoundId, take: number): AudioBuffer | null {
    const real = clip(id, take);
    if (real) return real;
    if (this.sport && tapeState(this.sport) === "here") return null;
    const k = key(id, take);
    const kept = this.bufs.get(k);
    if (kept) return kept;
    // (Not made yet: another take of it, or nothing.)
    const o = made.get(k) ?? made.get(key(id, 0));
    if (!o) return null;
    const b = this.ctx.createBuffer(1, o.length, RATE);
    b.copyToChannel(o, 0);
    if (made.has(k)) this.bufs.set(k, b);
    return b;
  }

  /** Plays what an ear let through. `ago` = the ear's own time now. */
  play(cues: readonly Cue[], ago: number) {
    this.out.gain.value = LOUDNESS * volumeOf("game");
    const t = this.ctx.currentTime;
    this.live = this.live.filter((l) => l.end > t);
    // (scripts/sound/live.ts writes down what is heard; in the app nobody has put this there.)
    (globalThis as { __heard?: Cue[] }).__heard?.push(...cues);
    for (const c of cues) {
      // (Also what doesn't come through an ear: ONE ON ONE's end.)
      if (!SWITCHES[c.id]) continue;
      const b = this.buffer(c.id, c.take);
      if (!b) continue;
      if (this.live.length >= MOST) {
        // The quietest makes room, unless this one is quieter still.
        const least = this.live.reduce((a, l) => (l.vol < a.vol ? l : a));
        if (least.vol >= c.vol) continue;
        this.end(least, t);
      }
      const at = t + Math.max(0, c.at - ago);
      const src = this.ctx.createBufferSource();
      src.buffer = b;
      src.playbackRate.value = c.rate;
      const gain = this.ctx.createGain();
      const vol = c.vol * loudOf(c.id) * levelOf(c.id);
      gain.gain.value = vol;
      // (In the middle of it: no click.)
      if (c.from)
        (gain.gain.setValueAtTime(0, at), gain.gain.linearRampToValueAtTime(vol, at + 0.12));
      if (ROARS.has(c.id)) this.roared = at;
      if (c.id === "whistle" || c.id === "horn") this.standBack(at);
      let out: AudioNode = src.connect(gain);
      if (c.pan && familyOf(c.id) !== "crowd" && this.ctx.createStereoPanner) {
        const p = this.ctx.createStereoPanner();
        p.pan.value = c.pan;
        out = out.connect(p);
      }
      out.connect(this.dry);
      const l: Live = {
        id: c.id,
        src,
        gain,
        vol: c.vol,
        at,
        end: at + (b.duration - (c.from ?? 0)) / c.rate,
      };
      src.onended = () => out.disconnect();
      src.start(at, c.from ?? 0);
      this.live.push(l);
    }
  }
  /** These have been overtaken by what happened: away with them, softly. */
  stop(ids: readonly SoundId[]) {
    if (!ids.length) return;
    const t = this.ctx.currentTime;
    for (const l of [...this.live]) if (ids.includes(l.id)) this.end(l, t);
  }
  /** `dry`: nothing comes back from the stands (a practice: nobody is in them). */
  echoes(dry: boolean) {
    const to = dry || !this.venue ? 0 : ROOM[this.venue].wet;
    if (this.wet.gain.value !== to) this.wet.gain.value = to;
  }
  private end(l: Live, t: number) {
    // (One that hasn't begun is simply never heard.)
    l.gain.gain.setTargetAtTime(0, t, 0.012);
    l.src.stop(Math.max(t, l.at) + 0.06);
    this.live = this.live.filter((x) => x !== l);
  }

  /**
   * The place's quiet (beds.ts), from a recording only: the made one was no better than silence by any number to be had (docs/sound.md).
   * It comes in with the court, goes out at a pause and the end (`stir` −1) and rises a little with the game (`stir` 0 to 1).
   */
  murmur(stir: number) {
    const to = stir < 0 || !this.venue ? 0 : bedHeight(this.venue) * (0.85 + 0.3 * stir);
    if (!this.bed) {
      // (After the game's own sounds: they are needed first.)
      if (to <= 0 || !this.venue || (this.sport && tapeState(this.sport) === "waiting")) return;
      const place = BEDS[this.venue];
      const b = place && bedSound(this.venue, this.ctx);
      if (!place || !b) return;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      // Two of them at different places and speeds: it never comes round the same.
      const src = [0, 1].map((k) => {
        const s = this.ctx.createBufferSource();
        s.buffer = b;
        s.loop = true;
        s.loopStart = place.from;
        s.loopEnd = place.from + place.long;
        s.playbackRate.value = k ? 0.93 : 1.04;
        s.connect(gain);
        s.start(0, place.from + k * place.long * 0.47);
        return s;
      });
      // (Round the echo and the squeeze: it was recorded in its own room, and must not rise and fall under every hit.)
      const out = this.ctx.createGain();
      out.gain.value = LOUDNESS;
      gain.connect(out).connect(this.ctx.destination);
      this.bed = { gain, src, out };
    }
    this.bed.out.gain.value = LOUDNESS * volumeOf("bed");
    // (A score: up or down with the lights (house.ts), and no whistle holds it back.)
    const house = stir < 0 ? null : houseNow();
    if (!house && this.ctx.currentTime < this.under) return;
    this.bed.gain.gain.setTargetAtTime(to * (house?.k ?? 1), this.ctx.currentTime, stir < 0 ? 0.15 : (house?.ease ?? 0.9));
  }
  /** Until when the bed stands back for a whistle. */
  private under = 0;
  private standBack(at: number) {
    if (!this.bed || houseNow()) return;
    const g = this.bed.gain.gain;
    g.setTargetAtTime(bedHeight(this.venue!) * 0.45, at, 0.05);
    this.under = at + 0.9;
  }

  /** Everything stops, softly: the screen is left, or the sound is turned off. */
  hush() {
    houseQuiet();
    const t = this.ctx.currentTime;
    for (const l of [...this.live]) this.end(l, t);
    if (this.bed) {
      this.bed.gain.gain.setTargetAtTime(0, t, 0.12);
      for (const s of this.bed.src) s.stop(t + 0.6);
      const g = this.bed.gain;
      setTimeout(() => g.disconnect(), 900);
      this.bed = null;
    }
  }
}
