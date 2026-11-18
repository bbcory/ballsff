import type { LorePick, LoreRosterRow, LoreTrade } from "./league-lore";

/**
 * What happened to each drafted player after the draft: points per game with the team
 * that drafted him, per game after he left, every trade or move along the way, where he
 * finished at his position, and how many later seasons the drafting team kept him.
 * Matches players by id only.
 */
export interface JourneyStep {
  season: number;
  week: number;
  kind: "trade" | "moved" | "dropped";
  from: string | null;
  to: string | null;
  /** For a trade: what the old team got back. */
  got?: string[] | undefined;
  /** The week isn't known (a move seen only in today's roster). */
  approx?: boolean | undefined;
}

/** The app's own season, which has no imported weekly rosters. */
export interface WeeklySeason {
  season: number;
  /** Last finished week. */
  lastWeek: number;
  /** League points by player by week. */
  pts: Map<string, Record<number, number>>;
  /** Who had each player each week (from ESPN's weekly rosters); null = unrostered. */
  owners?: Map<string, Record<number, string | null>> | undefined;
  /** Who has each drafted player right now; a player missing here is unrostered. */
  now?: Map<string, string> | undefined;
  /** The week the current owner picked him up, when known. */
  since?: Map<string, number> | undefined;
  /** The league's first week this season (a mid-season startup draft starts later than week 1).
   *  Weeks before it belong to no team in this league. */
  firstWeek?: number | undefined;
}

export interface PpgLine { games: number; pts: number; ppg: number | null }

export interface DraftJourney {
  /** `${season}:${overall}` */
  key: string;
  /** He was the Nth player at his position taken in this draft. */
  posRank: number;
  /** Where he finished at his position that season, by total points (null without data). */
  finish: number | null;
  season: PpgLine;
  withTeam: PpgLine & { started: number };
  /** After he first left the drafting team (trade or drop), across later teams. */
  after: (PpgLine & { kind: "trade" | "moved" | "dropped" }) | null;
  best: { week: number; pts: number } | null;
  path: JourneyStep[];
  /** Who had him at the end of the draft season (or right now, for the current season); null = no one. */
  endTeam: string | null;
  /** The draft season is still being played. */
  current: boolean;
  keptSeasons: number;
}

interface Unit { season: number; week: number; period: number; team: string | null; pts: number; started: boolean; pre?: boolean }

const r1 = (n: number) => Math.round(n * 10) / 10;
const line = (us: Unit[]): PpgLine => {
  const played = us.filter((u) => u.pts !== 0);
  const pts = us.reduce((s, u) => s + u.pts, 0);
  return { games: played.length, pts: r1(pts), ppg: played.length ? r1(pts / played.length) : null };
};
const isStarter = (slot: string) => slot !== "BE" && slot !== "BN" && slot !== "IR";
const order = (a: { season: number; week: number; period?: number }, b: { season: number; week: number; period?: number }) =>
  a.season - b.season || a.week - b.week || (a.period ?? 0) - (b.period ?? 0);

