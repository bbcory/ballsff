import { describe, expect, it } from "vitest";
import { kitFor, kitForDefense, turned } from "./draw";

const [A, B] = [{ c: "#0c5c66", c2: "#e87722", nick: "Bay", ab: "BB" }, { c: "#500000", c2: "#ffffff", nick: "Marsh", ab: "MA" }];
describe("the stadium for when the ball changes hands", () => {
  it("is known from the one on the field, both ways, whoever is at home", () => {
    for (const home of [A, B, undefined]) for (const [me, them] of [[A, B], [B, A]] as const) {
      const [off, def] = [kitFor(me, them, home), kitForDefense(me, them, home)];
      for (const [from, to] of [[off, def], [def, off]] as const) {
        const t = turned(from);
        expect({ ez: t.ez, ezName: t.ezName, own: t.own, swap: !!t.swap, oc: t.oc, dc: t.dc, mid: t.mid }).toEqual({ ez: to.ez, ezName: to.ezName, own: to.own, swap: !!to.swap, oc: to.oc, dc: to.dc, mid: to.mid });
      }
    }
  });
});
