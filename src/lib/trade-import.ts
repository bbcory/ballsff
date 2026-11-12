/**
 * Trade list import (pure). A season's trades written as plain lines —
 * copied from ESPN's Recent Activity ("Trade Processed" entries only; ESPN
 * also shows every trade a second time as "Trade Accepted", which is the
 * same deal and is never listed) — parsed, put in the order they happened,
 * and matched to the app's teams and players for an admin to confirm.
 *
 * Line format (one trade per line, `#` starts a comment):
 *   2026-11-11 11:55 | Team HONCH: Bryce Young (CAR QB) | Carson: Jaylen Waddle (DEN WR), Jared Goff (DET QB)
 * Times are US Eastern. Each side lists what that team got.
 */

export interface ListedPlayer { name: string; team: string; pos: string }
export interface ListedSide { team: string; gets: ListedPlayer[] }
export interface ListedTrade {
  /** Line number in the list (1-based), for messages. */
  line: number;
  /** ISO timestamp (UTC) of "Trade Processed". */
  at: string;
  sides: ListedSide[];
}

/** Hours behind UTC for US Eastern at a local date and time (EDT 4, EST 5). */
export function easternOffset(y: number, mo: number, d: number, h: number, mi: number) {
  for (const off of [4, 5]) {
    const t = new Date(Date.UTC(y, mo - 1, d, h + off, mi));
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23", day: "numeric" }).formatToParts(t);
    const hh = Number(parts.find((p) => p.type === "hour")?.value);
    const dd = Number(parts.find((p) => p.type === "day")?.value);
    if (hh === h && dd === d) return off;
  }
  return 5;
}

const PLAYER = /^(.+?)\s*\(\s*([A-Za-z]{2,4})\s+([A-Za-z/]{1,4})\s*\)$/;

/** Parse the list. Bad lines come back as errors instead of being skipped silently. */
export function parseTradeList(text: string): { trades: ListedTrade[]; errors: string[] } {
  const trades: ListedTrade[] = [];
  const errors: string[] = [];
  text.split(/\r?\n/).forEach((raw, i) => {
    const line = raw.replace(/#.*$/, "").trim();
    if (!line) return;
    const [when, ...rest] = line.split("|").map((s) => s.trim());
    const m = /^(\d{4})-(\d{2})-(\d{2})\s+(\d{1,2}):(\d{2})$/.exec(when ?? "");
    if (!m) { errors.push(`Line ${i + 1}: the date should look like 2026-11-11 11:55`); return; }
    const [y, mo, d, h, mi] = m.slice(1).map(Number) as [number, number, number, number, number];
    const off = easternOffset(y, mo, d, h, mi);
    const at = new Date(Date.UTC(y, mo - 1, d, h + off, mi)).toISOString();
    const sides: ListedSide[] = [];
    for (const part of rest) {
      const c = part.lastIndexOf(":");
      if (c < 1) { errors.push(`Line ${i + 1}: each side needs "Team: players"`); return; }
      const team = part.slice(0, c).trim();
      const gets: ListedPlayer[] = [];
      for (const p of part.slice(c + 1).split(",").map((s) => s.trim()).filter(Boolean)) {
        const pm = PLAYER.exec(p);
        if (!pm) { errors.push(`Line ${i + 1}: "${p}" should look like Name (TEAM POS)`); return; }
        gets.push({ name: pm[1]!.trim(), team: pm[2]!.toUpperCase(), pos: pm[3]!.toUpperCase() });
      }
      sides.push({ team, gets });
    }
    if (sides.length < 2 || sides.some((s) => !s.gets.length)) { errors.push(`Line ${i + 1}: a trade needs at least two teams that each get someone`); return; }
    trades.push({ line: i + 1, at, sides });
  });
  return { trades: inOrder(trades), errors };
}

/** Oldest first; same minute keeps list order reversed (ESPN lists newest first). */
export function inOrder(trades: ListedTrade[]) {
  return [...trades].sort((a, b) => a.at.localeCompare(b.at) || b.line - a.line);
}

/** A player gives up a team: who he came from in a two-team deal, or "" when it's ambiguous. */
export function fromTeam(t: ListedTrade, side: ListedSide) {
  const others = t.sides.filter((s) => s !== side);
  return others.length === 1 ? others[0]!.team : "";
}

/** Folded name for matching: no accents, punctuation, suffixes or case. */
export function foldName(s: string) {
  return s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[.'’]/g, "").replace(/\b(jr|sr|ii|iii|iv|v)\b/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
}

/** Team names in ESPN can carry emoji; compare on letters and digits only. */
export function foldTeam(s: string) {
  return s.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]+/g, "");
}

