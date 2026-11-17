/**
 * Full replay of the real 2025–26 NFL playoffs (Jan 10 – Feb 8, 2026) through
 * the Playoff League rules: the real field and seeds, every real game with its
 * kickoff and final score, a snake draft off the playoff board, and the league
 * clock stepped hour by hour from the draft to the week after the Super Bowl,
 * for every league size 4–10. Fantasy points are simulated per player (fixed
 * seed), but who plays, who's on bye and who's knocked out come from the real games.
 */
import { describe, expect, it } from "vitest";
import {
  MAX_TEAMS,
  MIN_TEAMS,
  PLAYOFF_POINTS,
  PLAYOFF_ROSTER,
  PLAYOFF_WEEKS,
  bracketPlan,
  bracketState,
  canAddPlayer,
  eliminated,
  expectedGames,
  finishedWeeks,
  playoffBoard,
  playoffDraftOrder,
  playoffPayouts,
  playoffWeekNow,
  playsInWeek,
  type FieldTeam,
  type NflPlayoffGame,
  type PlayoffWeek,
  type Scores,
} from "@/lib/playoff-league";

const FIELD: FieldTeam[] = [
  ...["DEN", "NE", "JAX", "PIT", "HOU", "BUF", "LAC"].map((team, i) => ({ team, conference: "AFC" as const, seed: i + 1 })),
  ...["SEA", "CHI", "PHI", "CAR", "LAR", "SF", "GB"].map((team, i) => ({ team, conference: "NFC" as const, seed: i + 1 })),
];

// Real games: kickoff in UTC (ET + 5), home team first.
const REAL: Array<NflPlayoffGame & { kickoff: string }> = [
  { week: 19, kickoff: "2026-01-10T21:30:00Z", home: "CAR", away: "LAR", homeScore: 31, awayScore: 34 },
  { week: 19, kickoff: "2026-01-11T01:00:00Z", home: "CHI", away: "GB", homeScore: 31, awayScore: 27 },
  { week: 19, kickoff: "2026-01-11T18:00:00Z", home: "JAX", away: "BUF", homeScore: 24, awayScore: 27 },
  { week: 19, kickoff: "2026-01-11T21:30:00Z", home: "PHI", away: "SF", homeScore: 19, awayScore: 23 },
  { week: 19, kickoff: "2026-01-12T01:00:00Z", home: "NE", away: "LAC", homeScore: 16, awayScore: 3 },
  { week: 19, kickoff: "2026-01-13T01:15:00Z", home: "PIT", away: "HOU", homeScore: 6, awayScore: 30 },
  { week: 20, kickoff: "2026-01-17T21:30:00Z", home: "DEN", away: "BUF", homeScore: 33, awayScore: 30 },
  { week: 20, kickoff: "2026-01-18T01:00:00Z", home: "SEA", away: "SF", homeScore: 41, awayScore: 6 },
  { week: 20, kickoff: "2026-01-18T20:00:00Z", home: "NE", away: "HOU", homeScore: 28, awayScore: 16 },
  { week: 20, kickoff: "2026-01-18T23:30:00Z", home: "CHI", away: "LAR", homeScore: 17, awayScore: 20 },
  { week: 21, kickoff: "2026-01-25T20:00:00Z", home: "DEN", away: "NE", homeScore: 7, awayScore: 10 },
  { week: 21, kickoff: "2026-01-25T23:30:00Z", home: "SEA", away: "LAR", homeScore: 31, awayScore: 27 },
  { week: 22, kickoff: "2026-02-08T23:30:00Z", home: "SEA", away: "NE", homeScore: 29, awayScore: 13 },
];

const H = 3_600_000;
/** What the app's games table looks like at a moment: games appear once the round before is set, final 4h after kickoff. */
function gamesAt(now: number) {
  const out: Array<{ week: number; status: string; kickoff: string; g: NflPlayoffGame }> = [];
  for (const w of PLAYOFF_WEEKS) {
    const prev = REAL.filter((g) => g.week === w - 1 || (w === 22 && g.week === 21));
    if (w > 19 && prev.some((g) => Date.parse(g.kickoff) + 4 * H > now)) break; // not scheduled yet
    for (const g of REAL.filter((x) => x.week === w)) {
      const final = Date.parse(g.kickoff) + 4 * H <= now;
      out.push({ week: w, kickoff: g.kickoff, status: final ? "post" : Date.parse(g.kickoff) <= now ? "in" : "pre", g: final ? g : { ...g, homeScore: null, awayScore: null } });
    }
  }
  return out;
}

