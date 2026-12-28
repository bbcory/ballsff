/**
 * The sound of the City's first corner. It makes nothing and plays nothing until `on`, which has to come from inside a tap (an iPhone gives sound to a
 * finger and to nobody else). From then on it runs by itself: two or three quiet things that go round without a seam (the bay, the grill, by night
 * music from far off), and over them single things from where they are (corner-plan.ts). The tram is the picture's: it says when.
 */
import { dice, making, RATE, TAKES, type SoundId } from "@/components/rebuild/gameday/audio/bodies";
import { Keeper } from "@/components/rebuild/gameday/audio/keeper";
import { volumeOf } from "@/components/rebuild/gameday/audio/volumes";
import * as R from "@/components/rebuild/gameday/audio/room-makers";
import { RoomPlan, seaFrom, till, type RoomName, type RoomThing } from "./city-rooms";
import { footfall, TAKES_OF_A_STEP, type Floor } from "./city-steps";
import * as M from "./corner-makers";
import { beatAt, GONE, hearing } from "./corner-speaker";
import { CornerPlan, PLACE, type Cue, type Thing } from "./corner-plan";

/** Milliseconds of making between two breaths, and seconds that are planned ahead. */
const SLICE = 4;
const AHEAD = 0.7;
/** The street as a bed, about 45 dB under full (Cory's background): it was 19 dB over that. The "Background" slider turns this. */
const LOUD = 0.29;
/** His steps and the doors, close to him, a little under soft: the "Game" slider turns these. */
const STEP = 0.07;
const DOOR = 0.11;
/** How much of the street comes into a room: a screen of its own, or DRIP SHOP with its open door. */
/** The loudspeaker on Coral Street, right beside it: under his steps and the voices. The "Background" slider turns it. */
const BOX = 0.05;
const INDOORS = 0.2;
const IN_SHOP = 0.35;
/** On Hoops Street the ball is beside him, not down the block. */
const COURT = new Set<Thing>(["ballSoft", "ballHard", "net", "rim", "shoe", "hands"]);
type Maker = (r: ReturnType<typeof dice>) => M.Making;
const ready =
  (id: SoundId, take: number): Maker =>
  () =>
    making(id, take);
/** What there is of each, and how many kinds. */
const KINDS: Record<Thing, readonly Maker[]> = {
  wave: Array(4).fill(M.wave),
  gull: Array(5).fill(M.gull),
  man: Array(9).fill(M.man),
  woman: Array(9).fill(M.woman),
  child: Array(4).fill(M.child),
  laugh: Array(4).fill(M.laugh),
  turned: Array(3).fill(M.turned),
  palms: Array(2).fill(M.palms),
  mast: Array(3).fill(M.mast),
  cricket: Array(4).fill(M.cricket),
  ballSoft: takes("stoneSoft"),
  ballHard: takes("stoneHard"),
  net: takes("chainNet"),
  rim: takes("rim"),
  shoe: takes("shoe"),
  hands: takes("hands"),
  arena: takes("roar"),
};
function takes(id: SoundId): Maker[] {
  return Array.from({ length: TAKES[id] }, (_, k) => ready(id, k));
}
type Loop = "surf" | "sizzle" | "music";
/** The small life of the street (Cory: deliveries, a dog, chalk, steam, a busker): nothing of it is heard by itself, only when the picture says so (`life`). */
export type Life =
  | "dog"
  | "chalk"
  | "steam"
  | "truck"
  | "box"
  | "busker"
  | "door"
  | "hanger"
  | "cloth"
  | "gateCage"
  | "gateLot";
const LIFE: Record<Life, { kinds: readonly Maker[]; vol: number }> = {
  dog: { kinds: Array(4).fill(M.dog), vol: 0.09 },
  chalk: { kinds: Array(4).fill(M.chalk), vol: 0.035 },
  steam: { kinds: Array(3).fill(M.steam), vol: 0.05 },
  truck: { kinds: Array(3).fill(M.truck), vol: 0.08 },
  box: { kinds: Array(4).fill(M.box), vol: 0.09 },
  busker: { kinds: Array(5).fill(M.busker), vol: 0.07 },
  door: { kinds: Array(3).fill(M.door), vol: 0.09 },
  hanger: { kinds: Array(4).fill(M.hanger), vol: 0.05 },
  cloth: { kinds: Array(4).fill(M.cloth), vol: 0.06 },
  // (The games' own: the Cage's gate of chain link, and the Lot's fence shaken.)
  gateCage: { kinds: takes("gate"), vol: 0.1 },
  gateLot: { kinds: takes("chainFence"), vol: 0.07 },
};
const LOOPS: Record<
  Loop,
  { make: Maker; rate: number; vol: number; pan: number; far: number; night?: true }
