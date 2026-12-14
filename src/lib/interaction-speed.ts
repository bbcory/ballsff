/**
 * Whole-app speed log (speed pass, Phase 7). Pure rules; the watcher is components/speed-interactions.tsx.
 *
 * The launch readout answers "how long to open the app". This answers "how long does everything
 * else take": every screen change (timed until the screen's real content is showing, not just the
 * route switch), going back, tab and section switches, sheets and pop-ups opening, and saves
 * (tap to confirmed by the server). Device-only and admin-only: nothing here is sent anywhere.
 */

export type InteractionKind = "screen" | "back" | "tab" | "section" | "sheet" | "save";

export interface Interaction {
  kind: InteractionKind;
  /** Screen address with ids folded ("/scores/:n/:id"), sheet title, or the action's name. */
  label: string;
  /** Tap (or navigation start) until content was showing / the server confirmed. */
  ms: number;
  /** Screens only: how much of that was the route switch itself. */
  routeMs?: number;
  /** Screens and sheets: true when content was there at once (from memory or a saved copy). */
  instant?: boolean;
  /** Saves: false when the server said no. Screens: false when it never settled (timed out). */
  ok?: boolean;
  /** The screen the person was on (sheets and saves). */
  on?: string;
  at: string;
}

export const INTERACTIONS_KEY = "bb-speed-interactions";
export const SLOW_MAX = 20;
export const RECENT_MAX = 40;
/** A screen that hasn't shown content by now is logged as "never settled". */
export const SETTLE_CAP_MS = 15_000;

export interface InteractionLog { slow: Interaction[]; recent: Interaction[] }
export const EMPTY_LOG: InteractionLog = { slow: [], recent: [] };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** "/scores/14/7b1c…" → "/scores/:n/:id", so the same screen groups together whatever it is showing. */
export function screenLabel(path: string): string {
  const clean = (path.split("?")[0] ?? "").split("#")[0] ?? "";
  const parts = clean.split("/").filter(Boolean).map((p) => (UUID.test(p) ? ":id" : /^\d+$/.test(p) ? ":n" : p.length > 24 ? ":id" : p));
  return `/${parts.join("/")}`;
}

/** What kind of screen change this was. Back wins, then a bottom-tab press, then a change of section. */
export function navKind(opts: { back: boolean; fromTabBar: boolean; fromPath: string; toPath: string }): InteractionKind {
  if (opts.back) return "back";
  if (opts.fromTabBar) return "tab";
  const section = (p: string) => p.split("/").filter(Boolean)[0] ?? "";
  // Fantasy screens sit at the top level (/roster, /players…), so only the big areas count as sections.
  const AREAS = ["live", "lab", "cards", "games", "status", "stubs", "points", "baller", "admin", "rebuild"];
  const area = (p: string) => (AREAS.includes(section(p)) ? section(p) : "fantasy");
  return area(opts.fromPath) !== area(opts.toPath) ? "section" : "screen";
}

export interface QueryLike { status: string; fetchStatus: string; observers: number }

/**
 * "Real content is showing" = no query that a mounted screen is waiting on is still on its first
 * load. A query that already has data and is only re-checking in the background does not count:
 * the person is looking at content. Queries nobody is showing (prefetches) do not count either.
 */
export function contentShown(queries: QueryLike[]): boolean {
  return !queries.some((q) => q.observers > 0 && q.status === "pending" && q.fetchStatus === "fetching");
}

/** Newest first, capped. */
export function pushRecent(list: Interaction[], rec: Interaction, max = RECENT_MAX): Interaction[] {
  return [rec, ...list].slice(0, max);
}

/**
 * The slowest things seen on this device, slowest first. One row per (kind, label): a screen that
 * is slow every time takes one row showing its worst time, so 20 rows are 20 different slow spots.
 */
export function pushSlow(list: Interaction[], rec: Interaction, max = SLOW_MAX): Interaction[] {
  const same = (a: Interaction) => a.kind === rec.kind && a.label === rec.label;
  const prior = list.find(same);
  if (prior && prior.ms >= rec.ms) return list;
  return [...list.filter((a) => !same(a)), rec].sort((a, b) => b.ms - a.ms).slice(0, max);
}

export function addInteraction(log: InteractionLog, rec: Interaction): InteractionLog {
  return { slow: pushSlow(log.slow, rec), recent: pushRecent(log.recent, rec) };
}

const KINDS: InteractionKind[] = ["screen", "back", "tab", "section", "sheet", "save"];
function sound(x: unknown): x is Interaction {
  const r = x as Interaction | null;
  return Boolean(r) && typeof r!.label === "string" && typeof r!.ms === "number" && Number.isFinite(r!.ms) && KINDS.includes(r!.kind) && typeof r!.at === "string";
}

/** Read the saved log back safely. */
export function readInteractions(raw: string | null | undefined): InteractionLog {
  try {
    const v = JSON.parse(raw ?? "null") as Partial<InteractionLog> | null;
    if (!v || typeof v !== "object") return EMPTY_LOG;
    return {
      slow: (Array.isArray(v.slow) ? v.slow : []).filter(sound).slice(0, SLOW_MAX),
      recent: (Array.isArray(v.recent) ? v.recent : []).filter(sound).slice(0, RECENT_MAX),
    };
  } catch {
    return EMPTY_LOG;
  }
}

/** Middle time per kind over the recent list, for the one-line summary. */
export function middleByKind(recent: Interaction[]): Array<{ kind: InteractionKind; ms: number; count: number }> {
  return KINDS.map((kind) => {
    const xs = recent.filter((r) => r.kind === kind && r.ok !== false).map((r) => r.ms).sort((a, b) => a - b);
    if (!xs.length) return null;
    const mid = xs.length % 2 ? xs[(xs.length - 1) / 2]! : Math.round((xs[xs.length / 2 - 1]! + xs[xs.length / 2]!) / 2);
    return { kind, ms: mid, count: xs.length };
  }).filter((x): x is { kind: InteractionKind; ms: number; count: number } => x !== null);
}

export const KIND_LABEL: Record<InteractionKind, string> = { screen: "open", back: "back", tab: "tab", section: "section", sheet: "sheet", save: "save" };

/** One readable row: "back /roster 0.04s (from memory)". */
export function interactionLine(r: Interaction): string {
  const s = `${(r.ms / 1000).toFixed(2)}s`;
  const bits: string[] = [];
  if (r.ok === false) bits.push(r.kind === "save" ? "failed" : "never settled");
  if (r.instant) bits.push("from memory");
  if (r.routeMs != null && !r.instant) bits.push(`route ${(r.routeMs / 1000).toFixed(2)}s`);
  if (r.on && r.kind !== "screen") bits.push(`on ${r.on}`);
  return `${KIND_LABEL[r.kind]} ${r.label} ${s}${bits.length ? ` (${bits.join(", ")})` : ""}`;
}
