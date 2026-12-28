import { describe, expect, it } from "vitest";
import { airOf } from "./air";
import { FINISH, lookAt, plain } from "./town-day";
import { softened } from "./soft";

describe("dust in the sun", () => {
  it("is there by day, gone after dark and indoors, gold in the evening", () => {
    expect(airOf(plain(false)).much).toBeGreaterThan(0.9);
    expect(airOf(plain(true)).much).toBe(0);
    expect(airOf(plain(false), 1).much).toBe(0);
    const [noon, gold] = [airOf(lookAt(12)).warm, airOf(lookAt(18.8)).warm];
    expect(gold[0] / gold[2]).toBeGreaterThan(noon[0] / noon[2]);
  });
  it("never jumps from one moment to the next", () => {
    const flat = (h: number) => ((a) => [a.much, ...a.warm])(airOf(lookAt(h)));
    for (let h = 0; h < 24; h += 0.002) flat(h).forEach((v, i) => expect(Math.abs(v - flat(h + 0.002)[i]!)).toBeLessThan(0.02));
  });
  it("leaves the distance as it is: no haze in what the street is drawn with, none in the last pass", () => {
    const [v, f] = softened("void main() { gl_Position = vec4(1.0); }", "void main() { gl_FragColor = vec4(1.0); }");
    expect(v + f + FINISH).not.toMatch(/uAir|dazzle/);
  });
});
