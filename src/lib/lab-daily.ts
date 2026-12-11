/** Client-safe Lab helpers for basketball, baseball, hockey and college football. */

export type LabDailySport = "nba" | "mlb" | "nhl" | "ncaaf";
export const LAB_DAILY_SPORTS: { key: LabDailySport; label: string }[] = [
  { key: "nba", label: "Basketball" },
  { key: "mlb", label: "Baseball" },
  { key: "nhl", label: "Hockey" },
  { key: "ncaaf", label: "College Football" },
];
export function isLabDailySport(v: unknown): v is LabDailySport {
  return v === "nba" || v === "mlb" || v === "nhl" || v === "ncaaf";
}

export interface LabDailyPlayer {
  id: string;
  name: string;
  team: string;
  pos: string[];
  headshot: string | null;
  injury: string;
  /** Per-game fantasy projection in default points. */
  proj: number;
  /** Season value: projection scaled by how often he actually plays. */
  value: number;
  rank: number;
  gp: number;
  season: number;
  last5: number | null;
  last10: number | null;
  /** Games logged in the last 45 days. */
  recent: number;
  /** Date (YYYY-MM-DD) of his last logged game. */
  lastPlayed?: string | null;
  rostered: number | null;
  change: number | null;
  next: { date: string; opp: string; home: boolean } | null;
  stats: Record<string, number>;
  /** Playing time (minutes / plate appearances / innings): last 5 games vs the games before, plus last 8 for a sparkline. */
  use?: { now: number; before: number | null; series: number[] } | null;
  /** Fantasy points per unit of playing time over recent games. */
  rate?: number | null;
  /** Basketball: rank at each eligible position (1 = best). */
  posRanks?: Record<string, number>;
  /** Basketball: ESPN ownership (% rostered / started), ADP and player-rater ranks. */
  market?: { owned: number | null; started: number | null; adp: number | null; rank: number | null; posRank: number | null } | null;
  /** Basketball: where the projection comes from. */
  basis?: string;
  /** Games his NBA team plays in the next 7 days and the 7 after that. */
  games7?: number;
  games14?: number;
  /** Trade value per week above the waiver line at his best position (hoops-model.tradeValue). */
  trade?: number;
  /** Last 10 games vs the projection, per game. */
  last10Delta?: number | null;
  /** Games his team plays in the fantasy playoff window. */
  playoffGames?: number;
}

export interface LabDailyTeamSchedule {
  team: string;
  /** Games by day for the next 14 days, from today. */
  days: { day: string; opp: string; home: boolean }[];
  games7: number;
  games14: number;
}

export interface LabDailyDvp {
  team: string;
  /** Fantasy points allowed per game to each group (default scoring) and the league rank (1 = allows most). */
  allowed: Record<string, { perGame: number; rank: number; games: number }>;
}

export interface LabDailyOut {
  team: string;
  /** Rotation players currently out, with the per-game value sidelined. */
  out: { id: string; name: string; proj: number; injury: string }[];
  minutesOut: number;
}

export interface LabDaily {
  sport: LabDailySport;
  updatedAt: string;
  positions: string[];
  statLabels: Record<string, string>;
  marketSource: string | null;
  players: LabDailyPlayer[];
  /** Scoring in use: a league of the user's, or the sport default. */
  scoringFrom?: { leagueId: string; name: string } | null;
  /** Schedule boards: team schedules, points allowed by group, regulars out (basketball, hockey, baseball). */
  schedule?: LabDailyTeamSchedule[];
  dvp?: LabDailyDvp[];
  outByTeam?: LabDailyOut[];
  today?: string;
  /** Fantasy playoff window and games per team in it. */
  playoffs?: { from: string | null; to: string | null; label: string; byTeam: Record<string, number> };
  /** With a league picked: every rostered player id in it, and the caller's own. */
  taken?: string[];
  mine?: string[];
  /** Last day (YYYY-MM-DD) of the league's current fantasy week. */
  weekEnd?: string | null;
}

/**
 * Points-allowed group for a player's eligible positions.
 * Basketball: any C → C, guards only → G, else F. Hockey: G, D-only → D, else F.
 * Baseball: pitcher-only SP → SP, pitcher-only RP → RP, else hitters (H).
 */
export function dvpGroup(pos: string[], sport: LabDailySport = "nba"): string {
  if (sport === "ncaaf") return pos.includes("TEAM_OFFENSE") ? "TEAM" : pos.find((x) => x === "QB" || x === "RB" || x === "WR" || x === "TE") ?? "WR";
  if (sport === "nhl") {
    if (pos.includes("G")) return "G";
    return pos.includes("D") && !pos.some((x) => x === "C" || x === "LW" || x === "RW") ? "D" : "F";
  }
  if (sport === "mlb") {
    const pitcherOnly = pos.length > 0 && pos.every((x) => x === "SP" || x === "RP" || x === "P");
    if (!pitcherOnly) return "H";
    return pos.includes("SP") ? "SP" : "RP";
  }
  if (pos.includes("C")) return "C";
  if (pos.length && pos.every((x) => x === "PG" || x === "SG")) return "G";
  return "F";
}

