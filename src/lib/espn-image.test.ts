import { describe, expect, it } from "vitest";
import { smallEspnImage } from "./espn-image";

describe("smallEspnImage", () => {
  it("shrinks headshots with the headshot shape", () => {
    expect(smallEspnImage("https://a.espncdn.com/i/headshots/nfl/players/full/3139477.png", 36))
      .toBe("https://a.espncdn.com/combiner/i?img=/i/headshots/nfl/players/full/3139477.png&w=72&h=52&scale=crop&cquality=80");
  });
  it("shrinks team logos as squares without cropping", () => {
    expect(smallEspnImage("https://a.espncdn.com/i/teamlogos/nfl/500/kc.png", 24))
      .toBe("https://a.espncdn.com/combiner/i?img=/i/teamlogos/nfl/500/kc.png&w=48&h=48");
  });
  it("passes other images through untouched", () => {
    expect(smallEspnImage("https://midfield.mlbstatic.com/v1/people/1/spots/120", 40)).toBe("https://midfield.mlbstatic.com/v1/people/1/spots/120");
    expect(smallEspnImage("https://a.espncdn.com/combiner/i?img=/i/x.png&w=10", 40)).toBe("https://a.espncdn.com/combiner/i?img=/i/x.png&w=10");
    expect(smallEspnImage(null, 40)).toBe("");
  });
});
