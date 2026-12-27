import { describe, expect, it } from "vitest";
import type { CareerSave } from "@/lib/career/contract";
import { TALE_FACES } from "@/lib/career/tale/faces";
import { modelOf, someone } from "./people";

const save = (sport: "nba" | "nfl", people: Record<string, { where: string }> = {}) => ({ seed: 5, player: { sport, age: 17, num: "7", look: TALE_FACES[0]!.look, body: { ht: 76, wt: 200, arm: 80, hand: "right" }, gear: {} }, tale: { people } }) as unknown as CareerSave;
const team = { c: "#7a1c2b", c2: "#f3e6cc", word: "HOME" };
const drawn = (s: CareerSave, id: string, name: string, street = false) => modelOf(someone(s, id, name, team.c), s.player, team, street);

describe("who stands in a scene", () => {
  it("the coach, the reporter and the college's man are themselves, in clothes and never in pads", () => {
    const s = save("nfl", { "coach.hs": { where: "team" } });
    for (const [id, name] of [["coach.hs", "Coach Moss"], ["writer", "Dana Mercer"], ["dunn", "Coach Dunn"], ["friend.mom", "Ms. Reyes"], ["parent", "Mom"]] as const) {
      const { model } = drawn(s, id, name);
      expect([model.sport, !!model.gear["home"]!["clTop"]], id).toEqual(["nba", true]);
    }
    expect(drawn(s, "coach.hs", "Coach Moss").model.gear["home"]!["bodyC"] ?? JSON.stringify(drawn(s, "coach.hs", "Coach Moss").model.gear["home"])).toContain(team.c);
  });
  it("players are in uniform where the game is, in his colors when they are on his team, and in their own clothes away from it", () => {
    const s = save("nfl", { friend: { where: "team" }, tull: { where: "other" } });
    const [f, t] = [drawn(s, "friend", "Gus Pearce"), drawn(s, "tull", "Emory Tull")];
    expect([f.model.sport, f.model.num, f.model.gear["home"]!["clTop"], f.colors.c]).toEqual(["nfl", "27", undefined, team.c]);
    expect([t.model.sport, t.model.num, t.colors.c === team.c]).toEqual(["nfl", "1", false]);
    expect(drawn(s, "friend", "Gus Pearce", true).model.gear["home"]!["clTop"]).toBeTruthy();
    expect(f.model.look.hair.style).toBe("curlfringe");
  });
});
