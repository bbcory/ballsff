import { describe, expect, it } from "vitest";
import { favoriteIdentities, resolveTeam } from "../src/lib/team-identity";

describe("resolveTeam", () => {
  it("matches codes, nicknames and full names", () => {
    expect(resolveTeam("CIN", "nfl")?.nick).toBe("Bengals");
    expect(resolveTeam("bengals")?.code).toBe("CIN");
    expect(resolveTeam("Cincinnati Bengals", "nfl")?.code).toBe("CIN");
    expect(resolveTeam("Lakers", "nba")?.code).toBe("LAL");
    expect(resolveTeam("GS", "nba")?.nick).toBe("Warriors");
    expect(resolveTeam("niners", "nfl")?.code).toBe("SF");
  });
  it("keeps sports apart and refuses guesses", () => {
    expect(resolveTeam("CHI", "nba")?.nick).toBe("Bulls");
    expect(resolveTeam("CHI", "nfl")?.nick).toBe("Bears");
    expect(resolveTeam("Kings", "nhl")).toBeNull();
    expect(resolveTeam("New York", "nfl")).toBeNull();
    expect(resolveTeam("", "nfl")).toBeNull();
    expect(resolveTeam("Pittsburgh", "nfl")?.nick).toBe("Steelers");
  });
  it("builds the decoration list from a profile", () => {
    expect(favoriteIdentities({ nba: "Thunder" }, "Bengals").map((t) => t.code)).toEqual(["CIN", "OKC"]);
    expect(favoriteIdentities({}, null)).toEqual([]);
  });
});
