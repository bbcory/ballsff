/**
 * Live games the scoreboard job doesn't cover on its own: a league outside its
 * default list (another soccer league, an FCS/D2/D3 football division) or a game
 * from before yesterday. Rows like these were written as "in" when someone
 * opened them and then never re-read, so they sat "live" forever.
 */

export interface StaleLiveRow {
  sport: string;
  competition: string | null;
  game_date: string;
  external_id: string;
}

export interface BoardTarget {
  sport: string;
  competition: string;
  date: string;
}

/** One scoreboard read per sport + league + day, oldest first, at most `max`. */
export function staleBoards(rows: StaleLiveRow[], max: number): BoardTarget[] {
  const seen = new Set<string>();
  const out: BoardTarget[] = [];
  for (const r of [...rows].sort((a, b) => a.game_date.localeCompare(b.game_date))) {
    const competition = r.competition ?? "";
    const key = `${r.sport}|${competition}|${r.game_date}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ sport: r.sport, competition, date: r.game_date });
    if (out.length >= max) break;
  }
  return out;
}

/** Days between two YYYY-MM-DD dates (b - a). */
function dayGap(a: string, b: string) {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

/**
 * Games still "in" after their board was re-read, from two or more days ago.
 * No real game runs that long, so the feed dropped it (suspended, moved or
 * removed) and it should stop showing as live.
 */
export function abandonedLive(rows: StaleLiveRow[], today: string, maxDays = 2): StaleLiveRow[] {
  return rows.filter((r) => dayGap(r.game_date, today) >= maxDays);
}
