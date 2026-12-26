import { describe, expect, it } from "vitest";
import { PARK_TEAMS } from "@/lib/park/game/teams";
import { SQUAD_NOW } from "./park-outfits";
import { TEAM_OUTFITS } from "./team-outfits";
import { outfitText, readOutfit } from "./wear";

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const apart = (a: string, b: string) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]!));
describe("what the Park teams wear", () => {
  it("dresses every man of every team, in pieces and colors we have", () => {
    expect(Object.keys(TEAM_OUTFITS).sort()).toEqual(PARK_TEAMS.map((t) => t.id).sort());
    for (const t of PARK_TEAMS) {
      expect(TEAM_OUTFITS[t.id]).toHaveLength(t.players.length);
      for (const o of TEAM_OUTFITS[t.id]!) expect(readOutfit(outfitText(o))).toEqual(o);
    }
  });
  it("is one color a team on top, and never your squad's", () => {
    const ours = Object.values(SQUAD_NOW).map((o) => o.topA);
    for (const three of Object.values(TEAM_OUTFITS)) {
      expect(new Set(three.map((o) => o.topA)).size).toBe(1);
      for (const c of ours) expect(apart(three[0].topA, c)).toBeGreaterThan(100);
      // A number or a pattern has to show.
      for (const o of three) if (o.number || o.topP !== "plain") expect(apart(o.topA, o.topB)).toBeGreaterThan(90);
    }
  });
  it("dresses no two teams alike", () => {
    expect(new Set(Object.values(TEAM_OUTFITS).map((t) => t.map((o) => outfitText(o)).join())).size).toBe(8);
  });
});
