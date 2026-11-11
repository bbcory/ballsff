/**
 * Pure builders for app posts and Big moments (no dependencies, tested):
 * fantasy lists, last night's finals, tonight's slate, card pulls, feature
 * spotlights, and the per-sport Big moment rules.
 */
import type { FanMode } from "./app-post-kinds";

export interface AppRow { title: string; sub: string; value: string; unit: string; tag: string }
export interface AppGame { sport: string; away: string; home: string; as: number | null; hs: number | null; status: string; note: string }

const r1 = (n: number) => (Math.round(n * 10) / 10).toFixed(1);

/* ------------------------------------------------------ fantasy lists */

export interface DailyPlayerLite {
  id: string; name: string; team: string; pos: string[]; injury: string; season: number; last5: number | null; gp: number; rostered: number | null; proj: number;
  /** Lab value rank in the sport (1 = best). */
  rank?: number;
  /** Games logged in the last 45 days. */
  recent?: number;
  /** Date (YYYY-MM-DD) of his last game. */
  lastPlayed?: string | null;
  /** ESPN roster change this week, percentage points (other managers adding / dropping). */
  change?: number | null;
  /** Playing time per game (minutes; plate appearances / innings in baseball): last 5 vs before. */
  use?: { now: number; before: number | null } | null;
  /** His team's next game (null = none scheduled). */
  next?: { date: string } | null;
  /** Value per week above a 12-team waiver line (our model's "worth a roster spot"). */
  trade?: number;
}

/** Sport and today's Eastern date, for the "does he actually play" checks. */
export interface FanContext { sport: string; today: string }

const healthy = (p: DailyPlayerLite) => !/out|injured|suspend|day-to-day|dtd|il\d*/i.test(p.injury ?? "");

/** Players a 12-team league rosters, by Lab rank. */
const DEPTH: Record<string, number> = { nba: 160, wnba: 70, nhl: 200, mlb: 280, ncaaf: 150, ncaab: 150, ncaam: 150 };
/** Days since his last game before he counts as out of the rotation. */
const STALE_DAYS: Record<string, number> = { nba: 6, wnba: 6, nhl: 7, mlb: 5, ncaaf: 10, ncaab: 6, ncaam: 6 };
/** Minutes a game below which he isn't a real part of the rotation. */
const MIN_USE: Record<string, number> = { nba: 20, wnba: 18, nhl: 12, ncaab: 18, ncaam: 18 };
/** How far over his season average a "hot" stretch has to be, in fantasy points a game. */
const HOT_BUMP: Record<string, number> = { nba: 4, wnba: 3, nhl: 1, mlb: 1.5, ncaaf: 3 };

const dayNum = (d: string) => Math.floor(Date.parse(`${d.slice(0, 10)}T12:00:00Z`) / 86_400_000);

/**
 * He actually plays right now: healthy, played within the last week, has a
 * game coming, and his minutes haven't fallen off. Checks only apply when the
 * data is there.
 */
export function playsNow(p: DailyPlayerLite, ctx?: FanContext) {
  if (!healthy(p) || p.gp < 5 || p.last5 === null) return false;
  const sport = ctx?.sport ?? "nba";
  if (ctx && p.lastPlayed && dayNum(ctx.today) - dayNum(p.lastPlayed) > (STALE_DAYS[sport] ?? 7)) return false;
  if (typeof p.recent === "number" && p.recent < 3) return false;
  if (p.next === null) return false;
  if (ctx && p.next && dayNum(p.next.date) - dayNum(ctx.today) > 7) return false;
  const min = MIN_USE[sport];
  if (min && p.use) {
    if (p.use.now < min) return false;
    if (p.use.before !== null && p.use.now < p.use.before * 0.7) return false;
  }
  return true;
}

/** Our model says he's worth a roster spot in a 12-team league (above the waiver line, or ranked inside the rostered pool). */
export function rosterWorthy(p: DailyPlayerLite, sport = "nba") {
  const depth = DEPTH[sport] ?? 160;
  if (typeof p.trade === "number" && p.trade > 0) return true;
  if (typeof p.rank === "number") return p.rank <= depth * 0.8;
  return typeof p.trade !== "number";
}

const rising = (p: DailyPlayerLite) => Boolean(p.use && p.use.before !== null && p.use.now >= p.use.before * 1.1);
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/**
 * Players for a fantasy list post. Every pick has to actually be playing and
 * be worth a roster spot by our numbers. "Pickups" also weigh what other
 * managers are doing (ESPN roster change this week) — a vote, never a pass:
 * a player everyone is adding who our numbers don't back stays off.
 * Recently used ids are skipped; one per team.
 */
