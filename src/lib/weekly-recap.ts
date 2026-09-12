import type { EspnLeague, EspnMatchup } from "./espn.server";

/** Current weekday (0=Sun) and hour in US Eastern time. */
export function easternNow(now: Date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/New_York",
    weekday: "short",
    hour: "numeric",
    hour12: false,
  }).formatToParts(now);
  const weekdayName = parts.find((p) => p.type === "weekday")?.value ?? "Sun";
  const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0");
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  return { weekday: Math.max(0, days.indexOf(weekdayName)), hour };
}

/** Recaps go live at 6:00 AM ET on Tuesday, once the week is fully wrapped. */
export function recapIsLive(now: Date = new Date()) {
  const { weekday, hour } = easternNow(now);
  if (weekday === 0 || weekday === 1) return false; // Sunday / Monday games still running
  if (weekday === 2 && hour < 6) return false; // Tuesday before 6am
  return true;
}

function weekFinished(matchups: EspnMatchup[], week: number) {
  const rows = matchups.filter((m) => m.week === week && m.awayTeamId != null);
  return rows.length > 0 && rows.every((m) => m.winner && m.winner !== "UNDECIDED");
}

/** The most recent week whose recap has been released. */
export function releasedRecapWeek(league: EspnLeague | undefined, now: Date = new Date()) {
  if (!league) return null;
  const finished: number[] = [];
  const weeks = Array.from(new Set(league.matchups.map((m) => m.week))).sort((a, b) => a - b);
  for (const w of weeks) if (weekFinished(league.matchups, w)) finished.push(w);
  if (finished.length === 0) return null;
  const latest = finished[finished.length - 1]!;
  // The newest finished week only unlocks at Tuesday 6am ET.
  if (latest >= (league.currentWeek ?? latest) && !recapIsLive(now)) {
    return finished.length > 1 ? finished[finished.length - 2]! : null;
  }
  return latest;
}

export interface StandingRow {
  teamId: number;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
}

/** Records as they stood after the given week. */
export function standingsThroughWeek(league: EspnLeague, week: number): StandingRow[] {
  const rows = new Map<number, StandingRow>();
  const row = (id: number) => {
    let r = rows.get(id);
    if (!r) {
      r = { teamId: id, wins: 0, losses: 0, ties: 0, pointsFor: 0 };
      rows.set(id, r);
    }
    return r;
  };
  for (const t of league.teams) row(t.id);

  for (const m of league.matchups) {
    if (m.week > week || m.awayTeamId == null) continue;
    if (!m.winner || m.winner === "UNDECIDED") continue;
    const home = row(m.homeTeamId);
    const away = row(m.awayTeamId);
    home.pointsFor += m.homeScore;
    away.pointsFor += m.awayScore;
    if (m.homeScore > m.awayScore) {
      home.wins++;
      away.losses++;
    } else if (m.awayScore > m.homeScore) {
      away.wins++;
      home.losses++;
    } else {
      home.ties++;
      away.ties++;
    }
  }

  return [...rows.values()].sort(
    (a, b) => b.wins - a.wins || a.losses - b.losses || b.pointsFor - a.pointsFor,
  );
}
