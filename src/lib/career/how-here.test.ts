import { describe, expect, it } from "vitest";
import type { CareerSave } from "./contract";
import { howHere } from "./how-here";

const save = (world: object, facts: object[] = [], sport = "nfl") => ({ sport, world, facts }) as unknown as CareerSave;
const hs = { offers: ["ALA", "OSU"], signed: "OSU", spot: { OSU: 5 }, run: { games: [{ home: false, vs: { name: "Bulls" }, res: { won: true, us: 28, them: 7, line: "312 yds, 3 TD" } }, { home: true, vs: { name: "Hawks" } }] } };

describe("how you got here", () => {
  it("a new career with nothing done yet has no page at all", () => expect(howHere(save({}))).toEqual([]));
  it("shows what the save has, in order, and never an empty part", () => {
    const parts = howHere(save({ hs }, [
      { k: "commit", v: "OSU", t: "Signed with Ohio State", s: 2027 },
      { k: "draft.pick", v: 12, t: "Drafted No. 12" },
      { k: "draft.round", v: 1 },
      { k: "contract", v: 4, t: "Signed his rookie deal: four years" },
      { k: "team", v: "CHI", t: "Joined the Bears", s: 2030 },
    ]));
    expect(parts.map((p) => p.id)).toEqual(["school", "offers", "signing", "chart", "draft", "contracts", "teams"]);
    expect(parts.every((p) => p.lines.length > 0)).toBe(true);
    expect(parts[0]!.lines).toEqual([{ what: "at Bulls", num: "W 28-7", note: "312 yds, 3 TD" }]);
    expect(parts[3]!.lines[0]!.num).toBe("5th");
    expect(parts[4]!.lines[0]).toEqual({ what: "Drafted No. 12", num: "No. 12", note: "Round 1" });
  });
  it("an old save without the recruiting record, and a basketball one, still show theirs", () => {
    expect(howHere(save({ hs: { ...hs, offers: [], run: { games: [] } } })).map((p) => p.id)).toEqual(["chart"]);
    expect(howHere(save({ hs }, [{ k: "draft.undrafted", t: "Went undrafted", s: 2028 }], "nba")).map((p) => p.id)).toEqual(["draft"]);
  });
});
