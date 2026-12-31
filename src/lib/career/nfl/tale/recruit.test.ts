import { describe, expect, it } from "vitest";
import type { TaleNow } from "../../tale/types";
import { RECRUIT_MOMENTS } from "./recruit";

/** A college week for a man recruited like this. */
const now = (came: object | undefined, stage: "college" | "pro" = "college", res = 3) => {
  const games = Array.from({ length: 12 }, (_, i) => ({ vs: { ab: i === 3 ? "ALA" : "UTSA" }, res: i < res ? { won: false } : undefined }));
  const world = { stage, came, tale: { arcade: true }, hist: [], col: { years: 0, run: { games }, depth: ["me-1"], ab: "OSU" } };
  return { save: { world, player: { pos: "QB", id: "1" }, facts: [], seed: 1 }, tale: { seen: {}, people: {}, marks: {} }, stage, step: 50, games: res } as unknown as TaleNow;
};
const ids = (n: TaleNow) => RECRUIT_MOMENTS.filter((m) => m.if(n)).map((m) => m.id.replace("nfl.recruit.", ""));
const came = (o: object = {}) => ({ stars: 3, offers: 8, pulled: [] as string[], ab: "OSU", walkon: false, ...o });

describe("how he was recruited comes back", () => {
  it("a career without the record has none of it", () => expect(ids(now(undefined))).toEqual([]));
  it("each kind of recruit hears his own", () => {
    expect(ids(now(came({ stars: 5 })))).toEqual(["five-room", "five-loss"]);
    expect(ids(now(came({ pulled: ["ALA"] })))).toEqual(["pulled-before"]);
    expect(ids(now(came({ pulled: ["ALA"] }), "college", 4))).toEqual(["pulled-after"]);
    expect(ids(now(came({ ab: "UTSA", stars: 2 }), "college", 9))).toContain("small-home");
    expect(ids(now(came({ stars: 5 }), "pro"))).toEqual(["five-pro"]);
    expect(ids(now(came({ walkon: true, offers: 0 }), "pro"))).toEqual(["nobody-pro"]);
  });
  it("every one is told once, with short lines and nothing given away", () => {
    expect(RECRUIT_MOMENTS.length).toBeGreaterThanOrEqual(6);
    expect(RECRUIT_MOMENTS.length).toBeLessThanOrEqual(10);
    for (const m of RECRUIT_MOMENTS) {
      expect([m.end, m.do]).toEqual(["told", undefined]);
      for (const c of m.choices ?? []) expect(c.do).toBeUndefined();
    }
  });
});
