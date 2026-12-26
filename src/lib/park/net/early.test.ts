/** A phone's own jump shot beginning on its own screen in the picture of the press (park-kit.ts EARLY): a trial, off by default. */
import { describe, expect, it } from "vitest";
import { testSquad } from "@/lib/park/game/teams";
import { CT } from "@/lib/rebuild/nba/play/court";
import { IN } from "@/lib/rebuild/nba/play/sim";
import { EARLY, SquadCopy, squadKit, type SquadGame } from "./park-kit";
import { parkBench, Table } from "./table";

const setup = (seed: number) => ({ seed, squad: testSquad(), seats: [0, 1, 2], foe: "sunday" as const });

/** A host's game and seat 1's copy, the copy shown the game as it stands with him holding the ball far from the rim. */
function pair() {
  const kit = squadKit(setup(5), 1);
  const game = kit.game(null) as SquadGame;
  const copy = kit.copy() as SquadCopy;
  const sim = game.g.sim;
  // Until his team has the ball in play. Then a person sits in every seat, so the computer does nothing with his man meanwhile.
  for (let i = 0; i < 30000 && (sim.phase !== "live" || sim.park?.check || game.g.manOf(1)?.side !== 0); i++) game.step();
  for (const k of [0, 1, 2]) game.seat(k, true);
  const real = game.g.manOf(1)!;
  // His ball, out beyond the arc, standing, cleared.
  [real.x, real.y, real.vx, real.vy, real.act, real.shot, real.mv] = [CT.rimX, CT.rimY + 20, 0, 0, "idle", null, 0];
  Object.assign(sim.ball, { state: "held", holder: real.i });
  if (sim.park) sim.park.clear = true;
  const show = () => (copy.apply(game.picture()), copy.ease(1 / 60));
  show();
  return { game, copy, sim, real, show };
}

describe("a phone's own jump shot begins on its own screen", () => {
  it("can be switched off", () => {
    const { copy } = pair();
    copy.early = false;
    copy.pressed([IN.shootDown, 0, 0]);
    copy.pressed([IN.pass, -1, 0]);
    expect(copy.sim.events.some((e) => e.k === "pass")).toBe(false);
    expect(copy.man()!.shot).toBeNull();
    expect(copy.earlyN.begun).toBe(0);
  });

  it("begins in the picture of the press, goes on through older pictures, and stands when the host says so", () => {
    const { game, copy, sim, real, show } = pair();
    copy.early = true;
    const me = copy.man()!;
    expect(sim.peek(real).dist).toBeGreaterThanOrEqual(EARLY.far);
    copy.pressed([IN.shootDown, 0, 0]);
    expect(me.shot?.kind).toBe("jumper");
    expect(me.act).toBe("shoot");
    // Six pictures in which the host hasn't had the press yet.
    for (let i = 0; i < 6; i++) (game.step(), show());
    expect(me.shot).not.toBeNull();
    const t = me.shot!.t;
    expect(t).toBeGreaterThan(5);
    // The press gets there.
    game.press(1, [IN.shootDown, 0, 0], 0);
    game.step();
    show();
    expect(real.shot?.kind).toBe("jumper");
    expect(copy.earlyN.stood).toBe(1);
    // The clock is this phone's (ahead of the host's), the release mark and windows the host's.
    expect(me.shot!.t).toBeGreaterThanOrEqual(t);
    expect(me.shot!.ideal).toBe(real.shot!.ideal);
  });

  it("is taken back when the host says the ball isn't his any more", () => {
    const { game, copy, sim, real, show } = pair();
    copy.early = true;
    const me = copy.man()!;
    expect(sim.peek(real).dist).toBeGreaterThanOrEqual(EARLY.far);
    copy.pressed([IN.shootDown, 0, 0]);
    expect(me.shot).not.toBeNull();
    const other = sim.ents.find((e) => e.side !== real.side)!;
    Object.assign(sim.ball, { state: "held", holder: other.i });
    game.step();
    show();
    expect(me.shot).toBeNull();
    expect(me.act).toBe("idle");
    expect(copy.earlyN.back).toBe(1);
  });

  it("is taken back when the host never speaks of it", () => {
    const { game, copy, sim, real, show } = pair();
    copy.early = true;
    const me = copy.man()!;
    expect(sim.peek(real).dist).toBeGreaterThanOrEqual(EARLY.far);
    copy.pressed([IN.shootDown, 0, 0]);
    for (let i = 0; i < 60 && me.shot; i++) (game.step(), show());
    expect(me.shot).toBeNull();
    expect(copy.earlyN.back).toBe(1);
  });

  it("a whole game with it on shows nothing the host's game never had", () => {
    const t = new Table({ seed: 33, people: [0, 1, 2], bench: parkBench(setup(33)), ms: 100, lost: 0.03 });
    const seen = new Set<SquadCopy>();
    t.run(240, () => {
      for (const seat of [0, 1, 2]) {
        const p = t.phone(seat);
        if (p && p.role !== "host") ((p.copy as SquadCopy).early = true), seen.add(p.copy as SquadCopy);
      }
    });
    const n = [...seen].reduce((a, c) => a + c.earlyN.begun, 0);
    expect(n).toBeGreaterThan(0);
    expect(t.wrong).toBe(0);
  });

  it("his pass: the arm begins in the picture of the press and isn't swung again when the host's word comes", () => {
    const { game, copy, sim, real, show } = pair();
    copy.lag(120);
    const me = copy.man()!;
    const before = copy.sim.events.length;
    copy.pressed([IN.pass, -1, 0]);
    const mine = copy.sim.events.slice(before).filter((e) => e.k === "pass");
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ e: me.i });
    // The ball is still in his hands on this phone until the host has passed it.
    expect(copy.sim.ball.holder).toBe(me.i);
    const from = sim.events.length;
    game.press(1, [IN.pass, -1, 0], 0);
    game.step();
    show();
    const said = sim.events.slice(from).find((e) => e.k === "pass");
    expect(said).toBeDefined();
    copy.happened(said);
    expect(copy.sim.events.slice(before).filter((e) => e.k === "pass")).toHaveLength(1);
    expect(copy.earlyN.arms).toBe(1);
    expect(copy.earlyN.armStood + copy.earlyN.armOther).toBe(1);
    expect(real.i).toBe(me.i);
    // The next pass is heard as always.
    copy.happened({ ...said!, n: said!.n + 200 });
    expect(copy.sim.events.slice(before).filter((e) => e.k === "pass")).toHaveLength(2);
  });

  it("his pass: no arm at once on a slow line, and one the host never makes is counted as taken back", () => {
    const { copy } = pair();
    // (Not before the way there and back has been measured.)
    copy.pressed([IN.pass, -1, 0]);
    expect(copy.earlyN.arms).toBe(0);
    copy.lag(EARLY.arm * 1000 + 50);
    copy.pressed([IN.pass, -1, 0]);
    expect(copy.earlyN.arms).toBe(0);
    copy.lag(100);
    for (let i = 0; i < 30; i++) copy.lag(100);
    copy.pressed([IN.pass, -1, 0]);
    expect(copy.earlyN.arms).toBe(1);
    for (let i = 0; i < 60; i++) copy.ease(1 / 60);
    expect(copy.earlyN.armBack).toBe(1);
  });
});
