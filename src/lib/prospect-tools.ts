/**
 * Prospects, phase 4 (pure): each person's watchlist and own board, watchlist alerts, the
 * stock tracker and the side-by-side compare. Tested in tests/prospect-tools.test.ts.
 *
 * Storage (prospect-tools.server.ts) is one lab_cache row per person, `prospect-user:<id>`,
 * so none of this needs a table.
 */
import { categorize } from "./prospect-comps";
import type { RankPoint, StatLine } from "./prospects";

export const WATCH_MAX = 100, BOARD_MAX = 150;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface Seen { rank: number | null; pick: number | null }
export interface ProspectUser {
  /** Prospect ids, newest first. */
  watch: string[];
  /** His own order, by "sport:year". */
  boards: Record<string, string[]>;
  /** Where each watched player stood at the last alert check. */
  seen: Record<string, Seen>;
  /** Scouting hub My Board (Dec 2026). A short private note per prospect. */
  notes?: Record<string, string>;
  /** Prospects marked "do not draft": left out when the board loads into a draft queue. */
  avoid?: string[];
  /** By "sport:year": the board rows that START a new tier (never the first row). */
  tiers?: Record<string, string[]>;
}
export const NOTE_MAX = 140, AVOID_MAX = 80;
const ids = (v: unknown, max: number) => [...new Set((Array.isArray(v) ? v : []).map(String).filter((x) => UUID.test(x)))].slice(0, max);
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : null);
export function cleanUser(raw: unknown): ProspectUser {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const boards: Record<string, string[]> = {};
  for (const [k, v] of Object.entries((r["boards"] && typeof r["boards"] === "object" ? r["boards"] : {}) as Record<string, unknown>)) {
    if (/^[a-z]{3}:\d{4}$/.test(k)) { const list = ids(v, BOARD_MAX); if (list.length) boards[k] = list; }
  }
  const watch = ids(r["watch"], WATCH_MAX);
  const seen: Record<string, Seen> = {};
  for (const [k, v] of Object.entries((r["seen"] && typeof r["seen"] === "object" ? r["seen"] : {}) as Record<string, any>)) if (watch.includes(k)) seen[k] = { rank: num(v?.rank), pick: num(v?.pick) };
  const notes: Record<string, string> = {};
  for (const [k, v] of Object.entries((r["notes"] && typeof r["notes"] === "object" ? r["notes"] : {}) as Record<string, unknown>)) {
    const text = typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, NOTE_MAX) : "";
    if (UUID.test(k) && text && Object.keys(notes).length < BOARD_MAX) notes[k] = text;
  }
  const avoid = ids(r["avoid"], AVOID_MAX);
  const tiers: Record<string, string[]> = {};
  for (const [k, v] of Object.entries((r["tiers"] && typeof r["tiers"] === "object" ? r["tiers"] : {}) as Record<string, unknown>)) {
    const list = ids(v, BOARD_MAX).filter((id) => boards[k]?.includes(id) && boards[k]![0] !== id);
    if (list.length) tiers[k] = list;
  }
  // The newer fields are left off when empty, so a person who never used them saves the same shape as before.
  return { watch, boards, seen, ...(Object.keys(notes).length ? { notes } : {}), ...(avoid.length ? { avoid } : {}), ...(Object.keys(tiers).length ? { tiers } : {}) };
}
export function setWatch(u: ProspectUser, id: string, on: boolean): ProspectUser {
  if (!UUID.test(id)) return u;
  const watch = on ? [id, ...u.watch.filter((x) => x !== id)].slice(0, WATCH_MAX) : u.watch.filter((x) => x !== id);
  const seen = Object.fromEntries(Object.entries(u.seen).filter(([k]) => watch.includes(k)));
  return { ...u, watch, seen };
}
export const boardKey = (sport: string, year: number) => `${sport}:${year}`;
export function setBoard(u: ProspectUser, key: string, list: string[]): ProspectUser {
  const boards = { ...u.boards };
  const clean = ids(list, BOARD_MAX);
  if (clean.length) boards[key] = clean; else delete boards[key];
  // A tier break only means something on a player who is still on the board and not first.
  const tiers = { ...(u.tiers ?? {}) };
  const kept = (tiers[key] ?? []).filter((id) => clean.includes(id) && clean[0] !== id);
  if (kept.length) tiers[key] = kept; else delete tiers[key];
  const { tiers: _old, ...rest } = u;
  return { ...rest, boards, ...(Object.keys(tiers).length ? { tiers } : {}) };
}
export function setNote(u: ProspectUser, id: string, text: string): ProspectUser {
  if (!UUID.test(id)) return u;
  const notes = { ...(u.notes ?? {}) };
  const clean = String(text ?? "").replace(/\s+/g, " ").trim().slice(0, NOTE_MAX);
  if (clean) { if (!(id in notes) && Object.keys(notes).length >= BOARD_MAX) return u; notes[id] = clean; } else delete notes[id];
  return { ...u, notes };
}
export function setAvoid(u: ProspectUser, id: string, on: boolean): ProspectUser {
  if (!UUID.test(id)) return u;
  const was = u.avoid ?? [];
  return { ...u, avoid: on ? [id, ...was.filter((x) => x !== id)].slice(0, AVOID_MAX) : was.filter((x) => x !== id) };
}
export function setTiers(u: ProspectUser, key: string, starts: string[]): ProspectUser {
  const board = u.boards[key] ?? [];
  const tiers = { ...(u.tiers ?? {}) };
  const clean = ids(starts, BOARD_MAX).filter((id) => board.includes(id) && board[0] !== id);
  if (clean.length) tiers[key] = clean; else delete tiers[key];
  return { ...u, tiers };
}
/** Tier number (1 = top) for each row of a board, given the rows that start a new tier. */
export function boardTiers(order: string[], starts: string[]): number[] {
  const set = new Set(starts); let tier = 1;
  return order.map((id, i) => { if (i > 0 && set.has(id)) tier += 1; return tier; });
}
/** The board as a draft queue: his order, without the players he marked "do not draft". */
export function queueOrder(order: string[], avoid: string[]): string[] {
  const no = new Set(avoid);
  return order.filter((id) => !no.has(id));
}

