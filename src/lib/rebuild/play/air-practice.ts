/**
 * One ball after another, thrown to one man (free football, slice A): alone, with a corner who goes up too, or he is the corner. The rules are air.ts; this is who
 * stands where, who throws what, and the computer's man. It is a PlaySim with a few men in it, so that the field, the men and the passer's throw are the real ones.
 *
 * NOTHING EVER TELEPORTS (BB Players/CATCH.md). It is ONE world that goes on: `again()` lines up the next ball for the same man where he is, once he is on his feet. The
 * passer comes along behind him. At the end of the field he turns round (`heading`, the camera and the thumb turn with it) and a second passer throws the other way. With
 * a corner there are three who take turns: the one who was beaten stays behind, another has gone ahead and is waiting. He covers: the same, with one receiver of the computer's, who jogs until the person
 * has picked him up and then runs his next route.
 */
import type { Rng } from "@/lib/games/rng";
import { type Feel, LEGS, TIMED } from "./feel";
import { ballIn, BODY, fallsTo, inFrontOf, leap, legs, newAir, LEAP, newMan, press, setFeel, stepAir, topOf, throwBall, type Air, type LeapKind, type Man } from "./air";
import { parkField } from "@/lib/park/field";
import { FIELD_W, type Play } from "./design";
import { PlaySim, type Ent, type PlayOptions } from "./sim";

export type AirMode = "alone" | "covered" | "corner";
export type Throw = "deep" | "fade" | "shoulder" | "short" | "low" | "chest" | "over" | "wide";
/**
 * Seconds in the air; how much of his own running he is led by; how high it is meant to be met, in shares of his height; yards to the side (to the sideline).
 * `past`: placed by how far HE can get: this many yards past where he is at a full run, `turn` radians to the outside. Only a dive gets there.
 */
export const THROWS: Record<Throw, { air: number; lead: number; high: number; out: number; name: string; past?: number; turn?: number; jump?: boolean }> = {
  deep: { air: 2.5, lead: 1, high: 1.35, out: 0, name: "Deep", jump: true },
  fade: { air: 2.2, lead: 0.92, high: 1.5, out: 1.6, name: "Fade", jump: true },
  shoulder: { air: 2.65, lead: 1.03, high: 0.8, out: 0.4, name: "Over the shoulder" },
  short: { air: 1.55, lead: 0.5, high: 1.3, out: 0, name: "Short", jump: true },
  low: { air: 1.3, lead: 1.12, high: 0.22, out: 0.6, name: "Low" },
  chest: { air: 1.05, lead: 0.96, high: 0.68, out: 0, name: "On his numbers" },
  over: { air: 2.3, lead: 1, high: 0.42, out: 0, name: "Overthrown", past: 4.1 },
  wide: { air: 2, lead: 1, high: 0.42, out: 0, name: "Far to the side", past: 4.1, turn: 0.45 },
};
/**
 * B and C, thrown to a person: led so that nine tenths of his speed get him there in time, with a step to spare (Cory, Dec 27: "the qb was terrible so i didnt get good looks"). `lead`: a share of
 * the way he makes while it is in the air; `out`: yards to the side line. (A, and what is thrown at a corner, as it always was.)
 */
const LED: Readonly<Partial<Record<Throw, { lead: number; out: number }>>> = { deep: { lead: 0.88, out: 0 }, fade: { lead: 0.84, out: 1 }, shoulder: { lead: 0.88, out: 0.4 }, short: { lead: 0.6, out: 0 }, low: { lead: 0.9, out: 0.3 }, chest: { lead: 0.88, out: 0 } };
export const ORDER: readonly Throw[] = ["chest", "deep", "fade", "short", "shoulder", "deep", "low", "fade", "chest", "over", "deep", "fade"];
/** With a man on him the passer only throws what can be fought for. */
export const FOUGHT: readonly Throw[] = ["short", "deep", "fade", "chest", "short", "shoulder", "deep", "fade", "over", "deep"];
/** CATCH.md, slice A: over the shoulder on the run, a high one in a jump, a full stretch dive to the side, one over a corner who jumps too. Again and again. */
export const FOUR: readonly [Throw, AirMode][] = [["shoulder", "alone"], ["fade", "alone"], ["wide", "alone"], ["fade", "covered"]];
/** He covers: what a corner can fight for. (An overthrown one falls into his hands; one far to the side is enough for his dive.) */
export const THROWN_AT: readonly Throw[] = ["short", "deep", "fade", "shoulder", "deep", "fade", "short", "wide", "deep", "fade"];
export const orderOf = (m: AirMode) => (m === "alone" ? ORDER : m === "corner" ? THROWN_AT : FOUGHT);
/** The ground he has, in the down's own yards. */
export interface Room {
  left: number;
  right: number;
  far: number;
}
export interface AirEnd {
  kind: "caught" | "saved" | "picked" | "knocked" | "dropped" | "missed";
  /** The ball had been off somebody's hands first. */
  bobbled: boolean;
  /** How well the thumb's man timed his jump, caught or not. Null: he didn't jump for it. */
  timed: "perfect" | "good" | "early" | "late" | null;
  /** Caught, and `timed` perfect. */
  perfect: boolean;
  /** Seconds he was off the best moment (under 0: pressed too late). */
  off: number;
  /** Taken with a man of the other side up there or right at it with him. */
  over: boolean;
  /** Lost, and his timing was good: the corner was clearly in front of him, and in time himself. */
  front?: boolean;
}
/** He has caught it and runs on under the thumb (B and C, feel.ts): from where, how many yards since, and how it ended. Null: he is still running. */
export interface AirRun {
  x: number;
  y: number;
  at: number;
  yards: number;
  over: "tackled" | "out" | "touchdown" | "down" | "free" | null;
  overAt: number;
}
/**
 * After a catch it is a duel with the corner he caught it against. He has the same legs (`rush` times as fast as the man with the ball; `first` until he has
 * lunged once, or a man who caught it in stride would be gone before it begins), is after him as soon as he is on his feet and
 * runs to where he will be. This near (yards, middle to middle) he has him, but never in the first `grace` seconds after both have landed.
 * Then he LUNGES: as soon as he is within `at` yards, `times` as fast for `lasts` seconds, `most` times in a run, not again for `rests`. For the first `tells` seconds of it he can't
 * grab: that is the moment to answer it, and each time it is shorter, but never shorter than an eye and a
 * hand on a phone need (0.3): the last one is hard, not a trick.
 * A hard CUT (`turn` radians or more) in that moment loses him: he is off his balance, going on the wrong way, and then starts from standing. It is worth about the same
 * from the first moment a person can answer (`seen`; before that nobody has seen anything and the cut is wasted) until shortly before he has him, a little more toward the end, and then
 * it falls (`falls`): a quick hand is never punished. `beats` seconds with 17 yards to go (and `early` of the time that was left); for every yard more or less `yard`
 * more or less, so that one good cut is worth about the same on every ball. Without a lunge, with him within `near` yards and running, it
 * is `loses` seconds. Right after the landing it counts as well (`less` seconds: he hasn't got going yet, so it is worth as
 * much), and costs nothing. Farther off a cut does nothing; not again for `rests`, but always in answer to a lunge. Brought down this near to the line (`falls`) he falls over it.
 */
export const RUNS = { grab: 1.2, rush: 1.05, first: 1.2, grace: 0.4, lunge: { at: 3.8, times: 1.8, lasts: 0.6, seen: 0.1, tells: [0.46, 0.34, 0.3], most: 3, rests: 0.6 }, late: 0.5, falls: 1, most: 6.5, cut: { turn: Math.PI / 3, within: 0.2, near: 2, loses: 0.45, beats: { B: 0.63, C: 0.63 }, early: 0.08, falls: 3, yard: { B: 0.01, C: 0.033 }, less: { B: 0.36, C: 0.32 }, rests: 1.5 }, stands: { tackled: 1.4, touchdown: 1.45, out: 0.45, down: 0.2, free: 0.2 } } as const;

/**
 * The moves of the man with the ball (B and C), no buttons of their own. Timing decides; whoever only presses gains nothing.
 *  `spin`: a cut of more than this (radians) is told as a spin. `told`: from this speed on (yards a second) a cut that beats nobody is told too.
 *  LOW: so many of the corner's lunges go for the legs. He sinks during the tell, then leaves his feet: he gets him from so much farther off, but whom he misses he lies `miss` seconds.
 *  HURDLE: JUMP with the ball. So long in the air, so high (shares of his height), clear of a low one from and until. Over him, and the corner lies `down` seconds. A man who stands takes him
 *  out of the air. Landing he is slow for a moment, and the next one not before `rests`.
 *  STIFF ARM: the thumb leaned into the corner, by so much from straight on (radians), after he began his lunge and for at least `holds`: he is shed for `loses` seconds. Once in a run.
 */
