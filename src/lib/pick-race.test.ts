import { describe, expect, it } from "vitest";

import { buildPickRace, provisionalStandings, type PickRaceInput, type RaceTeam } from "./pick-race";

const team = (id: string, wins: number, losses: number, pointsFor: number): RaceTeam => ({ id, name: `Team ${id}`, logo: null, wins, losses, ties: 0, pointsFor });
// Best first. A–D hold the four playoff spots.
const teams = [team("A", 9, 2, 1500), team("B", 8, 3, 1450), team("C", 7, 4, 1400), team("D", 6, 5, 1350), team("E", 5, 6, 1300), team("F", 3, 8, 1200), team("G", 2, 9, 1250), team("H", 1, 10, 1100)];
const totals = Object.fromEntries(teams.map((t) => [t.id, { pf: t.pointsFor, maxPf: t.pointsFor + 150, adjustedPf: t.pointsFor }]));
// G scores more than its record says: under max PF it sits behind F.
totals.G = { pf: 1250, maxPf: 1420, adjustedPf: 1250 };
totals.F = { pf: 1200, maxPf: 1340, adjustedPf: 1200 };
totals.H = { pf: 1100, maxPf: 1260, adjustedPf: 1100 };
totals.E = { pf: 1300, maxPf: 1460, adjustedPf: 1300 };
const base: PickRaceInput = { rule: "max_pf", teams, playoffTeams: 4, totals, live: null, liveGames: [], lotteryWeight: 3 };

describe("race to the first pick", () => {
  it("max PF: lowest max potential points leads, every team is listed, playoff-spot teams separately", () => {
    const r = buildPickRace(base);
    expect(r.race.map((x) => x.teamId)).toEqual(["H", "F", "G", "E"]);
    expect(r.playoff.map((x) => x.teamId)).toEqual(["D", "C", "B", "A"]);
    expect(r.race.length + r.playoff.length).toBe(teams.length);
    expect(r.race[0]).toMatchObject({ pick: 1, gap: "", value: "1,260.0", inPlayoffSpot: false });
    expect(r.race[1]!.gap).toBe("+80.0");
    expect(r.playoff[0]!.pick).toBe(5);
    expect(r.live).toBe(false);
  });

  it("live scores move the race as they come in", () => {
    // H's roster is having a huge week; F's is quiet. H's max PF passes F's.
    const live = Object.fromEntries(teams.map((t) => [t.id, { pf: 60, best: 70 }]));
    live.H = { pf: 120, best: 175 };
    live.F = { pf: 40, best: 55 };
    const r = buildPickRace({ ...base, live, liveGames: [{ home: "H", away: "F" }] });
    expect(r.live).toBe(true);
    expect(r.race.map((x) => x.teamId).slice(0, 2)).toEqual(["F", "H"]);
    expect(r.race[0]).toMatchObject({ teamId: "F", move: 1, liveAdd: 55, value: "1,395.0" });
    expect(r.race[1]).toMatchObject({ teamId: "H", move: -1, liveAdd: 175 });
    // The record beside a points number is finished games only (H is losing right now, still 1-10).
    expect(r.race[1]!.record).toBe("1-10");
    // Benching your studs can't lower it: best possible counts even when the lineup scored less.
    expect(buildPickRace({ ...base, live: { ...live, H: { pf: 20, best: 175 } }, liveGames: [] }).race.find((x) => x.teamId === "H")!.liveAdd).toBe(175);
  });

  it("total points uses points scored; reverse standings uses the record with this week's games as they stand", () => {
    expect(buildPickRace({ ...base, rule: "points" }).race.map((x) => x.teamId)).toEqual(["H", "F", "G", "E"]);
    const rev = buildPickRace({ ...base, rule: "reverse" });
    expect(rev.race.map((x) => x.teamId)).toEqual(["H", "G", "F", "E"]);
    expect(rev.race[1]).toMatchObject({ value: "2-9", gap: "1 game" });
    // G is beating H right now: G moves to 3-9, still a worse record than F's 3-8, and H drops to 1-11.
    const live = Object.fromEntries(teams.map((t) => [t.id, { pf: 0, best: 0 }]));
    live.G = { pf: 90, best: 100 };
    live.H = { pf: 50, best: 80 };
    const now = buildPickRace({ ...base, rule: "reverse", live, liveGames: [{ home: "G", away: "H" }, { home: "A", away: "B" }] });
    expect(now.race.map((x) => `${x.teamId} ${x.record}`)).toEqual(["H 1-11", "G 3-9", "F 3-8", "E 5-6"]);
    // A–B hasn't started: no change for them.
    expect(now.playoff.find((x) => x.teamId === "A")!.record).toBe("9-2");
  });

  it("a team in a playoff spot shows where it would pick if it dropped out", () => {
    const low = { ...totals, D: { pf: 1350, maxPf: 1300, adjustedPf: 1350 } };
    const d = buildPickRace({ ...base, totals: low }).playoff.find((x) => x.teamId === "D")!;
    expect(d.inPlayoffSpot).toBe(true);
    // 1300 is behind H (1260) and ahead of F (1340).
    expect(d.ifOut).toBe(2);
    expect(buildPickRace(base).race[0]!.ifOut).toBeNull();
  });

  it("lottery shows odds that add to 100 with the worst team highest", () => {
    const r = buildPickRace({ ...base, rule: "lottery" });
    const odds = r.race.map((x) => x.odds ?? 0);
    expect(odds.reduce((s, x) => s + x, 0)).toBeCloseTo(100, 0);
    expect(odds[0]).toBeGreaterThan(odds[odds.length - 1]!);
    expect(r.playoff.every((x) => x.odds === null)).toBe(true);
  });

  it("a decided order is shown as is", () => {
    const fixed = ["G", "H", "F", "E", "D", "C", "B", "A"];
    const r = buildPickRace({ ...base, rule: "toilet_bowl", fixedOrder: fixed, fixedPlayoffIds: ["A", "B", "C", "D"] });
    expect(r.race.map((x) => x.teamId)).toEqual(["G", "H", "F", "E"]);
    expect(r.race.every((x) => x.move === 0)).toBe(true);
  });

  it("provisional standings ignore games nobody has played in", () => {
    const same = provisionalStandings(teams, Object.fromEntries(teams.map((t) => [t.id, { pf: 0, best: 0 }])), [{ home: "A", away: "H" }]);
    expect(same.map((t) => `${t.id}${t.wins}`)).toEqual(teams.map((t) => `${t.id}${t.wins}`));
  });
});
