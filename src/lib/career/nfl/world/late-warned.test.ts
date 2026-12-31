import { afterAll, describe, expect, it } from "vitest";
import { forceArcade } from "@/lib/rebuild/arcade";
import { lateList } from "./pro";

describe("football's late years: the warning comes before the silence", () => {
  afterAll(() => forceArcade(false));
  const league = { season: 2040, teams: [{}, {}], players: [], depth: [[], []] };
  const ask = (age: number, warned: number) => lateList({ warned, pro: { league } } as never, { pos: "RB", age } as never, { t: 0, p: "RB", exp: 9 } as never, []);
  it("a camp calls the summer he is first told; after that it may not", () => {
    forceArcade(true);
    expect(ask(30, 2040)).toHaveLength(1);
    expect(ask(31, 2040)).toHaveLength(1);
    expect(ask(31, 2039)).toHaveLength(0);
  });
});