// Seeded random so every run is identical.
function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 2 ** 32);
}

interface P { id: string; position: string; nflTeam: string; outlook: number }
function pool(): P[] {
  const r = rng(7);
  const shape: Record<string, Array<[number, number]>> = { QB: [[19, 4], [12, 2]], RB: [[15, 4], [9, 3], [5, 2]], WR: [[14, 4], [11, 3], [7, 2], [4, 2]], TE: [[9, 3], [4, 2]], K: [[8, 1]], DEF: [[7, 2]] };
  const out: P[] = [];
  for (const f of FIELD) for (const [pos, tiers] of Object.entries(shape)) tiers.forEach(([base, spread], i) => out.push({ id: `${f.team}-${pos}${i + 1}`, position: pos, nflTeam: f.team, outlook: Math.round((base + (r() - 0.5) * 2 * spread) * 10) / 10 }));
  return out;
}

const SLOTS = ["QB", "RB", "RB", "WR", "WR", "TE", "FLEX", "K", "DEF"] as const;
const ROUNDS = Object.values(PLAYOFF_ROSTER).reduce((a, b) => a + b, 0);

/** Snake draft off the playoff board; each team fills its starting slots first. */
function draft(order: string[], board: Array<{ player: P }>) {
  const rosters = new Map(order.map((t) => [t, [] as P[]]));
  const taken = new Set<string>();
  const need = (roster: P[], pos: string) => {
    const left = [...SLOTS] as string[];
    for (const p of roster) {
      const i = left.indexOf(p.position);
      if (i >= 0) left.splice(i, 1);
      else if (["RB", "WR", "TE"].includes(p.position) && left.includes("FLEX")) left.splice(left.indexOf("FLEX"), 1);
    }
    return left.includes(pos) || (["RB", "WR", "TE"].includes(pos) && left.includes("FLEX")) || roster.length >= SLOTS.length;
  };
  for (let r = 0; r < ROUNDS; r += 1) {
    const turn = r % 2 === 0 ? order : [...order].reverse();
    for (const t of turn) {
      const roster = rosters.get(t)!;
      const pick = board.find((b) => !taken.has(b.player.id) && need(roster, b.player.position)) ?? board.find((b) => !taken.has(b.player.id))!;
      taken.add(pick.player.id);
      roster.push(pick.player);
    }
  }
  return rosters;
}

/** A team's points in a week: best legal lineup from players whose NFL team actually played that week. */
function weekPoints(roster: P[], week: PlayoffWeek, out: Map<string, PlayoffWeek>, seed: number) {
  const r = rng(seed * 31 + week);
  const pts = roster.map((p) => ({ p, v: playsInWeek(p.nflTeam, week, FIELD, out) ? Math.max(0, Math.round(p.outlook * (0.4 + r() * 1.2) * 10) / 10) : 0 }));
  const used = new Set<string>();
  let total = 0;
  for (const slot of SLOTS) {
    const ok = (pos: string) => (slot === "FLEX" ? ["RB", "WR", "TE"].includes(pos) : pos === slot);
    const best = pts.filter((x) => !used.has(x.p.id) && ok(x.p.position)).sort((a, b) => b.v - a.v)[0];
    if (best) { used.add(best.p.id); total += best.v; }
  }
  return Math.round(total * 10) / 10;
}

const FINAL_OUT = eliminated(REAL);
const exp = expectedGames(FIELD);

