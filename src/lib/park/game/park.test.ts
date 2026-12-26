import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { isThree } from "@/lib/rebuild/nba/play/court";
import { HoopSim } from "@/lib/rebuild/nba/play/sim";
import { ParkGame, parkOptions, type ParkSetup } from "./game";
import { PARK, parkWinner } from "./rules";
import { PARK_TEAMS, testSquad } from "./teams";
import { ParkThumb } from "./thumbs";

const setup = (seed: number, foe = "sunday", seats: number[] = [], more: Partial<ParkSetup> = {}): ParkSetup => ({ seed, squad: testSquad(), seats, foe, ...more });
/** Play it out, looking at every step. */
function play(g: ParkGame, each?: (g: ParkGame) => void, press?: () => void, max = 60 * 60 * 30) {
  while (!g.over && g.sim.n < max) {
    press?.();
    g.step();
    each?.(g);
  }
  return g;
}
/** Thumbs all over the place on every button, for every seat. */
function mash(g: ParkGame, seed: number) {
  const r = makeRng(seed);
  let k = 0;
  return () => {
    k++;
    g.setup.seats.forEach((_, seat) => {
      if ((k + seat * 7) % 20 === 0) g.stick(seat, r.next() * 2 - 1, r.next() * 2 - 1);
      if ((k + seat * 7) % 20 !== 10) return;
      const x = Math.floor(r.next() * 9);
      if (x === 0) g.shootDown(seat);
      else if (x === 1) g.shootUp(seat);
      else if (x === 2) g.pass(seat);
      else if (x === 3) g.dribble(seat);
      else if (x === 4) g.contest(seat);
      else if (x === 5) g.steal(seat);
      else if (x === 6) g.swap(seat);
      else if (x === 7) g.call(seat, Math.floor(r.next() * 4));
    });
  };
}

describe("three on three at one basket", () => {
  it("is played to 21, win by two, and somebody wins", () => {
    for (const seed of [1, 2, 3]) {
      const g = play(new ParkGame(setup(seed)));
      const [a, b] = g.sim.score;
      expect(g.over).toBe(true);
      expect(Math.max(a, b)).toBeGreaterThanOrEqual(21);
      expect(Math.abs(a - b)).toBeGreaterThanOrEqual(2);
      expect(g.winner).toBe(a > b ? 0 : 1);
      // The basket before the last one had not won it.
      const last = [...g.sim.events].reverse().find((e) => e.k === "make");
      const pts = last?.k === "make" ? last.pts : 0;
      const before: [number, number] = g.winner === 0 ? [a - pts, b] : [a, b - pts];
      expect(parkWinner(before, { brains: g.sim.park!.rules.brains })).toBe(-1);
    }
  });

  it("has three men a side, who never leave the half court", () => {
    const g = new ParkGame(setup(4, "rattlers"));
    expect(g.sim.ents.length).toBe(6);
    expect(g.sim.ents.map((e) => e.ri)).toEqual([0, 1, 2, 0, 1, 2]);
    let far = 0;
    play(g, (x) => (far = Math.max(far, ...x.sim.ents.map((e) => e.y))));
    expect(far).toBeLessThanOrEqual(PARK.deep + 0.6);
  });

  it("gives the ball to the team that was scored on, with nothing stopping", () => {
    const g = new ParkGame(setup(5, "deep"));
    let makes = 0;
    let seen = 0;
    play(g, (x) => {
      for (; seen < x.sim.events.length; seen++) {
        const e = x.sim.events[seen]!;
        if (e.k !== "make" || x.over) continue;
        makes++;
        // The team that scored is defending now, the game is live, and the ball has to be taken back.
        expect(x.sim.ents[e.e]!.side).toBe(1);
        expect(x.sim.phase).toBe("live");
        expect(x.cleared).toBe(false);
      }
    });
    expect(makes).toBeGreaterThan(8);
  });

  it("lets nobody shoot until the ball has been taken back past the arc", () => {
    for (const foe of ["sunday", "regulars"]) {
      const g = new ParkGame(setup(6, foe, [0]));
      let seen = 0;
      let shots = 0;
      let was = true;
      let clears = 0;
      play(
        g,
        (x) => {
          for (; seen < x.sim.events.length; seen++) {
            const e = x.sim.events[seen]!;
            if (e.k === "gather") (shots++, expect(was).toBe(true));
          }
          if (x.cleared && !was) {
            clears++;
            const h = x.sim.handler();
            if (h) expect(isThree(h.x, h.y)).toBe(true);
          }
          was = x.cleared;
        },
        mash(g, 9),
      );
      expect(shots).toBeGreaterThan(20);
      expect(clears).toBeGreaterThan(10);
    }
  });

  it("has no free throws and no quarters", () => {
    const g = play(new ParkGame(setup(7, "hands")));
    expect(g.sim.events.some((e) => e.k === "ft" || e.k === "period")).toBe(false);
    expect(g.sim.q).toBe(1);
  });

  it("counts ones and twos when asked", () => {
    const g = play(new ParkGame(setup(8, "deep", [], { ones: true, to: 11 })));
    const makes = g.sim.events.filter((e) => e.k === "make");
    expect(makes.length).toBeGreaterThan(8);
    for (const e of makes) if (e.k === "make") expect([1, 2]).toContain(e.pts);
    expect(Math.max(...g.sim.score)).toBeGreaterThanOrEqual(11);
  });

  it("starts with whoever the setup says", () => {
    expect(new ParkGame(setup(1, "sunday", [], { first: 0 })).sim.offTeam).toBe(0);
    const g = new ParkGame(setup(1, "sunday", [], { first: 1 }));
    expect(g.sim.offTeam).toBe(1);
    // A check at the top: the man with it is behind the arc and it is live.
    const h = g.sim.handler()!;
    expect(h.team).toBe(1);
    expect(isThree(h.x, h.y)).toBe(true);
    expect(g.cleared).toBe(true);
  });

  it("does nothing unless it is asked for, and only in a whole arcade game", () => {
    const o = parkOptions(setup(1));
    const five = [...testSquad(), ...testSquad().slice(0, 2).map((p) => ({ ...p, id: `${p.id}b` }))];
    // Trips at one basket, the old way: the option is ignored.
    expect(new HoopSim({ seed: 1, off: five, def: five, mode: "half", arcade: {}, park: o.park! }).park).toBeNull();
    // A whole game without the arcade rules: ignored too.
    expect(new HoopSim({ seed: 1, off: [], teams: [five, five], mode: "game", park: o.park! }).park).toBeNull();
    // And left out, there is none.
    expect(new HoopSim({ seed: 1, off: [], teams: [five, five], mode: "game", arcade: {} }).park).toBeNull();
  });
});

