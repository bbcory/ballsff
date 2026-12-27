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
  it("football's catch, tackles and steps are off", () => {
    expect([SWITCHES.catchTwo, SWITCHES.pads, SWITCHES.padsHard, SWITCHES.cleat]).toEqual([
      false,
      false,
      false,
      false,
    ]);
  });
});
