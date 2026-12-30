/**
 * Park football · the game's front door, with no screen behind it.
 *
 * One object that is the whole game: thumbs go in as `stick` and `press`, the choices between plays as `call`, `snap` and
 * `tryFor`, and `step()` moves it one sixtieth of a second whether or not anything is drawn. `picture()` is everything a
 * phone needs to draw it without a game of its own, `save()` is the game at the top of a down, `over()` says who won.
 *
 * Nothing waits on a person for ever: every choice has a clock counted in steps, and when it runs out, or the seat's phone
 * is gone (`seat(k, false)`), the computer chooses and plays for him, and hands him back at any step.
 *
 * Two seats. Seat 0 is the person the game is about: one man of the five in blue, all game. Seat 1 is a second person on the OTHER
 * team, one of its five in place of a man of the computer's: with its ball he calls the play and who throws, snaps when he throws and
 * picks one or two; without it he is the free man. Seat 1 starts off, and off it is the computer's team exactly as it always was.
 */
import { makeRng, mixSeed, type Rng } from "@/lib/games/rng";
import { Person } from "@/lib/rebuild/play/people";
import { applyInput, type Input, type Pose } from "@/lib/rebuild/play/sim";
import type { Player } from "@/lib/rebuild/types";
import type { ParkPlay } from "../plays";
import { airOf, FOOT_RULES, type FootRules } from "../rules";
import { LotGame, type LotJob, type LotKept, type LotLine } from "./game";
import { lotThumb } from "./thumb";

/** Steps (sixtieths of a second) each part of the game may take. */
export const LOT_CLOCK = {
  /** To pick a play and who throws, and to pick one or two after a touchdown. */
  choose: 600,
  /** Before the computer's team lines up with the ball. */
  theirs: 42,
  /** Lined up, before a snap that isn't his. */
  beat: 60,
  /** Lined up, before his own snap is taken for him. */
  snap: 480,
  /** The result stays up. */
  after: 102, mine: 60,
  /** The most one down may last. */
  down: 2400,
} as const;

export type LotStage = "call" | "line" | "play" | "after" | "try" | "over";

/** What he may press during a play, by the job he has. Anything else is dropped. */
const MAY: Record<LotJob, ReadonlySet<string>> = {
  qb: new Set(["moveQb", "throwTo", "throwAt", "throwAway", "look", "dodge", "steerDir", "steerRun", "juke", "spin", "truck", "hurdle", "plunge", "igniteO"]),
  skill: new Set(["moveMe", "cut", "callBall", "grab", "block", "chop", "steerDir", "steerRun", "juke", "spin", "truck", "hurdle", "plunge", "igniteO"]),
  def: new Set(["moveDef", "lunge", "wrap", "strip", "swat", "playBall", "jumpRoute", "shed", "rushMove", "plunge", "igniteD"]),
};
/**
 * The two buttons of the ball in the air (CATCH.md): going up for it and laying out for it. Not "jump" and "dive": the big game's link
 * still reads those two words as plunge and jumpRoute (rebuild/play/net.ts OLD_WORD). From which step of slice E (rules.ts `air`) each
 * job has them; below that, and for as long as the engine has no such press, they are dropped like any press that isn't his.
 */
export const AIR_PRESSES = ["leapUp", "leapOut"] as const;
const AIR_FROM: Record<LotJob, number> = { skill: 1, def: 4, qb: Infinity };
const isAir = (what: string): boolean => (AIR_PRESSES as readonly string[]).includes(what);
/** Everything a person can press, by the engine's names. */
export const LOT_PRESSES: ReadonlySet<string> = new Set([...MAY.qb, ...MAY.skill, ...MAY.def, ...AIR_PRESSES]);
/**
 * Every press the engine knows (sim.ts, whatever it records). A screen that shows a door it does not own (two phones) must let none of them
 * reach the sim directly: those in LOT_PRESSES go through the link, the rest are dropped. (door.test.ts reads sim.ts and fails when a
 * press is added there and not here.)
 */
