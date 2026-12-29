/**
 * The arcade games' sound, for the screens. A screen makes a `Hearing` for its sport and tells it what happened and, once a
 * drawn frame, how things stand; everything else (when, where, how loud, what room) is decided behind it. Nothing plays
 * before the first touch, with the Sound setting off, or while the phone is on silent: that is `sound.ts`'s audio engine,
 * and this only ever gets it when it is running.
 */
import type { Ev, HoopSim } from "@/lib/rebuild/nba/play/sim";
import type { PlaySim } from "@/lib/rebuild/play/sim";
import { parkCourt } from "@/lib/park/court";
import { parkField } from "@/lib/park/field";
import type { SoundId } from "./bodies";
import { fetchBytes, fetchTape, type Sport } from "./clips";
import { Ear, type Answer, type Cue, type Venue, type Where } from "./ear";
import {
  FootEar,
  type Coming,
  type Feel,
  type Flyer,
  type Hit,
  type Mover,
  type Passing,
  type RunMove,
} from "./foot";
import { HoopEar } from "./hoops";
import { Mix, prepare } from "./mix";

const HOOPS: readonly SoundId[] = [
  "hands",
  "taken",
  "netPerfect",
  "rolls",
  "jam",
  "pickedOff",
  "swish",
  "rim",
  "rimNet",
  "dunk",
  "tap",
  "squeak",
  "shoe",
  "horn",
  "glass",
  "fallWood",
  "whistle",
];
/** The street court's people, each for himself. */
const FENCE: readonly SoundId[] = [
  "gold",
  "contest",
  "live",
  "chest",
  "shiver",
  "out",
  "shout",
  "wild",
  "fenceAww",
  "gamePoint",
  "blockNo",
  "anklesOoh",
  "posterRoar",
];
const WOOD: readonly SoundId[] = ["woodHard", "woodSoft", "woodCross"];
const STONE: readonly SoundId[] = [
  "stoneHard",
  "stoneSoft",
  "stoneCross",
  "fallStreet",
  "handclap",
];
const FOOT: readonly SoundId[] = [
  "leather",
  "snapIn",
  "swatAway",
  "catchTwo",
  "catchOne",
  "ballIn",
  "bobble",
  "bump",
  "line",
  "pads",
  "padsSoft",
  "padsHard",
  "scuff",
  "cleat",
  "turf",
  "ballTurf",
  "whistle",
  "hands",
  "tap",
  "kick",
  "hike",
  "throwHard",
  "throwSoft",
  "toss",
  "breath",
];
const FULL: readonly SoundId[] = ["cheer", "ooh", "groan", "roar", "ohh"];
const FEW: readonly SoundId[] = ["fence", "fenceOoh", "fenceOhh"];
/** Only once a catch is to hit. */
const HITS: readonly SoundId[] = [
  "thump",
  "thumpBest",
  "bodies",
  "miss",
  "padsHard",
  "stiff",
  "breath",
];
/** What each place needs, the first heard first. */
function needs(v: Venue): SoundId[] {
  const people =
    v === "empty"
      ? []
      : v === "arena" || v === "stadium"
        ? FULL
        : v === "gym"
          ? (["cheer", "fenceOoh"] as const)
          : FEW;
  const play =
    v === "stadium"
      ? ([...FOOT, "upGrass", "slideGrass", "landGrass", "getUpGrass"] as const)
      : v === "lot"
        ? ([
            ...FOOT,
            "fallStone",
            "shoe",
            "stoneSoft",
            "chainFence",
            "upStone",
            "slideStone",
            "landStone",
            "getUpStone",
            // (ONE ON ONE's end, so that its first go has them.)
            "oneBall",
            "oneGold",
            "oneNone",
            "oneTotal",
            "oneBest",
            "fenceRoar",
            "sackOhh",
            "bombWhoa",
          ] as const)
        : v === "cage" || v === "shore"
          ? [
              ...STONE,
              ...(v === "cage"
                ? ([
                    "chainNet",
                    "chainFence",
                    "chainPerfect",
                    "fenceHand",
                    "fenceHands",
                    "gate",
                  ] as const)
                : []),
              ...FENCE,
              ...HOOPS,
            ]
          : [...WOOD, ...HOOPS];
  return [...play, ...people];
}

type Engine = () => AudioContext | null;
let engine: Engine = () => null;
let mix: Mix | null = null;
let venue: Venue = "arena";
/** sound.ts hands over its audio engine (one for the whole app). */
export const giveEngine = (e: Engine) => void ((engine = e), (given = true));
let given = false;
/** The app's engine, for what isn't a game (rooms.ts): null with the Sound setting off. `undefined`: no app here, a page on its own. */
export const appEngine = (): AudioContext | null | undefined => (given ? engine() : undefined);
function desk(): Mix | null {
  const c = engine();
  if (!c) return null;
  if (mix?.ctx !== c) mix = new Mix(c);
  mix.place(venue);
  return mix;
}
/** From a menu: the recordings come before the game does. */
export const readyTapes = () => fetchBytes();
/** Everything stops (a screen is left, the setting is turned off). */
export const hushMade = () => mix?.hush();
const secs = () => performance.now() / 1000;

