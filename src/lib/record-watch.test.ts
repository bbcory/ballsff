import { describe, expect, it } from "vitest";

import type { LoreGame } from "./league-lore";
import { currentH2HStreak, recordWatch, type LiveTeam } from "./record-watch";

let n = 0;
const game = (season: number, week: number, homeId: string, homePts: number, awayId: string, awayPts: number): LoreGame =>
  ({ id: `g${n++}`, season, week, homeId, awayId, homePts, awayPts, playoff: false, box: false });

// 12 past games; A's best is 140, league high is 160 by B; B has beaten A 3 straight.
const history: LoreGame[] = [
  game(2024, 1, "A", 140, "B", 120),
  game(2024, 2, "B", 160, "C", 100),
  game(2024, 3, "A", 110, "C", 90),
  game(2024, 4, "C", 95, "D", 100),
  game(2025, 1, "B", 120, "A", 100),
  game(2025, 2, "A", 101, "D", 99),
  game(2025, 3, "C", 105, "D", 102),
  game(2025, 4, "A", 99, "B", 130),
  game(2025, 5, "D", 111, "C", 112),
  game(2025, 6, "B", 125, "A", 120),
  game(2025, 7, "A", 112, "C", 111),
  game(2025, 8, "D", 108, "B", 104),
];
const names: Record<string, string> = { A: "Aces", B: "Bombers", C: "Cats", D: "Dogs" };
const nameOf = (id: string) => names[id] ?? id;
const team = (id: string, actual: number, liveProjected: number, remaining: number, oppId: string | null): LiveTeam =>
  ({ id, name: nameOf(id), actual, liveProjected, remaining, oppId });

describe("record watch", () => {
  it("counts the current head-to-head streak", () => {
    expect(currentH2HStreak(history, "B", "A")).toBe(3);
    expect(currentH2HStreak(history, "A", "B")).toBe(0);
  });

  it("flags a team on pace for the league record", () => {
    const items = recordWatch(history, [team("C", 110, 165, 3, "D"), team("D", 40, 90, 5, "C")], nameOf);
    expect(items.map((i) => i.kind)).toEqual(["league_high_near"]);
    expect(items[0]!.body).toContain("The league record is 160 (Bombers, 2024 week 2)");
    expect(items[0]!.notify).toEqual([]);
  });

  it("calls the record broken once the actual passes it", () => {
    const items = recordWatch(history, [team("C", 161.4, 170, 0, null)], nameOf);
    expect(items[0]?.kind).toBe("league_high_broken");
  });

  it("ignores big projections before real progress", () => {
    expect(recordWatch(history, [team("C", 20, 170, 9, null)], nameOf)).toEqual([]);
  });

  it("tells only the owner about a personal best", () => {
    const items = recordWatch(history, [team("A", 100, 150, 2, null)], nameOf);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ kind: "personal_best", notify: ["A"] });
  });

  it("warns both teams when a 3-game streak is about to end", () => {
    const items = recordWatch(history, [team("A", 60, 115, 4, "B"), team("B", 50, 100, 4, "A")], nameOf);
    const streak = items.find((i) => i.kind === "streak_end");
    expect(streak?.notify).toEqual(["A", "B"]);
    expect(streak?.body).toContain("Bombers has beaten Aces 3 straight");
  });

  it("stays quiet for leagues without enough history", () => {
    expect(recordWatch(history.slice(0, 3), [team("C", 200, 220, 1, null)], nameOf)).toEqual([]);
  });
});