/** The groups each sport's Matchups board shows, with labels. */
export function dvpGroups(sport: LabDailySport): { key: string; label: string; plural: string; hint: string }[] {
  if (sport === "ncaaf") {
    const hint = "Points each position scored against this defense (FBS games only).";
    return [
      { key: "QB", label: "QB", plural: "quarterbacks", hint },
      { key: "RB", label: "RB", plural: "running backs", hint },
      { key: "WR", label: "WR", plural: "receivers", hint },
      { key: "TE", label: "TE", plural: "tight ends", hint },
    ];
  }
  if (sport === "nhl") return [
    { key: "F", label: "Forwards", plural: "forwards", hint: "Forwards = C/LW/RW-eligible, Defense = D only." },
    { key: "D", label: "Defense", plural: "defensemen", hint: "Forwards = C/LW/RW-eligible, Defense = D only." },
    { key: "G", label: "Goalies", plural: "goalies", hint: "Goalie points allowed come from the opposing offense." },
  ];
  if (sport === "mlb") return [
    { key: "H", label: "Hitters", plural: "hitters", hint: "Points opposing hitters scored against this team's pitching." },
    { key: "SP", label: "Starters", plural: "starting pitchers", hint: "Points opposing starting pitchers scored against this lineup." },
    { key: "RP", label: "Relievers", plural: "relievers", hint: "Points opposing relievers scored against this lineup." },
  ];
  return [
    { key: "G", label: "Guards", plural: "guards", hint: "Guards = PG/SG only, Centers = anyone C-eligible, Forwards = everyone else." },
    { key: "F", label: "Forwards", plural: "forwards", hint: "Guards = PG/SG only, Centers = anyone C-eligible, Forwards = everyone else." },
    { key: "C", label: "Centers", plural: "centers", hint: "Guards = PG/SG only, Centers = anyone C-eligible, Forwards = everyone else." },
  ];
}

/** Per-game projection that makes a player a "regular" whose absence matters to his team. */
export function regularOutFloor(sport: LabDailySport) {
  return sport === "nba" ? 12 : sport === "ncaaf" ? 8 : 2;
}

/** Playing-time jump worth flagging (last 5 vs before): minutes, ice time, plate appearances / innings. */
export function usageJump(sport: LabDailySport) {
  return sport === "nba" ? 4 : sport === "nhl" ? 2 : sport === "ncaaf" ? 3 : 0.8;
}

/** Streaming value: per-game projection times games in the window. */
export function streamScore(p: LabDailyPlayer, games: number) {
  if (isHurtOut(p.injury)) return 0;
  return Math.round(p.proj * games * 10) / 10;
}

/** What "playing time" means per sport. */
export function usageLabel(sport: LabDailySport, p: { pos: string[] }) {
  if (sport === "nhl") return "minutes of ice time";
  if (sport !== "mlb") return "minutes";
  return p.pos.some((x) => x === "SP" || x === "RP" || x === "P") ? "innings" : "plate appearances";
}

export const isHurtOut = (s: string) => /^out|injur|suspen|^il|^ir/i.test(s);
/** Doubtful counts as Out for his next game only (Dec 11, 2026, same as football): in these sports the tag covers one game, not the week. */
export const isDoubtful = (s: string) => /^doubt|^d$/i.test((s ?? "").trim());

/** Trade fairness: total value each side, with a small consolidation bonus for the best player in the deal. */
export function tradeScore(side: LabDailyPlayer[], other: LabDailyPlayer[]) {
  const total = side.reduce((s, p) => s + p.value, 0);
  const best = Math.max(0, ...side.map((p) => p.value));
  const otherBest = Math.max(0, ...other.map((p) => p.value));
  // Depth pieces are worth less than one better player — roster spots are limited.
  const sorted = [...side].sort((a, b) => b.value - a.value);
  const depth = sorted.reduce((s, p, i) => s + p.value * (i === 0 ? 1 : i === 1 ? 0.8 : 0.6), 0);
  return { total: Math.round(total * 10) / 10, adjusted: Math.round((depth + (best > otherBest ? best * 0.1 : 0)) * 10) / 10 };
}