> = {
  surf: { make: M.surf, rate: RATE, vol: 0.02, pan: PLACE.sea, far: 0.3 },
  sizzle: { make: M.sizzle, rate: RATE, vol: 0.055, pan: PLACE.stand, far: 0.06 },
  music: { make: M.music, rate: M.SLOW, vol: 0.05, pan: PLACE.music, far: 0.9, night: true },
};
const NIGHT_ONLY = new Set<string>(["cricket", "arena", "music"]);
const DAY_ONLY = new Set<string>(["gull", "child"]);

/** Everything that hangs on one audio engine: thrown away with it. */
interface Desk {
  ctx: AudioContext;
  out: GainNode;
  /** What he does himself: his steps and doors. Past the street's own loudness, and with a slider of its own. */
  near: GainNode;
  street: GainNode;
  /** The bay, inside the street: louder toward the end of it. */
  sea: GainNode;
  /** What a room has of its own: past the muffled street, on the "Background" slider. */
  inside: GainNode;
  /** Everything of the day goes through one, everything of the night through the other; what belongs to both, to `street`. */
  hour: { day: GainNode; night: GainNode };
  loops: Map<Loop, AudioBufferSourceNode>;
  /** The plan's clock, against the engine's. */
  zero: number;
  /** The loudspeaker's loop, while he is where it can be heard. */
  box?: { src: AudioBufferSourceNode; g: GainNode; side: StereoPannerNode | null } | undefined;
}

export class CornerSound {
  private keeper: Keeper | null = null;
  private desk: Desk | null = null;
  private plan = new CornerPlan(Math.random);
  private isNight = false;
  private wanted = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  /** What is made, and what of it is ready to be played: a thing is in one of the two, never kept twice. */
  private made = new Map<string, Float32Array<ArrayBuffer>>();
  private bufs = new Map<string, AudioBuffer>();
  private line: string[] = [];
  private now: { key: string; g: M.Making } | null = null;
  private pumping = false;
  private seed = 1 + Math.floor(Math.random() * 1e6);
  private last = new Map<Thing, number>();

