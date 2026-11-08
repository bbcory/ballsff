/**
 * Streak and last-five form for every team, from finished schedule games and
 * saved weekly scores. Pure: the Standings screen feeds it the schedule query.
 */

export type FormGame = { week: number; home_team_id: string; away_team_id: string; is_playoff?: boolean };
export type FormScore = { team_id: string; week: number; actual: number | string | null };
export type Result = "W" | "L" | "T";
export type TeamForm = { streak: string; last5: Result[] };

export function teamForms(games: FormGame[], scores: FormScore[], currentWeek: number): Map<string, TeamForm> {
  const score = new Map<string, number>();
  for (const s of scores) {
    const v = Number(s.actual);
    if (Number.isFinite(v)) score.set(`${s.team_id}:${s.week}`, v);
  }
  const results = new Map<string, { week: number; r: Result }[]>();
  const push = (team: string, week: number, r: Result) => {
    const list = results.get(team) ?? [];
    list.push({ week, r });
    results.set(team, list);
  };
  for (const g of games) {
    if (g.is_playoff || g.week >= currentWeek || !g.away_team_id) continue;
    const h = score.get(`${g.home_team_id}:${g.week}`);
    const a = score.get(`${g.away_team_id}:${g.week}`);
    if (h == null || a == null || (h === 0 && a === 0)) continue;
    push(g.home_team_id, g.week, h > a ? "W" : h < a ? "L" : "T");
    push(g.away_team_id, g.week, a > h ? "W" : a < h ? "L" : "T");
  }
  const out = new Map<string, TeamForm>();
  for (const [team, list] of results) {
    const ordered = [...list].sort((x, y) => y.week - x.week).map((x) => x.r);
    let n = 0;
    while (n < ordered.length && ordered[n] === ordered[0]) n++;
    out.set(team, { streak: ordered.length ? `${ordered[0]}${n}` : "", last5: ordered.slice(0, 5).reverse() });
  }
  return out;
}

/** Wins back of the last playoff spot (positive = outside the line), counting a tie as half. */
export function gamesBack(
  rows: { id: string; wins: number; losses: number; ties: number }[],
  fieldSize: number,
): Map<string, number> {
  const out = new Map<string, number>();
  if (fieldSize <= 0 || rows.length <= fieldSize) return out;
  const line = rows[fieldSize - 1]!;
  const lineW = line.wins + line.ties / 2;
  const lineL = line.losses + line.ties / 2;
  for (const r of rows) {
    const w = r.wins + r.ties / 2;
    const l = r.losses + r.ties / 2;
    out.set(r.id, ((lineW - w) + (l - lineL)) / 2);
  }
  return out;
}
