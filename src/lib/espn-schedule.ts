/**
 * An ESPN league's schedule, seeds and bracket as our own rows. Pure (tested in tests/espn-schedule.test.ts).
 *
 * For the ESPN-linked league ESPN decides all of this (Dec 29, 2026, Cory: the playoff matchups were wrong). Before, only
 * finished weeks' pairings were copied, as plain games with no round or seed; seeds came from our own standings, taken
 * before ESPN's final scores for the last week were in, so two teams were seeded the wrong way round.
 */
import type { EspnLeague } from "./espn.server";

export interface ScheduleRow { week: number; home: string; away: string; is_playoff: boolean; round_name: string | null; home_seed: number | null; away_seed: number | null }
export interface SeedRow { team: string; seed: number; bracket: "championship" | "consolation" }

const ROUNDS = ["Championship", "Semifinal", "Quarterfinal"];

/** ESPN's final seeds, once its regular season is over and every team has one of its own. Otherwise null (keep what we have). */
export function espnSeeds(league: Pick<EspnLeague, "teams" | "currentWeek" | "playoffs">, map: Map<number, string>): SeedRow[] | null {
  const { regularWeeks, teams: field } = league.playoffs;
  if (!regularWeeks || field < 2 || league.currentWeek <= regularWeeks) return null;
  const rows = league.teams.map((t) => ({ team: map.get(t.id), seed: t.playoffSeed }));
  if (rows.some((r) => !r.team || r.seed < 1) || new Set(rows.map((r) => r.seed)).size !== rows.length) return null;
  return rows.map((r) => ({ team: r.team!, seed: r.seed, bracket: r.seed <= field ? ("championship" as const) : ("consolation" as const) })).sort((a, b) => a.seed - b.seed);
}

/**
 * Every week ESPN has pairings for. A week with a team we can't match, or a team listed twice, is left out whole:
 * never half a week. ESPN lists a playoff round only once it knows who is in it.
 */
export function espnSchedule(league: Pick<EspnLeague, "matchups" | "playoffs">, map: Map<number, string>, seeds: SeedRow[] | null): Map<number, ScheduleRow[]> {
  const regular = league.playoffs.regularWeeks || 14;
  const total = Math.max(1, Math.ceil(Math.log2(Math.max(2, league.playoffs.teams || 8))));
  const seedOf = new Map((seeds ?? []).map((s) => [s.team, s.seed]));
  const out = new Map<number, ScheduleRow[]>();
  for (const week of [...new Set(league.matchups.map((m) => m.week))].sort((a, b) => a - b)) {
    const games = league.matchups.filter((m) => m.week === week && m.awayTeamId !== null);
    const rows: ScheduleRow[] = [];
    for (const m of games) {
      let home = map.get(m.homeTeamId), away = map.get(m.awayTeamId!);
      if (!home || !away) break;
      const playoff = week > regular;
      let round: string | null = null;
      if (playoff) {
        round = m.tier === "WINNERS_BRACKET" ? (ROUNDS[total - (week - regular)] ?? `Round ${week - regular}`)
          : m.tier === "WINNERS_CONSOLATION_LADDER" ? "Consolation (playoff teams)" : "Consolation";
        // The better seed is the home side in our bracket (it also wins a tie).
        if ((seedOf.get(home) ?? 99) > (seedOf.get(away) ?? 99)) [home, away] = [away, home];
      }
      rows.push({ week, home, away, is_playoff: playoff, round_name: round, home_seed: playoff ? seedOf.get(home) ?? null : null, away_seed: playoff ? seedOf.get(away) ?? null : null });
    }
    const teams = rows.flatMap((r) => [r.home, r.away]);
    if (!rows.length || rows.length !== games.length || new Set(teams).size !== teams.length) continue;
    out.set(week, rows);
  }
  return out;
}

const rowKey = (r: Omit<ScheduleRow, "week" | "is_playoff"> & { is_playoff: boolean | null }) =>
  `${r.is_playoff ? `${r.home}|${r.away}` : [r.home, r.away].sort().join("|")}|${r.is_playoff ? 1 : 0}|${r.round_name ?? ""}|${r.home_seed ?? ""}|${r.away_seed ?? ""}`;

/** Does our saved week already say exactly what ESPN's does? */
export function sameWeek(ours: Parameters<typeof rowKey>[0][], espn: ScheduleRow[]): boolean {
  return ours.map(rowKey).sort().join("\n") === espn.map(rowKey).sort().join("\n");
}

/** Team scores ESPN has for weeks that are over: `final` once ESPN has closed the week, else its latest number (stat corrections still open). */
export function espnScores(league: Pick<EspnLeague, "matchups" | "currentWeek">, map: Map<number, string>, nowWeek: number): { team: string; week: number; actual: number; final: boolean }[] {
  const out: { team: string; week: number; actual: number; final: boolean }[] = [];
  for (const m of league.matchups) {
    if (m.week >= nowWeek) continue;
    const final = m.week < league.currentWeek && !!m.winner && m.winner !== "UNDECIDED";
    for (const [id, pts] of [[m.homeTeamId, m.homeScore], [m.awayTeamId, m.awayScore]] as const) {
      const team = id === null ? undefined : map.get(id);
      // 0 with the week still open is "nothing sent", not a score.
      if (team && (final || pts > 0)) out.push({ team, week: m.week, actual: pts, final });
    }
  }
  return out;
}
