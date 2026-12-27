/** What a friend's phone is told of batch 6's new things (park-kit.ts): no press is thrown away, and a perfect shot's ball knows it is one. */
import { describe, expect, it } from "vitest";
import { testSquad } from "@/lib/park/game/teams";
import { CT } from "@/lib/rebuild/nba/play/court";
import { IN, MOVES } from "@/lib/rebuild/nba/play/sim";
import { KEPT, SquadCopy, squadKit, type SquadGame } from "./park-kit";

const setup = (seed: number) => ({ seed, squad: testSquad(), seats: [0, 1, 2], foe: "sunday" as const });
const move = (kind: (typeof MOVES)[number]) => [IN.move, MOVES.indexOf(kind) + 1, 1] as [number, number, number];

/** The game with seat 1's man holding the ball out beyond the arc, standing, his defender well off him. */
function game() {
  const kit = squadKit(setup(5), 1);
  const g = kit.game(null) as SquadGame;
  const sim = g.g.sim;
  for (let i = 0; i < 30000 && (sim.phase !== "live" || sim.park?.check || g.g.manOf(1)?.side !== 0); i++) g.step();
  for (const k of [0, 1, 2]) g.seat(k, true);
  const me = g.g.manOf(1)!;
  [me.x, me.y, me.vx, me.vy, me.act, me.shot, me.mv, me.cd] = [CT.rimX, CT.rimY + 24, 0, 0, "idle", null, 0, 0];
  for (const e of sim.ents) if (e.side !== me.side) [e.x, e.y] = [e.x, Math.min(e.y, CT.rimY + 8)];
  Object.assign(sim.ball, { state: "held", holder: me.i });
  if (sim.park) sim.park.clear = true;
  const moves = () => sim.events.filter((e) => e.k === "move" && e.e === me.i).length;
  return { kit, g, sim, me, moves };
}

describe("no press is thrown away, for a friend too", () => {
  it("a second swipe that gets to the game in the middle of his move is kept and made when the move is over", () => {
    const { g, me, moves } = game();
    const n0 = moves();
    g.press(1, move("cross"), 0);
    g.step();
    expect(moves()).toBe(n0 + 1);
    expect(me.mv).toBeGreaterThan(0);
    for (let i = 0; i < 5; i++) g.step();
    // In the middle of it: the game by itself drops this one.
    g.press(1, move("behind"), 0);
    g.step();
    expect(moves()).toBe(n0 + 1);
    for (let i = 0; i < KEPT.steps && moves() < n0 + 2; i++) g.step();
    expect(moves()).toBe(n0 + 2);
  });

  it("is dropped after half a second, and at once when the ball isn't his any more", () => {
    const a = game();
    a.g.press(1, move("cross"), 0);
    a.g.step();
    // The same move again has to wait longer than is kept.
    a.me.cd = 200;
    a.g.press(1, move("cross"), 0);
    for (let i = 0; i < KEPT.steps + 2; i++) a.g.step();
    a.me.cd = 0;
    a.me.mv = 0;
    const n1 = a.moves();
    for (let i = 0; i < 20; i++) a.g.step();
    expect(a.moves()).toBe(n1);

    const b = game();
    b.g.press(1, move("cross"), 0);
    b.g.step();
    b.g.press(1, move("behind"), 0);
    const other = b.sim.ents.find((e) => e.side === b.me.side && e !== b.me)!;
    Object.assign(b.sim.ball, { state: "held", holder: other.i });
    b.g.step();
    Object.assign(b.sim.ball, { state: "held", holder: b.me.i });
    const n2 = b.moves();
    for (let i = 0; i < KEPT.steps; i++) b.g.step();
    expect(b.moves()).toBe(n2);
  });
});

describe("a perfect jump shot on a friend's phone", () => {
  it("the ball in the air is told it is one, as on the phone that runs the game", () => {
    const { kit } = game();
    const copy = kit.copy() as SquadCopy;
    const e = copy.man()!.i;
    copy.sim.ball.fl = { shooter: e, t: 0 } as NonNullable<typeof copy.sim.ball.fl>;
    copy.happened({ k: "release", n: 1, e, grade: "perfect", err: 0, delta: 0, chance: 1, base: 1, kind: "jumper", three: false, dist: 20, auto: false, perfect: true });
    expect(copy.sim.ball.fl?.perfect).toBe(true);
    // Another man's ball in the air is left alone.
    copy.sim.ball.fl = { shooter: e + 1, t: 0 } as NonNullable<typeof copy.sim.ball.fl>;
    copy.happened({ k: "release", n: 2, e, grade: "perfect", err: 0, delta: 0, chance: 1, base: 1, kind: "jumper", three: false, dist: 20, auto: false, perfect: true });
    expect(copy.sim.ball.fl?.perfect).toBeUndefined();
  });
});

describe("the moment after a basket", () => {
  it("isn't cut short by a button a friend pressed before his phone had seen the check begin", () => {
    const { g, sim } = game();
    // Until a basket: the ball is being checked.
    for (let i = 0; i < 60000 && !sim.park!.check; i++) g.step();
    const c = sim.park!.check!;
    expect(c).not.toBeNull();
    for (let i = 0; i < 3; i++) g.step();
    // Pressed looking at a picture from six steps ago, before the check: nothing.
    g.press(1, [IN.contest, 0, 0], c.t + 3);
    expect(c.skip).toBe(false);
    // Pressed looking at the check: get on with it.
    g.press(1, [IN.contest, 0, 0], 1);
    expect(c.skip).toBe(true);
  });
});
