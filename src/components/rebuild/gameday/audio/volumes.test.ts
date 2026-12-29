import { levelOf } from "./level";
import { describe, expect, it } from "vitest";
import { setSlider, slider, volumeOf } from "./volumes";
import { SWITCHES } from "./switches";

describe("the sliders", () => {
  it("start in the middle, go from off to twice as loud, and take nothing else", () => {
    expect([volumeOf("game"), volumeOf("bed")]).toEqual([1, 1]);
    setSlider("bed", 0);
    setSlider("game", 100);
    expect([volumeOf("game"), volumeOf("bed")]).toEqual([2, 0]);
    setSlider("game", 700);
    expect(slider("game")).toBe(50);
    setSlider("bed", 50);
  });
  it("football's catch and tackles are heard quietly, its steps not at all", () => {
    expect([SWITCHES.catchTwo, SWITCHES.pads, SWITCHES.padsHard, SWITCHES.cleat]).toEqual([
      true,
      true,
      true,
      false,
    ]);
    for (const id of ["catchTwo", "pads", "padsHard"]) expect(levelOf(id)).toBeLessThan(0.5);
  });
});

describe("a finger on a slider", () => {
  it("goes from off to the most in steps of five, the knob's half left at each end", async () => {
    const { sliderAt } = await import("./volumes");
    expect([-20, 8, 108, 208, 500].map((x) => sliderAt(x, 216))).toEqual([0, 0, 50, 100, 100]);
  });
});