export const MOVES = { spin: (115 * Math.PI) / 180, told: 5, low: { share: 0.35, reach: 0.1, miss: 0.7, brushes: { after: 0.45, near: 1.6 } }, hurdle: { len: 0.45, high: 0.34, clear: [0.08, 0.38], down: 1, slow: 0.4, rests: 0.9 }, stiff: { from: (20 * Math.PI) / 180, to: (58 * Math.PI) / 180, holds: 0.1, loses: 0.42 } } as const;
/** What the man with the ball is doing now, for the pictures: it stays until the next one. */
export interface RunMove {
  /** `stumble`: he cut round a low one, but only just: a hand at his legs. Only to be seen: it costs him nothing. */
  kind: "juke" | "spin" | "hurdle" | "stiff" | "stumble";
  /** `sim.t` as it began. */
  at: number;
  /** To his left or right as he runs; a stiff arm, a stumble: the side the corner is on. */
  way: -1 | 1;
  /** Radians of the turn (a cut); else 0. */
  turn: number;
  /** Yards a second as he began it. */
  speed: number;
  foe: string | null;
  /** Null: not decided yet. */
  won: boolean | null;
}

/** He covers: how much of a turn he loses by looking late, and how far inside his dive one to the side or over him is put (yards). */
const LATE = 1, SURE = 0.6;
/** He covers: what his corner can do. `slaps`: when his press gets the ball away and when he holds on to it (air.ts); where he stands decides what is in his reach (`hands`). */
export const YOU = { slaps: { late: 0.05, wide: 0.17, holds: 0.04, deep: -0.05 }, fights: 0.2, hands: 1.2, sure: 0.6, reach: { A: { hands: 1.2, deep: -0.05 }, B: { hands: 2.7, deep: -0.01 }, C: { hands: 5, deep: 0.02 } } };
/** He covers: the next route starts with the person this far in front of the receiver (yards), or after this many seconds all the same. */
export const PICKS = { from: 2.5, to: 10, waits: 2.5 };
const routeFor = (rng: Rng, kind: Throw) => {
  const turn = () => (rng.next() < 0.5 ? -1 : 1) * (0.35 + rng.next() * 0.7);
  return [{ at: 0, way: 0 }, { at: 0.6 + rng.next() * 0.35, way: turn() }, { at: 1.15 + rng.next() * 0.3, way: kind === "short" ? Math.PI * 0.8 : turn() * 0.5 }];
};
/** Seconds a corner who has lost the ball stumbles back and out of the way. */
const BEATEN = 0.9;
/** The beat after a play (seconds). */
export const BEAT = 1.1;
/** After a great catch he has run with and been brought down: shorter. */
export const BEAT_RUN = 0.8;
/** Seconds the turn at the end of the field takes. */
export const TURN = 2.8;
/** How far round it is: it starts softly, goes at one even speed (never more than 90 degrees a second), and ends softly. Each end takes this share of the time. */
const SOFT = 1 / 6;
const swung = (k: number) => {
  const v = 1 / (1 - SOFT), ends = (x: number) => (v * x * x) / (2 * SOFT);
  return k < SOFT ? ends(k) : k > 1 - SOFT ? 1 - ends(1 - k) : v * (k - SOFT / 2);
};
/** After a catch at the end of the field: so long the picture stays with him before it turns. */
export const STAYS = 0.6;
/** From this share of the turn on a thumb that is still down means the new way. */
const GOES = 0.75;
/** The last ball leaves his hands this long before the next one is thrown. */
export const FLICK = 0.3;
/** The same in B and C: early enough that the thrower is seen to get it, wind up and throw. (Balls that come faster after each other: at once.) */
export const FLICK_EARLY = 0.8;
/** Yards of field a ball needs in front of him: his run before it, and its flight. */
const ROOM: Record<Throw, number> = { deep: 26, fade: 24, shoulder: 27, short: 16, low: 20, chest: 16, over: 33, wide: 28 };
/** Where the balls are thrown from: the 25 in a stadium. A Park field is a piece of the yards (field.ts), so from inside of it. */
export const practiceLos = () => ((f) => (f ? f.from + 12 : 25))(parkField());

const A = (e: Ent, k: string, d = 70) => (e.p.a as Partial<Record<string, number>>)[k] ?? d;
/** How tall a man is as he is drawn (stage3d.ts), in yards. */
export const TALL = 3;
export const manOf = (e: Ent): Man =>
  newMan({
    id: e.id, side: e.side, tall: TALL * Math.max(0.94, Math.min(1.07, (e.p.ht || 73) / 73)), x: e.x, y: e.y, dir: e.side === "o" ? 0 : Math.PI,
    spd: A(e, "spd", 85), acc: A(e, "acc", 85), agi: A(e, "agi", 80),
    // (Spring has no number of its own: legs and reach for a ball in a crowd.)
    spring: A(e, "acc", 85) * 0.5 + (e.side === "o" ? A(e, "cit", 75) : A(e, "bsk", 72)) * 0.5,
    hands: e.side === "o" ? A(e, "cth", 75) : A(e, "bsk", 68), hold: e.side === "o" ? A(e, "cit", 75) : 70,
  });

export class AirPractice extends PlaySim {
  override free: Air;
  mode: AirMode;
  kind: Throw;
  /** The person's man, and the other one. */
  readonly me: Man;
  wr: Man;
  cb: Man | null;
  end: AirEnd | null = null;
  readonly room: Room;
  /** Which way the balls go now: 1 up the field, -1 back again; and which way the picture looks (radians, 0 = up the field), on its way there. */
  way: 1 | -1 = 1;
  heading = 0;
  protected turnAt = -9;
  protected from = 0;
  protected to = 0;
  /** What the thumb says in the PICTURE (right, up). */
  private thumbs: [number, number] | null = null;
  protected readonly throwers: Ent[] = [];
  protected readonly corners: Man[] = [];
  /** All ten of the two teams, before this one took the few it needs. */
  protected readonly everybody: readonly Ent[];
  protected n0 = 0;
  /** When it ended. */
  endAt = -1;
  protected bobbled = false;
  /** What becomes of him after a catch (B and C). */
  carry: AirRun | null = null;
  /** The corner after a cut: until when he is lost, how often in this run, and whether the man was turning a step ago. */
  protected lost = { until: -9, n: 0, way: [0, 0] as [number, number], turned: false, stood: true };
  /** Until when he lunges, and how often he has in this run. */
  protected leans: number | null = null;
  protected lunged = 0;
  /** This lunge goes for his legs; and whether he has left his feet. */
  protected low = false;
  /** The run's moves (MOVES): the last one, when the next hurdle may come, since when he leans into the corner, and the one stiff arm he has. */
  move: RunMove | null = null;
  private hurdleAt = -9;
  private leansAt: number | null = null;
  private leansTo: 1 | -1 = 1;
  /** A low one he has cut round: when it is told how near it was. */
  private brush: { at: number; near: number } | null = null;
  private stiffed = false;
  /** When he last turned hard without anything coming of it. */
  protected swung = -9;
  /** Since when both of them have been on their feet after the catch. */
  protected both: number | null = null;
  /** The run after the catch, once it is over. */
  get ran(): { td: boolean; yards: number } | null {
    return this.carry?.over ? { td: this.carry.over === "touchdown", yards: this.carry.yards } : null;
  }
  /** His last jump for this ball, and when the ball was nearest to him. */
  protected jumped: { at: number; kind: LeapKind } | null = null;
  private passes = { far: 99, t: 0 };
  protected gone = -1;
  private route: { at: number; way: number }[] = [];
  protected err = 0;
  protected react = 0;
  protected past: { t: number; x: number; y: number; vx: number; vy: number }[] = [];