/* ---------------- Watchlist alerts ---------------- */

export interface Standing { name: string; pos: string; rank: number | null; pick: number | null }
export interface WatchAlert { id: string; text: string }
/**
 * What changed for the players he watches since the last check. A move has to be worth a
 * buzz: five board spots (three inside the top 15), five mock picks, or crossing the
 * round-one line. The first time a player is seen it is only written down.
 */
export function watchAlerts(u: ProspectUser, now: Map<string, Standing>): { alerts: WatchAlert[]; seen: Record<string, Seen> } {
  const alerts: WatchAlert[] = [];
  const seen: Record<string, Seen> = {};
  for (const id of u.watch) {
    const s = now.get(id), was = u.seen[id];
    if (!s) { if (was) seen[id] = was; continue; }
    if (!was) { seen[id] = { rank: s.rank, pick: s.pick }; continue; }
    const bits: string[] = [];
    let rank = was.rank, pick = was.pick;
    if (s.rank != null && was.rank != null) {
      const d = was.rank - s.rank, need = Math.min(s.rank, was.rank) <= 15 ? 3 : 5;
      if (Math.abs(d) >= need) { bits.push(`${d > 0 ? "up" : "down"} ${Math.abs(d)} on the board, #${was.rank} to #${s.rank}`); rank = s.rank; }
    } else if (s.rank != null && was.rank == null) { bits.push(`now #${s.rank} on the board`); rank = s.rank; }
    else if (s.rank == null && was.rank != null) { bits.push(`off the outside board (was #${was.rank})`); rank = null; }
    if (s.pick != null && was.pick != null) {
      const d = was.pick - s.pick, crossed = (s.pick <= 32) !== (was.pick <= 32);
      if (Math.abs(d) >= 5 || crossed) { bits.push(crossed ? (s.pick <= 32 ? `mocked into round one at pick ${s.pick}` : `mocked out of round one, pick ${was.pick} to ${s.pick}`) : `mocked at pick ${s.pick}, was ${was.pick}`); pick = s.pick; }
    } else if (s.pick != null && was.pick == null) { bits.push(`now mocked at pick ${s.pick}`); pick = s.pick; }
    else if (s.pick == null && was.pick != null) { bits.push(`out of the mock (was pick ${was.pick})`); pick = null; }
    // The saved standing only moves when he was told, so slow drifts still add up to an alert.
    seen[id] = { rank, pick };
    if (bits.length) alerts.push({ id, text: `${s.name} (${s.pos}): ${bits.join("; ")}.` });
  }
  return { alerts, seen };
}
/** One notification for the day's alerts. */
export function alertMessage(alerts: WatchAlert[]): { title: string; body: string; path: string } | null {
  if (!alerts.length) return null;
  const one = alerts.length === 1;
  return {
    title: one ? "Watchlist: a prospect moved" : `Watchlist: ${alerts.length} prospects moved`,
    body: alerts.slice(0, 3).map((a) => a.text).join(" ") + (alerts.length > 3 ? ` And ${alerts.length - 3} more.` : ""),
    path: one ? `/prospects?p=${alerts[0]!.id}` : "/prospects?tab=mine",
  };
}

/* ---------------- Stock tracker ---------------- */

