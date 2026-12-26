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
 * Today there is one seat (0): one person, one man, against the computer's team. The seat number is in every call so that
 * a second person can be given a man later without the callers changing.
 */
import { makeRng, mixSeed, type Rng } from "@/lib/games/rng";
import { Person } from "@/lib/rebuild/play/people";
import { applyInput, type Input, type Pose } from "@/lib/rebuild/play/sim";
import type { Player } from "@/lib/rebuild/types";
import type { ParkPlay } from "../plays";
import { FOOT_RULES, type FootRules } from "../rules";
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
  after: 102,
  /** The most one down may last. */
  down: 2400,
} as const;

export type LotStage = "call" | "line" | "play" | "after" | "try" | "over";

/** What he may press during a play, by the job he has. Anything else is dropped. */
const MAY: Record<LotJob, ReadonlySet<string>> = {
  qb: new Set(["moveQb", "throwTo", "throwAt", "throwAway", "look", "dodge", "steerDir", "steerRun", "juke", "spin", "truck", "hurdle", "dive", "igniteO"]),
  skill: new Set(["moveMe", "cut", "callBall", "grab", "block", "chop", "steerDir", "steerRun", "juke", "spin", "truck", "hurdle", "dive", "igniteO"]),
  def: new Set(["moveDef", "lunge", "wrap", "strip", "swat", "playBall", "jump", "shed", "rushMove", "dive", "igniteD"]),
};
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
  /** His job this down, the play, and whether he throws. */
  job: LotJob | null;
  play: string;
  mine: boolean;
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
}

export class LotDoor {
  readonly game: LotGame;
  stage: LotStage = "call";
  left = 0;
  /** Who throws on his team's downs, as he last chose. */
  mine = true;
  private on = [true];
  private auto: Person;
  private hand: Rng;
  private picks: Rng;
  private ticks = 0;
  private cast_: LotCast[] = [];

  /**
   * `screen`: one person on his own phone, with the game's screen in front of it. His choices then wait for him as long as he likes, and the
   * screen is what snaps the ball (its own button when he throws, `set` when he doesn't): the door watches for it.
   */
  constructor(teamId: string, seed: number, me?: Player, first: 0 | 1 = 0, rules: FootRules = FOOT_RULES, from?: LotSave, readonly screen = false) {
    this.game = from ? LotGame.from(from.game, me) : new LotGame(teamId, seed, me, first, rules);
    // The computer playing his man while he is away: an ordinary person's thumbs, with numbers of their own.
    // (New at every down, like everything else that rolls dice here: a game picked up at the top of a down goes on the same.)
    this.auto = new Person("average", makeRng(mixSeed(seed, "away")));
    this.hand = makeRng(mixSeed(seed, "away-hand"));
    this.picks = makeRng(mixSeed(seed, `picks${this.game.g.snaps}`));
    if (from) [this.stage, this.mine] = [from.stage, from.mine];
    this.enter(this.game.over ? "over" : this.game.choosing ? "try" : "call");
  }
  static load(save: LotSave, me?: Player): LotDoor {
    return new LotDoor(save.game.team, save.game.seed, me, 0, save.game.g.rules, save);
  }

  // ------------------------------------------------ what a person does
  /** His phone is there (`on`) or gone: gone, the computer chooses and plays for him from the next step. */
  seat(k: number, on: boolean) {
    if (k === 0) this.on[0] = on;
  }
  /** Between plays, his ball: the play and who throws. */
  call(k: number, play: ParkPlay["id"], mine: boolean) {
    if (k !== 0 || this.stage !== "call" || !this.game.ours || !PLAYS.includes(play)) return false;
    this.mine = mine;
    this.lineUp({ play, mine });
    return true;
  }
  /** Lined up and he throws: the ball is snapped when he says. */
  snap(k: number) {
    if (k !== 0 || this.stage !== "line" || this.game.now?.job !== "qb") return false;
    this.go();
    return true;
  }
  /** After his team's touchdown: one or two, from where the rules say (TRY). */
  tryFor(k: number, n: 1 | 2) {
    if (k !== 0 || this.stage !== "try") return false;
    this.game.tryFor(n);
    this.enter("call");
    return true;
  }
  /** The stick, as the screen has it: left and right, and up the field. */
  stick(k: number, x: number, y: number) {
    const d = this.game.now;
    if (k !== 0 || this.stage !== "play" || !d) return;
    const { sim } = d.down;
    const his = sim.ball.held === this.game.me.id;
    if (d.job === "def") this.press(k, "moveDef", x, y);
    else if (his && sim.phase === "run") this.press(k, "steerDir", x, y);
    else if (d.job === "qb") this.press(k, "moveQb", x, y);
    else this.press(k, "moveMe", x, y);
  }
  /** A button, by the engine's own name for it (rebuild/play/sim.ts applyInput), with what it needs. Dropped if it isn't his to press now. */
  press(k: number, what: string, ...args: (number | string | undefined)[]) {
    const d = this.game.now;
    if (k !== 0 || this.stage !== "play" || !d || !MAY[d.job].has(what)) return false;
    const { sim } = d.down;
    if (sim.result) return false;
    // A passer whose ball is gone has no runner to steer, and a ball thrown to somebody else isn't his to catch.
    if (CARRY.has(what) && sim.ball.held !== this.game.me.id) return false;
    if (what === "grab" && sim.ball.air?.to !== this.game.me.id) return false;
    applyInput(sim, [sim.tick, d.theirs ? "d" : "o", what, ...args] as Input);
    return true;
  }

