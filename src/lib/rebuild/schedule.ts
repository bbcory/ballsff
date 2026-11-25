/**
 * Rebuild — builds a regular-season schedule the way the NFL does. Pure, seeded.
 *
 * 17 games a team: 6 against its division (home and away), 4 against a
 * division in its conference (3-year rotation), 4 against a division in the
 * other conference (4-year rotation), 2 against the same-place finishers of the
 * other two divisions in its conference, and a 17th against a same-place team
 * from another division in the other conference (AFC hosts in odd years).
 * 18 weeks: one bye per team between weeks 5 and 14, and Week 18 is all
 * division games.
 */
import { makeRng, mixSeed, type Rng } from "../games/rng";
import type { ScheduledGame, Team } from "./types";

const DIVS = ["East", "North", "South", "West"];
const CONFS = ["AFC", "NFC"] as const;

interface Matchup {
  h: number;
  a: number;
  div: boolean;
}

/** `place[t]` = 0-based finish in his division last season (0 = division winner). */
export function buildMatchups(teams: Team[], year: number, place: number[]): Matchup[] {
  const team = (c: number, d: number) =>
    teams
      .map((t, i) => ({ t, i }))
      .filter((x) => x.t.conf === CONFS[c] && x.t.div === DIVS[d])
      .map((x) => x.i)
      .sort((a, b) => (place[a] ?? 0) - (place[b] ?? 0) || a - b);
  const out: Matchup[] = [];
  const add = (h: number, a: number, div = false) => out.push({ h, a, div });
  for (let c = 0; c < 2; c++) {
    // Division: home and away against each rival.
    for (let d = 0; d < 4; d++) {
      const ts = team(c, d);
      for (let i = 0; i < ts.length; i++) for (let j = i + 1; j < ts.length; j++) {
        add(ts[i] as number, ts[j] as number, true);
        add(ts[j] as number, ts[i] as number, true);
      }
    }
    // Same-conference division rotation (three pairings).
    const pairings = [
      [
        [0, 1],
        [2, 3],
      ],
      [
        [0, 2],
        [1, 3],
      ],
      [
        [0, 3],
        [1, 2],
      ],
    ];
    const pairing = pairings[((year % 3) + 3) % 3] as number[][];
    for (const [d1, d2] of pairing) {
      const A = team(c, d1 as number);
      const B = team(c, d2 as number);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const home = (i + j + year) % 2 === 0;
        add(home ? (A[i] as number) : (B[j] as number), home ? (B[j] as number) : (A[i] as number));
      }
    }
    // Same-place games against the two divisions not in the rotation this year.
    for (let d = 0; d < 4; d++) {
      const partner = pairing.find((pr) => pr.includes(d))?.find((x) => x !== d) ?? d;
      const others = [0, 1, 2, 3].filter((x) => x !== d && x !== partner);
      for (const e of others) {
        if (e < d) continue;
        const A = team(c, d);
        const B = team(c, e);
        for (let k = 0; k < 4; k++) {
          const home = (d + e + k + year) % 2 === 0;
          add(home ? (A[k] as number) : (B[k] as number), home ? (B[k] as number) : (A[k] as number));
        }
      }
    }
  }
  // Other-conference rotation (four years) and the 17th game.
  for (let d = 0; d < 4; d++) {
    const A = team(0, d);
    const B = team(1, (d + year) % 4);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const home = (i + j + year) % 2 === 1;
      add(home ? (A[i] as number) : (B[j] as number), home ? (B[j] as number) : (A[i] as number));
    }
    const C = team(1, (d + year + 2) % 4);
    const afcHome = year % 2 === 1;
    for (let k = 0; k < 4; k++) add(afcHome ? (A[k] as number) : (C[k] as number), afcHome ? (C[k] as number) : (A[k] as number));
  }
  return balanceHomes(out, teams.length);
}

/** Flip non-division games so no team has fewer than 8 or more than 9 home games. */
function balanceHomes(games: Matchup[], n: number): Matchup[] {
  const homes = () => {
    const c = new Array(n).fill(0) as number[];
    for (const g of games) c[g.h] = (c[g.h] ?? 0) + 1;
    return c;
  };
  for (let pass = 0; pass < 200; pass++) {
    const c = homes();
    const heavy = c.findIndex((x) => x > 9);
    const light = c.findIndex((x) => x < 8);
    if (heavy < 0 && light < 0) break;
    const g = games.find((m) => !m.div && ((heavy >= 0 && m.h === heavy && (c[m.a] ?? 0) <= 8) || (light >= 0 && m.a === light && (c[m.h] ?? 0) >= 9)));
    if (!g) break;
    [g.h, g.a] = [g.a, g.h];
  }
  return games;
}

/** Bye weeks 5–14: 32 byes in pairs and fours. */
const BYE_SIZES = [2, 4, 4, 2, 4, 4, 2, 4, 4, 2];

function tryWeeks(games: Matchup[], n: number, rng: Rng): Map<Matchup, number> | null {
  const week = new Map<Matchup, number>();
  const left = new Set(games);
  // Byes.
  const order = rng.shuffle([...Array(n).keys()]);
  const bye = new Map<number, number>();
  let i = 0;
  BYE_SIZES.forEach((size, k) => {
    for (let s = 0; s < size; s++) bye.set(order[i++] as number, 5 + k);
  });
  const fill = (w: number, pool: Matchup[]): boolean => {
    const free = new Set([...Array(n).keys()].filter((t) => bye.get(t) !== w));
    const chosen: Matchup[] = [];
    // Pick the team with the fewest options first.
    for (let guard = 0; free.size > 0 && guard < 64; guard++) {
      let best = -1;
      let opts: Matchup[] = [];
      for (const t of free) {
        const o = pool.filter((g) => (g.h === t || g.a === t) && free.has(g.h) && free.has(g.a) && left.has(g));
        if (best < 0 || o.length < opts.length) {
          best = t;
          opts = o;
        }
      }
      if (!opts.length) return false;
      const g = opts[Math.floor(rng.next() * opts.length)] as Matchup;
      chosen.push(g);
      free.delete(g.h);
      free.delete(g.a);
      left.delete(g);
    }
    for (const g of chosen) week.set(g, w);
    return true;
  };
  if (!fill(18, games.filter((g) => g.div))) return null;
  for (let w = 1; w <= 17; w++) if (!fill(w, [...left])) return null;
  return left.size === 0 ? week : null;
}

export function buildSchedule(teams: Team[], year: number, place: number[], seed: number): ScheduledGame[] {
  const games = buildMatchups(teams, year, place);
  const rng = makeRng(mixSeed(seed, `schedule:${year}`));
  for (let attempt = 0; attempt < 400; attempt++) {
    const weeks = tryWeeks(games, teams.length, rng);
    if (!weeks) continue;
    return games
      .map((g) => {
        const w = weeks.get(g) as number;
        return { id: `${year}_${String(w).padStart(2, "0")}_${teams[g.a]?.ab}_${teams[g.h]?.ab}`, week: w, h: g.h, a: g.a };
      })
      .sort((a, b) => a.week - b.week || a.id.localeCompare(b.id));
  }
  throw new Error("Couldn't build a schedule");
}
