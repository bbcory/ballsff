import { describe, expect, it } from "vitest";
import { stand } from "@/lib/park/football/lot/game";
import { LOT_YOU } from "@/lib/park/football/you";
import { footIn, footOut, FOOT_MAN } from "./foot-man";

const LOOK = {
  skin: "#8d5524",
  head: "oval",
  face: { jaw: 0.4, nose: -0.2 },
  hair: { style: "fade", color: "#111111" },
  beard: { style: "none", color: "#111111" },
  shape: { chest: 1.05 },
  tattoos: { armL: "wave" },
};
const mine = () => {
  const p = stand();
  return {
    ...p,
    j: "17",
    ht: 74,
    wt: 205,
    a: { ...p.a, cth: (p.a.cth ?? 0) + 6, spd: (p.a.spd ?? 0) - 3 },
    look: LOOK,
  };
};

describe("a person's own football player over the line", () => {
  it("what one phone says arrives as the same man on the other, under the room's id and name", () => {
    const said = JSON.parse(JSON.stringify(footOut(mine() as never)));
    const got = footIn(said, "guest", "Sam")!;
    expect(got).not.toBeNull();
    expect([got.id, got.n, got.j, got.ht, got.wt]).toEqual(["guest", "Sam", "17", 74, 205]);
    expect(got.a).toEqual(mine().a);
    expect(got.look).toEqual(LOOK);
    // Checked twice it is the same thing: both phones build the very same man.
    expect(JSON.stringify(footIn(said, "guest", "Sam"))).toBe(JSON.stringify(got));
    // The stand-in himself passes too.
    expect(footIn(footOut(stand()), "you", "Cory")?.a).toEqual(stand().a);
  });

  it("ratings nobody can have, a body nobody has, or junk: he is the stand-in instead, and nothing falls over", () => {
    const ok = footOut(mine() as never);
    const bad: unknown[] = [
      null,
      7,
      "x",
      [],
      { ...ok, a: { ...ok.a, spd: 99 } },
      { ...ok, a: { ...ok.a, cth: (stand().a.cth as number) + LOT_YOU.most + 1 } },
      { ...ok, a: { ...ok.a, extra: 80 } },
      { ...ok, a: Object.fromEntries(Object.entries(ok.a).slice(1)) },
      { ...ok, ht: 120 },
      { ...ok, wt: 20 },
      { ...ok, j: "<b>" },
      { ...ok, look: { ...LOOK, skin: "red" } },
      { ...ok, look: "none" },
      { ...ok, note: "x".repeat(FOOT_MAN.text) },
    ];
    for (const v of bad) expect(footIn(v, "guest", "Sam")).toBeNull();
  });

  it("a look carries only short plain words, colors and small numbers", () => {
    const got = footIn(
      {
        ...footOut(mine() as never),
        look: {
          ...LOOK,
          hair: { style: "fade", color: "#111111", tips: "javascript:alert(1)" },
          face: { jaw: 50 },
          "bad key": 1,
          deep: { a: { b: 1 } },
        },
      },
      "guest",
      "Sam",
    )!;
    const look = got.look as unknown as Record<string, Record<string, unknown>>;
    expect(look["hair"]).toEqual({ style: "fade", color: "#111111" });
    expect(look["face"]).toEqual({ jaw: 3 });
    expect(look["bad key"]).toBeUndefined();
    expect(look["deep"]).toEqual({});
  });
});