/** Add days to a YYYY-MM-DD key (calendar math in UTC, so no time-zone drift). */
function addDays(key: string, days: number) {
  const t = Date.parse(`${key}T12:00:00Z`);
  return Number.isFinite(t) ? new Date(t + days * 86_400_000).toISOString().slice(0, 10) : key;
}

/**
 * Last day of the fantasy week holding `today`. With the league's season start,
 * weeks are 7 days from that date; otherwise Monday–Sunday.
 */
export function leagueWeekEnd(seasonStart: string | null | undefined, today: string): string {
  if (seasonStart && /^\d{4}-\d{2}-\d{2}$/.test(seasonStart) && seasonStart <= today) {
    const days = Math.round((Date.parse(`${today}T12:00:00Z`) - Date.parse(`${seasonStart}T12:00:00Z`)) / 86_400_000);
    return addDays(seasonStart, (Math.floor(days / 7) + 1) * 7 - 1);
  }
  const dow = new Date(`${today}T12:00:00Z`).getUTCDay();
  return addDays(today, (7 - dow) % 7);
}

/** Games a team still plays this fantasy week (today through the week's last day). */
export function gamesLeftThisWeek(days: { day: string }[] | undefined, today: string, weekEnd: string) {
  return (days ?? []).filter((d) => d.day >= today && d.day <= weekEnd).length;
}

/** Points expected the rest of this fantasy week: per-game blend × games left, trimmed for questionable tags. */
export function weekScore(p: LabDailyPlayer, games: number) {
  if (isDoubtful(p.injury)) games -= 1; // sits the next one
  if (isHurtOut(p.injury) || games <= 0) return 0;
  const form = p.last5 ?? p.proj;
  const doubt = /day-to-day|dtd|question/i.test(p.injury) ? 0.75 : 1;
  return Math.round((p.proj * 0.6 + form * 0.4) * doubt * games * 10) / 10;
}

/** Next game chance: 0 when ruled out or no game in the next 2 days. */
export function startScore(p: LabDailyPlayer, now = Date.now()) {
  if (isHurtOut(p.injury) || isDoubtful(p.injury)) return 0;
  if (!p.next) return 0;
  const soon = Date.parse(p.next.date) - now < 2 * 86_400_000;
  if (!soon) return 0;
  const form = p.last5 ?? p.proj;
  const doubt = /day-to-day|dtd|question/i.test(p.injury) ? 0.75 : 1;
  return Math.round((p.proj * 0.6 + form * 0.4) * doubt * 10) / 10;
}

/** Risers and fallers: last 5 vs season. Hurt players never count as fallers. */
export function trendBoard(players: LabDailyPlayer[], dir: "up" | "down") {
  return players
    .filter((p) => p.last5 != null && p.recent >= 3 && p.season > 0)
    .filter((p) => (dir === "down" ? !p.injury : true))
    .map((p) => ({ p, diff: Math.round(((p.last5 ?? 0) - p.season) * 10) / 10 }))
    .filter((x) => (dir === "up" ? x.diff > 0 : x.diff < 0))
    .sort((a, b) => (dir === "up" ? b.diff - a.diff : a.diff - b.diff))
    .slice(0, 25);
}

export type BuySell = { p: LabDailyPlayer; score: number; why: string };

/**
 * Buy low: healthy, well-projected players whose last 10 games sit well under
 * their projection (rate of return), better with a heavy schedule ahead.
 * Sell high: players running well above projection on a short sample,
 * better with a light schedule ahead. Observational, not a prediction.
 */
/**
 * Per-sport scale for buy/sell: the smallest per-game projection worth a trade
 * call, a star-level projection (for weighting), and a normal two-week schedule.
 */
export const BUY_SELL_SCALE: Record<LabDailySport, { minProj: number; star: number; games14: number }> = {
  nba: { minProj: 12, star: 30, games14: 7 },
  nhl: { minProj: 2, star: 4.5, games14: 7 },
  mlb: { minProj: 2, star: 5, games14: 13 },
  ncaaf: { minProj: 8, star: 22, games14: 2 },
};

export function buySellBoard(players: LabDailyPlayer[], kind: "buy" | "sell", sport: LabDailySport = "nba"): BuySell[] {
  const sc = BUY_SELL_SCALE[sport];
  const out: BuySell[] = [];
  for (const p of players) {
    if (p.last10 == null || p.recent < 5 || p.proj < sc.minProj || isHurtOut(p.injury)) continue;
    const delta = (p.last10 - p.proj) / p.proj;
    const games = p.games14 ?? sc.games14;
    const extra = games - sc.games14;
    if (kind === "buy") {
      if (delta > -0.1) continue;
      const score = Math.round((-delta * 100 * (p.proj / sc.star) + extra * 4) * 10) / 10;
      out.push({ p, score, why: `${p.last10} last 10 vs ${p.proj} projected (${Math.round(delta * 100)}%)${extra >= 1 ? ` · ${games} games next 2 weeks` : ""}` });
    } else {
      if (delta < 0.12) continue;
      const score = Math.round((delta * 100 * (p.proj / sc.star) - extra * 4) * 10) / 10;
      out.push({ p, score, why: `${p.last10} last 10 vs ${p.proj} projected (+${Math.round(delta * 100)}%)${extra <= -1 ? ` · only ${games} games next 2 weeks` : ""}` });
    }
  }
  return out.sort((a, b) => b.score - a.score).slice(0, 25);
}

