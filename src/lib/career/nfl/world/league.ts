/**
 * Career · Football world — the college season for every FBS school: who plays whom each week,
 * every result, the standings, the weekly top 25, conference title games, the 12-team playoff and bowls.
 *
 * Only his own team's games are played snap by snap (sim.ts or the engine). Every other game is a quick
 * score from the two teams' strength (sim.ts quickScore). The schedule is rebuilt from the seed and the
 * year whenever it's needed, so the world keeps only results.
 */
import { CONFERENCES, RIVALS, SCHOOLS, confAt, rivalOf, school, schoolsIn, type ConfId } from "./schools";
import { quickScore } from "./sim";
import { clamp, rngFor } from "./util";

export const REG_WEEKS = 12;
/** Week numbers after the regular season. */
export const CONF_TITLE_WEEK = 13;
export const BOWL_WEEK = 14;
/** Playoff rounds: first round (seeds 5–12), quarterfinal, semifinal, final. */
export const PO_WEEKS = [14, 15, 16, 17] as const;

export type Pair = [string, string];

/**
 * How strong a school's average starter is, on the pro scale. A college starter at a good program is about where a
 * mid-round pick is (60 to 66); only the best players on the best teams reach the 70s the first round is drafted from.
 */
/*
 * Dec 25, 2026: the spread from the weakest program to the best went from 12 points to 19. At 12 a mid-table team beat a
 * top-five one about one time in six in the game engine; a 10-point gap (Houston at Alabama) makes it about one in
 * fourteen, which is what such a game is. A middle program (pull 70) sits where it did.
 */
export const COLLEGE_BASE = 40.6;
export const COLLEGE_PER_PULL = 0.34;

/** How strong each school is this year (average starter, 0–99), from its pull plus a seeded swing. */
export function schoolStrengths(seed: number, year: number): Record<string, number> {
  const out: Record<string, number> = {};
  for (const s of SCHOOLS) {
    const rng = rngFor(seed, "str", s.ab, year);
    // Pull 40 → about 54, pull 96 → about 73; a program can be up or down a couple of points in a given year.
    out[s.ab] = Math.round((COLLEGE_BASE + s.p * COLLEGE_PER_PULL + rng.normal() * 2.2) * 10) / 10;
  }
  return out;
}

/**
 * The regular season, week by week: 3 non-conference weeks, 8 conference weeks, then rivalry week.
 * Every team plays at most once a week. Home sides alternate by a seeded coin.
 */