export function draftJourneys(
  picks: LorePick[],
  rows: LoreRosterRow[],
  trades: LoreTrade[],
  /** Seasons with no roster rows (the app's own current season): weekly points by player. */
  weekly?: WeeklySeason,
): DraftJourney[] {
  const rowsBy = new Map<string, LoreRosterRow[]>();
  const maxWeek = new Map<number, number>();
  for (const r of rows) {
    (rowsBy.get(r.player) ?? (rowsBy.set(r.player, []), rowsBy.get(r.player)!)).push(r);
    maxWeek.set(r.season, Math.max(maxWeek.get(r.season) ?? 0, r.week));
  }
  if (weekly) maxWeek.set(weekly.season, Math.max(maxWeek.get(weekly.season) ?? 0, weekly.lastWeek));
  const chron = [...trades].sort((x, y) => order(x, y) || (x.at ?? "").localeCompare(y.at ?? "") || x.id.localeCompare(y.id));
  const tradesOf = (player: string) => {
    const out: { season: number; week: number; from: string; to: string; got: string[] }[] = [];
    for (const t of chron) {
      if (t.aGets.some((g) => g.id === player)) out.push({ season: t.season, week: t.week, from: t.teamB, to: t.teamA, got: t.bGets.map((g) => g.name) });
      else if (t.bGets.some((g) => g.id === player)) out.push({ season: t.season, week: t.week, from: t.teamA, to: t.teamB, got: t.aGets.map((g) => g.name) });
    }
    return out;
  };

  const unitsCache = new Map<string, Unit[]>();
  const unitsOf = (player: string, draftTeam: string, draftSeason: number): Unit[] => {
    const key = `${player}:${draftSeason}:${draftTeam}`;
    const hit = unitsCache.get(key);
    if (hit) return hit;
    const per = new Map<string, Unit>();
    for (const r of rowsBy.get(player) ?? []) {
      if (weekly && r.season === weekly.season && weekly.pts.has(player)) continue;
      const k = `${r.season}:${r.week}:${r.period ?? 0}`;
      const u = per.get(k);
      if (u) { u.pts += r.pts; u.started ||= isStarter(r.slot); }
      else per.set(k, { season: r.season, week: r.week, period: r.period ?? 0, team: r.team, pts: r.pts, started: isStarter(r.slot) });
    }
    const out = [...per.values()];
    const w = weekly?.pts.get(player);
    if (weekly && (w || weekly.owners?.has(player)) && draftSeason <= weekly.season) {
      // Owner each week: ESPN's weekly rosters when we have them, otherwise the draft team
      // plus trades, corrected by today's roster (a pickup from the week it happened).
      const moves = tradesOf(player).filter((t) => t.season === weekly.season);
      const startOwner = draftSeason === weekly.season ? draftTeam : null;
      const seen = weekly.owners?.get(player);
      const nowTeam = weekly.now ? weekly.now.get(player) ?? null : undefined;
      let afterTrades = startOwner;
      for (const m of moves) afterTrades = m.to;
      const since = weekly.since?.get(player);
      for (let wk = 1; wk <= weekly.lastWeek; wk++) {
        let owner: string | null;
        if (seen && wk in seen) owner = seen[wk] ?? null;
        else {
          owner = startOwner;
          for (const m of moves) if (m.week <= wk) owner = m.to;
          if (nowTeam !== undefined && nowTeam !== afterTrades && nowTeam && since && wk >= since) owner = nowTeam;
        }
        // Before the league started (mid-season startup): nobody in this league had him.
        const pre = wk < (weekly.firstWeek ?? 1);
        out.push({ season: weekly.season, week: wk, period: 0, team: pre ? null : owner, pts: w?.[wk] ?? 0, started: false, ...(pre ? { pre: true } : {}) });
      }
    }
    out.sort(order);
    unitsCache.set(key, out);
    return out;
  };

  // Season totals by player for positional finish.
  const finishRank = new Map<number, Map<string, number>>();
  const finishFor = (season: number, pos: string, player: string) => {
    let ranks = finishRank.get(season);
    if (!ranks) {
      const tot = new Map<string, { pos: string; pts: number }>();
      for (const r of rows) {
        if (r.season !== season || (weekly && season === weekly.season && weekly.pts.has(r.player))) continue;
        const t = tot.get(r.player) ?? { pos: (r.pos || "").toUpperCase(), pts: 0 };
        t.pts += r.pts; tot.set(r.player, t);
      }
      if (weekly && season === weekly.season) {
        const posOf = new Map(picks.filter((p) => p.season === season).map((p) => [p.player, p.pos.toUpperCase()]));
        for (const [pl, w] of weekly.pts) tot.set(pl, { pos: posOf.get(pl) ?? tot.get(pl)?.pos ?? "", pts: Object.values(w).reduce((s, v) => s + v, 0) });
      }
      ranks = new Map();
      const byPos = new Map<string, [string, number][]>();
      for (const [pl, t] of tot) (byPos.get(t.pos) ?? (byPos.set(t.pos, []), byPos.get(t.pos)!)).push([pl, t.pts]);
      for (const list of byPos.values()) list.sort((a, b) => b[1] - a[1]).forEach(([pl, v], i) => { if (v > 0) ranks!.set(pl, i + 1); });
      finishRank.set(season, ranks);
    }
    return pos ? ranks.get(player) ?? null : null;
  };

  const out: DraftJourney[] = [];
  const bySeason = new Map<number, LorePick[]>();
  for (const p of picks) (bySeason.get(p.season) ?? (bySeason.set(p.season, []), bySeason.get(p.season)!)).push(p);
  for (const [season, list] of bySeason) {
    const sorted = [...list].sort((a, b) => a.overall - b.overall);
    const posCount = new Map<string, number>();
    for (const p of sorted) {
      const pos = (p.pos || "").toUpperCase();
      posCount.set(pos, (posCount.get(pos) ?? 0) + 1);
      // The story ends when he's drafted again in a later season (redraft leagues).
      const redraft = picks.filter((x) => x.player === p.player && x.season > season).map((x) => x.season).sort((a, b) => a - b)[0] ?? Infinity;
      const all = unitsOf(p.player, p.team, season).filter((u) => u.season >= season && u.season < redraft);
      const inSeason = all.filter((u) => u.season === season);
      const trs = tradesOf(p.player).filter((t) => (t.season > season || (t.season === season)) && t.season < redraft);

      // Path: trades plus moves seen in the weekly rosters.
      const path: JourneyStep[] = [];
      const used = new Set<number>();
      let prev: Unit | null = null;
      let cur: string | null = p.team;
      const isWeekly = !!weekly && weekly.season === season && weekly.pts.has(p.player);
      for (const u of all) {
        // Weekly seasons list unrostered weeks too (team null): that's a drop.
        if (u.pre) { prev = u; continue; }
        if (isWeekly && u.season === season && u.team === null && cur !== null) {
          path.push({ season: u.season, week: u.week, kind: "dropped", from: cur, to: null });
          cur = null; prev = u; continue;
        }
        if (u.team !== cur && u.team) {
          const ti = trs.findIndex((t, i) => !used.has(i) && t.season === u.season && t.to === u.team && Math.abs(t.week - u.week) <= 1);
          if (ti >= 0) { used.add(ti); const t = trs[ti]!; path.push({ season: t.season, week: t.week, kind: "trade", from: t.from, to: t.to, got: t.got }); }
          else if (cur && prev && prev.season === u.season && u.week - prev.week > 1 && prev.team === cur) {
            path.push({ season: prev.season, week: prev.week + 1, kind: "dropped", from: cur, to: null });
            path.push({ season: u.season, week: u.week, kind: "moved", from: null, to: u.team });
          } else path.push({ season: u.season, week: u.week, kind: "moved", from: cur, to: u.team });
          cur = u.team;
        }
        prev = u;
      }
      trs.forEach((t, i) => { if (!used.has(i)) { path.push({ season: t.season, week: t.week, kind: "trade", from: t.from, to: t.to, got: t.got }); } });
      path.sort(order);
      const current = !!weekly && weekly.season === season;
      if (!isWeekly) {
        // Imported seasons: rows exist only while rostered, so vanishing early means dropped.
        const last = inSeason.filter((u) => u.team).at(-1);
        const seasonEnd = maxWeek.get(season) ?? 0;
        if (last && seasonEnd - last.week >= 2 && !path.some((s) => s.season === season && s.week > last.week)) {
          path.push({ season, week: last.week + 1, kind: "dropped", from: last.team, to: null });
        }
      }
      // Who has him at the end: walk the path through the draft season.
      let endTeam: string | null = p.team;
      for (const s of path) if (s.season === season) endTeam = s.to;
      if (current && weekly?.now) {
        // Today's roster is the truth for the season in progress.
        const nowTeam = weekly.now.get(p.player) ?? null;
        if (nowTeam !== endTeam) {
          const wk = weekly.lastWeek + 1;
          if (nowTeam === null) path.push({ season, week: wk, kind: "dropped", from: endTeam, to: null, approx: true });
          else path.push({ season, week: weekly.since?.get(p.player) ?? wk, kind: "moved", from: endTeam, to: nowTeam, approx: !weekly.since?.has(p.player) });
          endTeam = nowTeam;
        }
      }

      const leave = path.find((s) => s.from === p.team || (s.kind === "dropped" && s.from === p.team));
      const withUnits = leave ? all.filter((u) => order(u, leave) < 0 && u.team === p.team) : all.filter((u) => u.season === season && u.team === p.team);
      const afterUnits = leave ? all.filter((u) => order(u, leave) >= 0 && u.season === leave.season) : [];
      const withLine = line(withUnits.filter((u) => u.season === season));
      const bestU = inSeason.reduce<Unit | null>((b, u) => (!b || u.pts > b.pts ? u : b), null);
      const later = new Set(all.filter((u) => u.season > season && u.team === p.team).map((u) => u.season));
      out.push({
        key: `${season}:${p.overall}`,
        posRank: posCount.get(pos)!,
        finish: finishFor(season, pos, p.player),
        season: line(inSeason),
        withTeam: { ...withLine, started: withUnits.filter((u) => u.season === season && u.started).length },
        after: leave ? { ...line(afterUnits), kind: leave.kind } : null,
        best: bestU && bestU.pts > 0 ? { week: bestU.week, pts: r1(bestU.pts) } : null,
        path,
        endTeam,
        current,
        keptSeasons: later.size,
      });
    }
  }
  return out;
}