describe("people in seats", () => {
  it("plays the same game again from the same inputs", () => {
    for (const seats of [[0], [0, 1, 2]]) {
      const g = new ParkGame(setup(11, "screen", seats));
      play(g, undefined, mash(g, 3), 60 * 90);
      const again = ParkGame.replay(g.setup, g.inputs, g.sim.n);
      expect(again.sim.print()).toBe(g.sim.print());
      expect(again.sim.score).toEqual(g.sim.score);
      expect(again.inputs).toEqual(g.inputs);
    }
  });

  it("gives each seat one man for the whole game", () => {
    const g = new ParkGame(setup(12, "light", [2, 0]));
    const men = [g.manOf(0)!.pl.id, g.manOf(1)!.pl.id];
    expect(men).toEqual(["mate2", "you"]);
    play(g, (x) => expect([x.manOf(0)!.pl.id, x.manOf(1)!.pl.id]).toEqual(men), mash(g, 5), 60 * 60);
  });

  it("moves a second person's man with his own stick", () => {
    const g = new ParkGame(setup(13, "sunday", [0, 1], { first: 0 }));
    const me = g.manOf(1)!;
    const x0 = me.x;
    for (let k = 0; k < 50; k++) {
      g.stick(1, me.x < 25 ? 1 : -1, 0);
      g.step();
    }
    expect(Math.abs(me.x - x0)).toBeGreaterThan(5);
  });

  it("lets the computer play a man whose person has left, and gives him back", () => {
    const g = new ParkGame(setup(14, "rattlers", [0]));
    g.sit(0, false);
    play(g, undefined, undefined, 60 * 30);
    expect(g.sim.human[0] || g.sim.human[1]).toBe(false);
    g.sit(0, true);
    g.step();
    expect(g.sim.human[0] || g.sim.human[1]).toBe(true);
    play(g);
    expect(g.over).toBe(true);
  });

  it("carries a game on from a save: the score, the ball and who is a person", () => {
    const g = new ParkGame(setup(16, "deep", [0, 1]));
    g.sit(1, false);
    play(g, undefined, mash(g, 4), 60 * 70);
    const save = JSON.parse(JSON.stringify(g.save())) as ReturnType<ParkGame["save"]>;
    const on = ParkGame.load(g.setup, save);
    expect(on.sim.score).toEqual(g.sim.score);
    expect(on.sim.offTeam).toBe(g.sim.offTeam);
    expect(on.cleared).toBe(true);
    expect(on.sim.park!.people.size).toBe(1);
    expect(JSON.stringify(save).length).toBeLessThan(300);
    // It is played out to 21 from there, and not cut short.
    play(on, undefined, mash(on, 6));
    expect(on.over).toBe(true);
    expect(Math.max(...on.sim.score)).toBeGreaterThanOrEqual(21);
    expect(on.sim.events.some((e) => e.k === "period")).toBe(false);
  });

  it("finishes with a scripted person in the first seat, whoever he is", () => {
    for (const who of ["good", "average", "masher"] as const) {
      const g = new ParkGame(setup(15, "watch", [0]));
      const t = new ParkThumb(g, makeRng(2), who);
      play(g, undefined, () => t.press());
      expect(g.over).toBe(true);
    }
  });
});

describe("the computer's teams", () => {
  it("are eight, three men each, with names of their own", () => {
    expect(PARK_TEAMS.length).toBe(8);
    expect(PARK_TEAMS.map((t) => t.level)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    const ids = new Set(PARK_TEAMS.flatMap((t) => t.players.map((p) => p.id)));
    expect(ids.size).toBe(24);
    for (const t of PARK_TEAMS) expect(t.strength && t.weakness && t.shooting && t.players.length === 3).toBeTruthy();
    // They let go of a shot no better than the test player we call good (bot.ts PERSON.sharp.aim), and better as they climb.
    const touch = PARK_TEAMS.map((t) => t.brain.touch ?? 99);
    expect(Math.min(...touch)).toBeGreaterThanOrEqual(2.2);
    for (let k = 1; k < touch.length; k++) expect(touch[k]!).toBeLessThanOrEqual(touch[k - 1]!);
  });

  it("get no better dice as they climb: what they can do stays in one band", () => {
    // Shooting, legs and size: the sum over a team, without the feel for the game (which is what a level is).
    const sum = PARK_TEAMS.map((t) => t.players.reduce((s, p) => s + Object.entries(p.a).reduce((x, [k, v]) => x + (k === "iq" ? 0 : v), 0), 0));
    const mid = sum.reduce((x, y) => x + y, 0) / sum.length;
    for (const s of sum) expect(Math.abs(s - mid) / mid).toBeLessThan(0.06);
  });
});