  private indoors: RoomName | null = null;
  private rooms = new RoomPlan(Math.random);
  private z = 0;
  private part = "coral";
  /** Through a door, into a room or (null) out again. */
  room(name: RoomName | null) {
    this.indoors = name;
    if (this.desk) this.rooms.enter(name, this.desk.ctx.currentTime);
  }
  /** Where he is up and down Coral Street. */
  where(z: number) {
    this.z = z;
  }
  /** Which part of town he is in. */
  at(part: string) {
    this.part = part;
  }
  /** Where he stands and looks from, and whether the dancers' hour has come (dark): for the loudspeaker. */
  speaker(x: number, z: number, yaw: number, dark: boolean) {
    this.ear = { x, z, yaw, dark };
  }
  private ear: { x: number; z: number; yaw: number; dark: boolean } | null = null;
  /** Its loop is made the first time he comes near it after dark. */
  private blocked = false;
  /** For what makes its own sound close by him (board-sound.ts): the engine and where it goes in. Null while it is off. */
  own = () => (this.desk ? { ctx: this.desk.ctx, out: this.desk.near } : null);
  /** Before any tap, while the street loads: the engine is built, asleep, so that the first tap only has to wake it. */
  ready() {
    if (typeof window === "undefined") return;
    this.keeper ??= this.keep();
    this.keeper.ready();
  }
  /** It is on (whether or not the phone lets it be heard this moment). */
  get playing() {
    return this.wanted;
  }
  /** Only from inside a tap. */
  on(o: { night?: boolean } = {}) {
    if (typeof window === "undefined") return;
    if (o.night !== undefined) this.isNight = o.night;
    this.keeper ??= this.keep();
    this.wanted = true;
    this.keeper.want();
    this.keeper.tap();
    this.prepare();
    this.timer ??= setInterval(this.step, 200);
    this.step();
  }
  off() {
    this.wanted = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    const d = this.desk;
    this.desk = null;
    if (d) this.hush(d);
  }
  night(yes: boolean) {
    if (yes === this.isNight) return;
    this.isNight = yes;
    if (!this.wanted) return;
    this.prepare();
    const d = this.desk;
    if (!d) return;
    this.plan.from(d.ctx.currentTime - d.zero);
    this.hours(d, 0.7);
  }
  /** It sets off toward us from that side (−1 left, 1 right), and stands at its stop `seconds` from now. */
  tram(way: -1 | 1, seconds: number = M.TRAM.comes) {
    this.rides("comes", seconds, M.TRAM.comes, way * 0.95, PLACE.tram);
  }
  /** It leaves for that side, and is out of sight in so many seconds. */
  tramGoes(way: -1 | 1, seconds: number = M.TRAM.goes) {
    this.rides("goes", seconds, M.TRAM.goes, PLACE.tram, way * 0.95);
  }
  /** It rains so much (0 to 1): one soft hiss under everything of the street, muffled with it indoors. Made at the first drop. */
  rain(much: number) {
    const d = this.desk;
    if (!d || (much <= 0 && !this.wet)) return;
    if (this.wet?.of !== d) {
      const n = Math.floor(d.ctx.sampleRate * 1.7), b = d.ctx.createBuffer(1, n, d.ctx.sampleRate), a = b.getChannelData(0);
      for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
      const [src, low, high, g] = [d.ctx.createBufferSource(), d.ctx.createBiquadFilter(), d.ctx.createBiquadFilter(), d.ctx.createGain()];
      (src.buffer = b), (src.loop = true), (low.type = "lowpass"), (low.frequency.value = 5200), (high.type = "highpass"), (high.frequency.value = 700), (g.gain.value = 0);
      src.connect(low).connect(high).connect(g).connect(d.street);
      src.start();
      this.wet = { of: d, g, src };
    }
    this.wet.g.gain.setTargetAtTime(0.2 * much, d.ctx.currentTime, 0.4);
    if (much > 0) return;
    const { g, src } = this.wet;
    this.wet = null;
    src.stop(d.ctx.currentTime + 3), (src.onended = () => g.disconnect());
  }
  private wet: { of: Desk; g: GainNode; src: AudioBufferSourceNode } | null = null;
  /** Something of the street's small life is seen to happen: from that side (−1 left, 1 right), so far off (0 beside you, 1 at the end of the town). */
  life(what: Life, pan: number, far: number) {
    const d = this.desk;
    if (!d) return;
    const have = LIFE[what].kinds.map((_, i) => i).filter((i) => this.has(`${what}:${i}`));
    const other = have.length > 1 ? have.filter((i) => i !== this.lived.get(what)) : have;
    const i = other[Math.floor(Math.random() * other.length)];
    const b = i === undefined ? null : this.buffer(d, `${what}:${i}`);
    if (!b || i === undefined) return;
    this.lived.set(what, i);
    if (what === "door") {
      this.close(d, b, DOOR, 0);
      return void (globalThis as { __corner?: unknown[] }).__corner?.push([
        +d.ctx.currentTime.toFixed(2),
        "door",
        DOOR,
        0,
      ]);
    }
    const src = d.ctx.createBufferSource();
    src.buffer = b;
    src.playbackRate.value = 0.96 + Math.random() * 0.08;
    this.send(
      d,
      src,
      d.street,
      LIFE[what].vol,
      Math.max(-1, Math.min(1, pan)),
      Math.max(0, Math.min(1, far)),
    );
    src.start();
    (globalThis as { __corner?: unknown[] }).__corner?.push([
      +d.ctx.currentTime.toFixed(2),
      what,
      LIFE[what].vol,
      pan,
    ]);
  }
  private lived = new Map<Life, number>();
  /** His foot comes down (city-steps.ts says when, from the foot itself). */
  foot(floor: Floor, hard: number, pan: number) {
    const d = this.desk;
    if (!d) return;
    // (Never the same one twice running.)
    this.trod =
      (this.trod + 1 + Math.floor(Math.random() * (TAKES_OF_A_STEP - 1))) % TAKES_OF_A_STEP;
    const key = `${floor}:${this.trod}`;
    let b = this.soles.get(key);
    if (!b) {
      const o = footfall(floor, this.trod);
      b = d.ctx.createBuffer(1, o.length, RATE);
      b.copyToChannel(o, 0);
      this.soles.set(key, b);
    }
    this.close(d, b, STEP * (0.55 + 0.45 * hard), pan);
    (globalThis as { __corner?: unknown[] }).__corner?.push([
      +d.ctx.currentTime.toFixed(2),
      `step:${floor}`,
      +hard.toFixed(2),
      pan,
    ]);
  }
  private trod = 0;
  private soles = new Map<string, AudioBuffer>();
  private close(d: Desk, b: AudioBuffer, vol: number, pan: number) {
    const [src, g] = [d.ctx.createBufferSource(), d.ctx.createGain()];
    src.buffer = b;
    src.playbackRate.value = 0.95 + Math.random() * 0.1;
    g.gain.value = vol;
    const side = d.ctx.createStereoPanner ? d.ctx.createStereoPanner() : null;
    if (side) side.pan.value = pan;
    const last = src.connect(g);
    (side ? last.connect(side) : last).connect(d.near);
    src.addEventListener("ended", () => g.disconnect());
    src.start();
  }
  /** The page is left. */
  gone() {
    this.off();
    this.unlisten?.();
    this.keeper = this.unlisten = null;
    this.made.clear();
    this.bufs.clear();
    this.soles.clear();
    this.line = [];
    this.now = null;
  }
  private unlisten: (() => void) | null = null;

