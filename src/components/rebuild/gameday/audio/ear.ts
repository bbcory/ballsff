/**
 * What is heard, decided before anything is played: a game tells an `Ear` what it saw, and out come `Cue`s, each with how
 * loud, how far to the side and when. The rules that keep it from being annoying are all here:
 *   - two of a kind never fall on top of each other (each family has its shortest gap);
 *   - never the same take twice running, and never at quite the same height or loudness;
 *   - a whistle waits until it has a moment nearly to itself, or isn't blown at all;
 *   - the crowd answers one thing at a time: a bigger thing may talk over a smaller one, not the other way round.
 * Nothing here plays anything (mix.ts does), so a whole game can be counted without a phone (scripts/sound/count.ts).
 */
import type { Rand, SoundId } from "./bodies";
import { takesOf } from "./clips";
import { heardAs, stepOf } from "./switches";

/** Where a thing is in the picture: −1 left … 1 right, and how near it is beside his own man (1 = as near as him). */
export interface Where {
  pan: number;
  near: number;
}
export interface Cue {
  id: SoundId;
  take: number;
  vol: number;
  pan: number;
  /** Played this much quicker (and higher) than it was made. */
  rate: number;
  /** Seconds, on the ear's own clock. */
  at: number;
  /** Not from its beginning, but from here on (seconds into it). */
  from?: number;
}
/** Where the game is played: what is under them, how much it echoes, who is watching. */
export type Venue = "arena" | "gym" | "empty" | "cage" | "shore" | "stadium" | "lot";
export const STREET: Record<Venue, boolean> = {
  arena: false,
  gym: false,
  empty: false,
  cage: true,
  shore: true,
  stadium: false,
  lot: true,
};

/** Families, and the least time between two of one. */
const GAP = {
  ball: 0.09,
  hands: 0.16,
  hoop: 0.07,
  steal: 0.3,
  floor: 0.17,
  squeak: 8,
  hit: 0.13,
  down: 0.22,
  grass: 0.4,
  whistle: 4,
  horn: 3,
  crowd: 0,
  small: 0.4,
  fence: 0.9,
  // (The two lines meeting: apart from "hit", or it would swallow what happens to him a moment later.)
  lines: 1,
  snap: 0.3,
  up: 0.12,
  bump: 0.3,
  rush: 0.6,
  rise: 0.4,
  plant: 0.28,
  lunge: 0.35,
  slip: 0.35,
  // (What a shot was worth as it left his hand: one word for it, never two.)
  shot: 0.3,
  out: 2,
} as const;
type Family = keyof typeof GAP;
const FAMILY: Record<SoundId, Family> = {
  woodHard: "ball",
  woodSoft: "ball",
  stoneHard: "ball",
  stoneSoft: "ball",
  woodCross: "ball",
  stoneCross: "ball",
  ballTurf: "ball",
  hands: "hands",
  leather: "hands",
  handclap: "hands",
  taken: "steal",
  netPerfect: "hoop",
  chainPerfect: "hoop",
  rolls: "hoop",
  jam: "hoop",
  shout: "crowd",
  wild: "crowd",
  fenceHand: "fence",
  fenceAww: "crowd",
  gamePoint: "crowd",
  gate: "fence",
  fenceRise: "crowd",
  fenceHands: "fence",
  pickedOff: "steal",
  gold: "shot",
  sackOhh: "crowd",
  bombWhoa: "crowd",
  blockNo: "crowd",
  anklesOoh: "crowd",
  posterRoar: "crowd",
  chest: "hit",
  hike: "small",
  throwHard: "hands",
  throwSoft: "hands",
  toss: "hands",
  shiver: "small",
  contest: "shot",
  out: "out",
  live: "hands",
  stiff: "hit",
  downGrass: "down",
  downStone: "down",
  breath: "crowd",
  swish: "hoop",
  rimNet: "hoop",
  rim: "hoop",
  chainNet: "hoop",
  chainFence: "fence",
  glass: "hoop",
  dunk: "hoop",
  shoe: "floor",
  cleat: "floor",
  squeak: "squeak",
  scuff: "grass",
  padsSoft: "hit",
  pads: "hit",
  padsHard: "hit",
  line: "lines",
  snapIn: "snap",
  oneBall: "small",
  oneGold: "small",
  oneNone: "small",
  oneTotal: "hit",
  oneBest: "snap",
  plantGrass: "plant",
  plantStone: "plant",
  stride: "floor",
  strideStone: "floor",
  thump: "snap",
  lungeGrass: "lunge",
  lungeStone: "lunge",
  slipGrass: "slip",
  slipStone: "slip",
  thumpBest: "snap",
  bodies: "hit",
  miss: "small",
  fenceRoar: "crowd",
  catchTwo: "snap",
  catchOne: "snap",
  ballIn: "rush",
  landGrass: "floor",
  landStone: "floor",
  getUpGrass: "rise",
  getUpStone: "rise",
  bobble: "hands",
  swatAway: "hands",
  upGrass: "up",
  upStone: "up",
  slideGrass: "down",
  slideStone: "down",
  bump: "bump",
  ohh: "crowd",
  fenceOhh: "crowd",
  kick: "hit",
  fallWood: "down",
  fallStreet: "down",
  fallStone: "down",
  turf: "down",
  whistle: "whistle",
  horn: "horn",
  tap: "small",
  cheer: "crowd",
  roar: "crowd",
  groan: "crowd",
  ooh: "crowd",
  fence: "crowd",
  fenceOoh: "crowd",
  murmur: "crowd",
};
export const familyOf = (id: SoundId) => FAMILY[id];
/** The crowd's answers: which sound each is in a full building, in a small gym, and at a fence. */
export type Answer = "clap" | "cheer" | "roar" | "groan" | "ooh" | "moss" | "up";
const RANK: Record<Answer, number> = {
  clap: 0,
  ooh: 1,
  groan: 1,
  cheer: 2,
  roar: 3,
  moss: 3,
  up: 4,
};
const HOLDS: Record<Answer, number> = {
  clap: 2.2,
  ooh: 1.8,
  groan: 2,
  cheer: 2.4,
  roar: 4,
  moss: 3,
  up: 4,
};
const LOUD: Record<Answer, number> = {
  clap: 0.15,
  ooh: 0.26,
  groan: 0.2,
  cheer: 0.3,
  roar: 0.46,
  moss: 0.42,
  up: 0.6,
};
const VOICE: Record<"full" | "small" | "few", Record<Answer, SoundId | null>> = {
  full: {
    clap: "cheer",
    cheer: "cheer",
    roar: "roar",
    groan: "groan",
    ooh: "ooh",
    moss: "ohh",
    up: "roar",
  },
  small: {
    clap: null,
    cheer: "cheer",
    roar: "cheer",
    groan: null,
    ooh: "fenceOoh",
    moss: "fenceOhh",
    up: "fenceRoar",
  },
  few: {
    clap: null,
    cheer: "fence",
    roar: "fence",
    groan: null,
    ooh: "fenceOoh",
    moss: "fenceOhh",
    up: "fenceRoar",
  },
};

