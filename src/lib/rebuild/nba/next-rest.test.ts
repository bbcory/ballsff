import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import "./wire";
import { newSave } from "./league";
import { Live } from "./live";
import type { NbaPack } from "./pack";

const pack = JSON.parse(readFileSync("public/rebuild-data/nba.v1.json", "utf8")) as NbaPack;

/** Play a game, one sub at the start; `back` and `keep` as said. Returns how long the five stayed yours, in seconds. */
function run(back: boolean, keep = false) {
  const save = newSave(pack, { slot: 0, team: 3, seed: 5, start: "opening" });
  const g = save.games.find((x) => x.h === save.team || x.a === save.team)!;
  const live = new Live(save, g, "coach");
  const us = live.sim.sides[live.me];
  expect(live.act({ k: "sub", out: us.on[0]!, in: live.bench()[0]!.i, ...(back ? { back: 1 as const } : {}) })).toBe(true);
  if (keep) live.act({ k: "keep" });
  const start = live.sim.left;
  while (!live.sim.done && us.hold && live.sim.per === 0) live.step();
  return { hold: us.hold, played: start - live.sim.left };
}

describe("your five until the next rest", () => {
  it("goes back to the bench after a shift", () => {
    const r = run(true);
    expect(r.hold).toBe(false);
    expect(r.played).toBeGreaterThanOrEqual(300);
    expect(r.played).toBeLessThan(450);
  });
  it("stays yours without it, or when you keep them", () => {
    expect(run(false).hold).toBe(true);
    expect(run(true, true).hold).toBe(true);
  });
});
