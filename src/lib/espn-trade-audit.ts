/**
 * ESPN trade check (pure, tested in tests/espn-trade-audit.test.ts).
 *
 * Trades can go missing in the app when rosters get synced before the trade is
 * read (the players just appear on their new teams). This compares every trade
 * ESPN knows about — from three independent places — with the trades the app
 * has, so missing ones can be added in one tap:
 *   1. ESPN's activity log (the "Recent activity" feed, message type 244 = traded)
 *   2. ESPN's transaction log (TRADE_ACCEPT / TRADE_UPHOLD, executed)
 *   3. Week-to-week roster snapshots (players crossing between league teams)
 * Teams are ESPN team ids and players ESPN player ids throughout; the server
 * maps them to app ids only when it writes.
 */

export interface Move { player: string; from: number; to: number }
export type TradeSource = "activity" | "transactions" | "rosters";
export interface EspnTrade {
  key: string;
  week: number;
  /** ms since epoch when ESPN logged it (null for roster-snapshot finds). */
  at: number | null;
  teams: number[];
  moves: Move[];
  sources: TradeSource[];
}

const validTeam = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n > 0 && n < 100;
const pid = (n: unknown) => (typeof n === "number" || typeof n === "string") && String(n) !== "" && String(n) !== "0" ? String(n) : null;

/** One stable key per trade: who ended up with whom. */
export function tradeKey(moves: Move[]) {
  return [...new Set(moves.map((m) => `${m.player}>${m.to}`))].sort().join(",");
}
const teamsOf = (moves: Move[]) => [...new Set(moves.flatMap((m) => [m.from, m.to]))].sort((a, b) => a - b);

/** A real trade: at least two teams, and every team both gives and gets. */
export function isTrade(moves: Move[]) {
  const teams = teamsOf(moves);
  return teams.length >= 2 && moves.length >= 2 && teams.every((t) => moves.some((m) => m.from === t) && moves.some((m) => m.to === t));
}

/**
 * Activity log topics (view=kona_league_communication). Each topic is one
 * transaction; for type 244 each message is one player: targetId, to (new team)
 * and, when ESPN includes it, from. In a two-team deal a missing "from" is the
 * other team in the same topic.
 */
export function parseActivity(topics: unknown, weekOf: (at: number) => number): EspnTrade[] {
  const out: EspnTrade[] = [];
  for (const t of Array.isArray(topics) ? topics : []) {
    const msgs = ((t as { messages?: unknown[] })?.messages ?? []).filter((m) => (m as { messageTypeId?: number })?.messageTypeId === 244) as { targetId?: unknown; from?: unknown; to?: unknown; for?: unknown }[];
    if (!msgs.length) continue;
    const at = Number((t as { date?: unknown }).date) || null;
    const teams = [...new Set(msgs.flatMap((m) => [m.from, m.to]).filter(validTeam))];
    const moves: Move[] = [];
    for (const m of msgs) {
      const player = pid(m.targetId); const to = validTeam(m.to) ? m.to : null;
      if (!player || to === null) continue;
      const from = validTeam(m.from) && m.from !== to ? m.from : teams.length === 2 ? teams.find((x) => x !== to) ?? null : null;
      if (from === null) continue;
      moves.push({ player, from, to });
    }
    if (!isTrade(moves)) continue;
    out.push({ key: tradeKey(moves), week: at ? weekOf(at) : 0, at, teams: teamsOf(moves), moves, sources: ["activity"] });
  }
  return out;
}

/** Transaction log pages (view=mTransactions2 per scoring period). */
export function parseTransactions(pages: { week: number; data: unknown }[]): EspnTrade[] {
  const out: EspnTrade[] = [];
  for (const { week, data } of pages) {
    for (const tx of ((data as { transactions?: unknown[] })?.transactions ?? []) as { type?: string; status?: string; items?: unknown[]; scoringPeriodId?: number; processDate?: number; proposedDate?: number }[]) {
      if (tx.status !== "EXECUTED" || (tx.type !== "TRADE_ACCEPT" && tx.type !== "TRADE_UPHOLD")) continue;
      const moves: Move[] = [];
      for (const it of (tx.items ?? []) as { type?: string; playerId?: unknown; fromTeamId?: unknown; toTeamId?: unknown }[]) {
        const player = pid(it.playerId);
        if (it.type === "TRADE" && player && validTeam(it.fromTeamId) && validTeam(it.toTeamId) && it.fromTeamId !== it.toTeamId) moves.push({ player, from: it.fromTeamId, to: it.toTeamId });
      }
      if (!isTrade(moves)) continue;
      out.push({ key: tradeKey(moves), week: Number(tx.scoringPeriodId) || week, at: Number(tx.processDate ?? tx.proposedDate) || null, teams: teamsOf(moves), moves, sources: ["transactions"] });
    }
  }
  return out;
}

/**
 * Roster snapshots by week (player → ESPN team). Players who changed teams
 * between two weeks are grouped by the teams they moved between (two- or
 * three-team deals); a group counts only if every team in it gave and got.
 */
