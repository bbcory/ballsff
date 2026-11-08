import { describe, expect, it } from "vitest";
import { espnAthleteId, statusText } from "../src/lib/injury-report";

describe("ESPN injury report", () => {
  it("reads the athlete's ESPN id from the profile link, then the headshot", () => {
    expect(espnAthleteId({ links: [{ href: "https://www.espn.com/nfl/player/_/id/4262921/justin-jefferson" }] })).toBe("4262921");
    expect(espnAthleteId({ headshot: { href: "https://a.espncdn.com/i/headshots/nfl/players/full/4430027.png" } })).toBe("4430027");
    expect(espnAthleteId({ id: "15847" })).toBe("15847");
    expect(espnAthleteId({ links: [{ href: "https://www.espn.com/nfl/team/_/name/min" }] })).toBeNull();
    expect(espnAthleteId(undefined)).toBeNull();
  });

  it("handles a status given as text or as an object", () => {
    expect(statusText({ status: " Out " })).toBe("Out");
    expect(statusText({ status: { name: "Questionable" } })).toBe("Questionable");
    expect(statusText({ type: { description: "Doubtful" } })).toBe("Doubtful");
  });
});