/* ------------------------------ Strength of schedule ------------------------------ */

export interface ScheduleStrength {
  team: string;
  games: number;
  /** Average matchup over those games: points the opponents allow to this group vs the league average (1.05 = 5% easier). */
  ease: number | null;
  opps: string[];
}

/**
 * Strength of schedule for one position group over a window of days: every
 * game's opponent, scored by what that opponent allows to the group (last 30
 * days) relative to the league average. Teams with no games stay at null.
 */
export function scheduleStrength(schedule: LabDailyTeamSchedule[], dvp: LabDailyDvp[], group: string, days: number, today: string): ScheduleStrength[] {
  const allowed = new Map(dvp.map((t) => [t.team, t.allowed[group]?.perGame ?? null]));
  const vals = [...allowed.values()].filter((v): v is number => v != null && v > 0);
  const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
  const end = new Date(`${today}T12:00:00Z`);
  end.setUTCDate(end.getUTCDate() + days - 1);
  const last = end.toISOString().slice(0, 10);
  return schedule.map((t) => {
    const games = t.days.filter((d) => d.day >= today && d.day <= last);
    const scored = games.map((g) => allowed.get(g.opp)).filter((v): v is number => v != null && v > 0);
    const ease = avg > 0 && scored.length ? Math.round((scored.reduce((a, b) => a + b, 0) / scored.length / avg) * 1000) / 1000 : null;
    return { team: t.team, games: games.length, ease, opps: games.map((g) => `${g.home ? "" : "@"}${g.opp}`) };
  }).sort((a, b) => (b.ease ?? 0) * Math.max(1, b.games) - (a.ease ?? 0) * Math.max(1, a.games) || b.games - a.games);
}

/* ------------------------------ Backups (handcuffs) ------------------------------ */

export interface DepthRoom {
  team: string;
  /** Starter first: hockey goalies by share of games, baseball relievers by saves then holds. */
  players: { p: LabDailyPlayer; role: string; share: number | null }[];
  /** The starter is hurt, so the next man up gets the work now. */
  opening: boolean;
}

/**
 * Hockey: each team's goalies, starter first, with share of the team's goalie
 * games. Baseball: each bullpen's closer and next-in-line (most saves, then
 * holds). The backup is the "handcuff" — worth a roster spot when the starter
 * is hurt or slipping.
 */
export function depthRooms(players: LabDailyPlayer[], sport: LabDailySport): DepthRoom[] {
  const byTeam = new Map<string, LabDailyPlayer[]>();
  for (const p of players) {
    const fits = sport === "nhl" ? p.pos.includes("G") : sport === "mlb" ? p.pos.includes("RP") && !p.pos.includes("SP") : false;
    if (!fits || !p.team) continue;
    (byTeam.get(p.team) ?? byTeam.set(p.team, []).get(p.team)!).push(p);
  }
  const rooms: DepthRoom[] = [];
  for (const [team, list] of byTeam) {
    let ranked: { p: LabDailyPlayer; role: string; share: number | null }[];
    if (sport === "nhl") {
      const total = list.reduce((n, p) => n + p.gp, 0);
      ranked = [...list].sort((a, b) => b.gp - a.gp || b.proj - a.proj).slice(0, 3).map((p, i) => ({ p, role: i === 0 ? "Starter" : i === 1 ? "Backup" : "Third", share: total ? Math.round((p.gp / total) * 100) : null }));
    } else {
      const score = (p: LabDailyPlayer) => (p.stats["sv"] ?? 0) * 3 + (p.stats["hld"] ?? 0);
      ranked = [...list].filter((p) => score(p) > 0).sort((a, b) => score(b) - score(a)).slice(0, 3).map((p, i) => ({ p, role: i === 0 ? "Closer" : i === 1 ? "Next in line" : "Setup", share: null }));
    }
    if (ranked.length < 2) continue;
    rooms.push({ team, players: ranked, opening: isHurtOut(ranked[0]!.p.injury) });
  }
  return rooms.sort((a, b) => Number(b.opening) - Number(a.opening) || a.team.localeCompare(b.team));
}