  constructor(o: Omit<PlayOptions, "play" | "look"> & { play: Play }, mode: AirMode, kind: Throw, side: -1 | 1, /** 0 to 1: how good the computer's man is at it. */ public level = 0.5, room?: Room | undefined, both = false) {
    super({ ...o, look: "man", arcade: { o: 0, d: 0 } });
    const self = this as unknown as { ents: Ent[]; skill: Ent[]; targets: Ent[]; };
    this.everybody = [...this.ents];
    const wr = this.ents.find((e) => e.role === "WR1")!, cb = this.ents.find((e) => e.role === "CB1")!, qb = this.qb;
    // (To the back of the end zone, unless he has been given less.)
    this.room = room ?? { left: 0, right: FIELD_W, far: 110 - o.los };
    const mid = (this.room.left + this.room.right) / 2, x = mid + side * Math.min(15.5, (this.room.right - this.room.left) / 2 - 5);
    Object.assign(qb, { x: FIELD_W / 2, y: -6, sx: FIELD_W / 2, sy: -6 });
    Object.assign(wr, { x, y: 0, sx: x, sy: 0 });
    Object.assign(cb, { x: x - side * 0.6, y: 5.5, sx: x, sy: 5.5, man: wr.id });
    // (The second passer, at the far end, and the second corner: whoever is in this lineup.)
    const spare = (side: "o" | "d", first: string) => this.ents.find((e) => e.side === side && e.role === first) ?? this.ents.find((e) => e.side === side && ![qb, wr, cb].includes(e))!;
    const two = spare("o", "RB"), cb2 = spare("d", "CB2"), mine = mode === "corner", rest = this.ents.filter((e) => e.side === "d" && e !== cb && e !== cb2), cb3 = rest.find((e) => /^(CB|NB|DB|FS|SS|S\d?$)/.test(e.role)) ?? rest.find((e) => e.role.startsWith("LB")) ?? rest[0]!;
    Object.assign(two, { x: mid, y: this.room.far - 2, sx: mid, sy: this.room.far - 2, dir: Math.PI, pose: "set" });
    Object.assign(cb2, { x: x - side * 3, y: 30, sx: x - side * 3, sy: 30, pose: "set" });
    Object.assign(cb3, { x: x - side * 5, y: 58, sx: x - side * 5, sy: 58, pose: "set" });
    if (this.room.far < 60) cb3.y = cb3.sy = this.room.far - 6;
    // (`both`: he starts alone, and the corners wait at the side until they are called.)
    const side0 = side > 0 ? this.room.left + 1.2 : this.room.right - 1.2;
    if (both && mode === "alone") Object.assign(cb, { x: side0, y: 14, sx: side0, sy: 14 }), Object.assign(cb2, { x: side0, y: 17, sx: side0, sy: 17 }), Object.assign(cb3, { x: side0, y: 20, sx: side0, sy: 20 });
    const three = mine ? [qb, two, wr, cb] : mode === "alone" && !both ? [qb, two, wr] : [qb, two, wr, cb, cb2, cb3];
    this.throwers = [qb, two];
    // (A run of balls begins at his own end, so that as many as possible fit before he has to turn round.)
    if (both) for (const e of [qb, wr, ...(mode === "alone" ? [] : [cb])]) (e.y = Math.max(this.back + 1, e.y + this.back + 4)), (e.sy = e.y);
    self.ents = three;
    [self.targets, self.skill] = [[wr], [wr]];
    this.byId = new Map(three.map((e) => [e.id, e]));
    [this.mode, this.kind] = [mode, kind];
    this.wr = manOf(wr);
    if (three.includes(cb)) this.corners = mine ? [manOf(cb)] : [manOf(cb), manOf(cb2), manOf(cb3)];
    this.cb = mode === "alone" ? null : this.corners[0]!;
    this.me = mine ? this.cb! : this.wr;
    if (!mine) for (const c of this.corners) c.plain = true;
    else Object.assign(this.me, { slaps: YOU.slaps, fights: YOU.fights, hands: YOU.hands });
    this.free = newAir(this.cb ? [this.wr, this.cb] : [this.wr], { ...this.room, near: this.back });
    const rng: Rng = o.rng;
    this.moods(rng);
    // The computer's receiver: up the field, then a change of mind or two.
    this.route = routeFor(rng, kind);
    this.throwAt0 = (mode === "alone" ? 0.8 : 1.05) + rng.next() * 0.2;
    this.o.rng = rng;
  }
  protected throwAt0: number;
  /** Before the snap: the ball comes so many seconds sooner (ONE ON ONE at the Lot, where he would else be at the end zone with it). */
  sooner(by: number) {
    if (this.phase === "pre") this.throwAt0 = Math.max(0.12, this.throwAt0 - by);
  }
  /** A Park field begins at its near goal line: no farther back than that. */
  private back = ((f) => (f ? f.from + 2 - this.o.los : -30))(parkField());