export function fantasyRows(mode: FanMode, players: DailyPlayerLite[], recent: Set<string>, breakoutIds: string[] = [], n = 4, ctx?: FanContext): { ids: string[]; rows: AppRow[] } {
  const sport = ctx?.sport ?? "nba";
  const pool = players.filter((p) => !recent.has(p.id) && playsNow(p, ctx) && rosterWorthy(p, sport));
  let list: DailyPlayerLite[];
  if (mode === "fan_hot") {
    const bump = HOT_BUMP[sport] ?? 2;
    list = pool
      .filter((p) => (p.last5 ?? 0) > p.season * 1.15 && (p.last5 ?? 0) - p.season >= bump && p.season >= p.proj * 0.6)
      // Bigger jumps first, with a nudge toward players who were already good.
      .map((p) => ({ p, s: ((p.last5 ?? 0) - p.season) + 0.25 * p.season + clamp(p.change ?? 0, 0, 15) * 0.2 }))
      .sort((a, b) => b.s - a.s).map((x) => x.p);
  } else if (mode === "fan_adds") {
    list = pool
      .filter((p) => p.rostered !== null && p.rostered < 45 && (p.change ?? 0) > -5 && ((p.last5 ?? 0) >= p.season || rising(p)))
      .map((p) => ({
        p,
        // Our numbers carry the most weight; other managers' adds move him up.
        s: clamp(p.trade ?? 0, -10, 30) / 3 + clamp((p.last5 ?? 0) - p.season, -5, 10) * 0.5 + (rising(p) ? 2 : 0) + clamp(p.change ?? 0, 0, 20) * 0.6,
      }))
      .sort((a, b) => b.s - a.s).map((x) => x.p);
  } else {
    const order = new Map(breakoutIds.map((id, i) => [id, i]));
    list = pool.filter((p) => order.has(p.id)).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0));
  }
  const out: DailyPlayerLite[] = [], teams = new Set<string>();
  for (const p of list) { if (out.length >= n) break; if (teams.has(p.team)) continue; teams.add(p.team); out.push(p); }
  return {
    ids: out.map((p) => p.id),
    rows: out.map((p) => ({
      title: p.name.slice(0, 60),
      sub: `${p.team} · ${p.pos.slice(0, 2).join("/")} · season ${r1(p.season)}${mode === "fan_adds" && p.rostered !== null ? ` · ${Math.round(p.rostered)}% rostered${(p.change ?? 0) >= 1 ? ` (+${r1(p.change!)} this week)` : ""}` : ""}`.slice(0, 90),
      value: r1(p.last5 ?? 0),
      unit: "LAST 5",
      tag: mode === "fan_hot" ? `+${r1((p.last5 ?? 0) - p.season)}` : mode === "fan_adds" ? "ADD" : "RISING",
    })),
  };
}

/* ------------------------------------------------------------- scores */

export interface GameLite { sport: string; away: string; home: string; awayScore: number; homeScore: number; status: string; detail: string; period: number; start: string | null; awayRank: number | null; homeRank: number | null; leaders: { player: string; stat: string; team?: string }[] }

const REGULATION: Record<string, number> = { nfl: 4, ncaaf: 4, nba: 4, wnba: 4, ncaab: 2, nhl: 3, mlb: 9 };

/** How worth showing a final is: close games, overtime and ranked teams first. */
export function gameInterest(g: GameLite) {
  const margin = Math.abs(g.awayScore - g.homeScore);
  const total = Math.max(1, g.awayScore + g.homeScore);
  const close = 1 - Math.min(1, margin / Math.max(3, total * 0.12));
  const ot = g.period > (REGULATION[g.sport] ?? 99) ? 0.6 : 0;
  const ranked = (g.awayRank ? 0.2 : 0) + (g.homeRank ? 0.2 : 0);
  return close + ot + ranked;
}

export function scoresPost(games: GameLite[], n = 4): AppGame[] {
  const finals = games.filter((g) => g.status === "post").sort((a, b) => gameInterest(b) - gameInterest(a));
  const out: GameLite[] = [], perSport: Record<string, number> = {};
  // Mix sports: no more than 3 from one league unless nothing else finished.
  for (const g of finals) { if (out.length >= n) break; if ((perSport[g.sport] ?? 0) >= 3) continue; perSport[g.sport] = (perSport[g.sport] ?? 0) + 1; out.push(g); }
  for (const g of finals) { if (out.length >= n) break; if (!out.includes(g)) out.push(g); }
  return out.map((g) => ({ sport: g.sport, away: g.away, home: g.home, as: g.awayScore, hs: g.homeScore, status: g.period > (REGULATION[g.sport] ?? 99) ? "Final/OT" : "Final", note: g.leaders[0] ? `${g.leaders[0].player} ${g.leaders[0].stat}`.slice(0, 80) : "" }));
}