  /** What an iPhone needs so that a call or another app doesn't leave it silent for good (audio/keeper.ts). */
  private keep(): Keeper {
    const k = new Keeper({
      make: () => {
        const c = new AudioContext();
        // (Quiet when the phone is on silent, and never in the way of his own music.)
        const session = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
        if (session) session.type = "ambient";
        return c;
      },
      now: () => performance.now() / 1000,
      shown: () => document.visibilityState !== "hidden",
    });
    const tap = () => this.wanted && k.tap();
    const seen = () => {
      if (document.visibilityState !== "hidden") return this.wanted ? k.back() : undefined;
      const d = this.desk;
      this.desk = null;
      if (d) this.hush(d);
    };
    const kinds = ["pointerup", "touchend", "click", "keydown"];
    for (const e of kinds) window.addEventListener(e, tap, { capture: true, passive: true });
    document.addEventListener("visibilitychange", seen);
    this.unlisten = () => {
      for (const e of kinds) window.removeEventListener(e, tap, { capture: true });
      document.removeEventListener("visibilitychange", seen);
    };
    return k;
  }

  /** What isn't made yet gets in the line, one of everything first: then the corner is whole early, and only grows more various. */
  private prepare() {
    const fits = (k: string) => (this.isNight ? !DAY_ONLY.has(k) : !NIGHT_ONLY.has(k));
    const all = [
      ...(Object.keys(LOOPS) as Loop[]).filter(fits).map((k) => [`${k}:0`, 0] as const),
      ...(Object.keys(KINDS) as Thing[])
        .filter(fits)
        .flatMap((k) => KINDS[k].map((_, i) => [`${k}:${i}`, i] as const)),
      ...(this.blocked ? [["block:0", 0] as const] : []),
      ["comes:0", 1] as const,
      ["goes:0", 1] as const,
      ...(Object.keys(LIFE) as Life[]).flatMap((k) =>
        LIFE[k].kinds.map((_, i) => [`${k}:${i}`, i] as const),
      ),
    ];
    this.line = all
      .filter(([k]) => !this.has(k) && this.now?.key !== k)
      .sort((a, b) => a[1] - b[1])
      .map(([k]) => k);
    if (this.pumping || !this.line.length) return;
    this.pumping = true;
    setTimeout(this.pump, 30);
  }
  private maker(key: string): Maker {
    const [k = "", i = "0"] = key.split(":");
    if (k === "block") return M.block;
    if (k === "comes") return M.tramComes;
    if (k === "goes") return M.tramGoes;
    return (
      LOOPS[k as Loop]?.make ?? LIFE[k as Life]?.kinds[Number(i)] ?? KINDS[k as Thing][Number(i)]!
    );
  }
  private pump = () => {
    const t0 = performance.now();
    while (this.wanted && performance.now() - t0 < SLICE) {
      if (!this.now) {
        const key = this.line.shift();
        if (!key) return void (this.pumping = false);
        this.now = { key, g: this.maker(key)(dice(this.seed++)) };
      }
      const s = this.now.g.next();
      if (!s.done) continue;
      this.made.set(this.now.key, s.value as Float32Array<ArrayBuffer>);
      this.now = null;
    }
    // (Turned off in the middle of it: `on` takes it up again.)
    if (!this.wanted) return void (this.pumping = false);
    setTimeout(this.pump, 16);
  };