  /** How this ball's corner is at it today. */
  private moods(rng: Rng) {
    for (const c of this.corners) if (c.plain) (c.edge = COVER.edge[0] + (COVER.edge[1] - COVER.edge[0]) * this.level), (c.hands = COVER.hands[0] + (COVER.hands[1] - COVER.hands[0]) * this.level), (c.fights = COVER.fights[0] + (COVER.fights[1] - COVER.fights[0]) * this.level);
    this.err = rng.normal() * (0.2 - this.level * 0.13) + (rng.next() < 0.3 * (1 - this.level) ? 0.14 : 0);
    // (He covers: the receiver doesn't give it away by himself, the person has to stop it.)
    if (this.mode === "corner") this.err *= YOU.sure;
    this.react = 0.45 - this.level * 0.2;
  }
  /** The ball that was thrown is on its way. */
  get flying() {
    return this.gone >= 0 && !this.end;
  }
  /** The next ball may come: this one is over, and he is on his feet again. */
  /** The beat after a play (arcade): the ball was knocked away, picked off, or taken greatly, and everybody stands again: so long for them to show it, and a press ends it. */
  private settled = -1;
  private skipped = false;
  /** (Never where somebody runs with it: after a catch his thumb is his at once. With two phones never: a tap on one would set the two apart.) */
  protected get shows() {
    const e = this.end;
    // (A great catch he ran with has its beat once he is brought down; over the line he has his dance.)
    const great = !!e && (e.kind === "caught" || e.kind === "saved") && (e.timed === "perfect" || e.over);
    return this.feel !== "A" && !!e && (!this.carry || (great && this.carry.over === "tackled")) && (e.kind === "knocked" || e.kind === "picked" || ((e.kind === "caught" || e.kind === "saved") && (e.timed === "perfect" || e.over)));
  }
  /** It is on now. */
  private get beat9() {
    return this.carry ? BEAT_RUN : BEAT;
  }
  get beating() {
    return this.settled >= 0 && !this.skipped && this.t - this.settled < this.beat9;
  }
  /** Who shows it and who takes it: the man with the ball's end of it, and the corner nearest to him if one was in it. */
  get beatPair(): { won: string | null; lost: string | null } {
    // (Settled once: one of them walking off must not change who it is about.)
    return this.pair9 ?? this.pairNow;
  }
  private pair9: { won: string | null; lost: string | null } | null = null;
  private get pairNow(): { won: string | null; lost: string | null } {
    const e = this.end, m = this.wr;
    const d = (c: Man) => Math.hypot(c.x - m.x, c.y - m.y), cb = [...this.corners].sort((a, b) => d(a) - d(b))[0];
    const corner = cb && d(cb) < 12 ? cb.id : null, his = e?.kind === "caught" || e?.kind === "saved";
    return his ? { won: m.id, lost: corner } : { won: corner, lost: m.id };
  }
  get ready() {
    return this.allUp && (!this.shows || this.skipped || (this.settled >= 0 && this.t - this.settled >= this.beat9));
  }
  /** The play is over and everybody in it is on his feet. */
  protected get allUp(): boolean {
    // (He runs with it first.)
    if (this.carry && (!this.carry.over || this.t - this.carry.overAt < RUNS.stands[this.carry.over])) return false;
    return !!this.end && this.t - this.endAt > 0.35 && !this.me.leap && this.me.down <= 0 && !this.wr.leap && this.wr.down <= 0 && !this.corners.some((c) => c.leap || (c === this.cb && c.down > 0));
  }
  /**
   * The next ball, to the same man, where he is and as he runs. `mode` "covered" calls a corner, `soon`: the kind of the one after this, if that will have one: the other corner goes ahead for it.
   */
  again(kind: Throw, o: { mode?: AirMode; level?: number; soon?: Throw | null; /** This ball is to be the same every time: its own luck. */ luck?: Rng | undefined } = {}) {
    if (o.luck) this.o.rng = o.luck;
    const w = this.free, m = this.wr, rng = this.o.rng;
    [this.kind, this.mode, this.level] = [kind, o.mode ?? this.mode, o.level ?? this.level];
    if (this.cb && this.mode !== "corner") this.beaten = { who: this.cb, until: this.endAt + BEATEN, back: -this.way };
    [this.end, this.endAt, this.bobbled, this.gone, this.n0, this.soon] = [null, -1, false, -1, w.events.length, o.soon ?? null];
    [this.settled, this.skipped, this.pair9] = [-1, false, null];
    this.past = [];
    for (const x of [m, ...this.corners]) delete x.rush;
    [this.both, this.leans, this.lunged] = [null, null, 0];
    [this.low, this.move, this.hurdleAt, this.leansAt, this.stiffed, this.brush] = [false, null, -9, null, false, null];
    this.swung = -9;
    [this.carry, this.lost, this.jumped, this.passes] = [null, { until: -9, n: 0, way: [0, 0], turned: false, stood: true }, null, { far: 99, t: 0 }];
    for (const x of [m, ...this.corners]) (x.contact = x.steer = x.slide = null), (x.had = false), (x.yields = false);
    [w.plan, w.hold, w.stale] = [null, null, false];
    // (Whoever has the last ball keeps it until the next one is about to be thrown: `flick`.)
    this.flicked = false;
    // (On a short field, the Lot, the next ball comes sooner and may be a shorter one, so that two fit in one direction.)
    // Not enough field left in front of him, and more behind: he turns round, by the side where the field is.
    const ahead = this.way > 0 ? w.far - m.y : m.y - w.near, behind = w.far - w.near - ahead, tight = w.far - w.near < 70, turn = ahead < ROOM[kind] * (tight && !THROWS[kind].past ? 0.62 : 1) && behind > ahead;
    if (turn) {
      // (He lands, tucks it in and runs a few steps first.)
      this.from = this.heading;
      this.to = this.from + Math.PI * (m.x > this.mid ? -1 : 1) * this.way;
      this.turnAt = this.t + STAYS;
      this.way = this.way > 0 ? -1 : 1;
    }
    (this as unknown as { qb: Ent }).qb = this.throwers[this.way > 0 ? 0 : 1]!;
    if (this.mode === "covered") {
      this.cb = this.best();
      this.moods(rng);
    } else if (this.mode === "corner") {
      // The same two. He jogs in, and goes when the person has picked him up (`runs`).
      this.moods(rng);
      this.route = routeFor(rng, kind);
      this.goAt = this.t + (turn ? STAYS + TURN * GOES : 0.5);
      this.routeAt = null;
    } else this.cb = null;
    w.men = this.cb ? [m, this.cb] : [m];
    this.throwAt0 = this.mode === "corner" ? Infinity : this.t + (turn ? STAYS + TURN + (this.cb ? 0.45 : 0.15) : tight ? (this.cb ? 0.55 : 0.35) : this.cb ? 1.05 : 0.8) + rng.next() * (tight ? 0.1 : 0.2);
  }
  /** The corner who takes him: one with room in front of him, who isn't run past before he has turned. The one beside him is done with him. */
  private best() {
    const m = this.wr, lead = (c: Man) => (c.y - m.y) * this.way, fit = (c: Man) => (c.down > 0 ? 50 : 0) + (lead(c) < 4 ? 30 - lead(c) : Math.abs(lead(c) - 8)) + Math.max(0, Math.abs(c.x - m.x) - 4);
    return [...this.corners].sort((a, b) => fit(a) - fit(b))[0]!;
  }
  private soon: Throw | null = null;
  /** The corner of the ball before: he stumbles back and lets the man go before he runs on for another one. */
  private beaten: { who: Man; until: number; back: number } | null = null;
  /** Which side of the receiver he gives way to: the one he is on, unless there is no field left there. */
  private aside(m: Man) {
    const r = this.wr;
    return r.x < this.room.left + 3 ? 1 : r.x > this.room.right - 3 ? -1 : m.x >= r.x ? 1 : -1;
  }
  private flicked = false;
  /** He covers: when the receiver may start his next route at the earliest, and when he did (null: he jogs, waiting to be picked up). */
  private goAt = 0;
  private routeAt: number | null = 0;
  /** Which way the picture looked when the thumb went down. */
  private meant: number | null = null;
  protected get mid() {
    return (this.room.left + this.room.right) / 2;
  }
  /** Everybody who isn't in it: the passers, and the corners who wait or are done. */
  protected others(dt: number) {
    const w = this.free, m = this.wr, b = w.ball, W = this.way;
    for (const [i, e] of this.throwers.entries()) {
      const his = e === this.qb;
      if (e.pose === "throw" && this.t - this.gone < 0.55) {
        if (b) e.dir = faces(e.dir, Math.atan2(b.aim.x - e.x, b.aim.y - e.y), dt);
        continue;
      }
      // He comes along some way behind him; the other one goes back to his own end, off to the side.
      const y = his ? Math.max(w.near + 1, Math.min(w.far - 1, m.y - W * 13)) : i ? w.far - 2 : w.near + 2, x = his ? this.mid : this.mid + (m.x > this.mid ? -4 : 4);
      const go = his && this.gone < 0 && this.t > this.throwAt0 - 0.35 ? 0 : 7;
      const dx = x - e.x, dy = y - e.y, d = Math.hypot(dx, dy), v = d < 1.2 ? 0 : go, k = Math.min(1, 14 * dt / Math.max(0.01, Math.hypot((dx / (d || 1)) * v - e.vx, (dy / (d || 1)) * v - e.vy)));
      [e.vx, e.vy] = [e.vx + ((dx / (d || 1)) * v - e.vx) * k, e.vy + ((dy / (d || 1)) * v - e.vy) * k];
      [e.x, e.y] = [e.x + e.vx * dt, e.y + e.vy * dt];
      const fast = Math.hypot(e.vx, e.vy);
      e.pose = fast > 0.8 ? "run" : "set";
      e.dir = faces(e.dir, fast > 0.8 ? Math.atan2(e.vx, e.vy) : Math.atan2(m.x - e.x, m.y - e.y), dt);
    }
    // Where the next ball will find him: past this one's ring, or on this side of it if he turns there.
    const at = b && this.flying ? b.aim : { x: m.x, y: m.y + W * m.top * 0.97 * (Math.max(0, this.throwAt0 - this.t) + THROWS[this.kind].air * this.leadsHim.lead) };
    const left = W > 0 ? w.far - at.y : at.y - w.near, on = left < ROOM[this.soon ?? this.kind] && w.far - w.near - left > left ? -W : W;
    const spot = Math.max(w.near + 2, Math.min(w.far - 2, at.y + on * 12)), aside = at.x > this.mid ? -2.5 : 2.5, x = Math.max(w.left + 2, Math.min(w.right - 2, at.x + aside));
    const idle = this.corners.filter((c) => !w.men.includes(c)), next = this.mode === "covered" || this.soon ? [...idle].sort((p, q) => Math.abs(p.y - spot) - Math.abs(q.y - spot))[0] : null;
    // (The third one runs on ahead for the ball after that one: he stops to catch, they don't, so they get past him.)
    const later = Math.max(w.near + 14, Math.min(w.far - 14, spot + on * 34)), wide = at.x + aside * 2.4;
    for (const c of idle) {
      // (He runs with the ball: that is between him and his corner, the others get out of his way.)
      if (this.carry) {
        const dx = c.x - m.x, near = Math.abs(dx) < 7 && (c.y - m.y) * W > -3;
        c.stick = this.steady(c, near && !this.carry.over ? [(Math.abs(dx) > 0.5 ? Math.sign(dx) : aside < 0 ? -1 : 1) * 0.9, 0] : [0, 0], "idle");
        legs(w, c, dt);
        continue;
      }
      const b0 = this.beaten;
      if (b0?.who === c && this.t < b0.until + 0.35) {
        c.stick = this.t < b0.until ? [this.aside(c) * 0.75, b0.back * 0.35] : [0, 0];
        legs(w, c, dt);
        continue;
      }
      // The nearest goes there, out of his way as he passes. Not called yet: they stay where they are.
      c.stick = this.steady(c, c === next ? toward(c, x, spot) : next && Math.abs(c.y - later) > 3 ? toward(c, wide, later) : [0, 0], "idle");
      legs(w, c, dt);
    }
  }
  /** How they run (feel.ts): the thumb's man and the corner by the same legs. It may be changed at any time. */
  get feel(): Feel {
    return this.free.feel ?? "A";
  }
  set feel(f: Feel) {
    setFeel(this.free, [this.wr, ...this.corners], f);
    // (A person's corner reaches as far for it as before: from half as far, or a third, nothing would be left of his window.)
    if (this.mode === "corner") Object.assign(this.me, { hands: YOU.reach[f].hands, slaps: { ...YOU.slaps, deep: YOU.reach[f].deep } });
  }
  /** The thumb: any way, any time. (dx right, dy up the field, length 0 to 1.) */
  run(dx: number, dy: number) {
    this.thumbs = null;
    this.me.asks = 0;
    this.me.stick = [dx, dy];
  }
  /** A new world under a thumb that is still down. */
  takes(was: AirPractice) {
    this.thumbs = was.thumbs;
  }
  /** The thumb as it is on the PICTURE: right and up. It turns with the picture as that turns round. */
  thumb(right: number, up: number) {
    this.thumbs = [right, up];
  }
  press(kind: LeapKind, /** Steps ago (online). */ ago = 0): boolean {
    if (this.beating) return (this.skipped = true), false;
    if (this.phase !== "live") return false;
    // (With the ball JUMP is the hurdle: not one after the other.)
    if (kind === "jump" && this.carries(this.me)) return !this.me.leap && this.hurdles(this.me);
    return press(this.free, this.me, kind, ago);
  }
  /** This lunge goes for his legs (the ring says so as well). */
  get lowLunge() {
    return this.low;
  }
  protected carries(m: Man) {
    return this.feel !== "A" && !!this.carry && !this.carry.over && this.hasIt === m;
  }
  /** Over whoever comes at his legs. */
  protected hurdles(m: Man): boolean {
    const H = MOVES.hurdle, w = this.free, d = this.afterHim, speed = Math.hypot(m.vx, m.vy);
    if (this.t < this.hurdleAt + H.rests || m.down > 0 || !leap(w, m, "jump")) return false;
    Object.assign(m.leap!, { len: H.len, top: m.tall * H.high });
    // (Whom he brushes on the way doesn't bring him down: he lands on his feet and runs on.)
    m.clean = m.leap!.at;
    this.hurdleAt = this.t;
    this.move = { kind: "hurdle", at: this.t, way: d && (d.x - m.x) * this.goesFor < 0 ? -1 : 1, turn: 0, speed, foe: null, won: null };
    return true;
  }
  /** He is over it: his feet are high enough. (Not the jump he caught it in.) */
  private get hurdling(): { clear: boolean } | null {
    const l = this.hasIt.leap, s = l ? this.free.t - l.at : 0;
    return l && this.move?.kind === "hurdle" && this.t - this.move.at < MOVES.hurdle.len + 0.1 ? { clear: s >= MOVES.hurdle.clear[0] && s <= MOVES.hurdle.clear[1] } : null;
  }
  override snap() {
    if (this.phase === "pre") (this.phase = "live"), this.events.push("snap");
  }
  override step(dt = 1 / 60) {
    if (this.phase === "pre") return;
    const w = this.free, n0 = w.events.length;
    this.t += dt;
    this.tick++;
    if (this.settled < 0 && this.shows && this.allUp) (this.settled = this.t), (this.pair9 = this.pairNow);
    // The picture turns round only while he is on his feet, and nothing is thrown before it stands.
    if (this.t - dt <= this.turnAt && this.t > this.turnAt && (this.me.leap || this.me.down > 0)) (this.turnAt = this.t), (this.throwAt0 += dt);
    const k = Math.max(0, Math.min(1, (this.t - this.turnAt) / TURN));
    this.heading = this.from + (this.to - this.from) * swung(k);
    if (this.thumbs) {
      // The thumb keeps the meaning it had when it went down, until it is let go or the picture stands again.
      // (Near the end of the turn he may go already: the picture is nearly there, and he is off as it stands.)
      if (k >= GOES || this.meant === null) this.meant = k >= 0.5 ? this.to : this.from;
      if (Math.hypot(...this.thumbs) < 0.1) this.meant = null;
      const h = (this.meant ?? this.heading) + (this.mode === "corner" ? Math.PI : 0), [x, y] = this.thumbs;
      let up = y * Math.cos(h) - x * Math.sin(h);
      // (At the end of the field he comes to a stop, he doesn't run into it.)
      if (!this.flying && !(this.carry && !this.carry.over)) {
        const left = up > 0 ? w.far - 1 - this.me.y : this.me.y - w.near - 1, q = this.feel === "A" ? null : LEGS[this.feel], top = this.me.top * (q?.top ?? 1), most = Math.sqrt(2 * (q ? (0.8 * top) / q.stop : 16) * Math.max(0, left)) / top;
        up = Math.max(-most, Math.min(most, up));
      }
      this.me.asks = Math.hypot(x, y);
      this.me.stick = [x * Math.cos(h) + y * Math.sin(h), up];
    }
    // The thrower. (With a corner he waits until that one is there, for a while.)
    const lead = this.cb ? (this.cb.y - this.wr.y) * this.way : 1;
    // (Run past already, and another one is waiting farther on: that one takes over.)
    if (this.cb && this.waiting && lead < 0.5 && this.mode === "covered") {
      const c = this.best(), far = (c.y - this.wr.y) * this.way;
      if (c !== this.cb && far > 3 && far < 16) (this.cb = c), (w.men = [this.wr, c]), (this.past = []);
    }
    if (this.gone < 0 && this.t >= this.throwAt0 && ((lead > 0.3 && lead < COVER.throws) || this.t > this.throwAt0 + 1.4)) this.toss();
    // The last ball: just before the next throw he flicks it away (`flick:<who>`), and it is in the thrower's hands, behind the picture. It never lies or floats about.
    if (this.gone < 0 && w.ball && (this.flicked || this.t > this.throwAt0 - (this.feel === "A" ? FLICK : FLICK_EARLY))) {
      if (!this.flicked) (this.flicked = true), w.held && w.events.push(`flick:${w.held}`);
      const b = w.ball, q = this.qb;
      Object.assign(b, { x: q.x, y: q.y, z: TALL * 0.6, vx: 0, vy: 0, vz: 0, loose: false });
      [w.held, w.dead] = [null, true];
    }
    // (Where he was a moment ago: that is what a corner goes by.)
    const r = this.hasIt;
    if (this.mode === "covered" || this.carry) {
      this.past.push({ t: this.t, x: r.x, y: r.y, vx: r.vx, vy: r.vy });
      if (this.past.length > 90) this.past.shift();
    }
    this.others(dt);
    if (this.mode === "corner") this.runs(this.wr);
    if (this.cb && this.mode === "covered") this.covers(this.cb);
    // (Brought down, or over the line: they stand where they are.)
    if (this.carry?.over === "tackled" || this.carry?.over === "touchdown") for (const x of [this.hasIt, this.carry.over === "tackled" ? this.afterHim : null]) if (x) [x.stick, x.vx, x.vy] = [[0, 0], 0, 0];
    const stands = this.carry?.over === "tackled" && this.afterHim ? [this.hasIt, this.afterHim].map((x) => [x, x.x, x.y] as const) : [];
    // (For the beat the two of them stand where they are: they are showing it.)
    if (this.beating && this.pair9) for (const m of w.men) if (m.id === this.pair9.won || m.id === this.pair9.lost) [m.stick, m.vx, m.vy] = [[0, 0], 0, 0];
    stepAir(w, dt);
    // (And nothing nudges the two of them apart.)
    for (const [x, x0, y0] of stands) [x.x, x.y, x.vx, x.vy] = [x0, y0, 0, 0];
    this.times();
    this.runsOn();
    for (const e of w.events.slice(n0)) {
      if (/:(bobble|off)$/.test(e)) this.bobbled = true;
      this.events.push(`air:${e}`);
    }
    for (const m of new Set([...w.men, ...this.corners])) {
      const e = this.byId.get(m.id)!;
      Object.assign(e, { x: m.x, y: m.y, vx: m.vx, vy: m.vy, dir: m.dir, pose: m.down > 0 ? "down" : Math.hypot(m.vx, m.vy) > 0.8 ? "run" : "set" });
    }
    const b = w.ball;
    if (b) Object.assign(this.ball, { x: b.x, y: b.y, z: b.z, held: w.held });
    if (!this.end && this.gone >= 0 && (w.held || w.dead)) {
      const by = w.held ? w.men.find((m) => m.id === w.held)! : null;
      const swat = w.events.slice(this.n0).some((e) => e.endsWith(":swat"));
      this.end = { kind: by ? (by.side === "d" ? "picked" : this.bobbled ? "saved" : "caught") : swat ? "knocked" : this.bobbled ? "dropped" : "missed", bobbled: this.bobbled, ...this.howTimed() };
      if (this.feel !== "A" && this.me.side === "o" && this.wr === this.me && this.hidden && (this.end.kind === "picked" || this.end.kind === "knocked")) this.end.front = true;
      this.endAt = this.t;
      [this.settled, this.skipped, this.pair9] = [-1, false, null];
      if (by && this.runsWith(by)) this.carry = { x: by.x, y: by.y, at: this.t, yards: 0, over: null, overAt: 0 };
    }
  }
  /** When this ball was meant to be there (the clock of free football). */
  private meantAt = 0;
  /** And whether it was one to go up for. */
  private wantsUp = false;
  /** The corner stood between him and the ball, as it got there. */
  private hidden = false;
  /** When he jumped for this ball, and when it was nearest to him. */
  private times() {
    const m = this.me, b = this.free.ball;
    if (this.end || !this.flying || !b || b.loose) return;
    if (m.leap && this.jumped?.at !== m.leap.at) this.jumped = { at: m.leap.at, kind: m.leap.kind };
    if (m.asked) this.jumped = { at: m.asked.at, kind: m.leap?.kind ?? m.asked.kind };
    this.meantAt = b.aim.t;
    this.hidden = !!inFrontOf(this.free, m);
    this.wantsUp = b.aim.z > m.tall * BODY.chest.over;
    const far = Math.hypot(b.x - m.x, b.y - m.y);
    if (far < this.passes.far) this.passes = { far, t: this.free.t };
  }
  protected howTimed(): Pick<AirEnd, "timed" | "perfect" | "off" | "over"> {
    const m = this.me, w = this.free, his = w.held === m.id, foe = w.men.find((x) => x.side !== m.side), over = his && !!foe && (this.feel === "A" ? Math.hypot(foe.x - m.x, foe.y - m.y) < 1.8 && (foe.up > 0.2 || !!foe.contact?.foe?.hands) : w.over === foe.id);
    // (In B and C the rules have said it with the touch.)
    const perfect = his && w.events.slice(this.n0).some((e) => e.startsWith(`hands:${m.id}:`) && e.endsWith(":2"));
    // (B and C: he was there, it was over his head, and he hadn't gone up when somebody else had it: that was too late, whatever he pressed after it.)
    if (this.jumped === null) return this.feel !== "A" && !his && m.side === "o" && this.wr === m && this.wantsUp && this.passes.far < 2.2 ? { timed: "late", perfect: false, off: -0.25, over } : { timed: null, perfect: false, off: 0, over };
    // (B and C: against the moment it was due. A corner who got to it before that doesn't make a good jump a late one.)
    const off = (his ? w.t : this.feel !== "A" && this.jumped.kind === "jump" && this.meantAt ? this.meantAt : this.passes.t) - this.jumped.at - LEAP[this.jumped.kind].peak;
    return { timed: perfect ? "perfect" : Math.abs(off) <= TIMED.good ? "good" : off > 0 ? "early" : "late", perfect, off, over };
  }
  /** Who has it and runs, who is after him, and which way his end zone is. (Cover-one.ts has it the other way round after an interception.) */
  protected get hasIt(): Man {
    return this.wr;
  }
  protected get afterHim(): Man | null {
    return this.mode === "covered" ? this.cb : null;
  }
  get goesFor(): 1 | -1 {
    return this.way;
  }
  /** Does he run on with it. */
  protected runsWith(by: Man) {
    return by === this.wr && this.me === by && this.feel !== "A";
  }
  /** The goal line he runs for. (On a field without one there: its end.) */
  get goal() {
    const los = this.o.los, w = this.free, f = parkField(), [near, far] = f ? [f.from - los, f.from + f.len - los] : [-los, 100 - los];
    return this.goesFor > 0 ? Math.min(far, w.far - 1) : Math.max(near, w.near + 1);
  }
  /** After the man with the ball: to where he will be, as he saw him going a moment ago. Lost after a cut, he is still on his way to the wrong place. */
  protected hunts(c: Man): [number, number] {
    const r = this.hasIt, l = this.lost;
    if (this.t < l.until) return [l.way[0] * 0.3, l.way[1] * 0.3];
    const late = this.react * RUNS.late, old = this.past.find((p) => p.t >= this.t - late) ?? this.past[this.past.length - 1]!;
    // (The first moment he can be where the man is by then: the angle.)
    const v = c.top * (LEGS[this.feel === "A" ? "B" : this.feel].top) * RUNS.rush, x0 = old.x + old.vx * late, y0 = old.y + old.vy * late;
    const short = (t: number) => Math.hypot(x0 + old.vx * t - c.x, y0 + old.vy * t - c.y) - v * t - 0.5;
    let t = 0;
    while (t < 2.5 && short(t) > 0) t += 0.05;
    // (Exactly, not to the next twentieth of a second: that was half a yard to and fro between two steps.)
    if (t > 0 && t < 2.5) {
      const [p, q] = [short(t - 0.05), short(t)];
      t -= (0.05 * -q) / (p - q);
    }
    return this.steady(c, toward(c, x0 + old.vx * t, y0 + old.vy * t), "hunts");
  }
  /**
   * A man of the computer's changes his mind over a few steps, not from one to the next: B and C have legs that stop and go within a step or three, so a place that lies here now and
   * half a yard on a sixtieth later (or a border he stands on) made him run in jerks.
   */
  protected steady(m: Man, to: [number, number], how: keyof typeof STEADY): [number, number] {
    const k = STEADY[how], was = m.stick;
    return this.feel === "A" ? to : [was[0] + (to[0] - was[0]) * k, was[1] + (to[1] - was[1]) * k];
  }
  /** He is after him by now. */
  protected get chases() {
    return this.both !== null;
  }
  protected runsOn() {
    const c = this.carry, m = this.hasIt, w = this.free, d = this.afterHim;
    if (!c || c.over) return;
    c.yards = (m.y - c.y) * this.goesFor;
    // (After a touchdown nobody lunges any more: he runs out no faster than he runs.)
    const ends = (how: NonNullable<AirRun["over"]>) => (how === "touchdown" && d && delete d.rush, (c.over = how), (c.overAt = this.t), void w.events.push(`ran:${m.id}:${how}`));
    // (Over the line counts in the air as well.)
    if ((m.y - this.goal) * this.goesFor >= 0) return w.events.push(`td:${m.id}`), ends("touchdown");
    if (m.down > 0) return ends("down");
    if (m.x <= w.left + 0.41 || m.x >= w.right - 0.41) return ends("out");
    const since = this.t - c.at, far = d ? Math.hypot(d.x - m.x, d.y - m.y) : 99, over = this.hurdling, up = !!d && d.down <= 0 && !d.leap && (!m.leap || !!over) && this.chases;
    // (Nobody gets faster in the air.)
    if (over && this.move) ((v0) => v0 > this.move!.speed && ([m.vx, m.vy] = [(m.vx / v0) * this.move!.speed, (m.vy / v0) * this.move!.speed]))(Math.hypot(m.vx, m.vy));
    // (A hurdle that has come down over nobody costs him a step.)
    if (this.move?.kind === "hurdle" && this.move.won === null && !m.leap) (this.move = { ...this.move, won: false }), (m.slow = Math.max(m.slow, MOVES.hurdle.slow));
    if (this.both === null && d && !m.leap && !d.leap && d.down <= 0) this.both = this.t;
    // The cut: from the thumb on, not once his body has turned.
    const q = RUNS.cut, f = this.feel === "C" ? "C" : "B", old = this.past.find((p) => p.t >= this.t - q.within) ?? this.past[0], [tx, ty] = m.stick, v = Math.hypot(tx, ty), was = old ? Math.hypot(old.vx, old.vy) : 0, l = this.lost, first = this.both === null || this.t - this.both < RUNS.grace;
    if (d && up && !first && this.lunged < RUNS.lunge.most && this.t >= Math.max(l.until, (this.leans ?? -9) + RUNS.lunge.rests) && far <= RUNS.lunge.at) (this.leans = this.t + RUNS.lunge.lasts), this.lunged++, (this.low = this.o.rng!.next() < MOVES.low.share), (this.leansAt = null), w.events.push(`lunge:${d.id}${this.low ? ":low" : ""}`);
    const lunges = this.leans !== null && this.t < this.leans, into = lunges ? this.t - this.leans! + RUNS.lunge.lasts : 0, tells = RUNS.lunge.tells[Math.max(1, Math.min(this.lunged, RUNS.lunge.tells.length)) - 1]!, winds = lunges && into < tells, answers = winds && into >= RUNS.lunge.seen;
    // (Cut round a low one: how near it was is seen a moment later.)
    if (this.brush) {
      this.brush.near = Math.min(this.brush.near, far);
      if (this.t >= this.brush.at) {
        if (d && this.brush.near < MOVES.low.brushes.near && !m.leap) this.move = { kind: "stumble", at: this.t, way: (d.x - m.x) * this.goesFor > 0 ? 1 : -1, turn: 0, speed: Math.hypot(m.vx, m.vy), foe: d.id, won: true };
        this.brush = null;
      }
    }
    // (Low, and it has found nobody: he lies there.)
    if (d && this.low && !lunges) {
      this.low = false;
      if (d.down <= 0) this.lies(d, MOVES.low.miss);
    }
    // (Leaned into him: since when. Straight on it starts anew.)
    // (Right behind him either side is his. The side counts as it was when he began to lean: leaning he runs across him.)
    const off = d ? (d.x - m.x) * this.goesFor : 0, lean = Math.atan2(tx * this.goesFor, ty * this.goesFor), by = Math.abs(lean), to: 1 | -1 = lean > 0 ? 1 : -1;
    if (!lunges || v < 0.5 || by < MOVES.stiff.from || by > MOVES.stiff.to || (this.leansAt !== null && to !== this.leansTo)) this.leansAt = null;
    else if (this.leansAt === null && (Math.abs(off) < 0.6 || off > 0 === to > 0)) [this.leansAt, this.leansTo] = [this.t, to];
    if (d) d.rush = lunges ? RUNS.lunge.times : (this.lunged || l.n ? RUNS.rush : RUNS.first) * this.chasesBy;
    // (Off his balance no longer: from standing.)
    if (d && l.n && !l.stood && this.t >= l.until) (l.stood = true), ([d.vx, d.vy] = [0, 0]);
    // (Every hard cut is told, whether it beats anybody or not.)
    const angle = old && v > 0.01 && was > 0.01 ? Math.acos(Math.max(-1, Math.min(1, (tx * old.vx + ty * old.vy) / (v * was)))) : 0;
    const cuts = (won: boolean) => (this.move = { kind: angle > MOVES.spin ? "spin" : "juke", at: this.t, way: (old!.vx * ty - old!.vy * tx) < 0 ? 1 : -1, turn: angle, speed: was, foe: won ? d!.id : null, won });
    const turns = !!old && v > 0.5 && was > 0.5 * m.top && (tx * old.vx + ty * old.vy) / (v * was) <= Math.cos(q.turn);
    if (d && up && turns && !l.turned && this.t - this.swung > 0.35 && (winds ? answers : far < q.near) && (first || winds || (far >= RUNS.grab && Math.hypot(d.vx, d.vy) > 0.5 * d.top)) && (first || winds || (!lunges && this.t > l.until + q.rests - q.loses))) {
      // (Hardly going yet: he starts the way the man was going.)
      const [gx, gy] = Math.hypot(d.vx, d.vy) > 1 ? [d.vx, d.vy] : [old!.vx, old!.vy], n = Math.hypot(gx, gy) || 1;
      this.lost = { until: this.t + this.recovers * (first ? q.less[f] : winds ? (1 - Math.max(0, into / tells - 0.82) * q.falls) * (q.early * (tells - into) + Math.max(0.02, q.beats[f] + q.yard[f] * ((this.goal - m.y) * this.goesFor - 17))) : q.loses), n: l.n + 1, way: [gx / n, gy / n], turned: true, stood: false };
      if (lunges) this.leans = this.t;
      this.brush = this.low ? { at: this.t + MOVES.low.brushes.after, near: far } : null;
      this.low = false;
      cuts(true);
      w.events.push(`cut:${m.id}:${d.id}`);
      return;
    }
    // (There and back again is one cut: made before he could see the lunge, it is wasted.)
    if (turns && !l.turned && !m.leap && was > MOVES.told && this.t - (this.move?.at ?? -9) > 0.3) cuts(false);
    if (up && turns && !l.turned) this.swung = this.t;
    if (up) l.turned = turns;
    if (d && up && !first && !winds && far < RUNS.grab + (this.low ? MOVES.low.reach : 0) && this.t >= l.until) {
      // Over him; or into him.
      if (over && this.low && over.clear) {
        this.move = { ...this.move!, foe: d.id, won: true };
        this.low = false;
        this.leans = this.t;
        this.lies(d, MOVES.hurdle.down);
        return;
      }
      if (over) this.move = { ...this.move!, foe: d.id, won: false };
      // Held off, once: the thumb was leaned into him in time.
      if (!over && !this.low && !this.stiffed && this.leansAt !== null && this.t - this.leansAt >= MOVES.stiff.holds) {
        this.stiffed = true;
        const v0 = Math.hypot(d.vx, d.vy) || 1;
        this.move = { kind: "stiff", at: this.t, way: this.leansTo, turn: 0, speed: Math.hypot(m.vx, m.vy), foe: d.id, won: true };
        this.lost = { until: this.t + MOVES.stiff.loses, n: l.n + 1, way: [d.vx / v0, d.vy / v0], turned: false, stood: false };
        this.leans = this.t;
        return;
      }
      if ((this.goal - m.y) * this.goesFor <= RUNS.falls) return w.events.push(`td:${m.id}`), ends("touchdown");
      return w.events.push(`tackle:${m.id}:${d.id}`), ends("tackled");
    }
    // (On a long field nobody has to watch him all the way.)
    if (since > (d ? RUNS.most : 1.6) && (this.goal - m.y) * this.goesFor > 8) ends("free");
  }
  /** After the catch: how long a cut costs this corner, and how fast he comes (1: as everybody). */
  protected get recovers() {
    return 1;
  }
  protected get chasesBy() {
    return 1;
  }
  /** On the ground for so long, and up again. */
  private lies(d: Man, secs: number) {
    const t = this.free.t;
    [d.down, d.ground] = [secs, { at: t, from: t + Math.max(0.05, secs - LEAP.rises), up: t + secs, why: "knock" }];
  }
  /** How far this throw leads him. */
  private get leadsHim(): { lead: number; out: number } {
    return (this.feel !== "A" && this.mode !== "corner" && LED[this.kind]) || THROWS[this.kind];
  }
  protected toss() {
    const w = this.free, m = this.wr, k = THROWS[this.kind], led = this.leadsHim, v = Math.hypot(m.vx, m.vy);
    // He leads him where he is running; a man who has stopped gets it a little up the field of him.
    const [vx, vy] = v > 2.5 ? [m.vx, m.vy] : [m.vx, m.top * 0.45 * this.way], out = m.x < (this.room.left + this.room.right) / 2 ? -1 : 1;
    // (To the outside while there is ground there, else to the inside.)
    const room = out > 0 ? this.room.right - 2.2 - m.x : m.x - this.room.left - 2.2, deep = m.top * k.air * Math.sin(k.turn ?? 0);
    // (The computer's receiver runs a little slower than he could and turns to the ball a little late: thrown for a person it was a gift to the corner.)
    const short = this.mode === "corner" && k.past ? m.top * (k.air * (1 - this.effort) + (0.3 + this.effortless) * LATE * (k.turn ?? 0)) + SURE : 0;
    const way = Math.atan2(vx, vy) + (room > deep + 1 ? out : -out) * (k.turn ?? 0) * this.way, far = m.top * k.air * 0.97 - ((m.top - Math.min(m.top, v)) ** 2 / m.accel) * 0.5 + (k.past ?? 0) - short;
    const to = {
      x: Math.max(this.room.left + 2.2, Math.min(this.room.right - 2.2, k.past ? m.x + Math.sin(way) * far : m.x + vx * k.air * led.lead + out * led.out)),
      y: Math.max(w.near + 1.5, Math.min(this.room.far - 1.5, k.past ? m.y + Math.cos(way) * far : m.y + vy * k.air * led.lead)),
      // (With a corner on him one over the shoulder is put up where only a jump gets it.)
      z: m.tall * (k.jump ? topOf(m) + COVER.reach : this.cb && this.kind === "shoulder" ? 1.05 : k.high),
    };
    this.gone = this.t;
    throwBall(w, { x: this.qb.x + 0.3, y: this.qb.y + 0.4 * this.way, z: TALL * 0.95 }, to, k.air);
    w.ball!.needs = k.past || this.kind === "low" ? "dive" : to.z > m.tall * 0.95 ? "jump" : "feet";
    this.qb.pose = "throw";
    this.events.push("throw:touch");
  }
  /** How hard the computer's receiver runs, and how late he looks for the ball: a beginner's one takes it a little easier. */
  protected get effort() {
    return 0.84 + 0.16 * this.level;
  }
  protected get effortless() {
    return 0.25 * (1 - this.level);
  }
  /** Gets under it and goes up for it. */
  protected plays(m: Man, off: number) {
    const w = this.free, b = w.ball!, high = m.tall * 1.3, s = Math.max(0.02, fallsTo(b, Math.min(high, Math.max(0.6, b.aim.z))) ?? 0.02);
    const [tx, ty] = b.loose ? [b.x + b.vx * s, b.y + b.vy * s] : [b.aim.x, b.aim.y], left = b.loose ? s : b.aim.t - w.t;
    // A stride short of it: he comes into it.
    const dx = tx - m.x, dy = ty - m.y - off * this.way, d = Math.hypot(dx, dy), need = d / Math.max(0.12, left);
    m.stick = d < 0.15 ? [0, 0] : [(dx / d) * Math.min(1, need / m.top + 0.04), (dy / d) * Math.min(1, need / m.top + 0.04)];
    if (m.leap || m.down > 0) return;
    const low = b.aim.z < m.tall * 0.32;
    // One he can't run to: he lays out for it.
    const away = Math.hypot(b.aim.x - m.x, b.aim.y - m.y) - Math.hypot(m.vx, m.vy) * left;
    if (!b.loose && b.aim.z < m.tall * 0.86 && left < 0.5 + this.err * 0.5 && away > 0.9) return void (away < 4 && leap(w, m, "dive"));
    if (low ? left < 0.24 + this.err * 0.4 && d < 3.4 && d > 0.5 : left < LEAP.jump.peak + 0.01 + this.err && d < 2.4 && (b.loose || b.aim.z > m.tall * 0.86)) leap(w, m, low ? "dive" : "jump");
  }
  protected runs(m: Man) {
    const w = this.free;
    const W = this.way, c = this.me;
    if (this.end) {
      // With it he runs on a little; without it he slows down, out of the other one's way.
      m.yields = true;
      const left = W > 0 ? w.far - m.y : m.y - w.near;
      return void (m.stick = left < 4 ? [0, 0] : [this.aside(c) * -0.25, W * (w.held === m.id ? 0.7 : 0.35)]);
    }
    if (this.routeAt === null) {
      // The next one: he jogs, to the middle a little if he is at a side, until he has been picked up: the person in front of him and near enough. Not for ever, though.
      const lead = (c.y - m.y) * W, near = Math.abs(c.x - m.x) < 5, turned = this.t > this.goAt;
      if (turned && ((lead > PICKS.from && lead < PICKS.to && near && c.down <= 0) || this.t > this.goAt + PICKS.waits)) {
        this.routeAt = this.t;
        this.throwAt0 = this.t + 1.05 + this.o.rng.next() * 0.2;
      } else return void (m.stick = turned ? [Math.max(-0.3, Math.min(0.3, (this.mid - m.x) * 0.03)), W * 0.3] : [0, 0]);
    }
    if (w.ball && this.gone >= 0 && this.t - this.gone > 0.3 + this.effortless) {
      this.plays(m, 0);
      return void (m.leap || (m.stick = [m.stick[0] * this.effort, m.stick[1] * this.effort]));
    }
    const since = this.t - this.routeAt, leg = [...this.route].reverse().find((r) => since >= r.at)!;
    m.stick = [Math.sin(leg.way) * this.effort, Math.cos(leg.way) * this.effort * W];
  }
  /** How far he stays on top of his man while they run, yards. */
  private get over() {
    return COVER.over[0] + (COVER.over[1] - COVER.over[0]) * this.level;
  }
  /** How much of it he sees coming. */
  private get read() {
    return COVER.read[0] + (COVER.read[1] - COVER.read[0]) * this.level;
  }
  /** The next throw hasn't come yet, and it isn't the first one. */
  private get waiting() {
    return this.gone < 0 && this.n0 > 0;
  }
  /** This near the man he turns and runs with him: the better, the earlier. */
  private get turns() {
    return COVER.turns[0] + (COVER.turns[1] - COVER.turns[0]) * this.level;
  }
  /** With the ball coming he goes for it himself: to where it can first be reached, on the ball's side of the man and not behind him, and up so that he is at his top there. */
  private fights(m: Man) {
    const w = this.free, b = w.ball!, r = this.wr;
    // (Knocked away: he watches it, and runs out what he has.)
    if (b.loose && m.spent > 0.5) return void (m.stick = [0, 0]);
    if (b.loose || b.aim.z < m.tall * 0.86) return this.plays(m, -0.25);
    // (As high above where it is meant to be caught as he is good, and no higher than he gets.)
    const s = fallsTo(b, Math.min(m.tall * COVER.most, b.aim.z + m.tall * (COVER.high[0] + (COVER.high[1] - COVER.high[0]) * this.level)));
    const left = s ?? b.aim.t - w.t, p = ballIn(b, left), aside = (m.x < r.x ? -1 : 1) * COVER.aside;
    if (s === null || left < 0.02) return this.plays(m, -0.25);
    const dx = p.x + aside - m.x, dy = p.y - m.y, d = Math.hypot(dx, dy), need = Math.min(1, d / Math.max(0.12, left) / m.top + 0.04);
    m.stick = d < 0.15 ? [0, 0] : [(dx / d) * need, (dy / d) * need];
    if (!m.leap && m.down <= 0 && left < LEAP.jump.peak + 0.01 + this.err && d < 3.4) leap(w, m, "jump");
  }
  /**
   * After a touchdown, B and C: the man dances and the camera comes round him by the inside of the field. The corner has nothing to do there any more: he lets it run out and stops, and
   * if he is near, or on that side, he goes off, back up the field and toward his own side of him. Never nearer to him than he is.
   */
  private leaves(m: Man): [number, number] {
    const r = this.wr, W = this.way, [dx, dy] = [m.x - r.x, m.y - r.y], far = Math.hypot(dx, dy) || 1, inside = r.x < this.mid ? 1 : -1;
    m.yields = true;
    if (far > 8.5) return [0, 0];
    // (Outside of him there is room to stand, unless he dances at the line: then only back.)
    const room = inside > 0 ? r.x - this.room.left : this.room.right - r.x, out = dx * inside < -1 && room > 4;
    if (out && far > 5 && dy * W > -far * 0.8) return [0, 0];
    const x = dx / far + (out ? -inside * 0.8 : inside * 0.5), y = (dy / far) - W * 0.7, n = Math.hypot(x, y) || 1;
    return [(x / n) * 0.9, (y / n) * 0.9];
  }
  protected covers(m: Man) {
    const w = this.free, r = this.wr;
    if (this.end) {
      const c = w.men.find((x) => x.id === w.held);
      // Beaten, or the ball is gone: he stumbles back and out of the way first, then he turns after him, a few steps behind.
      // (He runs with it: the one he caught it over gets his feet under him, then he is after him, to where he saw him going.)
      if (this.carry && !this.carry.over && c !== m) {
        m.yields = !this.chases;
        return void (m.stick = !this.chases ? [this.aside(m) * 0.4, -this.way * 0.2] : this.hunts(m));
      }
      if (this.carry?.over === "touchdown" && c !== m) return void (m.stick = this.leaves(m));
      if (c !== m) {
        m.yields = true;
        const aside = this.aside(m);
        if (this.t - this.endAt < BEATEN) return void (m.stick = [aside * 0.75, -this.way * 0.35]);
        return void (m.stick = Math.hypot(r.x - m.x, r.y - m.y) > 4 ? toward(m, r.x + aside * 2, r.y - this.way * 3, 0.7) : [0, 0]);
      }
      return void (m.stick = c && c !== m ? toward(m, c.x + c.vx * 0.25, c.y + c.vy * 0.25) : c === m ? [0, -this.way] : [0, 0]);
    }
    if (w.ball && this.gone >= 0 && this.t - this.gone > this.react) return this.fights(m);
    // (All of it along the way they run: `W` turns it round for the way back.)
    const W = this.way;
    // He sees what the man did a moment ago, not what he is doing.
    const was = this.past.find((p) => p.t >= this.t - this.react) ?? this.past[0]!, wasV = was.vy * W;
    // On top of him he gives ground early and then runs with him, a step inside; passed, he chases.
    // (And he reads how fast that was going, so he knows about where the man is by now; a change of mind he only sees late.)
    const y0 = was.y + was.vy * this.react * this.read, x0 = was.x + was.vx * this.react * this.read;
    const gap = (m.y - y0) * W, up = wasV > 3, inside = r.x < this.mid ? 0.8 : -0.8;
    // (Until then he backs off with his eyes on him. In front of a man who stands he stands too, and comes up slowly from far away: never toward one who may start any moment.)
    if (gap > this.turns) return void (m.stick = [Math.max(-0.75, Math.min(0.75, (x0 + inside - m.x) * 0.4)), (wasV < 2 && this.waiting ? (gap > COVER.stands ? -0.35 : 0) : gap > 9 ? -0.5 : 0.35) * W]);
    if (up && gap > 0.4) {
      // Running with him: his speed, a little less while there is ground to give, and never flat-footed.
      const x = Math.max(-0.7, Math.min(0.7, (x0 + inside + was.vx * 0.35 - m.x) * 0.5)), y = Math.max(0.3, Math.min(1, (wasV + (this.over - gap) * 2.2) / m.top));
      return void (m.stick = [x, y * W]);
    }
    const easy = gap < 4.2 ? 1 : 0.3;
    m.stick = toward(m, x0 + inside + was.vx * 0.35, y0 + (wasV * (up ? 0.55 : 0.3) + (gap > 0 ? 1.4 : 0.2)) * W, easy);
  }
}
/** Turns to look that way, as fast as a man turns. */
export const faces = (dir: number, to: number, dt: number) => {
  const a = Math.atan2(Math.sin(to - dir), Math.cos(to - dir)), most = 11 * dt;
  return dir + Math.max(-most, Math.min(most, a));
};
/** The computer's corner, from the worst to the best: how far above the place it is thrown to he goes to get it (shares of his height; `most`: how high he gets at all), yards to his own side of the ball, how near his man is when he turns to run,
 *  how much of the man's running he reads ahead, yards he stays on top of him. */
