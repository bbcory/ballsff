/** Pure helpers for What's New notes (tested). */

/** Recent user-facing feature highlights the admin can load into a draft. Newest first. */
export const RECENT_HIGHLIGHTS: string[] = [
  "Superlatives: 44 season and weekly awards, with BB Points and badges for winners",
  "Matchup talk: chat with your league right on any matchup screen",
  "Share a weekly recap card with Matchup of the Week, Bad Beat and MVP",
  "Trade Calculator now lives inside Trade Hub",
  "Show your Stubs on your profile (off by default, in Privacy)",
  "League home activity feed with Trades, Waivers and Commish filters",
  "Playoff odds on Standings, Rankings and My Team",
  "Scores: pin games, favorite teams and a new My games group",
  "Injury report flags players on your roster",
  "Lab: weekly checklist, clearer Start/Sit verdicts and trade grades",
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Drop blanks, duplicates, and anything already shipped in a published note. */
export function freshBullets(candidates: string[], published: string[][]): string[] {
  const seen = new Set(published.flat().map(norm));
  const out: string[] = [];
  for (const raw of candidates) {
    const b = raw.trim();
    const k = norm(b);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(b);
  }
  return out;
}

export type UpdateNote = { id: string; title: string; bullets: string[]; status: string; published_at: string | null };

/** Only the newest published note, and only when the user hasn't seen it. */
export function noteToShow(notes: UpdateNote[], seenIds: Set<string>): UpdateNote | null {
  const latest = notes
    .filter((n) => n.status === "published" && n.published_at)
    .sort((a, b) => (b.published_at! > a.published_at! ? 1 : -1))[0];
  return latest && !seenIds.has(latest.id) ? latest : null;
}