const HERE: Where = { pan: 0, near: 1 };
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export class Ear {
  /** Seconds, whatever the game counts in. Set before anything is said. */
  now = 0;
  /** Where a spot of the game is in the picture (floor units of the sport). */
  see: (x: number, y: number) => Where = () => HERE;
  /** How stirred the building is, 0 to 1: moves the murmur (mix.ts). Falls off by itself. */
  stir = 0;
  private out: Cue[] = [];
  private last: Partial<Record<Family, number>> = {};
  private lastTake: Partial<Record<SoundId, number>> = {};
  /** The last second of what was let through: when, and which. */
  private recent: { at: number; f: Family }[] = [];
  private crowdTill = -9;
  private crowdRank = -1;

  constructor(
    readonly venue: Venue,
    protected readonly roll: Rand = Math.random,
  ) {}

  /** One sound, if it may. `late` = seconds from now. Says whether it was let through. */
  say(asked: SoundId, vol: number, where: Where = HERE, late = 0): boolean {
    const id = this.standIn(asked);
    if (!id) return false;
    const f = FAMILY[id];
    let at = this.now + late;
    // (Far things are quieter, but a thing on the screen is never quite silent.)
    const v = vol * clamp(where.near, 0.3, 1.2);
    if (v < 0.012) return false;
    if (Math.abs(at - (this.last[f] ?? -99)) < GAP[f]) return false;
    // (The ball snapping into his hands is what the press was for: nothing small beside it. But a man who went up early is down a moment
    // after it, and a landing nobody hears looks wrong.)
    const beside = id === "landGrass" || id === "landStone" ? 0.08 : 0.16;
    if (
      f !== "crowd" &&
      f !== "snap" &&
      v < 0.26 &&
      this.recent.some((q) => q.f === "snap" && at - q.at > -0.08 && at - q.at < beside)
    )
      return false;
    // (A shoe says nothing beside anything else: it is the least of them all.)
    if (f === "squeak" && this.recent.some((q) => q.f !== "crowd" && Math.abs(q.at - at) < 0.13))
      return false;
    // (A small thing right beside a whistle that is about to go is left out: the whistle has its moment to itself.)
    if (
      f !== "crowd" &&
      f !== "whistle" &&
      v < 0.3 &&
      this.recent.some((r) => r.f === "whistle" && Math.abs(r.at - at) < 0.12)
    )
      return false;
    if (f === "whistle") {
      const free = this.quiet(at);
      if (free === null) return false;
      at = free;
    }
    this.last[f] = Math.max(at, this.last[f] ?? -99);
    this.recent = this.recent.filter((r) => r.at > this.now - 1);
    this.recent.push({ at, f });
    const takes = takesOf(id);
    let take = Math.floor(this.roll() * takes);
    if (takes > 1 && take === this.lastTake[id]) take = (take + 1) % takes;
    this.lastTake[id] = take;
    this.out.push({
      id,
      take,
      // (No two heights or loudnesses by chance: the same cause, the same sound.)
      vol: stepOf(id, v),
      pan: clamp(where.pan, -1, 1) * 0.75,
      rate: 1,
      at,
    });
    return true;
  }

  /** What is asked for, as it will be heard (switches.ts), or nothing. */
  protected standIn(id: SoundId): SoundId | null {
    return heardAs(id);
  }

  /** The first moment from `at` on with nothing else but the crowd near it, or null when there is none in half a second. */
  private quiet(at: number): number | null {
    for (let t = at; t <= at + 0.5; t += 0.05)
      if (!this.recent.some((r) => r.f !== "crowd" && r.at > t - 0.16 && r.at < t + 0.12)) return t;
    return null;
  }

  /** The people watching answer something. `k` = how much of it. */
  crowd(a: Answer, k = 1, late = 0.12) {
    this.stir = Math.min(1, this.stir + [0.2, 0.3, 0.45, 0.8, 1][RANK[a]]! * k);
    if (this.venue === "empty") return;
    const size = STREET[this.venue] ? "few" : this.venue === "gym" ? "small" : "full";
    const id = VOICE[size][a];
    if (!id) return;
    const at = this.now + late;
    if (at < this.crowdTill && RANK[a] <= this.crowdRank) return;
    this.crowdTill = at + HOLDS[a];
    this.crowdRank = RANK[a];
    this.say(id, LOUD[a] * k * (size === "full" ? 1 : 0.7), HERE, late);
  }

  /**
   * One of the things the street's people answer by name (a sack, a deep ball, a block, ankles, a poster): it talks over clapping and cheering and
   * nothing smaller talks over it. Only at the Lot and the Cage; says false elsewhere, so that the usual answer goes instead.
   */
  protected moment(id: SoundId, vol: number, late: number): boolean {
    if (this.venue !== "lot" && this.venue !== "cage") return false;
    const at = this.now + late;
    if (at < this.crowdTill && this.crowdRank >= 5) return true;
    this.stir = 1;
    this.crowdTill = at + 2.6;
    this.crowdRank = 5;
    this.say(id, vol, HERE, late);
    return true;
  }

  /** The one thing nobody talks over, and that talks over everybody: they have lost their minds. */
  protected goWild(late: number) {
    this.stir = 1;
    if (this.venue === "empty") return;
    this.crowdTill = this.now + late + 3.4;
    this.crowdRank = 9;
    if (!STREET[this.venue])
      return void this.say(this.venue === "gym" ? "cheer" : "roar", 0.62, HERE, late);
    this.say("wild", 0.62, HERE, late);
    // (Only the Cage has a fence with people's hands on it.)
    if (this.venue === "cage") this.say("fenceHands", 0.4, HERE, late + 0.1);
  }
  /** Something that has to be over at a moment (`end` seconds from now) and is `long`: with less time than that only the last of it is heard. */
  protected until(id: SoundId, vol: number, long: number, end: number) {
    if (end <= 0.2 || !this.say(id, vol, HERE, Math.max(0, end - long))) return;
    const c = this.out[this.out.length - 1]!;
    c.rate = 1;
    if (end < long) c.from = long - end;
  }
  /** One of them says something, if they aren't at it already. */
  protected oneOf(vol: number, late: number) {
    if (this.now + late < this.crowdTill) return;
    this.crowdTill = this.now + late + 1.2;
    this.crowdRank = 0;
    this.say("shout", vol, HERE, late);
  }

  /** All of them, but softly: only while nobody is saying anything, and anything bigger talks over it. */
  protected murmurs(id: SoundId, vol: number, late: number, long: number): boolean {
    if (this.venue === "empty" || this.now + late < this.crowdTill) return false;
    this.crowdTill = this.now + late + long;
    this.crowdRank = -1;
    return this.say(id, vol, HERE, late);
  }

  /** What was let through this very moment, by so much louder or softer. */
  protected by(id: SoundId, k: number) {
    for (const c of this.out) if (c.id === id && Math.abs(c.at - this.now) < 0.02) c.vol *= k;
  }

  /** What was let through this very moment, so much higher or lower. */
  protected pitch(id: SoundId, k: number) {
    for (const c of this.out) if (c.id === id && Math.abs(c.at - this.now) < 0.02) c.rate *= k;
  }

  /** Takes back what was let through this very moment and hasn't been played yet: something better has come for it. */
  protected unsay(...ids: SoundId[]) {
    const as = ids.map((i) => this.standIn(i));
    this.out = this.out.filter((c) => !(as.includes(c.id) && Math.abs(c.at - this.now) < 0.02));
  }

  /** What is to stop now though it hasn't run out (mix.ts), since last asked. */
  private ends: SoundId[] = [];
  protected stop(id: SoundId) {
    this.unsay(id);
    this.ends.push(id);
  }
  stops(): SoundId[] {
    const e = this.ends;
    this.ends = [];
    return e;
  }

  /** Time goes by for the crowd. */
  calm(dt: number) {
    this.stir *= Math.exp(-dt / 3.5);
  }

  /** Everything let through since last asked. */
  take(): Cue[] {
    const o = this.out;
    this.out = [];
    return o;
  }
}
