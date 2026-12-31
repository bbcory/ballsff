import type { SportKey } from "./sports-config";
import { honorYear } from "./season-turn";

export type PlayerAccolade = { id: string; name: string; count: string; seasons: string[] };
export type PlayerHonorKind = "champion" | "mvp" | "defense" | "all-star" | "all-league";
export type PlayerHonor = { kind: PlayerHonorKind; label: string };

const PRIORITY: PlayerHonorKind[] = ["champion", "mvp", "defense", "all-star", "all-league"];

/** Only current or reigning real-world honors become compact identity marks. */
export function currentPlayerHonors(sport: SportKey, accolades: PlayerAccolade[], year = honorYear(sport)): PlayerHonor[] {
  const activeYears = new Set([String(year), String(year - 1)]);
  const found = new Map<PlayerHonorKind, PlayerHonor>();
  for (const accolade of accolades) {
    if (!accolade.seasons.some((season) => activeYears.has(season))) continue;
    const name = accolade.name.toLowerCase();
    let kind: PlayerHonorKind | null = null;
    if (sport === "ufc" && /champion|title holder/.test(name)) kind = "champion";
    else if (/most valuable player|\bmvp\b/.test(name)) kind = "mvp";
    else if (/defensive player|dpoy/.test(name)) kind = "defense";
    else if (/all[- ]star/.test(name)) kind = "all-star";
    else if (/all[- ](?:nba|pro|mlb|nhl)|all league/.test(name)) kind = "all-league";
    if (kind && !found.has(kind)) found.set(kind, { kind, label: accolade.name });
  }
  return PRIORITY.flatMap((kind) => found.get(kind) ?? []).slice(0, 2);
}