describe("2025–26 replay: the real field and games", () => {
  it("knocks out the right teams in the right weeks", () => {
    expect([...FINAL_OUT.entries()].filter(([, w]) => w === 19).map(([t]) => t).sort()).toEqual(["CAR", "GB", "JAX", "LAC", "PHI", "PIT"]);
    expect([...FINAL_OUT.entries()].filter(([, w]) => w === 20).map(([t]) => t).sort()).toEqual(["BUF", "CHI", "HOU", "SF"]);
    expect([...FINAL_OUT.entries()].filter(([, w]) => w === 21).map(([t]) => t).sort()).toEqual(["DEN", "LAR"]);
    expect(FINAL_OUT.get("NE")).toBe(22);
    expect(FINAL_OUT.has("SEA")).toBe(false);
    expect(FINAL_OUT.size).toBe(13);
  });

  it("expected games add up to the 13 real games' 26 team-games", () => {
    let total = 0;
    const reach = { 19: 0, 20: 0, 21: 0, 22: 0 };
    for (const v of exp.values()) { total += v.games; for (const w of PLAYOFF_WEEKS) reach[w] += v.reach[w]; }
    expect(total).toBeCloseTo(26, 6);
    expect(reach[19]).toBeCloseTo(12, 6);
    expect(reach[20]).toBeCloseTo(8, 6);
    expect(reach[21]).toBeCloseTo(4, 6);
    expect(reach[22]).toBeCloseTo(2, 6);
    expect(exp.get("DEN")!.reach[19]).toBe(0);
    expect(exp.get("SEA")!.games).toBeGreaterThan(exp.get("GB")!.games);
  });

  it("only real teams playing that week score; byes and losers get nothing", () => {
    expect(playsInWeek("SEA", 19, FIELD, FINAL_OUT)).toBe(false); // bye
    expect(playsInWeek("SEA", 20, FIELD, FINAL_OUT)).toBe(true);
    expect(playsInWeek("GB", 19, FIELD, FINAL_OUT)).toBe(true); // lost that week, still played
    expect(playsInWeek("GB", 20, FIELD, FINAL_OUT)).toBe(false);
    expect(playsInWeek("NE", 22, FIELD, FINAL_OUT)).toBe(true);
    expect(playsInWeek("DEN", 22, FIELD, FINAL_OUT)).toBe(false);
    expect(playsInWeek("KC", 19, FIELD, FINAL_OUT)).toBe(false); // not in the field
    for (const w of PLAYOFF_WEEKS) {
      const playing = FIELD.filter((f) => playsInWeek(f.team, w, FIELD, FINAL_OUT)).length;
      expect(playing).toBe(REAL.filter((g) => g.week === w).length * 2);
    }
  });

  it("free agents: only teams still alive can be added, as each round ends", () => {
    const afterWc = eliminated(REAL.filter((g) => g.week === 19));
    expect(canAddPlayer("GB", FIELD, afterWc)).toBe(false);
    expect(canAddPlayer("SEA", FIELD, afterWc)).toBe(true);
    expect(canAddPlayer("BUF", FIELD, afterWc)).toBe(true);
    expect(canAddPlayer("KC", FIELD, afterWc)).toBe(false);
    expect(FIELD.filter((f) => canAddPlayer(f.team, FIELD, FINAL_OUT)).map((f) => f.team)).toEqual(["SEA"]);
  });

  it("the board only lists playoff players and drops knocked-out teams' players", () => {
    const players = [...pool(), { id: "KC-QB1", position: "QB", nflTeam: "KC", outlook: 25 }];
    const board = playoffBoard(players, FIELD, exp, { teamCount: 8, starters: { QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 1, K: 1, DEF: 1 } });
    expect(board.some((b) => b.player.nflTeam === "KC")).toBe(false);
    expect(board.find((b) => b.player.nflTeam === "DEN")!.wildCardBye).toBe(true);
    const later = playoffBoard(players, FIELD, expectedGames(FIELD, new Map(), eliminated(REAL.filter((g) => g.week === 19))), { teamCount: 8, starters: { QB: 1 } }, eliminated(REAL.filter((g) => g.week === 19)));
    expect(later.some((b) => b.player.nflTeam === "GB")).toBe(false);
  });
});

