/** A phone's own jump shot beginning on its own screen in the picture of the press (park-kit.ts EARLY): a trial, off by default. */
import { describe, expect, it } from "vitest";
import { testSquad } from "@/lib/park/game/teams";
import { CT } from "@/lib/rebuild/nba/play/court";
import { IN, MOVES } from "@/lib/rebuild/nba/play/sim";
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

  it("whole games with it on show nothing the host's game never had", () => {
    // (Two games: with the other buttons early as well they go another way, and a single one can be without such a shot.)
    let begun = 0;
    for (const seed of [31, 32]) {
      const t = new Table({ seed, people: [0, 1, 2], bench: parkBench(setup(seed)), ms: 100, lost: 0.03 });
      const seen = new Set<SquadCopy>();
      t.run(240, () => {
        for (const seat of [0, 1, 2]) {
          const p = t.phone(seat);
          if (p && p.role !== "host") seen.add(p.copy as SquadCopy);
        }
      });
      begun += [...seen].reduce((a, c) => a + c.earlyN.begun, 0);
      expect(t.wrong).toBe(0);
    }
    expect(begun).toBeGreaterThan(0);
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

describe("his other buttons begin on his own screen too (early.ts)", () => {
  /** The other team has it, seat 1 guards the man with the ball, who is going up for a jump shot. */
  function guarding(t: number) {
    const p = pair();
    const { game, copy, sim, real, show } = p;
    const h = sim.ents.find((e) => e.team !== real.team && e.man >= 0)!;
    sim.offTeam = 1;
    for (const e of sim.ents) e.side = e.team === 1 ? 0 : 1;
    [h.man, real.man] = [real.i, h.i];
    Object.assign(h, { x: CT.rimX, y: CT.rimY + 20, vx: 0, vy: 0, act: "idle", shot: null, mv: 0 });
    Object.assign(real, { x: CT.rimX, y: CT.rimY + 17, stun: 0, jump: 0 });
    Object.assign(sim.ball, { state: "held", holder: h.i });
    if (t >= 0) (sim.gather(h, true), Object.assign(h.shot!, { t }));
    copy.lag(150);
    // (A picture of the same step again is passed over.)
    game.step();
    show();
    return { ...p, h, me: copy.man()! };
  }
  it("a jump at a shot: up in the picture of the press, once, and down again however old the pictures are", () => {
    const { game, copy, h, me, show } = guarding(24);
    copy.sim.arc!.remote = { act: "contest", what: "block", big: 1, who: h.i, chase: false } as never;
    copy.pressed([IN.contest, 0, 0]);
    expect(me.jump).toBeGreaterThan(20);
    let ups = 0;
    let was = me.jump;
    let high = 0;
    for (let i = 0; i < 90; i++) {
      if (i === 9) game.press(1, [IN.contest, 0, 0], 0);
      game.step();
      show();
      if (me.jump > 0 && was <= 0) ups++;
      was = me.jump;
      high = Math.max(high, me.z);
    }
    expect(copy.buttons.n.jumps).toBe(1);
    expect(high).toBeGreaterThan(1.5);
    expect(ups).toBe(0);
    expect(me.jump).toBe(0);
  });
  it("a hand at the ball: swung at once and once, and what came of it is still the game's to say", () => {
    const { copy, me } = guarding(-1);
    const from = copy.sim.events.length;
    copy.pressed([IN.steal, 0, 0]);
    copy.pressed([IN.steal, 0, 0]);
    const mine = copy.sim.events.slice(from).filter((e) => e.k === "reach");
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ e: me.i, early: true });
    copy.happened({ k: "reach", n: copy.sim.n + 9, e: me.i, ok: false, timed: false });
    expect(copy.sim.events.slice(from).filter((e) => e.k === "reach")).toHaveLength(2);
  });
  it("a dribble move: begun at once, once, and dropped if the ball isn't his any more", () => {
    const { game, copy, sim, real, show } = pair();
    copy.lag(150);
    const me = copy.man()!;
    const cross = MOVES.indexOf("cross");
    copy.pressed([IN.move, cross + 1, 1]);
    expect(me.mv).toBeGreaterThan(0);
    expect(me.mk).toBe(cross);
    let begun = 0;
    let was = me.mv;
    for (let i = 0; i < 60; i++) {
      if (i === 9) game.press(1, [IN.move, cross + 1, 1], 0);
      game.step();
      show();
      if (me.mv > 0 && was <= 0) begun++;
      was = me.mv;
    }
    expect(begun).toBe(0);
    for (let i = 0; i < 60; i++) (game.step(), show());
    Object.assign(sim.ball, { state: "held", holder: real.i });
    show();
    copy.pressed([IN.move, cross + 1, 1]);
    Object.assign(sim.ball, { state: "held", holder: sim.ents.find((e) => e.side !== real.side)!.i });
    game.step();
    show();
    expect(me.mv).toBe(0);
  });
  it("whole games on a slow line, at one end and with a friend: nothing shown the game never had", () => {
    for (const seed of [33, 34]) {
      const t = new Table({ seed, people: [0, 1, 2], bench: parkBench(setup(seed)), ms: 75, lost: 0.05 });
      const seen = new Set<SquadCopy>();
      t.run(200, () => {
        for (const seat of [0, 1, 2]) {
          const p = t.phone(seat);
          if (p && p.role !== "host") seen.add(p.copy as SquadCopy);
        }
      });
      const n = [...seen].reduce((a, c) => a + c.buttons.n.jumps + c.buttons.n.swipes + c.buttons.n.moves, 0);
      expect(n).toBeGreaterThan(0);
      expect(t.wrong).toBe(0);
    }
  });
});
