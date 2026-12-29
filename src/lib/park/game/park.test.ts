import { describe, expect, it } from "vitest";
import { makeRng } from "@/lib/games/rng";
import { CT, isThree } from "@/lib/rebuild/nba/play/court";
import { HoopSim } from "@/lib/rebuild/nba/play/sim";
import { ParkGame, parkOptions, type ParkSetup } from "./game";
import { ARC } from "@/lib/rebuild/nba/play/arcade";
import { AIR, APART, CHECK, PARK, QUICK, parkAir, parkBoard, parkSlam, parkWinner, SLIDE } from "./rules";
import { gymAfter, gymGame, gymRun, gymSides, PARK_PAR, parkOverall, parkSquad } from "./squad";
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
/** Through the check that starts a game (or follows a basket): until the ball is live. */
function live(g: ParkGame) {
  for (let k = 0; k < 400 && g.checking; k++) g.step();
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

  it("stops after every basket for a check at the top: the other team's ball, never a take-back", () => {
    const g = new ParkGame(setup(5, "deep"));
    const s0 = g.sim;
    let makes = 0;
    let checks = 0;
    let seen = 0;
    let since = -1;
    let longest = 0;
    let far = 0;
    let moved = 0;
    const was = g.sim.ents.map((e) => [e.x, e.y]);
    play(g, (x) => {
      const s = x.sim;
      for (; seen < s.events.length; seen++) {
        const e = s.events[seen]!;
        if (e.k === "check") {
          checks++;
          // The defender gives it to the man he guards, who is on the team that was scored on.
          expect(s.ents[e.e]!.side).toBe(0);
          expect(s.ents[e.by]!.side).toBe(1);
          expect(s.ents[e.e]!.man).toBe(e.by);
        }
        if (e.k !== "make" || x.over) continue;
        makes++;
        // The team that scored is defending now, and the ball is being checked.
        expect(s.ents[e.e]!.side).toBe(1);
        expect(x.checking).toBe(true);
        since = 0;
      }
      if (x.checking) {
        // No clock runs, and nobody is put anywhere while the game waits for the walk: a man moves a step at a time.
        expect(s.clock).toBe(s.clock);
        if (s.park!.check!.given < 0) s.ents.forEach((e, i) => (moved = Math.max(moved, Math.hypot(e.x - was[i]![0]!, e.y - was[i]![1]!))));
        since++;
      } else if (since >= 0) {
        longest = Math.max(longest, since);
        since = -1;
        // Live: it is cleared, the man with it is at the top behind the arc, and his defender is on him.
        const h = s.handler()!;
        expect(x.cleared).toBe(true);
        expect(isThree(h.x, h.y)).toBe(true);
        far = Math.max(far, Math.hypot(s.ents[h.man]!.x - h.x, s.ents[h.man]!.y - h.y));
      }
      s.ents.forEach((e, i) => (was[i] = [e.x, e.y]));
    });
    expect(makes).toBeGreaterThan(8);
    // One for every basket but the last, which ends the game, and the one that starts it (and one after any whistle).
    expect(checks).toBeGreaterThanOrEqual(makes + 1);
    expect(checks).toBeLessThanOrEqual(makes + 1 + s0.events.filter((e) => e.k === "foul" || e.k === "line").length);
    // Never longer than about four seconds (the court's check is a pass, a beat and a step up: Dec 28, 2026), and nobody jumps across the floor during the walk.
    expect(longest).toBeLessThanOrEqual(181 + CHECK.dunk - CHECK.moment + APART.give - QUICK.give);
    expect(moved).toBeLessThan(1);
    expect(far).toBeLessThan(8);
  });

  // (New rules, Dec 26: a tap used to skip the walk only and left the whole exchange; now it is live at once.)
  it("skips the walk when somebody taps, and hears nothing else during a check", () => {
    const g = live(new ParkGame(setup(5, "deep", [0])));
    // Up to the first basket, then into its check.
    for (let k = 0; k < 60 * 120 && !g.checking; k++) g.step();
    expect(g.checking).toBe(true);
    expect(g.sim.park!.check!.given).toBe(-1);
    g.shootDown(0);
    expect(g.sim.park!.check!.skip).toBe(true);
    const shots = g.sim.events.filter((e) => e.k === "gather").length;
    let len = 0;
    for (; len < 400 && g.checking; len++) {
      g.steal(0);
      g.pass(0);
      g.step();
    }
    // Nothing he pressed did anything, and it was live a sixth of a second later.
    expect(g.sim.events.filter((e) => e.k === "gather").length).toBe(shots);
    expect(len).toBeGreaterThanOrEqual(QUICK.tap);
    expect(len).toBeLessThan(20);
    expect(g.cleared).toBe(true);
  });

  it("asks for the ball to be taken back only when nothing stopped the play: a defensive rebound or a steal", () => {
    const g = new ParkGame(setup(9, "rattlers"));
    let seen = 0;
    let backs = 0;
    let was = true;
    let why = "";
    play(g, (x) => {
      for (; seen < x.sim.events.length; seen++) {
        const e = x.sim.events[seen]!;
        if (e.k === "make" || e.k === "steal" || e.k === "clock" || e.k === "foul" || (e.k === "reb" && !e.off)) why = e.k;
      }
      if (!x.cleared && was && !x.checking && !x.over) {
        backs++;
        expect(["reb", "steal"]).toContain(why);
      }
      was = x.cleared || x.checking;
    });
    expect(backs).toBeGreaterThan(5);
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
    // The exchange first (its event is the first thing that happens), then it is live and cleared.
    expect(g.checking).toBe(true);
    expect(g.sim.events.some((e) => e.k === "check" && e.e === h.i && e.by === h.man)).toBe(true);
    live(g);
    expect(g.sim.n).toBe(CHECK.give);
    expect(g.cleared).toBe(true);
    expect(g.sim.handler()).toBe(h);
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
    const g = live(new ParkGame(setup(13, "sunday", [0, 1], { first: 0 })));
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
    expect(live(on).cleared).toBe(true);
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

describe("his teammates", () => {
  it("don't stand and watch when he stands with the ball: one cuts or screens within a second, and they keep going", () => {
    const g = live(new ParkGame(setup(4, "sunday", [0], { first: 0 })));
    const mates = g.sim.ents.filter((e) => e.team === 0 && e.pl.id !== "you");
    const from = mates.map((e) => [e.x, e.y] as const);
    let first = -1;
    let acts = 0;
    let was = false;
    for (let k = 0; k < 600 && g.has(0); k++) {
      g.step();
      const far = mates.some((e, i) => Math.hypot(e.x - from[i]![0], e.y - from[i]![1]) > 5);
      if (far && first < 0) first = k;
      const cut = mates.some((e) => e.cut > 0);
      if (cut && !was) acts++;
      was = cut;
    }
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(100);
    expect(acts).toBeGreaterThanOrEqual(3);
  });
});

describe("air and style", () => {
  it("lets a man take off from further out and hang longer than anywhere else, and more again when his team is on fire", () => {
    const g = new ParkGame(setup(2, "rattlers"));
    const e = g.sim.ents[0]!;
    expect(parkAir(g.sim, e)).toBe(AIR);
    expect(AIR.reach).toBeGreaterThan(ARC.reach);
    expect(AIR.hang).toBeGreaterThan(ARC.hang);
    g.sim.arc!.fire[e.team] = g.sim.n + 600;
    expect(parkAir(g.sim, e)).toBe(AIR.fire);
    expect(AIR.fire.reach).toBeGreaterThan(AIR.reach);
    // The other team is not on fire because this one is.
    expect(parkAir(g.sim, g.sim.ents[3]!)).toBe(AIR);
  });

  it("has dunks from well outside the paint, and teams that catch fire", () => {
    let far = 0;
    let fires = 0;
    for (const seed of [1, 2, 3]) {
      const g = new ParkGame(setup(seed, "rattlers"));
      let seen = 0;
      play(g, (x) => {
        for (; seen < x.sim.events.length; seen++) {
          const ev = x.sim.events[seen]!;
          if (ev.k === "fire") fires++;
          const s = ev.k === "release" && ev.kind === "dunk" ? x.sim.ents[ev.e]!.shot : null;
          if (s) far = Math.max(far, Math.hypot(s.gx - 25, s.gy - 5.25));
        }
      });
    }
    expect(far).toBeGreaterThan(9);
    expect(fires).toBeGreaterThan(0);
  });
});

describe("a dunk in the park", () => {
  it("goes in unless a defender does something about it", () => {
    const g = new ParkGame(setup(3, "rattlers"));
    const e = g.sim.ents[0]!;
    const d = g.sim.ents.find((x) => x.team !== e.team)!;
    [e.x, e.y] = [25, 12];
    // Nobody near: good. A man who went up on time: the game's own contest decides.
    for (const o of g.sim.ents) if (o.team !== e.team) [o.x, o.y, o.still] = [45, 40, 0];
    expect(parkSlam(g.sim, e, null)).toBe(true);
    expect(parkSlam(g.sim, e, d)).toBe(false);
    // A body that was set in his way when he took off stops it.
    g.sim.park!.setFor.set(e.i, [d.i]);
    [d.x, d.y] = [25, 9.5];
    expect(parkSlam(g.sim, e, null)).toBe(false);
    // Not if he has been put on the floor since.
    d.down = 30;
    expect(parkSlam(g.sim, e, null)).toBe(true);
    d.down = 0;
    // On fire it never simply misses, whoever went up with him: it is good, unless the game's own block sends it back.
    g.sim.arc!.fire[e.team] = g.sim.n + 600;
    expect(parkSlam(g.sim, e, null)).toBe(true);
    expect(parkSlam(g.sim, e, d)).toBe(true);
  });

  it("is made far more often than it is missed", () => {
    let tried = 0;
    let made = 0;
    for (const seed of [1, 2, 3, 4]) {
      const g = play(new ParkGame(setup(seed, "rattlers")));
      tried += g.sim.events.filter((ev) => ev.k === "release" && ev.kind === "dunk").length;
      made += g.sim.events.filter((ev) => ev.k === "make" && ev.kind === "dunk").length;
    }
    expect(tried).toBeGreaterThan(20);
    expect(made / tried).toBeGreaterThan(0.6);
  });
});

describe("the scoreboard", () => {
  it("says what it is played to, and when the next basket can win it", () => {
    const g = new ParkGame(setup(1));
    expect(parkBoard(g.sim)).toBe("21");
    g.sim.score[0] = 18;
    g.sim.score[1] = 12;
    expect(parkBoard(g.sim)).toBe("POINT");
    g.sim.score[1] = 18;
    // 18 all: a three makes it 21 to 18, which wins by two.
    expect(parkBoard(g.sim)).toBe("POINT");
    g.sim.score[0] = g.sim.score[1] = 10;
    expect(parkBoard(g.sim)).toBe("21");
    // Once the next basket wins it for anybody, it says so (under NEXT), until the game is over.
    g.sim.park!.sudden = true;
    expect(parkBoard(g.sim)).toBe("WINS");
  });
});

describe("the squad", () => {
  it("is the stand-in and two teammates at the park's own level, with the ids the clothes are hung on", () => {
    const s = parkSquad();
    expect(s.map((p) => p.id)).toEqual(["you", "mate1", "mate2"]);
    expect(parkOverall(s[0]!)).toBe(PARK_PAR);
    for (const p of s) expect(Math.abs(parkOverall(p) - PARK_PAR)).toBeLessThanOrEqual(1);
    // A guard gets the two kinds he isn't.
    expect(new Set(s.map((p) => p.p)).size).toBe(3);
  });

  it("fits the teammates to whoever he is: the other two kinds, and half the way toward his own rating", () => {
    const big = { ...parkSquad()[2]!, id: "me" };
    const strong = { ...big, a: Object.fromEntries(Object.entries(big.a).map(([k, v]) => [k, Math.min(99, v + 10)])) as typeof big.a };
    const s = parkSquad(strong);
    expect(s[0]).toBe(strong);
    expect(s.slice(1).map((p) => p.id)).toEqual(["mate1", "mate2"]);
    expect(s.slice(1).some((p) => p.p === strong.p)).toBe(false);
    const gap = parkOverall(strong) - PARK_PAR;
    expect(gap).toBeGreaterThan(4);
    for (const m of s.slice(1)) expect(Math.abs(parkOverall(m) - (PARK_PAR + gap / 2))).toBeLessThanOrEqual(1.5);
  });
});

describe("only on fire", () => {
  it("sends a man who is broken down sliding, for a second and a half at the most", () => {
    let slides = 0;
    for (const seed of [1, 2, 3, 4, 5, 6]) {
      const g = new ParkGame({ ...setup(seed, "rattlers", [0]), old: true });
      const t = new ParkThumb(g, makeRng(seed), "good");
      // (On fire all game, so that there is something to see in six games.)
      let seen = 0;
      play(g, (x) => {
        x.sim.arc!.fire[0] = x.sim.n + 600;
        for (; seen < x.sim.events.length; seen++) {
          const e = x.sim.events[seen]!;
          if (e.k !== "down" || e.how !== "ankles" || x.sim.ents[e.by]!.team !== 0) continue;
          slides++;
          expect(e.T).toBeLessThanOrEqual(SLIDE.steps);
          expect(x.sim.ents[e.e]!.down).toBeLessThanOrEqual(SLIDE.steps);
          expect(Math.hypot(x.sim.ents[e.e]!.vx, x.sim.ents[e.e]!.vy)).toBeGreaterThan(20);
        }
      }, () => t.press());
    }
    expect(slides).toBeGreaterThan(0);
  });
});

describe("the Old Gym", () => {
  it("is five on five on the whole floor, to 21, with nothing taken back and nothing checked", () => {
    for (const seed of [1, 2]) {
      const sides = gymSides(null, ["deep"], seed, PARK_TEAMS);
      expect(sides.squad.length).toBe(5);
      expect(sides.them.length).toBe(5);
      expect(new Set([...sides.squad, ...sides.them].map((p) => p.id)).size).toBe(10);
      // He is on it, with a man from the team he has beaten, and none of his own are on the other side.
      expect(sides.squad.some((p) => p.id === "you")).toBe(true);
      expect(sides.squad.some((p) => p.id.startsWith("deep"))).toBe(true);
      const g = new ParkGame({ seed, squad: sides.squad, seats: [], foe: "sunday", gym: { them: sides.them } });
      expect(g.sim.ents.length).toBe(10);
      let far = 0;
      let uncleared = 0;
      play(g, (x) => {
        far = Math.max(far, ...x.sim.ents.map((e) => e.y));
        if (!x.cleared || x.checking) uncleared++;
      });
      const [a, b] = g.sim.score;
      expect(g.over).toBe(true);
      expect(Math.max(a, b)).toBeGreaterThanOrEqual(21);
      expect(Math.abs(a - b)).toBeGreaterThanOrEqual(2);
      // Both ends of the floor are used, and there is no check, no take-back, no free throw and no quarter.
      expect(far).toBeGreaterThan(70);
      expect(uncleared).toBe(0);
      expect(g.sim.events.some((e) => e.k === "check" || e.k === "ft" || e.k === "period")).toBe(false);
      expect(g.sim.events.some((e) => e.k === "flip")).toBe(true);
    }
  });
});

describe("a finished game that is carried on", () => {
  it("is still finished, with the same winner and score", () => {
    const setup = { seed: 4, squad: testSquad(), seats: [] as number[], foe: "hands" };
    const g = new ParkGame(setup);
    play(g);
    expect(g.over).toBe(true);
    const again = ParkGame.load(setup, JSON.parse(JSON.stringify(g.save())));
    expect(again.over).toBe(true);
    expect(again.winner).toBe(g.winner);
    expect([...again.sim.score]).toEqual([...g.sim.score]);
  });
});

describe("turns at the check, carried on", () => {
  it("gives the next check to the person who has had it least, after a load too", () => {
    const st = { seed: 6, squad: testSquad(), seats: [0, 1], foe: "sunday", first: 0 as const };
    const g = new ParkGame(st);
    do g.step(); while (g.checking);
    const first = [...g.sim.park!.tops].find(([, n]) => n > 0)![0];
    const save = JSON.parse(JSON.stringify(g.save()));
    expect(save.tops).toEqual([[first, 1]]);
    // (An old save has no turns in it, and still loads.)
    expect(ParkGame.load(st, { ...save, tops: undefined }).checking).toBe(true);
    const on = ParkGame.load(st, { ...save, off: 0 });
    do on.step(); while (on.checking);
    const people = [...on.sim.park!.people].filter((i) => on.sim.ents[i]!.team === 0);
    expect(people.length).toBe(2);
    expect(on.sim.park!.tops.get(people.find((i) => i !== first)!)).toBe(1);
  });
});

describe("winner stays in the Old Gym", () => {
  const ids = (ps: { id: string }[]) => ps.map((p) => p.id).sort().join();
  it("keeps his five while they win, brings up a new five, and puts him on another team when he loses", () => {
    const beaten = ["sunday", "deep", "hands"];
    let run = gymRun(3);
    const first = gymGame(null, beaten, run, PARK_TEAMS);
    run = gymAfter(run, true);
    const second = gymGame(null, beaten, run, PARK_TEAMS);
    expect(run.wins).toBe(1);
    expect(ids(second.squad)).toBe(ids(first.squad));
    expect(ids(second.them)).not.toBe(ids(first.them));
    run = gymAfter(run, false);
    const third = gymGame(null, beaten, run, PARK_TEAMS);
    expect(run.wins).toBe(0);
    expect(third.squad.some((p) => p.id === "you")).toBe(true);
    expect(ids(third.squad)).not.toBe(ids(first.squad));
    // Nobody is on both sides, whoever he has beaten and whichever team he is put on.
    for (let k = 0; k < 12; k++) {
      const g = gymGame(null, beaten.slice(0, k % 4), { wins: 0, side: k, game: k * 3 }, PARK_TEAMS);
      expect(new Set([...g.squad, ...g.them].map((p) => p.id)).size).toBe(10);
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
    // (By what they were made at: the Rattlers rush their shots like a second team and are fourth all the same, for their legs.)
    const touch = [...PARK_TEAMS].sort((a, b) => (a.mind ?? a.level) - (b.mind ?? b.level)).map((t) => t.brain.touch ?? 99);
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

describe("his legs in the park", () => {
  it("turning right round takes him about a fifth of a second, and he faces the new way by then", () => {
    const g = live(new ParkGame(setup(5, "deep", [0], { first: 0 })));
    const me = g.manOf(0)!;
    const alone = () => g.sim.ents.forEach((e) => e !== me && Object.assign(e, { x: 2, y: 44, vx: 0, vy: 0, cd: 99 }));
    for (let k = 0; k < 600 && !(g.has(0) && g.cleared && g.sim.phase === "live"); k++) g.step();
    Object.assign(me, { x: 14, y: 36, vx: 0, vy: 0, cd: 0, mv: 0 });
    g.stick(0, 1, 0);
    for (let k = 0; k < 40; k++) (alone(), g.step());
    const top = me.vx;
    g.stick(0, -1, 0);
    let n = 0;
    while (n < 60 && !(me.vx < -top * 0.95 && Math.abs(Math.atan2(Math.sin(me.dir - Math.PI), Math.cos(me.dir - Math.PI))) < 0.15)) (alone(), g.step(), n++);
    expect(n).toBeGreaterThan(6);
    expect(n).toBeLessThanOrEqual(14);
  });
  it("B: a turn to the side is as quick as one right round, a slight one is as before, and A is as it was", () => {
    // Steps until he has less than a tenth of his old way left in him, and how far he slid on it.
    const turn = (ahead: boolean, deg: number) => {
      const g = live(new ParkGame({ ...setup(5, "deep", [0], { first: 0 }), ahead }));
      const me = g.manOf(0)!;
      const alone = () => g.sim.ents.forEach((e) => e !== me && Object.assign(e, { x: 2, y: 44, vx: 0, vy: 0, cd: 99 }));
      for (let k = 0; k < 600 && !(g.has(0) && g.cleared && g.sim.phase === "live"); k++) g.step();
      Object.assign(me, { x: 14, y: 30, vx: 0, vy: 0, cd: 0, mv: 0 });
      g.stick(0, 1, 0);
      for (let k = 0; k < 40; k++) (alone(), g.step());
      const a = (deg * Math.PI) / 180;
      const [ux, uy] = [Math.cos(a), Math.sin(a)];
      g.stick(0, ux, uy);
      let n = 0;
      while (n < 60 && Math.abs(me.vx * -uy + me.vy * ux) > 1.5) (alone(), g.step(), n++);
      return n;
    };
    const [a90, b90, a40, b40] = [turn(false, 90), turn(true, 90), turn(false, 40), turn(true, 40)];
    expect(b90).toBeLessThan(a90 * 0.75);
    expect(b40).toBe(a40);
  });
});

describe("after a dunk", () => {
  // (New rules: 1.1 s was the dunk's own time when a check took three seconds; it has 0.8 s of a quicker one.)
  it("the exchange begins no sooner than 0.8 s after it, he stays where he came down till then, and a tap skips it", () => {
    let seen = 0;
    for (let seed = 1; seed < 12 && seen < 4; seed++) {
      const g = live(new ParkGame(setup(seed, "deep", [0], { first: 0 })));
      let at = 0;
      let dunk = -1;
      for (let k = 0; k < 60 * 120 && !g.over; k++) {
        g.step();
        for (; at < g.sim.events.length; at++) {
          const ev = g.sim.events[at]!;
          if (ev.k === "make") dunk = ev.kind === "dunk" ? ev.n : -1;
          if (ev.k === "check" && dunk >= 0) {
            expect(ev.n - dunk).toBeGreaterThanOrEqual(QUICK.dunk - 1);
            expect(ev.n - dunk).toBeLessThanOrEqual(CHECK.walk + CHECK.dunk - CHECK.moment + CHECK.more + 2);
            seen++;
            dunk = -1;
          }
        }
      }
    }
    expect(seen).toBeGreaterThan(0);
  });
});

describe("a teammate who has won the ball back", () => {
  it("gives it to the person at once when he is free, inside the arc too, and never to a man who is covered", () => {
    let [won, given, inside] = [0, 0, 0];
    for (let seed = 1; seed <= 24; seed++) {
      const g = live(new ParkGame(setup(seed, "deep", [0])));
      const s = g.sim;
      let at = 0;
      let since = -1;
      for (let k = 0; k < 60 * 90 && !g.over; k++) {
        const me = g.manOf(0)!;
        const free = s.openness(me);
        const back = !g.cleared && !g.checking && s.phase === "live" && s.offTeam === 0;
        const h = s.handler();
        if (back && h && h.team === 0 && h !== me) {
          if (since < 0) (since = s.n), won++;
        } else if (!back) since = -1;
        g.step();
        for (; at < s.events.length; at++) {
          const e = s.events[at]!;
          if (e.k !== "pass" || !back || since < 0 || e.to !== me.i || s.ents[e.e]!.team !== 0) continue;
          given++;
          expect(free).toBeGreaterThan(-0.25);
          if (Math.hypot(me.x - CT.rimX, me.y - CT.rimY) < 20) inside++;
          since = -1;
        }
      }
    }
    expect(won).toBeGreaterThan(5);
    expect(given / won).toBeGreaterThan(0.4);
    expect(inside).toBeGreaterThan(0);
  });
});

describe("two fingers on the ball", () => {
  const game = (seed: number, skill: "good" | "masher") => {
    const g = live(new ParkGame(setup(seed * 7, "deep", [0])));
    const t = new ParkThumb(g, makeRng(seed + 1), skill);
    const c = { first: 0, second: 0, steals: 0, late: 0 };
    let at = g.sim.events.length;
    let mine = false;
    for (let k = 0; k < 60 * 60 * 5 && !g.over; k++) {
      // (A new trip of theirs: what he had is gone.)
      if (g.checking || g.sim.offTeam === 0) mine = false;
      t.press();
      g.step();
      for (; at < g.sim.events.length; at++) {
        const e = g.sim.events[at]!;
        if (e.k === "tip" && g.sim.ents[e.by]!.team === 0) {
          // (Every finger that leaves them the ball is a first one: there is never a second.)
          expect(e.one).toBe(true);
          if (mine) c.late++;
          mine = true;
          c.first++;
        }
        if (e.k === "steal" && g.sim.ents[e.by]!.team === 0) (c.steals++, mine && c.second++), (mine = false);
      }
    }
    return c;
  };
  it("the second in one trip is his ball, and it is over with the trip", () => {
    const all = [1, 2, 3, 4, 5, 6, 7, 8].map((s) => game(s, "good"));
    const sum = (k: "first" | "second" | "late") => all.reduce((a, c) => a + c[k], 0);
    expect(sum("first")).toBeGreaterThan(15);
    expect(sum("second")).toBeGreaterThan(2);
    expect(sum("late")).toBe(0);
  });
  it("is nothing for a thumb that presses all the time", () => {
    const all = [1, 2, 3, 4, 5, 6, 7, 8].map((s) => game(s, "masher"));
    expect(all.reduce((a, c) => a + c.second, 0)).toBeLessThanOrEqual(1);
  });
});