export function collegeSchedule(seed: number, year: number): Pair[][] {
  const rng = rngFor(seed, "sched", year);
  const weeks: Pair[][] = [];
  const fbs = schoolsIn(year);
  const all = fbs.map((s) => s.ab);
  const inFbs = new Set(all);
  const conf = (ab: string) => confAt(ab, year) ?? "ind";
  const met = new Set<string>();
  const key = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);
  const add = (list: Pair[], a: string, b: string) => {
    met.add(key(a, b));
    list.push(rng.next() < 0.5 ? [a, b] : [b, a]);
  };
  /**
   * Pair a list of teams with each other, avoiding rematches and same-conference teams when asked. `gap` is the
   * difference in program pull the pairing aims for: 0 = an even game, ~24 = a big program hosting a smaller one.
   */
  const pairUp = (teams: string[], list: Pair[], crossConf: boolean, gap = 0) => {
    const pool = rng.shuffle(teams);
    while (pool.length > 1) {
      const a = pool.shift() as string;
      let best = -1;
      let bv = Infinity;
      for (let i = 0; i < pool.length; i++) {
        const b = pool[i] as string;
        if (met.has(key(a, b))) continue;
        if (crossConf && conf(a) === conf(b) && conf(a) !== "ind") continue;
        const v = Math.abs(Math.abs(school(a).p - school(b).p) - gap) * (0.6 + rng.next() * 0.8) + (gap === 0 && rng.next() < 0.2 ? -30 : 0);
        if (v < bv) {
          bv = v;
          best = i;
        }
      }
      if (best < 0) continue;
      const [b] = pool.splice(best, 1) as [string];
      add(list, a, b);
    }
  };
  // Non-conference weeks: one even game at most (week one), then two against programs a level or two down,
  // the way real schedules are built.
  for (let w = 0; w < 3; w++) {
    const list: Pair[] = [];
    pairUp(all, list, true, w === 0 ? 0 : 30);
    weeks.push(list);
  }
  // Conference weeks: a round robin in each conference (circle method), 8 rounds.
  const confRounds: Record<string, Pair[][]> = {};
  for (const cid of Object.keys(CONFERENCES) as ConfId[]) {
    if (cid === "ind") continue;
    const members = rng.shuffle(fbs.filter((s) => s.conf === cid).map((s) => s.ab));
    if (members.length % 2) members.push("");
    const n = members.length;
    const rounds: Pair[][] = [];
    for (let r = 0; r < n - 1; r++) {
      const round: Pair[] = [];
      for (let i = 0; i < n / 2; i++) {
        const a = members[i] as string;
        const b = members[n - 1 - i] as string;
        if (a && b) round.push([a, b]);
      }
      rounds.push(round);
      members.splice(1, 0, members.pop() as string);
    }
    confRounds[cid] = rounds;
  }
  for (let w = 0; w < 8; w++) {
    const list: Pair[] = [];
    const busy = new Set<string>();
    for (const rounds of Object.values(confRounds)) {
      for (const [a, b] of rounds[w] ?? []) {
        // A rivalry inside a conference is saved for the last week.
        if (rivalOf(a, b)) continue;
        add(list, a, b);
        busy.add(a);
        busy.add(b);
      }
    }
    // Teams with a bye (odd conferences, independents, saved rivalries) find a non-conference game.
    pairUp(all.filter((t) => !busy.has(t)), list, true, 18);
    weeks.push(list);
  }
  // Rivalry week: every rivalry that can be played, then everyone else.
  const last: Pair[] = [];
  const busy = new Set<string>();
  for (const [a, b] of rng.shuffle(RIVALS)) {
    if (busy.has(a) || busy.has(b) || !inFbs.has(a) || !inFbs.has(b)) continue;
    add(last, a, b);
    busy.add(a);
    busy.add(b);
  }
  pairUp(all.filter((t) => !busy.has(t)), last, false);
  weeks.push(last);
  return weeks;
}

/** One school's games, week by week (null = bye). */
export function scheduleOf(sched: Pair[][], ab: string): ({ vs: string; home: boolean } | null)[] {
  return sched.map((list) => {
    const g = list.find(([h, a]) => h === ab || a === ab);
    if (!g) return null;
    return { vs: g[0] === ab ? g[1] : g[0], home: g[0] === ab };
  });
}

export interface Rec {
  w: number;
  l: number;
  cw: number;
  cl: number;
  pf: number;
  pa: number;
  /** Strength of the teams beaten and lost to, summed (for the rankings). */
  sos: number;
}

export const emptyRec = (): Rec => ({ w: 0, l: 0, cw: 0, cl: 0, pf: 0, pa: 0, sos: 0 });

/** Record one finished game into the table. */
export function recordGame(table: Record<string, Rec>, str: Record<string, number>, h: string, a: string, hs: number, as: number, conf: boolean) {
  const rh = (table[h] ??= emptyRec());
  const ra = (table[a] ??= emptyRec());
  rh.pf += hs;
  rh.pa += as;
  ra.pf += as;
  ra.pa += hs;
  rh.sos += str[a] ?? 60;
  ra.sos += str[h] ?? 60;
  if (hs > as) {
    rh.w++;
    ra.l++;
    if (conf) {
      rh.cw++;
      ra.cl++;
    }
  } else {
    ra.w++;
    rh.l++;
    if (conf) {
      ra.cw++;
      rh.cl++;
    }
  }
}

export const sameConf = (a: string, b: string, year: number) => {
  const ca = confAt(a, year);
  return !!ca && ca !== "ind" && ca === confAt(b, year);
};