const dayAge = (today: string, d: string) => (Date.parse(`${today}T00:00:00Z`) - Date.parse(`${d}T00:00:00Z`)) / 86_400_000;
/** Spots gained over about `days` days (positive = rising), from the snapshot nearest that far back. Null without one. */
export function changeOver(history: RankPoint[], today: string, days: number, key: "rank" | "pick"): { from: number; to: number; change: number } | null {
  const now = [...history].reverse().find((h) => h[key] != null);
  if (!now) return null;
  const lo = days * 0.7, hi = days * 1.5;
  const back = history.filter((h) => h[key] != null && dayAge(today, h.day) >= lo && dayAge(today, h.day) <= hi).sort((a, b) => Math.abs(dayAge(today, a.day) - days) - Math.abs(dayAge(today, b.day) - days))[0];
  return back ? { from: back[key]!, to: now[key]!, change: back[key]! - now[key]! } : null;
}
export interface StockItem { id: string; name: string; pos: string; school: string; history: RankPoint[] }
export interface StockMove { id: string; name: string; pos: string; school: string; from: number; to: number; change: number }
export interface StockWindow { risers: StockMove[]; fallers: StockMove[]; mockRisers: StockMove[]; mockFallers: StockMove[] }
export interface StockView { firstDay: string | null; days: number; week: StockWindow; month: StockWindow }
export function stockView(items: StockItem[], today: string, n = 10): StockView {
  const window = (days: number): StockWindow => {
    const moves = (key: "rank" | "pick") => items.flatMap((p) => { const c = changeOver(p.history, today, days, key); return c && c.change !== 0 ? [{ id: p.id, name: p.name, pos: p.pos, school: p.school, ...c }] : []; });
    const top = (list: StockMove[], up: boolean) => list.filter((m) => (up ? m.change > 0 : m.change < 0)).sort((a, b) => (up ? b.change - a.change : a.change - b.change) || a.to - b.to).slice(0, n);
    const r = moves("rank"), m = moves("pick");
    return { risers: top(r, true), fallers: top(r, false), mockRisers: top(m, true), mockFallers: top(m, false) };
  };
  const all = items.flatMap((p) => p.history.map((h) => h.day)).sort();
  return { firstDay: all[0] ?? null, days: new Set(all).size, week: window(7), month: window(30) };
}

/* ---------------- My board ---------------- */

export interface BoardLite { id: string; rank: number | null; grade?: { rank: number } | undefined }
/** A starting order: our grade order, or the outside board's. */
export function seedBoard(rows: (BoardLite & { order: number })[], by: "bb" | "outside", n = 50): string[] {
  const list = by === "bb" ? rows.filter((r) => r.grade).sort((a, b) => a.grade!.rank - b.grade!.rank) : [...rows].sort((a, b) => a.order - b.order);
  return list.slice(0, n).map((r) => r.id);
}
/** His order joined to the class: players no longer in the class drop out; each row says how far he is from the BB order. */
export function myBoardRows<T extends BoardLite>(order: string[], rows: T[]): { row: T; mine: number; vsBb: number | null; vsOutside: number | null }[] {
  const by = new Map(rows.map((r) => [r.id, r]));
  return order.flatMap((id) => (by.has(id) ? [by.get(id)!] : [])).map((row, i) => ({ row, mine: i + 1, vsBb: row.grade ? row.grade.rank - (i + 1) : null, vsOutside: row.rank != null ? row.rank - (i + 1) : null }));
}

/* ---------------- Compare ---------------- */