  private build(ctx: AudioContext): Desk {
    const [out, street, day, night] = [
      ctx.createGain(),
      ctx.createGain(),
      ctx.createGain(),
      ctx.createGain(),
    ];
    const low = ctx.createBiquadFilter();
    low.type = "highpass";
    low.frequency.value = 90;
    const stop = ctx.createDynamicsCompressor();
    stop.threshold.value = -12;
    stop.ratio.value = 5;
    stop.attack.value = 0.004;
    stop.release.value = 0.25;
    const [sea, inside] = [ctx.createGain(), ctx.createGain()];
    sea.gain.value = seaFrom(this.z);
    sea.connect(street);
    inside.gain.value = volumeOf("bed");
    inside.connect(ctx.destination);
    day.connect(street);
    night.connect(street);
    street.connect(low);
    // (The house fronts give a little of it back.)
    for (const [late, k] of [
      [0.06, 0.15],
      [0.145, 0.09],
    ] as const) {
      const [d, g] = [ctx.createDelay(0.3), ctx.createGain()];
      d.delayTime.value = late;
      g.gain.value = k;
      street.connect(d).connect(g).connect(low);
    }
    low.connect(stop).connect(out).connect(ctx.destination);
    out.gain.value = 0;
    out.gain.setTargetAtTime(LOUD * volumeOf("bed"), ctx.currentTime, 0.35);
    const near = ctx.createGain();
    near.gain.value = volumeOf("game");
    near.connect(ctx.destination);
    const desk: Desk = {
      ctx,
      out,
      near,
      street,
      sea,
      inside,
      hour: { day, night },
      loops: new Map(),
      zero: ctx.currentTime,
    };
    this.plan = new CornerPlan(Math.random);
    this.rooms.enter(this.indoors, ctx.currentTime);
    this.hours(desk, 0);
    return desk;
  }
  private hours(d: Desk, slow: number) {
    for (const [k, on] of [
      ["day", !this.isNight],
      ["night", this.isNight],
    ] as const) {
      const g = d.hour[k].gain;
      if (slow) g.setTargetAtTime(on ? 1 : 0, d.ctx.currentTime, slow);
      else g.value = on ? 1 : 0;
    }
  }
  private hush(d: Desk) {
    const t = d.ctx.currentTime;
    d.out.gain.cancelScheduledValues(t);
    d.out.gain.setTargetAtTime(0, t, 0.08);
    setTimeout(() => {
      for (const s of d.loops.values()) s.stop();
      d.box?.src.stop();
      d.out.disconnect();
      d.near.disconnect();
      d.inside.disconnect();
      // (Nobody listens: the phone's engine may rest too.)
      if (!this.desk && d.ctx.state === "running") void d.ctx.suspend().catch(() => undefined);
    }, 450);
  }