const timeET = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" });

export function tonightPost(games: GameLite[], n = 5): AppGame[] {
  const upcoming = games.filter((g) => g.status === "pre" && g.start).sort((a, b) => ((b.awayRank ? 1 : 0) + (b.homeRank ? 1 : 0)) - ((a.awayRank ? 1 : 0) + (a.homeRank ? 1 : 0)) || (a.start ?? "").localeCompare(b.start ?? ""));
  const out: GameLite[] = [], perSport: Record<string, number> = {};
  for (const g of upcoming) { if (out.length >= n) break; if ((perSport[g.sport] ?? 0) >= 2) continue; perSport[g.sport] = (perSport[g.sport] ?? 0) + 1; out.push(g); }
  return out.sort((a, b) => (a.start ?? "").localeCompare(b.start ?? "")).map((g) => ({ sport: g.sport, away: g.away, home: g.home, as: null, hs: null, status: `${timeET(g.start!)} ET`, note: "" }));
}

/* -------------------------------------------------------------- cards */

export interface PullLite { name: string; team: string; finish: string; finishLabel: string; serial: number | null; printRun: number | null; setName: string; cardType: string; bbScore: number }

export function pullRows(pulls: PullLite[], n = 4): AppRow[] {
  return pulls.slice(0, n).map((p) => ({
    title: p.name.slice(0, 60),
    sub: `${p.team} · ${p.setName}${p.cardType && p.cardType !== "base" ? ` · ${p.cardType}` : ""}`.slice(0, 90),
    value: p.serial && p.printRun ? `${p.serial}/${p.printRun}` : String(Math.round(p.bbScore)),
    unit: p.serial && p.printRun ? "SERIAL" : "BB SCORE",
    tag: p.finishLabel.toUpperCase().slice(0, 24),
  }));
}

/* ----------------------------------------------------------- features */

/** A What's New line ("Title: detail. detail | /path") as a headline + up to 3 short points. */
export function featureFromHighlight(line: string) {
  const [text = "", path = ""] = line.split(" | ");
  const colon = text.indexOf(":");
  const headline = (colon > 0 && colon < 70 ? text.slice(0, colon) : text.split(/[.,]/)[0] ?? text).trim().slice(0, 100);
  const rest = colon > 0 ? text.slice(colon + 1) : text.slice(headline.length);
  const bullets = rest.split(/(?<=\.)\s+|;\s+/).map((s) => s.trim().replace(/\.$/, "")).filter((s) => s.length >= 12).map((s) => (s.length > 120 ? `${s.slice(0, 117).replace(/\s+\S*$/, "")}…` : s)).slice(0, 3);
  return { headline, bullets, path: path.trim() };
}

/* ------------------------------------------------------------ moments */

type Stats = Record<string, number>;
const n = (s: Stats, k: string) => Number(s[k] ?? 0);

export interface Moment { reason: string; stat: string; unit: string }
const M = (reason: string, stat: number | string, unit: string): Moment => ({ reason, stat: String(stat), unit });

/**
 * Is this a "drop everything and post it" night? Every sport has its own
 * rules, written for how fans actually talk about a box score: the raw
 * milestone (50 points, a hat trick, three homers), the all-round line
 * (a 5x5, a big triple-double, a 20-20), the combination that outweighs any
 * one number (four touchdowns on 110 yards, 2 HR + 6 RBI, a goal and two
 * assists), and the defensive nights nobody tracks but everyone remembers.
 * The last fallback is the BB Score, which is equally rare in every sport.
 * Returns what to call it and which number to make huge, or null.
 */