export const ENGINE_PRESSES: ReadonlySet<string> = new Set("answer audible block callBall chop control coverage cut dodge flick grab grabAs hit hurdle igniteD igniteO juke jumpRoute keep reroute leapOut leapUp look lunge moveDef moveMe moveQb onBall onBallAs own playBall plunge rushMove seen sendMotion shade shed snap spin steerDir steerRun strip swat switchDef takeOff throwAt throwAway throwTo travel truck wrap".split(" "));
/** What only the man with the ball presses. */
const CARRY: ReadonlySet<string> = new Set(["steerDir", "steerRun", "juke", "spin", "truck", "hurdle"]);
const POSES: readonly Pose[] = ["set", "run", "block", "rush", "drop", "throw", "catch", "down", "cover"];
const PLAYS = ["cross", "deep", "flood", "pitch"] as const satisfies readonly ParkPlay["id"][];
const r2 = (v: number) => Math.round(v * 100) / 100;

/** Who is in the game, once: the picture names men by their place in this list. */
export interface LotCast {
  id: string;
  n: string;
  j: string;
  side: 0 | 1;
}
/** One moment of the game, small enough to send. */
export interface LotPicture {
  stage: LotStage;
  /** Steps left on the clock of this stage (0 where it has none). */
  left: number;
  score: [number, number];
  poss: 0 | 1;
  down: number;
  need: number;
  yl: number;
  /** Seconds until somebody may come for the passer. */
  count: number;
  /** Which seat this stage's clock is waiting on (-1: the computer, or nobody). */
  turn: 0 | 1 | -1;
  /** Each seat's job this down (null: not in it), whether he throws when it is his team's ball, and his man's place in `cast()` (-1 none). */
  job: [LotJob | null, LotJob | null];
  mine: [boolean, boolean];
  who: [number, number];
  play: string;
  /** Each man in the order of `cast()`: x, yards past the line, facing, pose. Empty between downs. */
  men: [x: number, y: number, dir: number, pose: number][];
  /** x, y, height, and who holds it (place in `cast()`, -1 nobody). */
  ball: [x: number, y: number, z: number, held: number] | null;
  /** What the last down came to. */
  line: LotLine | null;
  won: 0 | 1 | null;
}
export interface LotSave {
  v: 1;
  game: LotKept;
  stage: "call" | "try" | "over";
  mine: boolean;
  /** What seat 1 last chose for who throws. */
  mine1?: boolean;
  /** Who is sat in each seat (without it: seat 0 is, seat 1 isn't). */
  on?: [boolean, boolean];
}

/** What a seat can do, by the door's own names for it. */
export type LotThumb = "seat" | "guard" | "call" | "snap" | "tryFor" | "stick" | "press";

export class LotDoor {
  readonly game: LotGame;
  stage: LotStage = "call";
  left = 0;
  /** Who throws on each seat's own downs, as he last chose. */
  readonly throws: [boolean, boolean] = [true, true];
  private on: [boolean, boolean] = [true, false];
  private auto: [Person, Person];
  private hand: [Rng, Rng];
  private picks: Rng;
  private ticks = 0;
  /** How many steps this door has taken. Two phones that load the same save, sit the same seats and give the same thumbs at the same count show the same game. */
  at = 0;
  /** Steps since the stage changed. */
  private since = 0;
  private due: { at: number; k: number; what: LotThumb; args: unknown[] }[] = [];
  /** Thumbs that arrived after the step they were stamped for (they were given at once). More than a few: load the next save. */
  late = 0;
  private cast_: LotCast[] = [];