/** For the screens between games: a single sound, or the crowd. */
const loose: Partial<Record<Venue, Ear>> = {};
const spare = () => {
  const ear = (loose[venue] ??= new Ear(venue));
  ear.now = secs();
  return ear;
};
function let1(ear: Ear) {
  desk()?.play(ear.take(), ear.now);
}
export function playOne(id: SoundId, vol: number) {
  prepare([id]);
  const ear = spare();
  ear.say(id, vol);
  let1(ear);
}
/** Ready beforehand, so that the first of them is heard too. */
export const readyMade = (ids: readonly SoundId[]) => prepare(ids);
/** For a screen that knows exactly what it wants, and when (one-end.ts). */
export function playCues(of: (now: number) => Cue[]) {
  const now = secs();
  const cues = of(now);
  desk()?.play(cues, now);
}
/** Seconds since everybody there last went up together. */
export const sinceRoar = () => mix?.sinceRoar ?? 99;
/** These, and only these, fade away at once. */
export const stopMade = (ids: readonly SoundId[]) => mix?.stop(ids);
export function playCrowd(a: Answer, k = 1) {
  prepare(needs(venue).filter((id) => FULL.includes(id) || FEW.includes(id)));
  const ear = spare();
  ear.crowd(a, k);
  let1(ear);
}

/** So old (seconds) a sound may be and still be played. */
const LATE = 0.3;

abstract class Hearing<E extends Ear> {
  protected constructor(
    protected readonly ear: E,
    private readonly sport: Sport,
  ) {
    venue = ear.venue;
    prepare(needs(venue));
  }
  /** Without the building's echo. */
  protected dry = false;
  private blown = 0;
  protected begin() {
    this.ear.now = secs();
  }
  /** Sends off what was let through. With no engine (not touched yet, sound off) it is thrown away, never saved up. */
  protected send(paused: boolean) {
    // (Football's whistle is a far one: a quarter of the height, a little short, and never twice the same way. There is one recording of it.)
    const cues = this.ear
      .take()
      .map((c) =>
        this.sport === "foot" && c.id === "whistle"
          ? { ...c, vol: c.vol / 4, rate: [1.08, 1.02, 1.14][this.blown++ % 3]! }
          : c,
      );
    const stops = this.ear.stops();
    // (A screen that showed something else for a while, the bench or a replay's end, sent nothing: what is old by now is not played all at once.)
    const fresh = cues.filter((c) => c.at > this.ear.now - LATE);
    const d = desk();
    if (!d) return;
    d.echoes(this.dry);
    d.sport = this.sport;
    d.stop(stops);
    // (Asked for once a game is being drawn, a few seconds in.)
    fetchTape(this.sport, d.ctx);
    if (fresh.length && !paused) d.play(fresh, this.ear.now);
    d.murmur(paused ? -1 : this.ear.stir);
  }
}

/** How a screen shows a spot of the court: pixels across, or null when it is behind the camera. */
export type Seen = (x: number, y: number, z: number) => readonly [number, number] | null;
/** Near = how tall a man would stand there, beside how tall his own man stands. */
function whereBy(seen: Seen, w: number, tall: number, mine: readonly [number, number]) {
  const height = (x: number, y: number) => {
    const [a, b] = [seen(x, y, 0), seen(x, y, tall)];
    return a && b ? Math.abs(a[1] - b[1]) : 0;
  };
  const own = height(...mine);
  return (x: number, y: number): Where => {
    const p = seen(x, y, 0);
    const h = height(x, y);
    return p && own > 1
      ? {
          pan: Math.max(-1, Math.min(1, (p[0] / Math.max(1, w)) * 2 - 1)),
          near: Math.pow(h / own, 1.1),
        }
      : { pan: 0, near: 0.6 };
  };
}