describe("2025–26 replay: the league clock", () => {
  const at = (iso: string) => {
    const now = Date.parse(iso);
    const g = gamesAt(now);
    const cur = playoffWeekNow(g, new Date(now));
    return { cur, done: finishedWeeks(cur, g) };
  };

  it("moves rounds at Tuesday 12 AM ET, holds over the Monday night game, and ends after the Super Bowl", () => {
    expect(at("2026-01-05T15:00:00Z")).toEqual({ cur: 19, done: [] }); // draft week
    expect(at("2026-01-13T04:00:00Z")).toEqual({ cur: 19, done: [] }); // Mon 11 PM ET, HOU@PIT still on
    expect(at("2026-01-13T05:10:00Z")).toEqual({ cur: 19, done: [] }); // past midnight, MNF not final yet: held
    expect(at("2026-01-13T05:30:00Z")).toEqual({ cur: 20, done: [19] }); // MNF final after Tuesday 12 AM: next round
    expect(at("2026-01-14T05:30:00Z")).toEqual({ cur: 20, done: [19] }); // Wed 12:30 AM ET
    expect(at("2026-01-20T05:30:00Z")).toEqual({ cur: 21, done: [19, 20] }); // Tue 12:30 AM ET
    expect(at("2026-01-27T05:30:00Z")).toEqual({ cur: 22, done: [19, 20, 21] });
    expect(at("2026-02-03T12:00:00Z")).toEqual({ cur: 22, done: [19, 20, 21] }); // the off week before the Super Bowl
    expect(at("2026-02-08T23:59:00Z")).toEqual({ cur: 22, done: [19, 20, 21] }); // Super Bowl on
    expect(at("2026-02-09T04:00:00Z")).toEqual({ cur: 22, done: [19, 20, 21, 22] }); // final
  });
});

