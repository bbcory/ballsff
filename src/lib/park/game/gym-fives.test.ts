import { expect, test } from "vitest";
import { gymGame } from "./squad";
import { PARK_TEAMS } from "./teams";

test("the gym's next five are other men, and everybody comes as often", () => {
  const seen = new Map<string, number>();
  let last: string[] = [], again = 0;
  for (let game = 0; game < 180; game++) {
    const them = gymGame(null, [], { wins: 0, side: 1, game }, PARK_TEAMS, true).them.map((p) => p.n);
    expect(new Set(them).size).toBe(5);
    again += them.filter((n) => last.includes(n)).length;
    for (const n of them) seen.set(n, (seen.get(n) ?? 0) + 1);
    last = them;
  }
  expect(again).toBe(0);
  expect(seen.size).toBe(18);
  expect([...new Set(seen.values())]).toEqual([50]);
});
