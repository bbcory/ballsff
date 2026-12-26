import { describe, expect, it } from "vitest";
import { bumpOf, landOf, sideOf } from "./bumps";

const at = (id: string, x: number, y: number, dir = 0) => ({ id, x, y, dir });

describe("two men up for one ball", () => {
  it("knows on which side the other one is, whichever way he faces", () => {
    const o = { x: 1, y: 0 };
    expect([0, Math.PI, Math.PI / 2, -Math.PI / 2].map((dir) => sideOf(at("a", 0, 0, dir), o))).toEqual(["right", "left", "front", "back"]);
  });
  it("gives each his own piece: shoulder to shoulder they mirror each other", () => {
    expect(bumpOf("air:bump:a:b:1", [at("a", 0, 0), at("b", 0.7, 0)]).map((t) => [t.who, t.id, t.flip])).toEqual([["a", "abSide", true], ["b", "abSide", false]]);
  });
  it("one over the other's back: bowed the one, folded the other", () => {
    expect(bumpOf("bump:a:b:2", [at("a", 0, 1), at("b", 0, 0)]).map((t) => t.id)).toEqual(["abBack", "abFront"]);
  });
  it("shows nothing for a brush, or for somebody who isn't there", () => {
    expect(bumpOf("bump:a:b:0", [at("a", 0, 0), at("b", 1, 0)])).toEqual([]);
    expect(bumpOf("bump:a:c:2", [at("a", 0, 0), at("b", 1, 0)])).toEqual([]);
  });
  it("comes down as he was hit, and leaves a clean landing and a fall to the jump", () => {
    expect(landOf("air:land:a:stumble", "right")).toEqual({ who: "a", id: "adStumble", flip: true, air: false });
    expect([landOf("land:a:fall", "front"), landOf("land:a:fall", "left")]).toEqual([null, null]);
    expect([landOf("land:a:clean", "left"), landOf("land:a:fall", null)]).toEqual([null, null]);
  });
});