  /**
   * `screen`: one person on his own phone, with the game's screen in front of it. His choices then wait for him as long as he likes, and the
   * screen is what snaps the ball (its own button when he throws, `set` when he doesn't): the door watches for it.
   * `other`: seat 1's man. Without him seat 1 can't be sat in.
   */
  constructor(teamId: string, seed: number, me?: Player, first: 0 | 1 = 0, rules: FootRules = FOOT_RULES, from?: LotSave, readonly screen = false, other?: Player) {
    this.game = from ? LotGame.from(from.game, me, other) : new LotGame(teamId, seed, me, first, rules, other);
    // The computer playing a man whose person is away: an ordinary person's thumbs, with numbers of their own.
    // (New at every down, like everything else that rolls dice here: a game picked up at the top of a down goes on the same.)
    [this.auto, this.hand] = this.away();
    this.picks = makeRng(mixSeed(seed, `picks${this.game.g.snaps}`));
    if (from) [this.throws[0], this.throws[1]] = [from.mine, from.mine1 ?? true];
    if (from?.on) this.on = [from.on[0], from.on[1] && !!this.game.other];
    this.enter(this.game.over ? "over" : this.game.choosing || this.game.choosing1 ? "try" : "call");
  }
  static load(save: LotSave, me?: Player, other?: Player): LotDoor {
    return new LotDoor(save.game.team, save.game.seed, me, 0, save.game.g.rules, save, false, other);
  }
  /** Two people are in it: one against the other every down, and nobody chooses who throws. */
  get pair(): boolean {
    return this.two;
  }
  /** Who throws on seat 0's downs. */
  get mine(): boolean {
    return this.throws[0];
  }
  private away(): [[Person, Person], [Rng, Rng]] {
    const { seed, g } = this.game;
    const one = (k: number) => new Person("average", makeRng(mixSeed(seed, `away${k}:${g.snaps}`)));
    return [[one(0), one(1)], [makeRng(mixSeed(seed, `hand0:${g.snaps}`)), makeRng(mixSeed(seed, `hand1:${g.snaps}`))]];
  }
  /** Seat 1 is a person now (he has a man and his phone is there). */
  private get two(): boolean {
    return this.on[1] && !!this.game.other;
  }
  /** The seat whose team has the ball, if a person may sit in it (seat 0 always; seat 1 only with a man of his own). */
  private get caller(): 0 | 1 | -1 {
    return this.game.ours ? 0 : this.game.other ? 1 : -1;
  }
  /** The man of seat `k` in the down being played, and his job (null: not in it). */
  private man(k: number): { id: string; job: LotJob } | null {
    const d = this.game.now;
    if (!d) return null;
    if (k === 0) return { id: this.game.me.id, job: d.job };
    return k === 1 && d.job1 && this.game.other ? { id: this.game.other.id, job: d.job1 } : null;
  }

  // ------------------------------------------------ what a person does
  /** His phone is there (`on`) or gone: gone, the computer chooses and plays for him from the next step. */
  seat(k: number, on: boolean) {
    if (k === 0 || (k === 1 && this.game.other)) this.on[k as 0 | 1] = on;
    // (Their ball and nobody lined up yet: the wait is his to choose in, or the computer's short one.)
    if (k === 1 && this.stage === "call" && !this.game.ours) this.left = this.two ? LOT_CLOCK.choose : Math.min(this.left, LOT_CLOCK.theirs);
  }
  /** Without the ball: cover a man (the usual), or `rush` true, guard the middle and go after the count. From the next down. */
  guard(k: number, rush: boolean) {
    if (k === 0 || k === 1) this.game.rush[k] = rush;
  }
  /** Between plays, his team's ball: the play and who throws. */
  call(k: number, play: ParkPlay["id"], mine: boolean) {
    if (this.stage !== "call" || k !== this.caller || (k !== 0 && k !== 1) || !this.on[k] || !PLAYS.includes(play)) return false;
    this.throws[k] = mine;
    this.lineUp(k, { play, mine });
    return true;
  }
  /** Lined up and he throws: the ball is snapped when he says. */
  snap(k: number) {
    if (this.stage !== "line" || this.man(k)?.job !== "qb") return false;
    this.go();
    return true;
  }
  /** After his team's touchdown: one or two, from where the rules say (TRY). */
  tryFor(k: number, n: 1 | 2) {
    if (this.stage !== "try" || k !== (this.game.choosing1 ? 1 : 0)) return false;
    this.game.tryFor(n);
    this.enter("call");
    return true;
  }
  /** The stick, as the screen has it: left and right, and up the field. */
  stick(k: number, x: number, y: number) {
    const m = this.man(k);
    const sim = this.game.now?.down.sim;
    if (this.stage !== "play" || !m || !sim) return;
    if (m.job === "def") this.press(k, "moveDef", x, y);
    else if (sim.ball.held === m.id && sim.phase === "run") this.press(k, "steerDir", x, y);
    else if (m.job === "qb") this.press(k, "moveQb", x, y);
    else this.press(k, "moveMe", x, y);
  }
  /** A button, by the engine's own name for it (rebuild/play/sim.ts applyInput), with what it needs. Dropped if it isn't his to press now. */
  press(k: number, what: string, ...args: (number | string | undefined)[]) {
    const m = this.man(k);
    const sim = this.game.now?.down.sim;
    if (this.stage !== "play" || !m || !sim || sim.result) return false;
    if (isAir(what)) {
      if (this.air < AIR_FROM[m.job] || typeof (sim as unknown as Record<string, unknown>)[what] !== "function") return false;
    } else if (!MAY[m.job].has(what)) return false;
    // A passer whose ball is gone has no runner to steer, and a ball thrown to somebody else isn't his to catch.
    if (CARRY.has(what) && sim.ball.held !== m.id) return false;
    if (what === "grab" && sim.ball.air?.to !== m.id) return false;
    applyInput(sim, [sim.tick, m.job === "def" ? "d" : "o", what, ...args] as Input);
    return true;
  }