/** ESPN abbreviations that differ from the app's. */
const PRO_ALIAS: Record<string, string> = { WSH: "WAS", JAC: "JAX", LA: "LAR", OAK: "LV" };
export const proTeam = (abbr: string) => PRO_ALIAS[abbr.toUpperCase()] ?? abbr.toUpperCase();

export interface PlayerCandidate { id: string; name: string; team: string; pos: string; rank?: number | null }

/**
 * Best app player for a listed one: same folded name, then same NFL team,
 * then same position, then the more relevant (lower rank). `sure` is false
 * when nothing matched or two different players tie — the admin picks then.
 */
export function pickPlayer(p: ListedPlayer, pool: PlayerCandidate[]): { match: PlayerCandidate | null; sure: boolean; note: string } {
  const name = foldName(p.name);
  const same = pool.filter((c) => foldName(c.name) === name);
  if (!same.length) return { match: null, sure: false, note: "No player with that name" };
  const score = (c: PlayerCandidate) => (proTeam(c.team) === proTeam(p.team) ? 2 : 0) + (c.pos.toUpperCase() === p.pos ? 1 : 0);
  const ranked = [...same].sort((a, b) => score(b) - score(a) || (a.rank ?? 9999) - (b.rank ?? 9999));
  const top = ranked[0]!;
  const tie = ranked.length > 1 && score(ranked[1]!) === score(top) && score(top) < 3;
  const note = score(top) === 3 ? "" : score(top) === 1 ? `Listed on ${p.team}, app has ${top.team || "no team"}` : score(top) === 2 ? `Listed as ${p.pos}, app has ${top.pos}` : `Team and position differ (${top.team} ${top.pos})`;
  return { match: top, sure: !tie && score(top) >= 1, note: tie ? "More than one player with that name" : note };
}

export function pickTeam(name: string, teams: { id: string; name: string }[]) {
  const f = foldTeam(name);
  return teams.find((t) => foldTeam(t.name) === f) ?? teams.find((t) => foldTeam(t.name).includes(f) || f.includes(foldTeam(t.name))) ?? null;
}

/** One resolved move: app player id from team → to team. */
export interface ResolvedMove { player: string; from: string; to: string }

/** Same deal as one the app has: the same players going to the same teams. */
export function sameMoves(a: ResolvedMove[], b: ResolvedMove[]) {
  const key = (m: ResolvedMove[]) => m.map((x) => `${x.player}>${x.to}`).sort().join(",");
  return key(a) === key(b);
}

/** Shares at least one player-to-team move. */
export function overlaps(a: ResolvedMove[], b: ResolvedMove[]) {
  const s = new Set(a.map((x) => `${x.player}>${x.to}`));
  return b.some((x) => s.has(`${x.player}>${x.to}`));
}

/** Stable key so importing the same list twice never adds a deal twice. */
export function importKey(season: number, at: string, moves: ResolvedMove[]) {
  return `list:${season}:${at.slice(0, 16)}:${moves.map((m) => `${m.player}>${m.to}`).sort().join(",")}`.slice(0, 500);
}

export interface PreviewPick { listed: ListedPlayer; playerId: string | null; matched: PlayerCandidate | null; sure: boolean; note: string; options: PlayerCandidate[] }
export interface PreviewSide { listed: string; teamId: string | null; fromId: string | null; gets: PreviewPick[] }
export interface PreviewRow {
  line: number; at: string; week: number; wrongSeason: boolean; sides: PreviewSide[]; complete: boolean;
  inApp: { id: string; source: string } | null;
  overlaps: { id: string; source: string; week: number; canReplace: boolean }[];
}
export interface TradeListPreview { season: number; teams: { id: string; name: string }[]; errors: string[]; rows: PreviewRow[] }
export interface TradeListResult { added: number; skipped: number; replaced: number; graded: number }