  private has(key: string) {
    return this.made.has(key) || this.bufs.has(key);
  }
  private buffer(d: Desk, key: string, rate = RATE): AudioBuffer | null {
    const kept = this.bufs.get(key);
    if (kept) return kept;
    const o = this.made.get(key);
    if (!o) return null;
    const b = d.ctx.createBuffer(1, o.length, rate);
    b.copyToChannel(o, 0);
    this.bufs.set(key, b);
    this.made.delete(key);
    return b;
  }
  /** From a place to the ear: duller and quieter the farther off. */
  private send(
    d: Desk,
    src: AudioBufferSourceNode,
    to: AudioNode,
    vol: number,
    pan: number,
    far: number,
  ) {
    const [f, g] = [d.ctx.createBiquadFilter(), d.ctx.createGain()];
    f.type = "lowpass";
    f.Q.value = 0.4;
    f.frequency.value = 700 + 9000 * (1 - far) ** 2;
    g.gain.value = vol;
    const last = src.connect(f).connect(g);
    // (An old phone without it hears everything in the middle.)
    const side = d.ctx.createStereoPanner ? d.ctx.createStereoPanner() : null;
    if (side) side.pan.value = pan;
    const end = side ? last.connect(side) : last;
    end.connect(to);
    src.addEventListener("ended", () => end.disconnect());
    return { gain: g, side, low: f };
  }
  private rides(key: "comes" | "goes", seconds: number, own: number, from: number, to: number) {
    const d = this.desk;
    const b = d && this.buffer(d, `${key}:0`);
    if (!d || !b) return;
    const src = d.ctx.createBufferSource();
    src.buffer = b;
    src.playbackRate.value = Math.max(0.75, Math.min(1.35, own / Math.max(1, seconds)));
    const { side, low } = this.send(d, src, d.street, 0.11, from, 0.4);
    // (From far off it is dull, and clears as it nears; going, the other way round.)
    low.frequency.setValueAtTime(key === "comes" ? 600 : 5500, d.ctx.currentTime);
    low.frequency.exponentialRampToValueAtTime(
      key === "comes" ? 5500 : 600,
      d.ctx.currentTime + seconds,
    );
    side?.pan.setValueAtTime(from, d.ctx.currentTime);
    side?.pan.linearRampToValueAtTime(to, d.ctx.currentTime + seconds);
    src.start();
    (globalThis as { __corner?: unknown[] }).__corner?.push([+d.ctx.currentTime.toFixed(2), `tram:${key}`, 0.11, from]);
  }