  // ------------------------------------------------ the game moving
  /**
   * A thumb for a step that is still to come (or is this one): seat `k` does `what` when the door's count reaches `at`. The phone that runs the
   * game stamps every thumb a few steps ahead and gives it to itself and to the far phone, which runs the same door from the same save.
   */
  stamp(at: number, k: number, what: LotThumb, ...args: unknown[]) {
    this.due.push({ at, k, what, args });
  }
  private give(k: number, what: LotThumb, a: unknown[]) {
    if (what === "seat") this.seat(k, !!a[0]);
    else if (what === "guard") this.guard(k, !!a[0]);
    else if (what === "call") this.call(k, a[0] as ParkPlay["id"], !!a[1]);
    else if (what === "snap") this.snap(k);
    else if (what === "tryFor") this.tryFor(k, a[0] === 2 ? 2 : 1);
    else if (what === "stick") this.stick(k, Number(a[0]) || 0, Number(a[1]) || 0);
    else this.press(k, String(a[0]), ...(a.slice(1) as (number | string | undefined)[]));
  }
  /** This game's step of slice E (rules.ts `air`): 0 is the Lot as it always was. It came with the game and stays for all of it. */
  get air(): number {
    return airOf(this.game.g.rules);
  }
  /** True on the step a stage has just begun between downs: a save taken now, loaded with `at` set to this door's, goes on exactly as this one. */
  get top(): boolean {
    return this.since === 0 && (this.stage === "call" || this.stage === "try" || this.stage === "over");
  }
  /** One sixtieth of a second. */
  step() {
    if (this.due.length) {
      const now = this.due.filter((d) => d.at <= this.at);
      if (now.length) {
        this.due = this.due.filter((d) => d.at > this.at);
        for (const d of now) ((this.late += d.at < this.at ? 1 : 0), this.give(d.k, d.what, d.args));
      }
    }
    const was = this.stage;
    this.tick();
    this.since = this.stage === was ? this.since + 1 : 0;
    this.at++;
  }
  private tick() {
    const { game } = this;
    if (this.stage === "over") return;
    if (this.stage === "call") {
      const k = this.caller;
      // Nobody to ask: the computer's team comes to the line by itself.
      if (k === -1 || (k === 1 && !this.two)) {
        if (--this.left <= 0) this.lineUp(-1);
      } else if (!this.on[k as 0 | 1] || (!this.screen && --this.left <= 0)) this.lineUp(k, { play: PLAYS[this.picks.int(PLAYS.length)]!, mine: this.on[k as 0 | 1] ? this.throws[k as 0 | 1] : false });
      return;
    }
    if (this.stage === "try") {
      const k = game.choosing1 ? 1 : 0;
      const lead = game.g.score[k] - game.g.score[k === 0 ? 1 : 0];
      if (!this.on[k] || (!this.screen && --this.left <= 0)) this.tryFor(k, lead === -2 ? 2 : 1);
      return;
    }
    if (this.stage === "line") {
      if (game.now && game.now.down.sim.phase !== "pre") return this.go(); // (the screen snapped it)
      // (His own snap is taken for him when he is away, or has waited as long as anybody will.)
      const k = this.snapper;
      const waits = k !== -1 && this.on[k];
      if (!waits && this.left > LOT_CLOCK.beat) this.left = LOT_CLOCK.beat;
      if (this.left > 0) this.left--;
      // (With the game's own screen in front, the screen snaps it: it may hold the ball a moment longer, for him to read who he is against.)
      if (this.left <= 0 && !this.screen) this.go();
      return;
    }
    if (this.stage === "after") {
      if (--this.left <= 0) this.enter(game.over ? "over" : game.choosing || game.choosing1 ? "try" : "call");
      return;
    }
    // A play.
    const d = game.now!;
    for (const k of [0, 1] as const) if (!this.on[k] && this.man(k)) lotThumb(game, this.auto[k], this.hand[k], k);
    game.step();
    if (d.down.sim.result || ++this.ticks >= LOT_CLOCK.down) {
      // A touchdown a person scored himself is looked at a second longer.
      const { sim } = d.down;
      const his = !!sim.result?.td && [game.me.id, game.other?.id].includes(sim.result.defTd ? sim.result.by : (sim.ball.held ?? undefined));
      game.finish();
      this.enter("after");
      if (his) this.left += LOT_CLOCK.mine;
    }
  }
  /** The seat of the person who throws this down (-1: nobody does, the ball is snapped after the beat). */
  private get snapper(): 0 | 1 | -1 {
    return this.man(0)?.job === "qb" ? 0 : this.man(1)?.job === "qb" ? 1 : -1;
  }
  private enter(s: LotStage) {
    this.stage = s;
    const k = this.caller;
    this.left = s === "call" ? (k === 0 || (k === 1 && this.two) ? LOT_CLOCK.choose : LOT_CLOCK.theirs) : s === "try" ? LOT_CLOCK.choose : s === "after" ? LOT_CLOCK.after : 0;
    if (s === "call") this.picks = makeRng(mixSeed(this.game.seed, `picks${this.game.g.snaps}`));
  }
  /** `k`: the seat whose call it is, or -1 when the computer's team calls its own. */
  private lineUp(k: 0 | 1 | -1, call?: { play: ParkPlay["id"]; mine: boolean }) {
    this.game.seat1 = this.two;
    const d = this.game.start(k === 0 ? call : undefined, k === 1 ? call : undefined);
    this.cast_ = d.down.sim.ents.map((e) => ({ id: e.id, n: e.p.n, j: String(e.p.j), side: e.side === (d.theirs ? "d" : "o") ? 0 : 1 }));
    [this.auto, this.hand] = this.away();
    for (const p of this.auto) p.newDown();
    this.stage = "line";
    this.left = this.snapper !== -1 ? LOT_CLOCK.snap : LOT_CLOCK.beat;
  }
  /** Lined up and the wait before a snap that isn't a person's is over: the screen may snap it. */
  get set(): boolean {
    return this.stage === "line" && this.left <= 0;
  }
  private go() {
    const sim = this.game.now?.down.sim;
    if (sim?.phase === "pre") sim.snap();
    this.stage = "play";
    this.left = 0;
    this.ticks = 0;
  }

