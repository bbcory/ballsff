import { describe, expect, it } from "vitest";
import { simulateOdds, type OddsTeam } from "../src/lib/playoff-odds";
import { gameMeaning, headlineFor, rootingGuide, stakesChip, stakesLabel } from "../src/lib/season-implications";

function team(id: string, scores: number[], strength: number): OddsTeam {
  return { id, name: id.toUpperCase(), weekly: new Map(scores.map((s, i) => [i + 1, s])), strength };
}

/** 6 teams, 8 regular weeks, 4 make it; week 7 is in progress. */
function league() {
  const teams = [
    team("a", [130, 125, 140, 120, 135, 128], 130), // strong
    team("b", [120, 118, 125, 122, 119, 121], 120),
    team("c", [110, 115, 108, 112, 118, 109], 112),
    team("d", [105, 100, 112, 104, 108, 101], 105),
    team("e", [98, 102, 95, 99, 104, 100], 99),
    team("f", [85, 90, 88, 92, 87, 86], 86), // weak
  ];
  const ids = teams.map((t) => t.id);
  const games: { week: number; a: string; b: string }[] = [];
  // Round robin-ish: rotate pairings each week.
  for (let w = 1; w <= 8; w++) {
    const r = [...ids];
    for (let k = 0; k < w; k++) r.push(r.splice(1, 1)[0]!);
    for (let i = 0; i < 3; i++) games.push({ week: w, a: r[i]!, b: r[5 - i]! });
  }
  return simulateOdds({ teams, games, currentWeek: 7, regularWeeks: 8, fieldSize: 4, sims: 3000, seed: 7 });
}

describe("simulateOdds implications", () => {
  it("returns one implication per current-week game, sorted by stakes", () => {
    const res = league();
    expect(res.implications).toHaveLength(3);
    for (let i = 1; i < res.implications.length; i++) expect(res.implications[i - 1]!.stakes).toBeGreaterThanOrEqual(res.implications[i]!.stakes);
    for (const g of res.implications) {
      expect(g.week).toBe(7);
      expect(Object.keys(g.ifA)).toHaveLength(6);
      expect(g.aWinPct).toBeGreaterThan(0);
      expect(g.aWinPct).toBeLessThan(100);
    }
  });

  it("conditional odds bracket the unconditional odds and favour the winner", () => {
    const res = league();
    const by = new Map(res.teams.map((t) => [t.id, t]));
    for (const g of res.implications) {
      for (const id of [g.a, g.b]) {
        const win = id === g.a ? g.ifA[id]! : g.ifB[id]!;
        const lose = id === g.a ? g.ifB[id]! : g.ifA[id]!;
        const now = by.get(id)!.playoffPct;
        expect(win.playoffPct).toBeGreaterThanOrEqual(lose.playoffPct);
        expect(Math.min(win.playoffPct, lose.playoffPct) - 0.1).toBeLessThanOrEqual(now);
        expect(Math.max(win.playoffPct, lose.playoffPct) + 0.1).toBeGreaterThanOrEqual(now);
      }
    }
  });

  it("matches the per-team ifWin / ifLose numbers", () => {
    const res = league();
    for (const t of res.teams) {
      const g = res.implications.find((x) => x.a === t.id || x.b === t.id)!;
      const mine = t.id === g.a ? [g.ifA[t.id]!.playoffPct, g.ifB[t.id]!.playoffPct] : [g.ifB[t.id]!.playoffPct, g.ifA[t.id]!.playoffPct];
      expect(mine[0]).toBe(t.ifWin);
      expect(mine[1]).toBe(t.ifLose);
    }
  });

  it("has no implications once the regular season is over", () => {
    const teams = [team("a", [100, 110], 100), team("b", [90, 95], 90)];
    const res = simulateOdds({ teams, games: [{ week: 1, a: "a", b: "b" }, { week: 2, a: "b", b: "a" }], currentWeek: 3, regularWeeks: 2, fieldSize: 2, sims: 200 });
    expect(res.implications).toEqual([]);
  });
});

describe("gameMeaning", () => {
  it("describes both sides and who else cares, in either team order", () => {
    const res = league();
    const g = res.implications[0]!;
    const m = gameMeaning(res, g.a, g.b)!;
    const flipped = gameMeaning(res, g.b, g.a)!;
    expect(m.home.id).toBe(g.a);
    expect(m.away.id).toBe(g.b);
    expect(flipped.home.id).toBe(g.b);
    expect(m.home.ifWin).toBe(flipped.away.ifWin);
    expect(m.homeWinPct + flipped.homeWinPct).toBeCloseTo(100, 0);
    expect(m.stakesRank).toBe(1);
    expect(m.stakesLabel).toBeDefined();
    for (const b of m.bystanders) {
      expect([g.a, g.b]).toContain(b.wants);
      expect(b.gain).toBeGreaterThanOrEqual(0.5);
      expect(b.id).not.toBe(g.a);
      expect(b.id).not.toBe(g.b);
    }
    expect(m.home.headline).toBeTruthy();
  });

  it("returns null for a game that isn't this week", () => {
    const res = league();
    expect(gameMeaning(res, "zz", "yy")).toBeNull();
  });
});