const TITLES: Record<string, string> = { passing: "Passing", rushing: "Rushing", receiving: "Receiving", defensive: "Defense", fumbles: "Fumbles", kicking: "Kicking", punting: "Punting", returns: "Returns" };
/** Columns where less is better. */
const LOWER = new Set(["passing:INT", "passing:SACK", "fumbles:FUM", "fumbles:LST"]);
/** Columns that don't say who was better. */
const NEUTRAL = new Set(["LNG", "ATT", "CAR", "SOLO", "AST"]);
export interface CompareRow { label: string; values: (string | null)[]; best: number | null }
export interface CompareGroup { title: string; rows: CompareRow[] }
/** Season lines side by side, by category, with the better number marked. Only columns at least two players have. */
export function compareStats(lines: (StatLine | null)[]): CompareGroup[] {
  const cats = lines.map((s) => (s ? categorize(s.labels, s.values) : {}));
  const raw = lines.map((s) => {
    const out = new Map<string, string>();
    if (!s) return out;
    let i = 0;
    for (const [cat, row] of Object.entries(categorize(s.labels, s.values))) for (const label of Object.keys(row)) {
      // Find this label's cell at or after the last one used, so repeated names (YDS) stay in step.
      const at = s.labels.findIndex((l, k) => k >= i && l.toUpperCase() === label);
      if (at >= 0) { out.set(`${cat}:${label}`, s.values[at] ?? ""); i = at + 1; }
    }
    return out;
  });
  const order: string[] = [];
  for (const c of cats) for (const cat of Object.keys(c)) if (!order.includes(cat)) order.push(cat);
  const groups: CompareGroup[] = [];
  for (const cat of order) {
    const labels: string[] = [];
    for (const c of cats) for (const l of Object.keys(c[cat] ?? {})) if (!labels.includes(l)) labels.push(l);
    const rows: CompareRow[] = [];
    for (const label of labels) {
      const nums = cats.map((c) => c[cat]?.[label] ?? null);
      if (nums.filter((x) => x != null).length < 2) continue;
      let best: number | null = null;
      if (!NEUTRAL.has(label)) {
        const lower = LOWER.has(`${cat}:${label}`);
        const have = nums.map((x, i) => [x, i] as const).filter((x): x is readonly [number, number] => x[0] != null).sort((a, b) => (lower ? a[0] - b[0] : b[0] - a[0]));
        if (have.length >= 2 && have[0]![0] !== have[1]![0]) best = have[0]![1];
      }
      rows.push({ label, values: raw.map((m) => m.get(`${cat}:${label}`) ?? null), best });
    }
    // A category is worth a section when it has some volume, not one stray carry.
    if (rows.length >= 2) groups.push({ title: TITLES[cat] ?? cat, rows });
  }
  return groups;
}
/** Which side leads a "lower is better" number like a rank or a pick. */
export function lowerBest(values: (number | null)[]): number | null {
  const have = values.map((x, i) => [x, i] as const).filter((x): x is readonly [number, number] => x[0] != null).sort((a, b) => a[0] - b[0]);
  return have.length >= 2 && have[0]![0] !== have[1]![0] ? have[0]![1] : null;
}

/* ---------------- Your dynasty league (phase 7) ---------------- */

/** The parts of a league rookie-mock pick this needs (scouting.ts LeagueMockPick). */
export interface LeaguePickLite { label: string; round: number; teamName: string; mine: boolean; final: boolean; fillsNeed?: boolean; rookie: { id?: string | undefined; name: string; pos: string } | null }
export interface LeagueFit { slot: string | null; mine: boolean; lines: string[] }
const FANTASY_POS = new Set(["QB", "RB", "WR", "TE"]);
/**
 * One prospect through the eyes of your dynasty league: where its rookie mock takes him,
 * whether he reaches your pick, and whether you need the position. Matched by the draft
 * feed's id, never by name. `picks` is the league's rookie mock in draft order.
 */
export function leagueFit(picks: LeaguePickLite[], espnId: string | undefined, pos: string, needs: string[]): LeagueFit | null {
  if (!picks.length) return null;
  const mine = picks.map((p, i) => ({ p, i })).filter((x) => x.p.mine);
  const at = espnId ? picks.findIndex((p) => p.rookie?.id === espnId) : -1;
  const lines: string[] = [];
  const rounds = Math.max(...picks.map((p) => p.round));
  if (at < 0) {
    lines.push(FANTASY_POS.has(pos.toUpperCase()) ? `He isn't in your league's ${rounds}-round rookie mock right now.` : "Your league's rookie mock covers quarterbacks, backs, receivers and tight ends, so he isn't in it.");
    return { slot: null, mine: false, lines };
  }
  const his = picks[at]!;
  lines.push(his.mine ? `Your league's rookie mock has him going ${his.label}, and that is your pick.` : `Your league's rookie mock has him going ${his.label} to ${his.teamName}.`);
  if (!his.mine) {
    const before = mine.filter((x) => x.i < at).pop(), after = mine.find((x) => x.i > at);
    if (before) lines.push(`You pick before that at ${before.p.label}, so he is there if you want him.`);
    else if (after) lines.push(`Your next pick is ${after.p.label}, ${after.i - at} ${after.i - at === 1 ? "pick" : "picks"} too late. You would have to move up.`);
    else if (!mine.length) lines.push("You don't hold a pick in this rookie draft, so it would take a trade.");
  }
  const need = needs.map((n) => n.toUpperCase()).includes(pos.toUpperCase());
  if (need) lines.push(`You are thin at ${pos}, so he fills a need.`);
  if (picks.some((p) => !p.final)) lines.push("Slots are projected from the standings until the order is set.");
  return { slot: his.label, mine: his.mine, lines };
}
/** Your picks and who the league's rookie mock gives you at each. */
export function myLeaguePicks(picks: LeaguePickLite[]): { label: string; name: string | null; pos: string; espnId: string | null; fillsNeed: boolean }[] {
  return picks.filter((p) => p.mine).map((p) => ({ label: p.label, name: p.rookie?.name ?? null, pos: p.rookie?.pos ?? "", espnId: p.rookie?.id ?? null, fillsNeed: Boolean(p.fillsNeed && p.rookie) }));
}