  // ------------------------------------------------ what comes out
  /** Who is on the field this down, in the order the picture lists them. Side 0 is seat 0's team, always. */
  cast(): readonly LotCast[] {
    return this.cast_;
  }
  picture(): LotPicture {
    const { game } = this;
    const { g } = game;
    const d = game.now;
    const sim = d?.down.sim;
    const place = (id: string | null | undefined) => (sim && id ? sim.ents.findIndex((e) => e.id === id) : -1);
    const k = this.caller;
    const turn: 0 | 1 | -1 =
      this.stage === "call" ? (k === 0 || (k === 1 && this.two) ? k : -1) : this.stage === "line" ? this.snapper : this.stage === "try" ? (game.choosing1 ? 1 : 0) : -1;
    return {
      stage: this.stage,
      left: this.left,
      turn,
      score: [g.score[0], g.score[1]],
      poss: g.poss,
      down: g.down,
      need: game.need,
      yl: g.yl,
      count: d ? r2(d.down.left) : 0,
      job: [d?.job ?? null, d?.job1 ?? null],
      mine: [this.throws[0], this.throws[1]],
      who: [place(d ? game.me.id : null), place(d?.job1 ? game.other?.id : null)],
      play: d?.play.id ?? "",
      men: sim ? sim.ents.map((e) => [r2(e.x), r2(e.y), r2(e.dir), POSES.indexOf(e.pose)]) : [],
      ball: sim ? [r2(sim.ball.x), r2(sim.ball.y), r2(sim.ball.z), place(sim.ball.held)] : null,
      line: game.last,
      won: g.won,
    };
  }
  /** The game as it stands between downs (asked in the middle of one, it is the game as that down began: the down is played again). */
  save(): LotSave {
    return { v: 1, game: this.game.keep(), stage: this.stage === "try" ? "try" : this.stage === "over" ? "over" : "call", mine: this.throws[0], mine1: this.throws[1], on: [this.on[0], this.on[1]] };
  }
  /** Who won (0: seat 0's team), or null while it is being played. */
  over(): 0 | 1 | null {
    return this.game.g.won;
  }
}
