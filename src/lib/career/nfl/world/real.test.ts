import { describe, expect, it } from "vitest";
import type { CareerPlayer, Step } from "../../contract";
import { STARTERS_AT, placeOf, promisedAt, spotAt } from "./college";
import { makeRoster } from "./roster";
import { gradeLine, simCareerGame, simWithout } from "./sim";
import type { NflWorld } from "./state";
import { testPlayer } from "./testkit";
import { footballWorld as W } from "./world";

/** Plays forward: visits every school it can, signs with `pick`'s choice, sims every game. */
function toCampus(pos: "QB" | "WR" | "LB" | "RB", seed: number, pick: (w: NflWorld) => string | undefined) {
  let p: CareerPlayer = { ...testPlayer(pos, 62, { seed, ceil: 30 }), origin: "bluechip" };
  let w = W.create({ player: p, seed, year: 2023 });
  for (let i = 0; i < 200 && w.stage === "hs"; i++) {
    const todos = W.now(w, p).todos;
    const t = todos.find((x) => x.id === "hs:visit") ?? todos[0];
    if (!t) break;
    let s: Step<NflWorld>;
    if (t.kind === "game") s = W.played(w, p, t.id, W.sim(W.ask(w, p, t.id, "sim")));
    else {
      const ids = (t.options ?? []).filter((o) => !o.locked).map((o) => o.id);
      const want = t.id === "hs:sign" || t.id === "hs:top3" ? pick(w) : undefined;
      const option = want && ids.includes(want) ? want : ids[0];
      s = W.act(w, p, t.id, option ? { option } : {});
    }
    w = s.world;
    if (s.player?.age) p = { ...p, age: s.player.age };
  }
  return { w, p };
}

describe("football world: what he's told is what he finds", () => {
  it("a school that promised a shot to start has him a starter or first off the bench the day he arrives", () => {
    let promised = 0;
    for (const pos of ["QB", "WR", "LB", "RB"] as const) {
      for (let seed = 1; seed <= 5; seed++) {
        let want: string | undefined;
        const a = toCampus(pos, seed * 31, (w) => (want ??= Object.keys(w.hs?.promise ?? {})[0]));
        const col = a.w.col;
        if (!col || !want || col.ab !== want) continue;
        promised++;
        expect(placeOf(col, a.p), `${pos} ${seed} at ${col.ab}`).toBeLessThanOrEqual((STARTERS_AT[pos] ?? 1) + 1);
        expect(col.coach.trust).toBeGreaterThanOrEqual(55);
      }
    }
    expect(promised).toBeGreaterThan(5);
  });

  it("no promise comes from a school where he'd be buried, and the offer says where he'd stand", () => {
    const p = { ...testPlayer("QB", 58, { seed: 3, ceil: 30 }), origin: "bluechip" } as CareerPlayer;
    const deep = spotAt(9, "OSU", p, 2024);
    expect(deep.place).toBeGreaterThan(2);
    expect(promisedAt("QB", deep.place)).toBe(false);
    const a = toCampus("QB", 62, () => undefined);
    expect(Object.keys(a.w.hs?.spot ?? {}).length).toBeGreaterThan(0);
  });
});

describe("football world: the best teams are the best teams", () => {
  it("a middle team wins about one in twelve against a top-five roster, and loses by two scores on average", () => {
    let wins = 0, diff = 0;
    const N = 80;
    for (let i = 0; i < N; i++) {
      const us = makeRoster(500 + i, `HOU:${i}`, 62.4, "college", 2025);
      const them = makeRoster(500 + i, `ALA:${i}`, 72.6, "college", 2025);
      const r = simWithout(900 + i, us, them, i % 2 === 0, "college");
      if (r.score[0] > r.score[1]) wins++;
      diff += r.score[1] - r.score[0];
    }
    expect(wins / N).toBeLessThan(0.16);
    expect(diff / N).toBeGreaterThan(12);
  }, 120_000);
});

describe("football world: a backup's snaps", () => {
  it("six great snaps grade as a great game", () => {
    expect(gradeLine("QB", { att: 4, cmp: 3, pyd: 70, ptd: 1, car: 2, ryd: 10 }, 0.08, true)).toBeGreaterThanOrEqual(90);
    expect(gradeLine("QB", { att: 4, cmp: 1, pyd: 6, int: 1 }, 0.08, false)).toBeLessThan(45);
    expect(gradeLine("RB", { car: 4, ryd: 38, rtd: 1 }, 0.08, true)).toBeGreaterThanOrEqual(85);
    expect(gradeLine("WR", { tgt: 2, rec: 2, recyd: 41, rectd: 1 }, 0.08, true)).toBeGreaterThanOrEqual(85);
  });

  it("a deep backup sits a close game and plays when it's decided", () => {
    const me = testPlayer("QB", 60, { seed: 4, ceil: 30 });
    let sat = 0, played = 0;
    for (let i = 0; i < 40; i++) {
      const us = makeRoster(40 + i, `A:${i}`, 64, "college", 2025);
      const them = makeRoster(40 + i, `B:${i}`, i % 2 ? 64 : 52, "college", 2025);
      const r = simCareerGame({ sport: "nfl", mode: "sim", level: "college", seed: 70 + i, player: me, us: { ab: "A", name: "A", c: "#000", roster: us } as never, them: { ab: "B", name: "B", c: "#000", roster: them } as never, home: true, role: { starter: false, share: 0.03 }, trust: 50, chem: 50 });
      const close = Math.abs(r.score[0] - r.score[1]) < 17;
      if (close) {
        sat++;
        expect(r.plays).toBe(0);
        expect(r.grade).toBe(62);
      } else {
        played++;
        expect(r.plays).toBeGreaterThan(5);
      }
    }
    expect(sat).toBeGreaterThan(5);
    expect(played).toBeGreaterThan(5);
  }, 120_000);
});
