import { describe, expect, it } from "vitest";
import type { CareerPlayer, Step, Todo } from "../../contract";
import { testPlayer } from "./testkit";
import type { NflWorld } from "./state";
import { footballWorld as W } from "./world";

/** A scene that asks for an answer has at least one he can give. */
const wayOn = (t: Todo, at: string) => {
  if (t.kind === "choice" || t.kind === "decision") expect((t.options ?? []).filter((o) => !o.locked).length, `${at} ${t.id}`).toBeGreaterThan(0);
};

describe("high school: never a scene without a way on", () => {
  it("every scene of many careers, visiting whenever he can", { timeout: 240_000 }, () => {
    let visits = 0;
    for (const origin of ["bluechip", "legacy", "walkon"])
      for (const pos of ["QB", "RB", "WR", "EDGE", "S"] as const)
        for (let seed = 1; seed <= 6; seed++) {
          let p: CareerPlayer = { ...testPlayer(pos, 40 + seed * 5, { seed, ceil: 20 }), origin };
          let w = W.create({ player: p, seed, year: 2023 });
          for (let i = 0; i < 80 && w.stage === "hs"; i++) {
            const todos = W.now(w, p).todos;
            todos.forEach((t) => wayOn(t, `${origin} ${pos} ${seed}`));
            const t = todos.find((x) => x.id === "hs:visit") ?? todos[0];
            if (!t) break;
            if (t.id === "hs:visit") visits++;
            let s: Step<NflWorld>;
            if (t.kind === "game") s = W.played(w, p, t.id, W.sim(W.ask(w, p, t.id, "sim")));
            else {
              const option = (t.options ?? []).find((o) => !o.locked)?.id;
              s = W.act(w, p, t.id, option ? { option } : {});
            }
            w = s.world;
            if (s.player?.age) p = { ...p, age: s.player.age };
          }
          expect(w.stage, `${origin} ${pos} ${seed} left high school`).not.toBe("hs");
        }
    expect(visits).toBeGreaterThan(20);
  });
  it("no visit is offered when the only school that offered has been visited", () => {
    const p = testPlayer("WR", 62, { seed: 3, ceil: 30 });
    const w = W.create({ player: p, seed: 3, year: 2023 });
    const hs = w.hs!;
    // Game five of the season, a second visit open, one offer, already visited.
    hs.run.games.slice(0, 4).forEach((g) => (g.res = { us: 1, them: 0 } as never));
    hs.offers = ["ala"];
    hs.visits = [];
    expect(W.now(w, p).todos.map((t) => t.id)).toContain("hs:visit");
    hs.visits = ["ala"];
    const todos = W.now(w, p).todos;
    expect(todos.map((t) => t.id)).not.toContain("hs:visit");
    todos.forEach((t) => wayOn(t, "one offer"));
  });
});