describe("2025–26 replay: every league size", () => {
  for (let n = MIN_TEAMS; n <= MAX_TEAMS; n += 1) {
    it(`${n} teams: draft, four NFL rounds hour by hour, results and BB Points`, () => {
      const seeded = Array.from({ length: n }, (_, i) => `T${i + 1}`);
      const order = playoffDraftOrder(seeded);
      expect(order[0]).toBe(`T${n}`); // last seed picks first
      const board = playoffBoard(pool(), FIELD, exp, { teamCount: n, starters: { QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 1, K: 1, DEF: 1 } });
      const rosters = draft(order, board);
      const ids = [...rosters.values()].flat().map((p) => p.id);
      expect(new Set(ids).size).toBe(ids.length); // no player twice
      for (const r of rosters.values()) {
        expect(r).toHaveLength(ROUNDS);
        for (const pos of ["QB", "RB", "WR", "TE", "K", "DEF"]) expect(r.some((p) => p.position === pos)).toBe(true);
      }

      // Step the clock every 3 hours from draft week to after the Super Bowl, like the 15-minute job.
      const seen = new Map<string, { home: string; away: string; winner: string | null; weeks: string }>();
      const paidRefs = new Set<string>();
      let final: ReturnType<typeof bracketState> | null = null;
      for (let t = Date.parse("2026-01-08T12:00:00Z"); t <= Date.parse("2026-02-12T12:00:00Z"); t += 3 * H) {
        const g = gamesAt(t);
        const cur = playoffWeekNow(g, new Date(t));
        const done = finishedWeeks(cur, g);
        const outNow = eliminated(g.map((x) => x.g));
        const scores: Scores = new Map();
        for (const [team, roster] of rosters) {
          const row: Partial<Record<PlayoffWeek, number>> = {};
          for (const w of done) row[w] = weekPoints(roster, w, outNow, Number(team.slice(1)));
          scores.set(team, row);
        }
        const state = bracketState(seeded, scores, done);

        // Once a matchup is written it never changes teams, weeks or a decided winner (the writer never deletes games).
        for (const m of state.matchups) {
          const prev = seen.get(m.key);
          if (prev) {
            expect([m.home, m.away, m.weeks.join()]).toEqual([prev.home, prev.away, prev.weeks]);
            if (prev.winner) expect(m.winner).toBe(prev.winner);
          }
          seen.set(m.key, { home: m.home, away: m.away, winner: m.winner, weeks: m.weeks.join() });
        }
        for (const k of seen.keys()) expect(state.matchups.some((m) => m.key === k)).toBe(true);

        // Nobody plays two games in one week; the current week always has the bracket games it should.
        for (const w of PLAYOFF_WEEKS) {
          const teams = state.matchups.filter((m) => m.weeks.includes(w)).flatMap((m) => [m.home, m.away]);
          expect(new Set(teams).size).toBe(teams.length);
        }
        const roundNow = bracketPlan(n).rounds.findIndex((r) => r.weeks.includes(cur));
        expect(state.matchups.some((m) => m.kind === "bracket" && bracketPlan(n).rounds[roundNow]!.name === m.round)).toBe(true);

        // Payouts are only ever added, never changed (awardOnce by ref).
        for (const p of playoffPayouts("L", state)) paidRefs.add(p.ref);
        if (!state.places.length) expect(state.champion === null || done.length < 4).toBe(true);
        final = state;
      }

      const s = final!;
      const plan = bracketPlan(n);
      expect(s.champion).not.toBeNull();
      expect(s.runnerUp).not.toBeNull();
      expect(s.third).not.toBeNull();
      expect(s.mostPoints).not.toBeNull();
      expect(s.places).toHaveLength(n);
      expect(new Set(s.places).size).toBe(n);
      expect(s.places.slice(0, 3)).toEqual([s.champion, s.runnerUp, s.third]);

      // The champion won every bracket game it played; bracket games = teams - 1.
      const bracket = s.matchups.filter((m) => m.kind === "bracket");
      expect(bracket).toHaveLength(n - 1);
      expect(bracket.every((m) => m.winner)).toBe(true);
      expect(bracket.filter((m) => m.home === s.champion || m.away === s.champion).every((m) => m.winner === s.champion)).toBe(true);
      expect(bracket.filter((m) => m.round === plan.rounds.at(-1)!.name)).toHaveLength(1);

      // Winners really outscored (ties to the higher seed) over the matchup's weeks.
      const pts = (team: string, ws: PlayoffWeek[]) => ws.reduce((a, w) => a + weekPoints(rosters.get(team)!, w, FINAL_OUT, Number(team.slice(1))), 0);
      for (const m of s.matchups) {
        const h = pts(m.home, m.weeks), a = pts(m.away, m.weeks);
        expect(m.winner).toBe(h >= a ? m.home : m.away);
        expect(m.homeSeed).toBeLessThanOrEqual(m.awaySeed);
      }

      // BB Points: 75 per bracket win, 500/250/150, 150 Most points — each ref once.
      const pay = playoffPayouts("L", s);
      expect(new Set(pay.map((p) => p.ref)).size).toBe(pay.length);
      expect(pay.filter((p) => p.reason === "playoff_league_win")).toHaveLength(n - 1);
      const total = pay.reduce((a, p) => a + p.amount, 0);
      expect(total).toBe((n - 1) * PLAYOFF_POINTS.win + PLAYOFF_POINTS.champion + PLAYOFF_POINTS.runnerUp + PLAYOFF_POINTS.third + PLAYOFF_POINTS.mostPoints);
      expect([...paidRefs].sort()).toEqual(pay.map((p) => p.ref).sort());

      // Every team has a game (bracket, third place or consolation) in every week it isn't resting on a bye.
      for (const w of PLAYOFF_WEEKS) {
        const busy = new Set(s.matchups.filter((m) => m.weeks.includes(w)).flatMap((m) => [m.home, m.away]));
        const resting = new Set(plan.rounds.filter((r) => r.weeks.includes(w)).flatMap((r) => s.byes[r.name] ?? []));
        const idle = seeded.filter((t) => !busy.has(t) && !resting.has(t));
        expect(idle.length).toBeLessThanOrEqual(1); // odd count leaves one out
      }
    });
  }
});

describe("round names in week pickers", () => {
  it("names weeks 19–22 by round, everything else Week N", async () => {
    const { weekName, weekList } = await import("@/lib/week-label");
    expect(weekName(19)).toBe("Wild Card");
    expect(weekName(22)).toBe("Super Bowl");
    expect(weekName(7)).toBe("Week 7");
    expect(weekList({ first: 19, weeks: 22 })).toEqual([19, 20, 21, 22]);
    expect(weekList({ weeks: 14 })).toHaveLength(14);
  });
});