  // ------------------------------------------------ the game moving
  /** One sixtieth of a second. */
  step() {
    const { game } = this;
    const away = !this.on[0];
    if (this.stage === "over") return;
    if (this.stage === "call") {
      if (!game.ours) {
        if (--this.left <= 0) this.lineUp();
      } else if (away || (!this.screen && --this.left <= 0)) this.lineUp({ play: PLAYS[this.picks.int(PLAYS.length)]!, mine: away ? false : this.mine });
      return;
    }
    if (this.stage === "try") {
      if (away || (!this.screen && --this.left <= 0)) this.tryFor(0, game.g.score[0] - game.g.score[1] === -2 ? 2 : 1);
      return;
    }
    if (this.stage === "line") {
      // (His own snap is taken for him when he is away, or has waited as long as anybody will.)
      if (game.now && game.now.down.sim.phase !== "pre") return this.go(); // (the screen snapped it)
      if (away && this.left > LOT_CLOCK.beat) this.left = LOT_CLOCK.beat;
      if (this.left > 0) this.left--;
      if (this.left <= 0 && (away || !this.screen)) this.go();
      return;
    }
    if (this.stage === "after") {
      if (--this.left <= 0) this.enter(game.over ? "over" : game.choosing ? "try" : "call");
      return;
    }
    // A play.
    const d = game.now!;
    if (away) lotThumb(game, this.auto, this.hand);
    game.step();
    if (d.down.sim.result || ++this.ticks >= LOT_CLOCK.down) {
      game.finish();
      this.enter("after");
    }
  }
  private enter(s: LotStage) {
    this.stage = s;
    this.left = s === "call" ? (this.game.ours ? LOT_CLOCK.choose : LOT_CLOCK.theirs) : s === "try" ? LOT_CLOCK.choose : s === "after" ? LOT_CLOCK.after : 0;
    if (s === "call") this.picks = makeRng(mixSeed(this.game.seed, `picks${this.game.g.snaps}`));
  }
  private lineUp(call?: { play: ParkPlay["id"]; mine: boolean }) {
    const d = this.game.start(call);
    this.cast_ = d.down.sim.ents.map((e) => ({ id: e.id, n: e.p.n, j: String(e.p.j), side: e.side === (d.theirs ? "d" : "o") ? 0 : 1 }));
    this.auto = new Person("average", makeRng(mixSeed(this.game.seed, `away${this.game.g.snaps}`)));
    this.hand = makeRng(mixSeed(this.game.seed, `hand${this.game.g.snaps}`));
    this.auto.newDown();
    this.stage = "line";
    this.left = d.job === "qb" ? LOT_CLOCK.snap : LOT_CLOCK.beat;
  }
  /** Lined up and the wait before a snap that isn't his is over: the screen may snap it. */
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
  /** Who is on the field this down, in the order the picture lists them. */
  cast(): readonly LotCast[] {
    return this.cast_;
  }
  picture(): LotPicture {
    const { game } = this;
    const { g } = game;
    const d = game.now;
    const sim = d?.down.sim;
    const held = sim?.ball.held ? sim.ents.findIndex((e) => e.id === sim.ball.held) : -1;
    return {
      stage: this.stage,
      left: this.left,
      score: [g.score[0], g.score[1]],
      poss: g.poss,
      down: g.down,
      need: game.need,
      yl: g.yl,
      count: d ? r2(d.down.left) : 0,
      job: d?.job ?? null,
      play: d?.play.id ?? "",
      mine: this.mine,
      men: sim ? sim.ents.map((e) => [r2(e.x), r2(e.y), r2(e.dir), POSES.indexOf(e.pose)]) : [],
      ball: sim ? [r2(sim.ball.x), r2(sim.ball.y), r2(sim.ball.z), held] : null,
      line: game.last,
      won: g.won,
    };
  }
  /** The game as it stands between downs (asked in the middle of one, it is the game as that down began: the down is played again). */
  save(): LotSave {
    return { v: 1, game: this.game.keep(), stage: this.stage === "try" ? "try" : this.stage === "over" ? "over" : "call", mine: this.mine };
  }
  /** Who won (0: he did), or null while it is being played. */
  over(): 0 | 1 | null {
    return this.game.g.won;
  }
}
