import { describe, expect, it } from "vitest";
import { jersey, marks, waiting } from "./tunnel";

const line = (team: string, stats: Record<string, number> = {}) => ({ stage: "pro", team, stats, gp: 17, gs: 17 }) as never;
const people = [{ role: "coach", name: "Ray Boyd" }, { role: "friend", name: "Jamal Reed" }, { role: "rival", name: "Cole Tate" }];

const years = (n: number) => Array.from({ length: n }, (_, i) => ({ stage: "pro", team: "A", stats: {}, gp: 17, gs: 17, season: 2030 + i }) as never);
const fact = (k: string, s: number, v?: string | number) => ({ k, s, at: 0, ...(v === undefined ? {} : { v }) }) as never;

describe("who is waiting", () => {
  const ties = { rel: { coach: 60, friend: 50, rival: 20, teammate: -5 }, parent: "Mom" as const };
  it("is only the parent after a short career, or when nothing happened", () => {
    expect(waiting([], years(2), people, ties).map((w) => w.who)).toEqual(["Mom"]);
    expect(waiting([], years(6), people, ties).map((w) => w.who)).toEqual(["Mom"]);
  });
  it("brings each one for something that happened, and says which year", () => {
    const out = waiting([fact("draft.pick", 2030, 186), fact("benched", 2031), fact("game.rival", 2033, "won"), fact("injury", 2032, "Sprained knee")], years(6), people, ties);
    expect(out.map((w) => w.who)).toEqual(["Mom", "Ray Boyd", "Jamal Reed", "Cole Tate"]);
    expect(out[0]!.line).toContain("Your third year, the sprained knee.");
    expect(out[1]!.line).toContain("your second year");
    expect(out[2]!.line).toContain("186th");
    expect(out[3]!.line).toContain("your fourth year");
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

describe("the harder rule for a hung number", () => {
  const stay = (n: number) => Array.from({ length: n }, () => ({ stage: "pro", team: "Portland Trail Blazers" }) as never);
  const stars = (n: number) => Array.from({ length: n }, () => ({ k: "allstar" }) as never);
  it("asks for eight seasons and three all-star years", () => {
    expect(jersey(stay(8), stars(3), 10, true)?.seasons).toBe(8);
    expect(jersey(stay(7), stars(5), 200, true)).toBeNull();
    expect(jersey(stay(12), stars(2), 200, true)).toBeNull();
  });
  it("leaves the older careers their own", () => {
    expect(jersey(stay(5), [], 80)?.seasons).toBe(5);
    expect(jersey(stay(9), [], 60)?.seasons).toBe(9);
  });
});