export function rosterTrades(weeks: { week: number; owners: Map<string, number> }[]): EspnTrade[] {
  const sorted = [...weeks].sort((a, b) => a.week - b.week);
  const out: EspnTrade[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1]!.owners, cur = sorted[i]!;
    const moves: Move[] = [];
    for (const [player, to] of cur.owners) { const from = prev.get(player); if (from !== undefined && from !== to) moves.push({ player, from, to }); }
    // Group connected teams (union-find).
    const parent = new Map<number, number>();
    const find = (x: number): number => { const p = parent.get(x) ?? x; if (p === x) return x; const r = find(p); parent.set(x, r); return r; };
    for (const m of moves) { const a = find(m.from), b = find(m.to); if (a !== b) parent.set(a, b); }
    const groups = new Map<number, Move[]>();
    for (const m of moves) { const r = find(m.from); groups.set(r, [...(groups.get(r) ?? []), m]); }
    for (const g of groups.values()) if (isTrade(g)) out.push({ key: tradeKey(g), week: cur.week, at: null, teams: teamsOf(g), moves: g, sources: ["rosters"] });
  }
  return out;
}

/** Same trade seen in more than one place → one entry. Overlap on most moves counts as the same trade. */
export function mergeTrades(lists: EspnTrade[][]): EspnTrade[] {
  const out: EspnTrade[] = [];
  for (const t of lists.flat()) {
    const twin = out.find((o) => sameTrade(o, t));
    if (!twin) { out.push({ ...t, sources: [...t.sources] }); continue; }
    for (const s of t.sources) if (!twin.sources.includes(s)) twin.sources.push(s);
    // The logs know the real makeup and time; snapshots can miss a player who was dropped right after.
    if (t.sources[0] !== "rosters" && (twin.sources[0] === "rosters" || t.moves.length > twin.moves.length)) { twin.moves = t.moves; twin.teams = t.teams; twin.key = t.key; }
    if (twin.at === null && t.at !== null) twin.at = t.at;
    if (t.sources[0] === "transactions") twin.week = t.week;
    else if (!twin.week) twin.week = t.week;
  }
  return out.sort((a, b) => a.week - b.week || (a.at ?? 0) - (b.at ?? 0));
}

function overlap(a: Move[], b: Move[]) {
  const s = new Set(a.map((m) => `${m.player}>${m.to}`));
  return b.filter((m) => s.has(`${m.player}>${m.to}`)).length;
}
/** Most of the smaller trade's moves appear in the other, within two weeks. */
export function sameTrade(a: { week: number; moves: Move[] }, b: { week: number; moves: Move[] }) {
  if (a.week && b.week && Math.abs(a.week - b.week) > 2) return false;
  const n = Math.min(a.moves.length, b.moves.length);
  return n > 0 && overlap(a.moves, b.moves) >= Math.max(1, Math.ceil(n / 2));
}

export interface AppTrade { id: string; week: number; moves: Move[]; source: string }
export interface AuditRow extends EspnTrade { status: "in_app" | "missing"; appId: string | null }
/** ESPN trades marked in the app or missing; app trades ESPN doesn't know about are returned too (hand-entered or duplicates). */
export function auditTrades(espn: EspnTrade[], app: AppTrade[]) {
  const used = new Set<string>();
  const rows: AuditRow[] = espn.map((t) => {
    const hit = app.find((a) => !used.has(a.id) && sameTrade(a, t));
    if (hit) used.add(hit.id);
    return { ...t, status: hit ? "in_app" : "missing", appId: hit?.id ?? null };
  });
  return { rows, extra: app.filter((a) => !used.has(a.id)) };
}

/** Split a trade into team pairs (for storage that only holds two teams per trade). */
export function pairsOf(moves: Move[]) {
  const by = new Map<string, { a: number; b: number; aGets: string[]; bGets: string[] }>();
  for (const m of moves) {
    const [a, b] = [Math.min(m.from, m.to), Math.max(m.from, m.to)] as [number, number];
    const k = `${a}-${b}`;
    const p = by.get(k) ?? (by.set(k, { a, b, aGets: [], bGets: [] }), by.get(k)!);
    (m.to === a ? p.aGets : p.bGets).push(m.player);
  }
  return [...by.values()];
}

/** ESPN's activity-log request filter: traded messages only, newest first. */
export function activityFilter(offset: number, limit = 50) {
  return JSON.stringify({ topics: { filterType: { value: ["ACTIVITY_TRANSACTIONS"] }, limit, limitPerMessageSet: { value: 25 }, offset, sortMessageDate: { sortPriority: 1, sortAsc: false }, sortFor: { sortPriority: 2, sortAsc: false }, filterIncludeMessageTypeIds: { value: [244] } } });
}
export const TRANSACTION_FILTER = JSON.stringify({ transactions: { filterType: { value: ["TRADE_ACCEPT", "TRADE_UPHOLD"] } } });
