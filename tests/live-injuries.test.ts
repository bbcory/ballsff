import { describe, expect, it } from "vitest";
import { injuryLabel, liveInjuryFeed, playInjuries } from "@/lib/live-injuries";

describe("live injuries", () => {
  it("reads team-tagged injury notes", () => {
    const [i] = playInjuries("J.Burrow pass short right to J.Chase for 2 yards (K.Winston). TEN-23-K.Winston was injured during the play.");
    expect(i).toEqual({ team: "TEN", jersey: "23", name: "K.Winston", status: "injured" });
    expect(injuryLabel(i!)).toBe("TEN-23-K.Winston was injured");
  });
  it("reads designations", () => {
    expect(playInjuries("Injury update: J.Latham is questionable to return.")[0]?.status).toBe("questionable");
    expect(playInjuries("T.Hill has been ruled out for the game.")[0]?.status).toBe("out");
  });
  it("ignores normal plays", () => {
    expect(playInjuries("J.Mixon right guard to CIN 40 for 4 yards (T.Brooks).")).toEqual([]);
  });
  it("keeps newest status and drops players who returned", () => {
    const feed = liveInjuryFeed([
      { text: "K.Winston has returned to the game." },
      { text: "J.Latham is questionable to return." },
      { text: "TEN-23-K.Winston was injured during the play." },
    ]);
    expect(feed.map((f) => f.name)).toEqual(["J.Latham"]);
  });
});

describe("live injuries without jersey", () => {
  it("keeps the team when the feed omits the number", () => {
    expect(playInjuries("ARZ-Z.Knight was injured during the play.")[0]).toEqual({ team: "ARZ", jersey: "", name: "Z.Knight", status: "injured" });
  });
});
