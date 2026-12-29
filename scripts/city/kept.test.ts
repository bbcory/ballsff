import { describe, expect, it } from "vitest";
import { kept } from "./kept";

/** A window around the town's page, with makings of its own so we can see whose the kept numbers are. */
const around = () => {
  class Bytes extends Uint8Array {}
  return { Map, Array, Uint8Array: Bytes };
};

describe("numbers kept between two visits", () => {
  it("are worked out once, handed out as copies, and held as the outer window's own", () => {
    const parent = around();
    let worked = 0;
    const make = () => (worked++, [new Uint8Array([1, 2, 3])]);
    const first = kept("wall", make, { parent });
    first[0]![0] = 9;
    const second = kept("wall", make, { parent });
    second[0]![1] = 9;
    expect([worked, [...kept("wall", make, { parent })[0]!]]).toEqual([1, [1, 2, 3]]);
    expect((parent as { BB_KEPT?: Map<string, Uint8Array[]> }).BB_KEPT!.get("wall")![0]).toBeInstanceOf(parent.Uint8Array);
  });
  it("are worked out each time where there is no window around the page", () => {
    let worked = 0;
    const alone: { parent?: unknown } = {};
    alone.parent = alone;
    for (let i = 0; i < 2; i++) kept("wall", () => (worked++, [new Uint8Array(1)]), alone);
    expect(worked).toBe(2);
  });
});