export class HoopHearing extends Hearing<HoopEar> {
  constructor(o: { crowd: boolean }) {
    super(new HoopEar(parkCourt()?.id ?? (o.crowd ? "arena" : "empty")), "hoops");
  }
  events(s: HoopSim, evs: readonly Ev[]) {
    this.begin();
    this.ear.events(s, evs);
  }
  /** Once a drawn frame. `bounces` = dribbles that met the floor in the picture, `feet` = which of his are down (−1: it doesn't say). */
  frame(
    s: HoopSim,
    me: number,
    dt: number,
    o: {
      seen?: Seen | undefined;
      w: number;
      bounces: number;
      /** How fast it came down (feet a second). */
      fell?: number | undefined;
      feet: number;
      /** What was hit in the picture since the last frame, and how hard (1: as a jumper that comes off the rim). */
      hits?: { rim: number; board: number } | undefined;
      paused: boolean;
    },
  ) {
    this.begin();
    const m = s.ents[me];
    if (o.seen && m) this.ear.see = whereBy(o.seen, o.w, 6, [m.x, m.y]);
    if (o.bounces > 0) this.ear.bounce(s, me, o.fell);
    if (o.hits) this.ear.struck(o.hits);
    this.ear.frame(s, me, o.feet, o.paused ? 0 : dt);
    this.send(o.paused);
  }
  /** A friend in the squad wants the ball: he claps for it, as people do. */
  calls() {
    this.begin();
    this.ear.say("handclap", 0.3);
  }
  count(left: number, his: boolean) {
    this.begin();
    this.ear.count(left, his);
  }
}

export class FootHearing extends Hearing<FootEar> {
  private world: object | null = null;
  /** The catch practice's feel (BB Players/FEEL.md): A as it was, B and C with the catch that hits. May change at any time. */
  get feel(): Feel {
    return this.ear.feel;
  }
  set feel(f: Feel) {
    if (f === this.ear.feel) return;
    this.ear.feel = f;
    const lot = this.ear.venue === "lot";
    if (f !== "A")
      prepare([
        ...HITS,
        "shout",
        "fenceRise",
        ...(lot
          ? (["plantStone", "strideStone", "lungeStone", "slipStone", "downStone"] as const)
          : (["plantGrass", "stride", "lungeGrass", "slipGrass", "downGrass"] as const)),
        this.ear.venue === "lot" ? "fenceRoar" : "roar",
      ]);
  }
  /** He is in the end zone with it: once, at the moment he crosses the line. */
  touchdown() {
    this.begin();
    this.ear.touchdown();
  }
  constructor() {
    super(new FootEar(parkField() ? "lot" : "stadium"), "foot");
  }
  event(e: string, s: PlaySim, onD: boolean, me: string | null) {
    this.begin();
    this.ear.event(e, s, onD, me);
  }
  frame(
    s: PlaySim,
    me: string | null,
    dt: number,
    o: {
      seen?: Seen | undefined;
      w: number;
      feet: number;
      paused: boolean;
      hips?: ((id: string) => number | null) | undefined;
    },
  ) {
    this.begin();
    const m = (me ? s.byId.get(me) : undefined) ?? s.ball;
    if (o.seen) this.ear.see = whereBy(o.seen, o.w, 2, [m.x, m.y]);
    this.ear.frame(s, me, o.feet, o.paused ? 0 : dt);
    if (o.hips && !o.paused) this.ear.down(s, o.hips);
    this.send(o.paused);
  }
  /**
   * For a screen with only men and a ball in the air (play/air.ts), no down: once a drawn frame, with the words since the last
   * one. `me` = the man the person has.
   */
  jumpBall(
    words: readonly string[],
    w: Coming & { men: readonly (Flyer & Mover)[] },
    me: string,
    dt: number,
    o: {
      seen?: Seen | undefined;
      w: number;
      feet?: number;
      /** On the frame of the touch: what the picture calls it (PERFECT, MOSSED). Left out, the words decide: `:2`, and a man right on him who went up too. */
      hit?: Hit | null | undefined;
      /** The run after a catch: what he does (the rules' `move`), and how high a man's hips are in the picture, in his own heights (null: it doesn't say). */
      move?: RunMove | null | undefined;
      hips?: ((id: string) => number | null) | undefined;
      /** The name of the move he is drawn in. */
      doing?: ((id: string) => string) | undefined;
      /** TWO ON TWO's quarterback. */
      two?: Passing | null | undefined;
      paused: boolean;
    },
  ) {
    this.begin();
    this.dry = this.ear.feel === "A";
    this.ear.called = o.hit ?? null;
    this.ear.practice = me;
    this.ear.watched = w.men.length > 1;
    // (A new ball: nobody is still in the air from the last one.)
    if (this.world !== w) this.ear.grounded();
    this.world = w;
    const man = (id: string) => w.men.find((m) => m.id === id);
    const m = man(me);
    if (o.seen && m) this.ear.see = whereBy(o.seen, o.w, 2, [m.x, m.y]);
    if (!o.paused) this.ear.quarterback(o.two ?? null, w);
    for (const e of words) this.ear.air(e, man, w.ball, w.t);
    if (o.paused) this.ear.held();
    else {
      this.ear.coming(w, m, o.feet ?? -1);
      this.ear.after(o.move ?? null, w.men, o.hips, o.doing);
    }
    this.ear.calm(o.paused ? 0 : dt);
    this.send(o.paused);
  }
}
