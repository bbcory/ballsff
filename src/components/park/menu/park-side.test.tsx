import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PARK_TEAMS } from "@/lib/park/game/teams";
import { FOOTBALL_TEAMS } from "@/lib/park/football/teams";
import { FOOTBALL_FIRST, FOOTBALL_RULES } from "./football-side";
import { nextUp, ParkSide } from "./park-side";

const no = () => undefined;
const page = (teams: typeof FOOTBALL_TEAMS | typeof PARK_TEAMS, o: Partial<Parameters<typeof ParkSide>[0]> = {}) =>
  renderToStaticMarkup(<ParkSide next={{ why: "Next up", name: teams[1]!.name, c: teams[1]!.c, line: teams[1]!.weakness, button: "Play", onPlay: no }} who={<i>him</i>} doors={[{ name: "Catch practice", line: "Run under it.", onOpen: no }]} teams={teams} record={{ [teams[0]!.id]: [2, 0], [teams[2]!.id]: [0, 1] }} onPlay={no} rules={FOOTBALL_RULES} first={null} {...o} />);
const order = (html: string, ...parts: string[]) => parts.map((p) => html.indexOf(p));
const words = (html: string) => html.replace(/<[^>]+>/g, " ").trim().split(/\s+/).length;

describe("Park's page", () => {
  it("is the same for both sports: the next game first, then him, the other doors, the eight teams, the rules", () => {
    for (const teams of [PARK_TEAMS, FOOTBALL_TEAMS]) {
      const at = order(page(teams), "Next up", ">Play<", "him", "Catch practice", "easiest first", `8. ${teams[7]!.name}`, FOOTBALL_RULES.slice(0, 20));
      expect(at.every((v) => v >= 0)).toBe(true);
      expect(at).toEqual([...at].sort((a, b) => a - b));
    }
  });
  it("says how to beat the next team, and before the first game what this is instead", () => {
    expect(page(FOOTBALL_TEAMS).split("</section>")[0]).toContain(FOOTBALL_TEAMS[1]!.weakness.split("'")[0]);
    const fresh = page(FOOTBALL_TEAMS, { first: FOOTBALL_FIRST }).split("</section>")[0]!;
    expect(fresh).toContain("First to 26");
    expect(fresh).not.toContain(FOOTBALL_TEAMS[1]!.weakness.split("'")[0]);
  });
  it("puts a game that was cut off where the next one stands, and only there", () => {
    const html = page(PARK_TEAMS, { cut: { line: "12 to 9, Deep End", onKeep: no }, court: { value: "cage", all: [{ id: "cage", name: "The Cage" }], onPick: no } });
    expect(html).toContain("Keep playing");
    expect(html).not.toContain("Next up");
    expect(html).not.toContain("The Cage");
  });
  it("has a game with a score to beat right after Play, and says the score instead of explaining it", () => {
    const one = { name: "One on one", line: "Catch it over him.", short: "Four balls.", unit: "points", best: 0, onOpen: no };
    const at = order(page(FOOTBALL_TEAMS, { feature: one }), ">Play<", "One on one", "Try it", "him</i>");
    expect(at.every((v) => v >= 0)).toBe(true);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    const played = page(FOOTBALL_TEAMS, { feature: { ...one, best: 22, prize: { name: "Gold gloves", at: 30 } } });
    expect(played).toContain("Your best: 22");
    expect(played).toContain("Beat it");
    expect(played).toContain("Gold gloves at 30");
    expect(played).toContain(">points<");
    expect(page(FOOTBALL_TEAMS, { feature: { ...one, best: 31, prize: { name: "Gold gloves", at: 30 } } })).not.toContain("at 30<");
  });
  it("stays short: what has to be read is under 190 words", () => {
    for (const teams of [PARK_TEAMS, FOOTBALL_TEAMS]) expect(words(page(teams))).toBeLessThan(190);
  });
  it("goes on after a win, stays after a loss", () => {
    const [a, b] = PARK_TEAMS.map((t) => t.id) as [string, string];
    expect(nextUp(PARK_TEAMS, a, { [a]: [1, 0] })).toEqual({ id: b, why: "Next up" });
    expect(nextUp(PARK_TEAMS, a, { [a]: [0, 1] }).id).toBe(a);
    expect(nextUp(PARK_TEAMS, "nobody", {})).toEqual({ id: a, why: "Start with" });
  });
  it("has the open bill before the advice, and how many of the eight he has beaten, for whoever can't see the dots", () => {
    const html = page(FOOTBALL_TEAMS, { next: { why: "Next up", name: FOOTBALL_TEAMS[1]!.name, line: "Get ahead early.", bill: "They beat you 26 to 22.", button: "Play", onPlay: no }, record: { [FOOTBALL_TEAMS[0]!.id]: [1, 0] } });
    expect(html.indexOf("They beat you 26 to 22.")).toBeGreaterThan(0);
    expect(html.indexOf("They beat you 26 to 22.")).toBeLessThan(html.indexOf("Get ahead early."));
    expect(html).toContain('aria-label="1 of 8 beaten"');
  });
});
