import { describe, expect, it } from "vitest";

import type { LoreGame } from "@/lib/league-lore";
import { allPlay, careerSeasons, seasonBracket, seasonFinishes, seasonRecap, seasonSeeds, weeklyBoard } from "@/lib/history-season";

let n = 0;
const g = (week: number, home: string, away: string, hp: number, ap: number, extra: Partial<LoreGame> = {}): LoreGame => ({
  id: `2024-${week}-${n++}`, season: 2024, week, homeId: home, awayId: away, homePts: hp, awayPts: ap, playoff: false, box: false, ...extra,
});

// Six teams, 3 regular weeks. Final standings: A 3-0, B 2-1, C 2-1 (fewer PF), D 1-2, E 1-2, F 0-3.
const regular: LoreGame[] = [
  g(1, "A", "F", 120, 80), g(1, "B", "E", 110, 100), g(1, "C", "D", 90, 85),
  g(2, "A", "E", 115, 90), g(2, "B", "D", 100, 105), g(2, "C", "F", 95, 70),
  g(3, "A", "D", 130, 100), g(3, "B", "F", 125, 60), g(3, "E", "C", 99, 98),
];
// Six-team bracket: 1 and 2 have byes; week 4 = 3v6 and 4v5, week 5 = semis, week 6 = final.
const playoffs: LoreGame[] = [
  g(4, "C", "F", 100, 90, { playoff: true }), // 3 seed C beats 6 F
  g(4, "D", "E", 80, 95, { playoff: true }), // 5 seed E upsets 4 D
  g(5, "A", "E", 110, 111, { playoff: true }), // E stuns the 1 seed
  g(5, "B", "C", 120, 100, { playoff: true }),
  g(6, "B", "E", 130, 100, { playoff: true }), // B champion
  g(6, "A", "C", 90, 80, { playoff: true }), // third-place game between teams already out: not a bracket game
];
const games = [...regular, ...playoffs];

