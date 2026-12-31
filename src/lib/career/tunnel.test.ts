import { describe, expect, it } from "vitest";
import { jersey, marks, waiting } from "./tunnel";

const line = (team: string, stats: Record<string, number> = {}) => ({ stage: "pro", team, stats, gp: 17, gs: 17 }) as never;
const people = [{ role: "coach", name: "Ray Boyd" }, { role: "friend", name: "Jamal Reed" }, { role: "rival", name: "Cole Tate" }];

describe("who is waiting", () => {
  it("is one person after a short career and the close ones after a long one", () => {
    const ties = { rel: { coach: 60, friend: 50, rival: -10, teammate: -5 }, parent: "Mom" as const };
    expect(waiting([], [line("A"), line("A")], people, ties).map((w) => w.who)).toEqual(["Mom"]);
    expect(waiting([], Array(6).fill(line("A")), people, ties).map((w) => w.who)).toEqual(["Mom", "Ray Boyd", "Jamal Reed"]);
  });
});

describe("numbers beside the records", () => {
  it("says how far he got", () => {
    const [yards] = marks("nfl", "QB", [line("A", { pyd: 45000 }), line("A", { pyd: 45000 })], []);
    expect([yards!.pct, yards!.holds, yards!.line]).toEqual([100, true, "Nobody has ever had more."]);
    expect(marks("nba", "PG", [line("A", { pts: 9000, reb: 100, ast: 200 })], [])[0]!.pct).toBe(21);
  });
});

describe("the jersey", () => {
  it("hangs for a great long stay only", () => {
    expect(jersey(Array(9).fill(line("Bay")), [], 60)).toEqual({ team: "Bay", seasons: 9 });
    expect(jersey(Array(9).fill(line("Bay")), [], 20)).toBeNull();
    expect(jersey([...Array(3).fill(line("Bay")), line("A")], [], 90)).toBeNull();
  });
});
