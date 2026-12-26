/**
 * Park football · catch practice at the Lot (free football, slice A). Pure and seeded.
 *
 * Him and a ball machine: a new ball every four to five seconds, to a spot near where he is (deep, a fade, short, low, over the shoulder,
 * in turn), no huddle and no score. After six balls alone a corner comes by himself and follows him (lot/follow.ts). It counts catches in
 * a row and his best.
 *
 * Every ball is one down of the engine's with everybody but the thrower, him and (later) the corner sent home: so the ball, the catch and
 * whatever JUMP the engine has are exactly the game's. He keeps the spot of the field he stood on from one ball to the next.
 */
import { makeRng, mixSeed } from "@/lib/games/rng";
import { FIELD_W } from "@/lib/rebuild/play/design";
import type { PlaySim } from "@/lib/rebuild/play/sim";
import type { Player } from "@/lib/rebuild/types";
import { footballLineup } from "../brain/men";
import { lineupOf, ParkDown } from "../down";
import { playOf } from "../plays";
import { Follower } from "./follow";
import { LotGame } from "./game";

export const PRACTICE = {
  /** Steps a second. */
  hz: 60,
  /** Seconds from one ball to the next, and the least after a ball is down. */
  every: 4.5,
  rest: 0.7,
  /** Seconds after a ball starts that the machine lets it go. */
  holds: 0.9,
  /** How far up the field of the machine he stands when a ball starts, and where on the Lot that may be (yards from the far end line). */
  from: 24,
  stands: [76, 86] as const,
  /** Balls alone before the corner comes. */
  alone: 6,
  /** Where each ball goes, from where he is when it leaves: across (toward the nearer sideline when "out"), up the field, and how it flies. */
  balls: [
    { name: "deep", x: 3, y: 11, kind: "lob" },
    { name: "fade", x: 7, y: 7, kind: "lob", out: true },
    { name: "short", x: -3, y: -2, kind: "lob" },
    { name: "low", x: 2, y: 1.5, kind: "bullet" },
    { name: "over the shoulder", x: 0, y: 14, kind: "lob" },
  ] as readonly { name: string; x: number; y: number; kind: "lob" | "bullet"; out?: boolean }[],
};
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export class LotPractice {
  readonly me: Player;
  private readonly game: LotGame;
  /** Balls thrown so far, catches in a row, and the most in a row. */
  n = 0;
  row = 0;
  best: number;
  /** How the last ball ended, until the next one starts. */
  last: "caught" | "missed" | null = null;
  /** The ball being played. */
  now!: ParkDown;
  private follow: Follower | undefined;
  /** Where he stands on the Lot: across, and yards from the far end line. */
  private at: [number, number] = [FIELD_W / 2, 80];
  private los = 56;
  private steps = 0;
  private thrown = false;
  private done = -1;

  constructor(readonly seed: number, me?: Player, best = 0) {
    this.game = new LotGame("night", seed, me);
    this.me = this.game.me;
    this.best = best;
    this.ball();
  }
  /** The corner is in it. */
  get covered(): boolean {
    return !!this.follow;
  }
  get sim(): PlaySim {
    return this.now.sim;
  }
  /** The next ball: a down with the thrower, him where he stood, and from the seventh ball a corner on him. */
  private ball() {
    const { game, me } = this;
    const [thrower, snapper, a, b] = game.mates as [Player, Player, Player, Player];
    const abs = clamp(this.at[1], PRACTICE.stands[0], PRACTICE.stands[1]);
    this.los = abs - PRACTICE.from;
    const down = (this.now = new ParkDown({ off: lineupOf([thrower, snapper, a, b, me]), def: footballLineup(game.team, 5), play: playOf("deep"), look: "man", men: 5, count: 99, los: this.los, rng: makeRng(mixSeed(this.seed, `ball${this.n}`)), heat: { o: 0, d: 0 }, sits: 0 }));
    const { sim } = down;
    const him = sim.byId.get(me.id)!;
    const corner = this.n >= PRACTICE.alone ? sim.ents.find((e) => e.side === "d" && e.role === "CB3") : undefined;
    const keep = new Set([sim.qb.id, him.id, ...(corner ? [corner.id] : [])]);
    sim.ents = sim.ents.filter((e) => keep.has(e.id));
    sim.byId = new Map(sim.ents.map((e) => [e.id, e]));
    Object.assign(sim, { skill: sim.skill.filter((e) => keep.has(e.id)) });
    sim.targets = sim.targets.filter((e) => keep.has(e.id));
    const put = (e: { x: number; y: number; sx: number; sy: number }, x: number, y: number) => Object.assign(e, { x, y, sx: x, sy: y });
    put(him, clamp(this.at[0], 3, FIELD_W - 3), PRACTICE.from);
    if (corner) {
      put(corner, clamp(him.x + (him.x < FIELD_W / 2 ? 1.5 : -1.5), 2, FIELD_W - 2), PRACTICE.from + 2.5);
      corner.man = him.id;
      this.follow = new Follower(corner.id, him.id, corner.p);
    } else this.follow = undefined;
    // His feet are all his, from the first step.
    sim.takeOff(him.id, 1);
    sim.snap();
    [this.steps, this.thrown, this.done] = [0, false, -1];
    this.n++;
  }
  /** One step: the machine, the corner, the ball; and the next ball when it is time. */
  step() {
    const { sim } = this;
    const him = sim.byId.get(this.me.id)!;
    const t = ++this.steps / PRACTICE.hz;
    if (this.done < 0) {
      if (!this.thrown && t >= PRACTICE.holds && sim.phase === "live") {
        const b = PRACTICE.balls[(this.n - 1) % PRACTICE.balls.length]!;
        const side = b.out ? (him.x < FIELD_W / 2 ? -1 : 1) : (this.n & 2) ? -1 : 1;
        this.thrown = true;
        sim.throwAt(clamp(him.x + b.x * side, 2, FIELD_W - 2), clamp(him.y + b.y, 4, 98 - this.los), b.kind, 0.5, 1);
      }
      this.follow?.step(sim);
      sim.step(1 / PRACTICE.hz);
      this.at = [him.x, this.los + him.y];
      const caught = this.thrown && !sim.ball.air && sim.ball.held === him.id;
      if (caught || sim.result) {
        const got = caught || (sim.result?.kind === "pass" && sim.result.target === him.id);
        this.last = got ? "caught" : "missed";
        this.row = got ? this.row + 1 : 0;
        this.best = Math.max(this.best, this.row);
        this.done = this.steps;
      }
      // (A ball nobody threw, because something stood in the way: the next one comes all the same.)
      else if (t > PRACTICE.every + 3) this.done = this.steps;
      return;
    }
    // Between balls he stands where he is; the next one comes on its beat.
    if (t >= PRACTICE.every && this.steps - this.done >= PRACTICE.rest * PRACTICE.hz) (this.last = null), this.ball();
  }
}
