import { describe, expect, it } from "vitest";
import { ParkGame, type ParkSave } from "./game/game";
import { testSquad } from "./game/teams";
import {
  beaten,
  beatenTeams,
  countGame,
  cutOff,
  keepCutOff,
  GYM,
  keepLast,
  keepYou,
  lastTeam,
  recordOf,
  whoIsYou,
  winByTwo,
  type CutOff,
  type Store,
} from "./kept";

function store(first: Record<string, string> = {}): Store & { all: Map<string, string> } {
  const all = new Map(Object.entries(first));
  return {
    all,
    getItem: (k) => all.get(k) ?? null,
    setItem: (k, v) => void all.set(k, v),
    removeItem: (k) => void all.delete(k),
  };
}
const game = (over: Partial<CutOff> = {}): CutOff => ({
  foe: "hands",
  court: "shore",
  seed: 11,
  save: { v: 1, n: 900, score: [14, 11], off: 1, on: [true] },
  you: 2,
  ...over,
});

describe("what Park remembers on the phone", () => {
  it("counts wins and losses for each team, and forgets the game that was going on", () => {
    const s = store();
    keepCutOff(s, game());
    expect(countGame(s, "hands", true)).toBe(1);
    expect(countGame(s, "hands", false)).toBe(1);
    expect(countGame(s, "hands", true)).toBe(2);
    countGame(s, "sunday", false);
    expect(recordOf(s)).toEqual({ hands: [2, 1], sunday: [0, 1] });
    expect(cutOff(s)).toBeNull();
    expect([1, 2, 5].map(beaten)).toEqual(["Beaten once", "Beaten twice", "Beaten 5 times"]);
  });
  it("a cut-off game is carried on with its score and the right team's ball, and can be won", () => {
    const s = store();
    keepCutOff(s, game());
    const g = cutOff(s)!;
    expect(g).toEqual(game());
    const on = new ParkGame({
      seed: g.seed,
      squad: testSquad(),
      seats: [0],
      foe: g.foe,
      from: g.save,
    });
    expect([...on.sim.score]).toEqual([14, 11]);
    expect(on.sim.offTeam).toBe(1);
    for (let n = 0; n < 60 * 60 * 20 && !on.over; n++) on.step();
    expect(on.over).toBe(true);
    expect(Math.max(...on.sim.score)).toBeGreaterThanOrEqual(21);
  });
  it("anything odd in the store is no game and no record, never a crash", () => {
    const save = game().save;
    const odd: unknown[] = [
      null,
      5,
      "x",
      {},
      game({ foe: "gone" }),
      game({ court: "moon" as never }),
      game({ seed: 1.5 }),
      game({ save: { ...save, score: [21, 10] } }),
      game({ save: { ...save, score: [-1, 3] } }),
      game({ save: { ...save, v: 2 as never } }),
      game({ save: { ...save, off: 7 as never } }),
    ];
    for (const o of odd)
      expect(cutOff(store({ "bb-park-game": JSON.stringify(o) })), JSON.stringify(o)).toBeNull();
    expect(cutOff(store({ "bb-park-game": "{broken" }))).toBeNull();
    expect(recordOf(store({ "bb-park-record": "{broken" }))).toEqual({});
    expect(
      recordOf(store({ "bb-park-record": JSON.stringify({ hands: [-3, "x"], gone: [4, 4] }) })),
    ).toEqual({ hands: [0, 0] });
  });
  it("a phone that keeps nothing still plays", () => {
    const no: Store = {
      getItem: () => {
        throw new Error("no");
      },
      setItem: () => {
        throw new Error("full");
      },
      removeItem: () => {
        throw new Error("no");
      },
    };
    for (const s of [null, no]) {
      expect(countGame(s, "hands", true)).toBe(1);
      expect(() => keepCutOff(s, game())).not.toThrow();
      expect(cutOff(s)).toBeNull();
    }
  });
  it("the gym is counted by itself, never as a team he has beaten", () => {
    const s = store();
    countGame(s, GYM, true);
    countGame(s, "deep", true);
    countGame(s, "sunday", false);
    expect(recordOf(s)).toEqual({ gym: [1, 0], deep: [1, 0], sunday: [0, 1] });
    expect(beatenTeams(recordOf(s))).toEqual(["deep"]);
    keepLast(s, GYM);
    expect(lastTeam(s)).toBe(GYM);
    // (A gym game can't be carried on.)
    keepCutOff(s, game({ foe: GYM }));
    expect(cutOff(s)).toBeNull();
  });
  it("remembers who he plays as, and tells the stand-in from never having said", () => {
    const s = store();
    expect(whoIsYou(s)).toBeUndefined();
    keepYou(s, null);
    expect(whoIsYou(s)).toBeNull();
    keepYou(s, 1);
    expect(whoIsYou(s)).toBe(1);
    expect(whoIsYou(store({ "bb-park-you": '"x"' }))).toBeUndefined();
    // A game cut off before he could be anybody: the stand-in.
    const { you: _, ...old } = game();
    expect(cutOff(store({ "bb-park-game": JSON.stringify(old) }))?.you).toBeNull();
  });
  it("remembers the team he played last, and nothing odd", () => {
    const s = store();
    expect(lastTeam(s)).toBe("");
    keepLast(s, "watch");
    expect(lastTeam(s)).toBe("watch");
    for (const odd of ['"gone"', "7", "{broken"])
      expect(lastTeam(store({ "bb-park-last": odd }))).toBe("");
    expect(lastTeam(null)).toBe("");
  });
  it("win by two is said from 20-20 on, not before", () => {
    expect(
      (
        [
          [20, 20],
          [21, 20],
          [22, 21],
          [25, 26],
        ] as [number, number][]
      ).map((x) => winByTwo(x)),
    ).toEqual([true, true, true, true]);
    expect(
      (
        [
          [0, 0],
          [20, 19],
          [19, 19],
          [18, 20],
        ] as [number, number][]
      ).map((x) => winByTwo(x)),
    ).toEqual([false, false, false, false]);
  });
});

describe("a three on three cut off before passes went to the man pointed at", () => {
  const setup = { seed: 9, squad: testSquad(), seats: [0], foe: "sunday" };
  const aim = (g: ParkGame) => !!g.sim.arc!.rules.aim;
  /** Cut off and carried on, through what the phone keeps. */
  const carried = (g: ParkGame, change: (save: ParkSave) => void = () => {}) => {
    const s = store(), save = g.save();
    change(save);
    keepCutOff(s, { foe: "sunday", court: "cage", seed: 9, save });
    return new ParkGame({ ...setup, from: cutOff(s)!.save });
  };
  it("a new game has it, however often it is carried on", () => {
    const g = new ParkGame(setup);
    expect([aim(g), g.save().aim]).toEqual([true, 1]);
    const again = carried(carried(g));
    expect([aim(again), again.save().aim]).toEqual([true, 1]);
  });
  it("one kept without it has none", () => {
    const old = carried(new ParkGame(setup), (save) => delete save.aim);
    expect([aim(old), old.save().aim]).toEqual([false, undefined]);
    expect(aim(carried(old))).toBe(false);
  });
});