describe("history season views", () => {
  it("seeds come from the regular-season standings", () => {
    const s = seasonSeeds(games, 2024);
    expect(s.get("A")).toBe(1);
    expect(s.get("B")).toBe(2);
    expect(s.get("F")).toBe(6);
  });

  it("traces the bracket: byes, rounds named from the end, champion, third-place game left out", () => {
    const br = seasonBracket(games, 2024)!;
    expect(br.rounds.map((r) => r.label)).toEqual(["Quarterfinals", "Semifinals", "Championship"]);
    expect(br.rounds[0]!.byes.map((b) => b.team)).toEqual(["A", "B"]);
    expect(br.champion).toBe("B");
    expect(br.runnerUp).toBe("E");
    expect(br.size).toBe(6);
    expect(br.rounds[2]!.games).toHaveLength(1);
    // Better seed shown on top.
    expect(br.rounds[1]!.games.every((x) => (x.a.seed ?? 99) <= (x.b.seed ?? 99))).toBe(true);
    // Each semifinal sits next to the game that fed it: E came from the 4v5 game.
    const semis = br.rounds[1]!.games.map((x) => [x.a.team, x.b.team].sort().join(""));
    expect(semis).toEqual(["BC", "AE"]);
    // Seeds read from the bracket: a 6-team bracket is 8 slots with two byes, so 3v6 and 4v5 (pairs add to 9).
    expect(br.rounds[0]!.games.every((x) => (x.a.seed ?? 0) + (x.b.seed ?? 0) === 9)).toBe(true);
    expect(br.seeds.get("E")).toBe(5);
  });

  it("finishes: champion, runner-up, round lost in, missed playoffs", () => {
    const f = new Map(seasonFinishes(games, 2024).map((x) => [x.team, x]));
    expect(f.get("B")!.kind).toBe("champion");
    expect(f.get("E")!.kind).toBe("runner-up");
    expect(f.get("A")!.kind).toBe("semis");
    expect(f.get("A")!.label).toBe("Lost in semifinals");
    expect(f.get("D")!.kind).toBe("quarters");
    expect(f.get("F")!.kind).toBe("quarters");
  });

  it("an upset path still reads as the real bracket: seeds come from who met whom, not the standings tiebreak", () => {
    // Standings say D is 4th and E 5th, but suppose the import's tiebreak put E 4th: the bracket (C v F, D v E,
    // A meets the D/E winner) still decides. Swap who met A to the C/F side and the seeds swap with it.
    const swapped = [
      ...regular,
      g(4, "C", "F", 100, 90, { playoff: true }),
      g(4, "D", "E", 80, 95, { playoff: true }),
      g(5, "A", "C", 110, 100, { playoff: true }),
      g(5, "B", "E", 90, 120, { playoff: true }),
      g(6, "A", "E", 130, 100, { playoff: true }),
    ];
    const br = seasonBracket(swapped, 2024)!;
    // A (1) met C, so C/F is the 4v5 game; B (2) met E, so D/E is the 3v6 game.
    expect(br.seeds.get("A")).toBe(1);
    expect(br.seeds.get("C")).toBe(4);
    expect(br.seeds.get("F")).toBe(5);
    expect(br.seeds.get("D")).toBe(3);
    expect(br.seeds.get("E")).toBe(6);
    expect(br.champion).toBe("A");
  });

  it("missed playoffs in a four-team bracket", () => {
    const four = [...regular, g(4, "A", "D", 100, 90, { playoff: true }), g(4, "B", "C", 100, 90, { playoff: true }), g(5, "A", "B", 99, 101, { playoff: true })];
    const f = new Map(seasonFinishes(four, 2024).map((x) => [x.team, x]));
    expect(f.get("E")!.kind).toBe("missed");
    expect(f.get("B")!.kind).toBe("champion");
  });

  it("app seasons: consolation games are their own bracket and never decide the title", () => {
    const app = [
      ...regular,
      g(4, "A", "D", 100, 90, { playoff: true, round: "Semifinal", homeSeed: 1, awaySeed: 4 }),
      g(4, "B", "C", 100, 90, { playoff: true, round: "Semifinal", homeSeed: 2, awaySeed: 3 }),
      g(4, "E", "F", 70, 60, { playoff: true, consolation: true, round: "Consolation Final" }),
      g(5, "A", "B", 99, 101, { playoff: true, round: "Championship" }),
    ];
    const br = seasonBracket(app, 2024)!;
    expect(br.champion).toBe("B");
    expect(br.rounds.map((r) => r.label)).toEqual(["Semifinal", "Championship"]);
    expect(br.consolation).toHaveLength(1);
    expect(br.consolation[0]!.label).toBe("Consolation Final");
  });

  it("a season still being played keeps every live game and names no champion", () => {
    const live = [...regular, g(4, "A", "D", 100, 90, { playoff: true }), g(4, "B", "C", 100, 90, { playoff: true })];
    const br = seasonBracket(live, 2024, true)!;
    expect(br.champion).toBeNull();
    expect(br.rounds[0]!.games).toHaveLength(2);
  });

  it("all-play and luck", () => {
    const ap = new Map(allPlay(games, 2024).map((r) => [r.team, r]));
    // A had the top score every week: 15-0 all-play, 3 weekly highs, luck 0.
    expect(ap.get("A")!.w).toBe(15);
    expect(ap.get("A")!.highs).toBe(3);
    expect(ap.get("A")!.luck).toBe(0);
    // Wins and all-play are on the same number of games.
    for (const r of ap.values()) expect(r.w + r.l + r.t).toBe(15);
  });

  it("weekly board and recap", () => {
    const wb = weeklyBoard(games, 2024);
    expect(wb.map((w) => w.week)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(wb[3]!.playoff).toBe(true);
    const recap = seasonRecap(games, 2024, (id) => `Team ${id}`);
    const title = recap.find((r) => r.key === "title")!;
    expect(title.text).toContain("Team B won it as the 2 seed after a first-round bye");
    expect(title.text).toContain("beating Team C and Team E");
    expect(recap.some((r) => r.key === "blowout")).toBe(true);
  });

  it("career seasons carry the finish", () => {
    const c = careerSeasons(games, "B", null);
    expect(c[0]!.finish!.kind).toBe("champion");
    expect(c[0]!.w).toBe(2);
  });
});