export const COVER = { /** How much worse his jump may be timed than the man's (seconds). */ edge: [-0.02, 0] as [number, number], /** How good he is when both have a hand at it. */ fights: [-0.3, 0.3] as [number, number], /** How far past his fingertips he still gets at it (0 to 1, as everybody's hands). */ hands: [0.35, 2.2] as [number, number], /** `jump`: thrown so that it passes this far above the feet of the man it is for as he is at his top, falling: his full reach. */ reach: 1.13, /** So far off he stands and waits; the passer waits until he is no farther ahead than this. */ stands: 7, throws: 4.2, high: [0, 0.15] as [number, number], most: 1.72, aside: 0.4, turns: [3.8, 4.5] as [number, number], read: [0.8, 1] as [number, number], over: [1, 2] as [number, number] };
/** How much of a new mind he takes on in one step: after the man with the ball; making room, where nothing hurries. */
const STEADY = { hunts: 0.35, idle: 0.2 } as const;
export const toward = (m: Man, x: number, y: number, k = 1): [number, number] => {
  const dx = x - m.x, dy = y - m.y, d = Math.hypot(dx, dy);
  return d < 0.2 ? [0, 0] : [(dx / d) * k * Math.min(1, d / 1.2), (dy / d) * k * Math.min(1, d / 1.2)];
};

/** ONE ON ONE at the Lot: where its balls start (the game's yard and how far the field goes on from there), and how much sooner each comes so that he has it 20 to 30 yards from the end zone. */
export const ONE = { los: 52, far: 56, sooner: { A: 0.6, B: 0.6, C: 0.95 } } as const;
/** One ball of it, lined up. The only place that makes one, so that no screen can forget what belongs to it. (The Lot's field has to be on: `setParkField("lot")`.) */
export function oneOnOne(o: { off: PlayOptions["off"]; def: PlayOptions["def"]; play: Play; rng: Rng }, kind: Throw, side: -1 | 1, level: number, feel: Feel): AirPractice {
  const s = new AirPractice({ ...o, los: ONE.los }, "covered", kind, side, level, { left: 0, right: FIELD_W, far: ONE.far });
  s.feel = feel;
  // (A short one is far enough out as it is.)
  if (kind !== "short") s.sooner(ONE.sooner[feel] + (kind === "deep" || kind === "shoulder" ? 0.35 : 0));
  return s;
}