/** Play every game of a week except the ones involving `skip` (his team, played for real). */
export function playWeek(seed: number, year: number, week: number, pairs: Pair[], str: Record<string, number>, table: Record<string, Rec>, skip: string | null) {
  for (const [h, a] of pairs) {
    if (h === skip || a === skip) continue;
    const [hs, as] = quickScore(seed, `${year}:${week}:${h}:${a}`, str[h] ?? 60, str[a] ?? 60, "college");
    recordGame(table, str, h, a, hs, as, sameConf(h, a, year));
  }
}

/** Ranking score: winning, against whom, by how much, plus a little preseason reputation. */
export function rankScore(r: Rec, strength: number): number {
  const g = Math.max(1, r.w + r.l);
  const pct = r.w / g;
  const sos = r.sos / g;
  const margin = (r.pf - r.pa) / g;
  return pct * 60 + (sos - 60) * 1.1 + clamp(margin, -25, 25) * 0.35 + (strength - 60) * 0.6 * Math.max(0.25, 1 - g / 12);
}

/** The top 25, best first. */
export function top25(table: Record<string, Rec>, str: Record<string, number>, year: number): string[] {
  return schoolsIn(year).map((s) => s.ab)
    .sort((a, b) => rankScore(table[b] ?? emptyRec(), str[b] ?? 60) - rankScore(table[a] ?? emptyRec(), str[a] ?? 60) || a.localeCompare(b))
    .slice(0, 25);
}

/** A conference's table, best first: conference record, then overall, then the ranking score. */
export function confTable(conf: ConfId, table: Record<string, Rec>, str: Record<string, number>, year: number): string[] {
  return schoolsIn(year).filter((s) => s.conf === conf)
    .map((s) => s.ab)
    .sort((a, b) => {
      const ra = table[a] ?? emptyRec();
      const rb = table[b] ?? emptyRec();
      const pa = ra.cw / Math.max(1, ra.cw + ra.cl);
      const pb = rb.cw / Math.max(1, rb.cw + rb.cl);
      return pb - pa || rb.w - ra.w || rankScore(rb, str[b] ?? 60) - rankScore(ra, str[a] ?? 60) || a.localeCompare(b);
    });
}

/** Conference title games: the top two of every conference (independents have none). */
export function titleGames(table: Record<string, Rec>, str: Record<string, number>, year: number): { conf: ConfId; pair: Pair }[] {
  const out: { conf: ConfId; pair: Pair }[] = [];
  for (const conf of Object.keys(CONFERENCES) as ConfId[]) {
    if (conf === "ind") continue;
    const t = confTable(conf, table, str, year);
    if (t.length >= 2) out.push({ conf, pair: [t[0] as string, t[1] as string] });
  }
  return out;
}

/** The 12-team field: the five best-ranked conference champions get in, then the best at-large teams. Seeds 1–4 sit out round one. */
export function playoffField(champs: string[], table: Record<string, Rec>, str: Record<string, number>, year: number): string[] {
  const score = (t: string) => rankScore(table[t] ?? emptyRec(), str[t] ?? 60);
  const byRank = schoolsIn(year).map((s) => s.ab).sort((a, b) => score(b) - score(a) || a.localeCompare(b));
  const autos = [...champs].sort((a, b) => score(b) - score(a)).slice(0, 5);
  const field = new Set(autos);
  for (const t of byRank) {
    if (field.size >= 12) break;
    field.add(t);
  }
  // Seeding: by ranking, with the four best champions on top.
  const topChamps = autos.slice(0, 4);
  const rest = [...field].filter((t) => !topChamps.includes(t)).sort((a, b) => score(b) - score(a));
  return [...topChamps.sort((a, b) => score(b) - score(a)), ...rest];
}

/** First-round pairings by seed: 5v12, 6v11, 7v10, 8v9 (higher seed at home). */
export function firstRound(field: string[]): Pair[] {
  return [
    [field[4], field[11]],
    [field[5], field[10]],
    [field[6], field[9]],
    [field[7], field[8]],
  ].filter((p): p is Pair => !!p[0] && !!p[1]);
}

export const PO_ROUND_NAME = ["Playoff first round", "Playoff quarterfinal", "Playoff semifinal", "National championship"];