describe("rootingGuide", () => {
  it("skips my own game and ranks the others by how much they move my odds", () => {
    const res = league();
    const me = res.teams.find((t) => t.status === "alive")!;
    const picks = rootingGuide(res, me.id);
    expect(picks).toHaveLength(2);
    for (const p of picks) {
      expect(p.a).not.toBe(me.id);
      expect(p.b).not.toBe(me.id);
      if (p.rootFor) expect([p.a, p.b]).toContain(p.rootFor);
      else expect(p.gain).toBeLessThan(0.5);
    }
    expect(picks[0]!.gain).toBeGreaterThanOrEqual(picks[1]!.gain);
  });

  it("is empty for clinched or eliminated teams", () => {
    const res = league();
    const done = res.teams.find((t) => t.status !== "alive");
    if (done) expect(rootingGuide(res, done.id)).toEqual([]);
    expect(rootingGuide(res, "nobody")).toEqual([]);
  });
});

describe("plain-language reads", () => {
  const base = { now: 50, byeIfWin: 0, byeIfLose: 0, status: "alive" as const, weeksLeft: 3 };
  it("names win-and-in and lose-and-out", () => {
    expect(headlineFor({ ...base, ifWin: 100, ifLose: 60 })).toBe("Win and they're in.");
    expect(headlineFor({ ...base, ifWin: 40, ifLose: 0 })).toBe("Lose and the season is over.");
    expect(headlineFor({ ...base, ifWin: 0, ifLose: 0 })).toMatch(/Needs help/);
  });
  it("scales with the swing", () => {
    expect(headlineFor({ ...base, ifWin: 80, ifLose: 30 })).toMatch(/must-win/);
    expect(headlineFor({ ...base, ifWin: 60, ifLose: 55 })).toMatch(/Early days/);
  });
  it("talks about the bye once a team has clinched", () => {
    expect(headlineFor({ ...base, status: "clinched", ifWin: 100, ifLose: 100, byeIfWin: 100, byeIfLose: 70 })).toMatch(/locks up a bye/);
  });
  it("labels stakes by league size", () => {
    expect(stakesLabel(80, 12)).toBe("Huge");
    expect(stakesLabel(40, 12)).toBe("Big");
    expect(stakesLabel(15, 12)).toBe("Medium");
    expect(stakesLabel(5, 12)).toBe("Low");
  });
  it("chips", () => {
    const side = { id: "a", name: "A", record: "4-2", now: 70, ifWin: 100, ifLose: 55, swing: 45, byeNow: 0, byeIfWin: 0, byeIfLose: 0, champIfWin: 10, champIfLose: 8, seedIfWin: 2, seedIfLose: 4, headline: "", status: "alive" as const };
    expect(stakesChip(side)).toBe("Win and in");
    expect(stakesChip({ ...side, ifWin: 90, ifLose: 0 })).toBe("Lose and out");
    expect(stakesChip({ ...side, ifWin: 90, ifLose: 40, swing: 50 })).toBe("Must win");
    expect(stakesChip({ ...side, ifWin: 60, ifLose: 55, swing: 5 })).toBeNull();
    expect(stakesChip({ ...side, status: "eliminated" })).toBe("Eliminated");
  });
});

describe("what-if picks", () => {
  it("forcing a result matches that side's conditional odds", () => {
    const base = league();
    const g = base.implications[0]!;
    // Re-run the same league with A forced to win this week's game.
    const teams = [
      team("a", [130, 125, 140, 120, 135, 128], 130),
      team("b", [120, 118, 125, 122, 119, 121], 120),
      team("c", [110, 115, 108, 112, 118, 109], 112),
      team("d", [105, 100, 112, 104, 108, 101], 105),
      team("e", [98, 102, 95, 99, 104, 100], 99),
      team("f", [85, 90, 88, 92, 87, 86], 86),
    ];
    const ids = teams.map((t) => t.id);
    const games: { week: number; a: string; b: string }[] = [];
    for (let w = 1; w <= 8; w++) {
      const r = [...ids];
      for (let k = 0; k < w; k++) r.push(r.splice(1, 1)[0]!);
      for (let i = 0; i < 3; i++) games.push({ week: w, a: r[i]!, b: r[5 - i]! });
    }
    const forced = simulateOdds({ teams, games, currentWeek: 7, regularWeeks: 8, fieldSize: 4, sims: 6000, seed: 11, forced: [{ week: 7, winner: g.b, loser: g.a }] });
    const fb = forced.teams.find((t) => t.id === g.b)!;
    // The forced side never loses this game in the sims.
    expect(fb.ifLose).toBeNull();
    expect(Math.abs(fb.playoffPct - g.ifB[g.b]!.playoffPct)).toBeLessThan(6);
    const fg = forced.implications.find((x) => (x.a === g.a && x.b === g.b) || (x.a === g.b && x.b === g.a))!;
    expect(fg.a === g.b ? fg.aWinPct : 100 - fg.aWinPct).toBe(100);
  });

  it("ignores picks for unknown teams", () => {
    const res = simulateOdds({ teams: [team("a", [100], 100), team("b", [90], 90)], games: [{ week: 1, a: "a", b: "b" }, { week: 2, a: "a", b: "b" }], currentWeek: 2, regularWeeks: 2, fieldSize: 1, sims: 500, forced: [{ week: 2, winner: "zz", loser: "a" }] });
    expect(res.teams).toHaveLength(2);
  });
});
