/**
 * League menu: pins and search (League menu rework, phases 1-2, Dec 11, 2026; plan doc
 * https://claude.ai/artifact/BfcioAGe1a6fog75qm1SzY). Pure, tested in tests/league-pins.test.ts.
 * Each person pins up to MAX_PINS menu screens per league; pins show as gold tiles on top of the
 * League menu and as a row of chips on Home. Storage: league-pins.functions.ts.
 */
import type { MenuItem, MenuSection } from "./league-menu";

export const MAX_PINS = 8;

/** What a new person starts with, before he pins anything himself. */
export function defaultPins(i: { isDynasty: boolean; isKnockout: boolean; commissioner: boolean }): string[] {
  const base = i.isKnockout ? ["knockout", "standings", "waivers", "rankings"] : i.isDynasty ? ["standings", "trade-calc", "dynasty", "waivers"] : ["standings", "trade-calc", "waivers", "rankings"];
  return i.commissioner ? [...base, "commish"] : base;
}

const flat = (sections: MenuSection[]) => sections.flatMap((s) => s.items);

/** Saved pins made safe: only screens this league's menu has, no repeats, at most MAX_PINS. Null/empty saved = the starting set. */
export function resolvePins(saved: string[] | null | undefined, sections: MenuSection[], defaults: string[]): string[] {
  const have = new Set(flat(sections).map((i) => i.key));
  const src = Array.isArray(saved) ? saved : defaults;
  return [...new Set(src.filter((k) => typeof k === "string" && have.has(k)))].slice(0, MAX_PINS);
}

/** Pin or unpin. Returns the new list, or the reason it can't be pinned. */
export function togglePin(pins: string[], key: string): { pins: string[]; error?: string } {
  if (pins.includes(key)) return { pins: pins.filter((k) => k !== key) };
  if (pins.length >= MAX_PINS) return { pins, error: `You can pin up to ${MAX_PINS}. Unpin one first.` };
  return { pins: [...pins, key] };
}

/** Move a pin one place earlier (-1) or later (+1). */
export function movePin(pins: string[], key: string, by: -1 | 1): string[] {
  const i = pins.indexOf(key), j = i + by;
  if (i < 0 || j < 0 || j >= pins.length) return pins;
  const next = [...pins];
  [next[i], next[j]] = [next[j]!, next[i]!];
  return next;
}

/** The pinned menu items, in pin order. */
export function pinnedItems<T extends MenuItem>(pins: string[], sections: { items: T[] }[]): T[] {
  const by = new Map(sections.flatMap((s) => s.items).map((i) => [i.key, i]));
  return pins.flatMap((k) => (by.has(k) ? [by.get(k)!] : []));
}

/** Other words people type for a screen, so search finds it by what it does and not only by its name. */
const ALSO: Record<string, string> = {
  "fantasy-stats": "stats start sit accuracy bench luck all-play leaders efficiency", standings: "record seed wins losses table", schedule: "opponents weeks matchups", playoffs: "bracket seeds postseason", rankings: "power rankings",
  rosters: "teams players everyone", snapshot: "copy export ai", "position-ranks": "position groups depth", rivalries: "rival head to head h2h", "war-room": "live plays",
  "roster-value": "value chart worth trend", waivers: "claims faab pickups free agents add", "trade-calc": "trade calculator value fair grade", watchlist: "watching trade block star",
  dynasty: "hq outlook window picks cap contracts taxi", "pick-race": "1.01 first pick tank draft order", "dynasty-rankings": "values long term", scouting: "rookies prospects mock board", "draft-desk": "nfl draft",
  draft: "draft room", "draft-order": "order slots", "draft-recap": "grades class", "mock-draft": "mock practice", "live-draft": "mock group", "dynasty-mock": "startup mock",
  history: "champions past seasons", superlatives: "awards", punishment: "last place loser", commish: "commissioner tools dues posts", "league-settings": "settings scoring roster rules", rules: "rulebook votes", formulas: "math projections",
  leagues: "switch create join", notifications: "alerts push", safety: "privacy block report",
};

/** The menu filtered by what was typed: every word has to match the screen's name, description or its other words. */
export function searchMenu<T extends MenuItem>(sections: { label: string; items: T[] }[], query: string): T[] {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const score = (i: T) => {
    const label = i.label.toLowerCase(), all = `${label} ${i.hint.toLowerCase()} ${ALSO[i.key] ?? ""}`;
    if (!words.every((w) => all.includes(w))) return -1;
    return (label.startsWith(words[0]!) ? 3 : 0) + (words.every((w) => label.includes(w)) ? 2 : 0) + 1;
  };
  return sections.flatMap((s) => s.items).map((i, n) => ({ i, s: score(i), n })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s || a.n - b.n).map((x) => x.i);
}