export function bigMoment(sport: string, stats: Stats, bb: number): Moment | null {
  const hoops = sport === "nba" || sport === "wnba" || sport === "ncaab" || sport === "ncaam" || sport === "ncaaw";
  if (hoops) {
    const pts = n(stats, "pts"), reb = n(stats, "reb"), ast = n(stats, "ast"), stl = n(stats, "stl"), blk = n(stats, "blk"), threes = n(stats, "fg3m");
    const k = sport === "nba" ? 1 : 0.8; // college and WNBA games are shorter and lower scoring
    const dd = [pts, reb, ast, stl, blk].filter((v) => v >= 10).length;
    if (dd >= 4) return M("Quadruple-double", pts, "PTS");
    if (pts >= 5 && reb >= 5 && ast >= 5 && stl >= 5 && blk >= 5) return M("5x5 game", stl + blk, "STL + BLK");
    if (pts >= 45 * k) return M(`${pts}-point night`, pts, "PTS");
    if (pts >= 40 * k && (reb >= 10 || ast >= 10)) return M(`${pts}-point double-double`, pts, "PTS");
    if (dd >= 3 && (pts >= 25 * k || reb >= 15 || ast >= 15 || stl >= 5 || blk >= 5)) return M("Monster triple-double", pts, "PTS");
    if (dd >= 3 && pts + reb + ast >= 45 * k) return M("Triple-double", pts, "PTS");
    if (pts >= 20 * k && reb >= 20) return M("20-20 game", reb, "REB");
    if (ast >= 18 * k) return M(`${ast}-assist night`, ast, "AST");
    if (reb >= 25 * k) return M(`${reb}-rebound night`, reb, "REB");
    if (stl >= 7 || blk >= 8 || stl + blk >= 11) return M("Defensive takeover", stl + blk, "STL + BLK");
    if (stl + blk >= 8 && pts + reb + ast >= 30 * k) return M("Two-way masterclass", stl + blk, "STL + BLK");
    if (threes >= 9) return M(`${threes} threes`, threes, "3PM");
    if (threes >= 7 && pts >= 35 * k) return M("Shooting clinic", pts, "PTS");
  } else if (sport === "nfl" || sport === "ncaaf") {
    const k = sport === "nfl" ? 1 : 1.25; // college yards come cheaper
    const py = n(stats, "pass_yd"), ptd = n(stats, "pass_td"), ry = n(stats, "rush_yd"), rtd = n(stats, "rush_td"), rec = n(stats, "rec"), recy = n(stats, "rec_yd"), rectd = n(stats, "rec_td");
    const scrim = ry + recy, tds = rtd + rectd, allTd = ptd + tds;
    const sacks = n(stats, "sacks"), ints = n(stats, "def_int"), tfl = n(stats, "tfl"), ff = n(stats, "forced_fum"), dtd = n(stats, "def_td"), fgm = n(stats, "fgm");
    const td = (c: number) => (c === 2 ? "Two" : c === 3 ? "Three" : c === 4 ? "Four" : c === 5 ? "Five" : String(c));
    if (tds >= 4) return M(`${td(tds)}-touchdown day`, tds, "TD");
    if (tds >= 3 && scrim >= 100 * k) return M("Three-touchdown day", tds, "TD");
    if (allTd >= 6) return M(`Accounted for ${allTd} TDs`, allTd, "TOTAL TD");
    if (ptd >= 5) return M(`${td(ptd)}-TD passing day`, ptd, "PASS TD");
    if (py >= 400 * k) return M(`${py} passing yards`, py, "PASS YD");
    if (py >= 325 * k && ptd >= 4 && n(stats, "pass_int") === 0) return M("Flawless air show", py, "PASS YD");
    if (ptd >= 3 && rtd >= 2) return M("Dual-threat takeover", ptd + rtd, "TOTAL TD");
    if (ry >= 175 * k) return M(`${ry} rushing yards`, ry, "RUSH YD");
    if (recy >= 175 * k) return M(`${recy} receiving yards`, recy, "REC YD");
    if (scrim >= 200 * k) return M(`${scrim} scrimmage yards`, scrim, "SCRIMMAGE YD");
    if (ry >= 130 * k && rtd >= 2) return M("Workhorse day", ry, "RUSH YD");
    if (recy >= 130 * k && rectd >= 2) return M("Alpha receiver day", recy, "REC YD");
    if (rec >= 13 && recy >= 120 * k) return M(`${rec} catches`, rec, "REC");
    if (sacks >= 3) return M(`${sacks}-sack game`, sacks, "SACKS");
    if (ints >= 2 || (ints >= 1 && dtd >= 1)) return M(dtd >= 1 ? "Pick-six day" : "Two-interception day", ints, "INT");
    if (sacks >= 2 && ff >= 1) return M("Strip-sack night", sacks, "SACKS");
    if (tfl >= 4 || (sacks >= 2 && tfl >= 3)) return M("Backfield wrecker", tfl, "TFL");
    if (fgm >= 5) return M(`${fgm} field goals`, fgm, "FG");
  } else if (sport === "nhl") {
    const g = n(stats, "g"), a = n(stats, "a"), pts = g + a, saves = n(stats, "saves"), ga = n(stats, "goals_against"), shutout = n(stats, "shutout") > 0 || (saves >= 20 && ga === 0);
    if (g >= 4) return M(`${g}-goal game`, g, "GOALS");
    if (g >= 3) return M("Hat trick", g, "GOALS");
    if (pts >= 5) return M(`${pts}-point night`, pts, "PTS");
    if (g >= 2 && a >= 2) return M("Two and two", pts, "PTS");
    if (a >= 4) return M(`${a} assists`, a, "AST");
    if (saves >= 45 && ga <= 1) return M("Brick wall", saves, "SAVES");
    if (shutout && saves >= 35) return M(`${saves}-save shutout`, saves, "SAVES");
    if (saves >= 50) return M(`${saves} saves`, saves, "SAVES");
  } else if (sport === "mlb") {
    const hr = n(stats, "hr"), rbi = n(stats, "rbi"), h = n(stats, "h"), ab = n(stats, "ab"), r = n(stats, "r"), sb = n(stats, "sb"), xb = n(stats, "extra_bases");
    const ip = n(stats, "ip"), k = n(stats, "k"), er = n(stats, "er"), ha = n(stats, "h_allowed"), bba = n(stats, "bb_allowed");
    if (ip >= 9 && ha === 0) return M(bba === 0 && er === 0 ? "Perfect game" : "No-hitter", k, "K");
    if (hr >= 3) return M(`${hr}-homer game`, hr, "HR");
    if (rbi >= 6) return M(`${rbi} RBI`, rbi, "RBI");
    if (hr >= 2 && rbi >= 5) return M("Two homers, five driven in", rbi, "RBI");
    if (h >= 5) return M(`${h}-hit game`, h, "HITS");
    if (h >= 4 && hr >= 1 && rbi >= 4) return M("Four hits and a homer", h, "HITS");
    if (h >= 4 && xb >= 3) return M("Doubles machine", h, "HITS");
    if (sb >= 3 && h >= 2) return M(`${sb} stolen bases`, sb, "SB");
    if (hr >= 2 && r >= 3 && h >= 3) return M("Carried the lineup", h, "HITS");
    if (ip >= 9 && er === 0) return M("Complete-game shutout", k, "K");
    if (k >= 13) return M(`${k} strikeouts`, k, "K");
    if (ip >= 7 && er === 0 && k >= 10) return M("Dominant start", k, "K");
    if (ip >= 8 && er <= 1 && k >= 8) return M("Eight strong", k, "K");
  } else if (sport === "soccer") {
    const g = n(stats, "goals"), a = n(stats, "assists"), saves = n(stats, "saves"), cs = n(stats, "clean_sheet") > 0;
    if (g >= 3) return M("Hat trick", g, "GOALS");
    if (g + a >= 4) return M(`${g + a} goal involvements`, g + a, "G + A");
    if (g >= 2 && a >= 1) return M("Brace and an assist", g + a, "G + A");
    if (g >= 1 && a >= 2) return M("A goal and two assists", g + a, "G + A");
    if (saves >= 8 && cs) return M(`${saves}-save clean sheet`, saves, "SAVES");
    if (saves >= 10) return M(`${saves} saves`, saves, "SAVES");
  }
  return bb >= 92 ? M("Elite BB Score", Math.round(bb), "BB SCORE") : null;
}

/** The hero block for a big-moment post: the moment's own number is the giant one; the rest of the line becomes chips. */
export function momentHero(p: { name: string; team: string; headline: string; bb: number }, moment: Moment, result: string) {
  const chips = p.headline.split(" · ").map((c) => c.trim()).filter(Boolean).filter((c) => !c.toUpperCase().startsWith(`${moment.stat} ${moment.unit.split(" ")[0]?.toLowerCase() ?? ""}`.toUpperCase()));
  return {
    name: p.name.slice(0, 60), team: p.team.slice(0, 12), heat: (p.bb >= 96 ? "Historic" : p.bb >= 90 ? "On fire" : "Big night").slice(0, 24),
    stat: moment.stat.slice(0, 10), unit: moment.unit.toUpperCase().slice(0, 14),
    chips: [moment.reason, ...chips].slice(0, 4).map((c) => c.slice(0, 30)), score: Math.round(p.bb), result: result.slice(0, 80),
  };
}
