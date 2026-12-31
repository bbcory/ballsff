import { describe, expect, it } from "vitest";
import { aboutFootball, aboutHoops } from "./about-him";

describe("a scout sentence about him", () => {
  it("size first when it stands out, then what he does best", () => {
    expect(aboutFootball({ p: "TE", ht: 77, wt: 250, a: { cth: 88, rte: 70 } })).toBe("A big target, soft hands.");
    expect(aboutFootball({ p: "RB", ht: 70, wt: 210, a: { spd: 92, elu: 85, pow: 60 } })).toBe("Real speed, hard to get a hand on.");
    expect(aboutHoops({ p: "SG", ht: 78, a: { tp: 90, pdf: 80, ins: 40 } as never })).toBe("Can really shoot, stays in front of his man.");
    expect(aboutFootball({ p: "K", ht: 72, wt: 190, a: {} })).toBe("");
  });
});