  /** Something of the room he is in. The voices are the street's; the rest is made the first time it is heard. */
  private inRoom(d: Desk, what: RoomThing, at: number, vol: number, pan: number) {
    let b: AudioBuffer | null = null;
    if (what === "man" || what === "woman" || what === "laugh") {
      const have = KINDS[what].map((_, i) => i).filter((i) => this.has(`${what}:${i}`));
      const i = have[Math.floor(Math.random() * have.length)];
      b = i === undefined ? null : this.buffer(d, `${what}:${i}`);
    } else {
      const key = `room-${what}`;
      b = this.soles.get(key) ?? null;
      if (!b) {
        const o = (what === "till" ? till : R[what])(
          dice(this.seed++),
        ) as Float32Array<ArrayBuffer>;
        b = d.ctx.createBuffer(1, o.length, RATE);
        b.copyToChannel(o, 0);
        this.soles.set(key, b);
      }
    }
    if (!b) return;
    const src = d.ctx.createBufferSource();
    src.buffer = b;
    src.playbackRate.value = 0.96 + Math.random() * 0.08;
    this.send(d, src, d.inside, vol, pan, 0.15);
    src.start(Math.max(d.ctx.currentTime, at));
    (globalThis as { __corner?: unknown[] }).__corner?.push([
      +at.toFixed(2),
      `room:${what}`,
      vol,
      pan,
    ]);
  }
  private step = () => {
    const ctx = this.keeper?.get() ?? null;
    if (!this.wanted || !ctx) return;
    if (this.desk?.ctx !== ctx) this.desk = this.build(ctx);
    const d = this.desk;
    // (A slider moved meanwhile.)
    const through = !this.indoors ? 1 : this.indoors === "DRIP SHOP" ? IN_SHOP : INDOORS;
    d.out.gain.setTargetAtTime(LOUD * through * volumeOf("bed"), ctx.currentTime, 0.35);
    d.sea.gain.setTargetAtTime(this.part === "coral" ? seaFrom(this.z) : 0.6, ctx.currentTime, 0.8);
    d.inside.gain.value = volumeOf("bed");
    for (const c of this.rooms.next(ctx.currentTime + AHEAD))
      this.inRoom(d, c.what, c.at, c.vol, c.pan);
    d.near.gain.value = volumeOf("game");
    this.box(d);
    for (const k of Object.keys(LOOPS) as Loop[]) {
      const l = LOOPS[k];
      if (d.loops.has(k) || (l.night && !this.isNight)) continue;
      const b = this.buffer(d, `${k}:0`, l.rate);
      if (!b) continue;
      const src = ctx.createBufferSource();
      [src.buffer, src.loop] = [b, true];
      const { gain } = this.send(
        d,
        src,
        l.night ? d.hour.night : k === "surf" ? d.sea : d.street,
        0,
        l.pan,
        l.far,
      );
      gain.gain.setTargetAtTime(l.vol, ctx.currentTime, 0.8);
      src.start(0, Math.random() * b.duration);
      d.loops.set(k, src);
    }
    for (const c of this.plan.next(ctx.currentTime - d.zero + AHEAD, this.isNight)) this.play(d, c);
  };
  private box(d: Desk) {
    const e = this.ear;
    const h = e && e.dark && this.part === "coral" && !this.indoors ? hearing(e.x, e.z, e.yaw) : null;
    const t = d.ctx.currentTime;
    if (h && h.far < GONE + 30 && !this.blocked) (this.blocked = true), this.prepare();
    if (!h || h.gain <= 0) {
      if (!d.box) return;
      d.box.g.gain.setTargetAtTime(0, t, 0.2);
      d.box.src.stop(t + 1.2);
      d.box = undefined;
      return;
    }
    if (!d.box) {
      const b = this.buffer(d, "block:0", M.BOX_RATE);
      if (!b) return;
      const [src, g] = [d.ctx.createBufferSource(), d.ctx.createGain()];
      (src.buffer = b), (src.loop = true), (g.gain.value = 0);
      const side = d.ctx.createStereoPanner ? d.ctx.createStereoPanner() : null;
      const last = src.connect(g);
      (side ? last.connect(side) : last).connect(d.inside);
      src.addEventListener("ended", () => g.disconnect());
      src.start(0, beatAt(performance.now() / 1000));
      d.box = { src, g, side };
    }
    d.box.g.gain.setTargetAtTime(BOX * h.gain, t, 0.15);
    d.box.side?.pan.setTargetAtTime(h.pan, t, 0.15);
    (globalThis as { __corner?: unknown[] }).__corner?.push([+t.toFixed(2), "speaker", +(BOX * h.gain).toFixed(3), +h.pan.toFixed(2)]);
  }
  private play(d: Desk, c: Cue) {
    // (Never the same one twice running, and of those that are made.)
    const have = KINDS[c.what].map((_, i) => i).filter((i) => this.has(`${c.what}:${i}`));
    const other = have.length > 1 ? have.filter((i) => i !== this.last.get(c.what)) : have;
    const i = other[Math.floor(c.pick * other.length)];
    const b = i === undefined ? null : this.buffer(d, `${c.what}:${i}`);
    if (!b || i === undefined) return;
    this.last.set(c.what, i);
    const close = this.part === "hoops" && COURT.has(c.what);
    const src = d.ctx.createBufferSource();
    src.buffer = b;
    src.playbackRate.value = c.rate;
    this.send(
      d,
      src,
      NIGHT_ONLY.has(c.what)
        ? d.hour.night
        : DAY_ONLY.has(c.what)
          ? d.hour.day
          : c.what === "wave"
            ? d.sea
            : d.street,
      c.vol * (close ? 1.8 : 1),
      c.pan,
      close ? 0.1 : c.far,
    );
    src.start(Math.max(d.ctx.currentTime, d.zero + c.at));
    // (scripts/sound writes down what is heard; on the page nobody has put this there.)
    (globalThis as { __corner?: unknown[] }).__corner?.push([
      +(d.zero + c.at).toFixed(2),
      c.what,
      +c.vol.toFixed(3),
      +c.pan.toFixed(2),
    ]);
  }
}
