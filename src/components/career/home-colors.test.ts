import { describe, expect, it } from "vitest";
import { headerRoom, light } from "./home-colors";

const onIt = (room: string) => 1.05 / (light(room) + 0.05);

describe("the home's room", () => {
  const teams: [string, string][] = [["#ffffff", "#5b2a86"], ["#f7d117", "#1b1b1b"], ["#000000", "#c9a227"], ["#ff6a00", "#00e5d1"], ["#ffffff", "#f4f4f2"], ["nonsense", ""]];
  it("carries white words for any team", () => {
    for (const [c, c2] of teams) expect(onIt(headerRoom(c, c2).room)).toBeGreaterThanOrEqual(4.5);
  });
  it("keeps a team color that is already dark", () => {
    expect(headerRoom("#1d4f91", "#f2c230").room).toBe("#1d4f91");
    expect(headerRoom("#e9ebef", "#5b2a86").room).toBe("#5b2a86");
  });
});
