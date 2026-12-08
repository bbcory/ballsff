/**
 * Dynasty Scouting hub (plan: Claude doc "BB Sports — Dynasty Scouting Hub Plan"). Pure rules,
 * tested in tests/scouting-hub.test.ts.
 *
 * In football dynasty leagues the Trades tab becomes Scouting from the trade deadline (or, with
 * no deadline, from the end of the regular season) until the rookie draft is finished. Trades
 * stays on the same tab behind a Scouting / Trades switch, which is hidden while trading is locked.
 */
import type { OffseasonStage } from "./dynasty";

export interface HubInput {
  format: string;
  sport: string;
  stage: OffseasonStage;
  /** The league's current week. */
  week: number;
  /** Trade deadline week, or null when the league has none. */
  deadlineWeek: number | null;
  /** Length of the regular season in weeks. */
  regularWeeks: number;
  /** Whether trades can be made right now (transactions.server tradeWindow). */
  tradesOpen: boolean;
  /** The Prospects area is switched on for members (the hub's rows open it). */
  prospectsLive: boolean;
}
export interface HubState { scouting: boolean; tradesOpen: boolean }

const OFFSEASON: OffseasonStage[] = ["rollover", "cut_resign", "order_set", "rookie_draft"];

export function hubState(i: HubInput): HubState {
  const off = { scouting: false, tradesOpen: i.tradesOpen };
  if (i.format !== "dynasty" || i.sport !== "nfl" || !i.prospectsLive) return off;
  // "preseason" is the stage after the rookie draft: Trades has the tab back.
  if (OFFSEASON.includes(i.stage)) return { scouting: true, tradesOpen: i.tradesOpen };
  if (i.stage !== "in_season") return off;
  const lastTradeWeek = i.deadlineWeek && i.deadlineWeek > 0 ? i.deadlineWeek : i.regularWeeks;
  return { scouting: lastTradeWeek > 0 && i.week > lastTradeWeek, tradesOpen: i.tradesOpen };
}

export type HubSide = "scouting" | "trades";
/** How long the tab remembers that you were on the Trades side. */
export const SIDE_MEMORY_MS = 15 * 60_000;

/**
 * Which side of the tab to show. A link that names a Trades tab (a trade notification, the
 * offers strip) always opens Trades. Otherwise Scouting, unless Trades was picked in the
 * last 15 minutes.
 */
export function hubSide(o: { hasTradeLink: boolean; stored: { side: HubSide; at: number } | null; now: number }): HubSide {
  if (o.hasTradeLink) return "trades";
  if (o.stored && o.stored.side === "trades" && o.now - o.stored.at < SIDE_MEMORY_MS && o.now >= o.stored.at) return "trades";
  return "scouting";
}

/** "1.03" for a set slot, "1st ~1.03" for a projected one, "1st" when nothing is known. */
export function pickChip(k: { round: number; slot: number | null; projectedSlot?: number | null }): string {
  const ord = k.round === 1 ? "1st" : k.round === 2 ? "2nd" : k.round === 3 ? "3rd" : `${k.round}th`;
  if (k.slot) return `${k.round}.${String(k.slot).padStart(2, "0")}`;
  if (k.projectedSlot) return `~${k.round}.${String(k.projectedSlot).padStart(2, "0")}`;
  return ord;
}

/* ---------------- Phase 3: My Picks and Teams ---------------- */

/**
 * The best players for a manager who should still be there at one of his picks: everyone the
 * league mock has gone before that pick is out, the rest are ordered by his "My team" rank.
 * `order` is the rookie draft in pick order with the mock's player at each pick (by the draft
 * feed's id, the same id rookie-fit rows carry as espnId).
 */
export function pickTargets<T extends { espnId?: string | null | undefined; rank: { mine: number } }>(
  order: { pickId: string; rookieId: string | null }[], pickId: string, rows: T[], n = 3,
): T[] {
  const at = order.findIndex((o) => o.pickId === pickId);
  if (at < 0) return [];
  const gone = new Set(order.slice(0, at).map((o) => o.rookieId).filter((x): x is string => Boolean(x)));
  return rows.filter((r) => !(r.espnId && gone.has(r.espnId))).sort((a, b) => a.rank.mine - b.rank.mine).slice(0, n);
}

/** 1 = the most valuable pick in the class. Ties share the better place. */
export function valuePlace(values: { id: string; value: number }[], id: string): { place: number; of: number } | null {
  const mine = values.find((v) => v.id === id);
  if (!mine || !(mine.value > 0)) return null;
  return { place: values.filter((v) => v.value > mine.value).length + 1, of: values.length };
}

/** The position most teams are short at, for the hub menu's live line. */
export function commonNeed(teams: { needs: string[] }[]): { pos: string; teams: number } | null {
  const n = new Map<string, number>();
  for (const t of teams) for (const p of new Set(t.needs)) n.set(p, (n.get(p) ?? 0) + 1);
  const top = [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  return top ? { pos: top[0], teams: top[1] } : null;
}
