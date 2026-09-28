import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";

import { isSportKey, sportConfig, type SportKey } from "@/lib/sports-config";

export interface LeaderEntry {
  id: string;
  name: string;
  team: string;
  headshot: string;
  value: string;
}

export interface LeaderCategory {
  key: string;
  label: string;
  abbr: string;
  leaders: LeaderEntry[];
}

/** Major categories per sport, in display order. */
const MAJORS: Partial<Record<SportKey, string[]>> = {
  nfl: ["passingYards", "rushingYards", "receivingYards", "passingTouchdowns", "totalTackles", "sacks", "interceptions"],
  ncaaf: ["passingYards", "rushingYards", "receivingYards", "passingTouchdowns", "sacks", "interceptions"],
  nba: ["pointsPerGame", "reboundsPerGame", "assistsPerGame", "stealsPerGame", "blocksPerGame"],
  ncaam: ["pointsPerGame", "reboundsPerGame", "assistsPerGame", "stealsPerGame", "blocksPerGame"],
  ncaaw: ["pointsPerGame", "reboundsPerGame", "assistsPerGame", "stealsPerGame", "blocksPerGame"],
  mlb: ["avg", "homeRuns", "RBIs", "stolenBases", "ERA", "strikeouts", "wins", "saves"],
  nhl: ["points", "goals", "assists", "savePct", "wins", "avgGoalsAgainst"],
};

const cache = new Map<string, { at: number; data: LeaderCategory[] }>();

function fmt(sport: SportKey, key: string, value: number | undefined, display: string | undefined) {
  // Baseball's display value is the whole stat line; show the stat itself.
  if (sport === "mlb" && typeof value === "number") {
    if (key === "avg") return value.toFixed(3).replace(/^0/, "");
    if (key === "ERA") return value.toFixed(2);
    return String(Math.round(value));
  }
  return display ?? (value != null ? String(value) : "");
}

export const getLeagueLeaders = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string }) => ({
    sport: (isSportKey(input?.sport) ? input.sport : "nfl") as SportKey,
  }))
  .handler(async ({ data }): Promise<{ categories: LeaderCategory[] }> => {
    const majors = MAJORS[data.sport];
    if (!majors) return { categories: [] };
    const hit = cache.get(data.sport);
    if (hit && Date.now() - hit.at < 30 * 60_000) return { categories: hit.data };

    type Raw = {
      leaders?: {
        categories?: Array<{
          name?: string;
          displayName?: string;
          abbreviation?: string;
          leaders?: Array<{
            value?: number;
            displayValue?: string;
            team?: { abbreviation?: string };
            athlete?: { id?: string; shortName?: string; displayName?: string; headshot?: { href?: string } };
          }>;
        }>;
      };
    };
    let json: Raw | null = null;
    try {
      const res = await fetch(
        `https://site.web.api.espn.com/apis/site/v3/sports/${sportConfig(data.sport).path}/leaders?limit=3`,
        { signal: AbortSignal.timeout(7_000), headers: { accept: "application/json", "user-agent": "curl/8.5.0" } },
      );
      if (res.ok) json = (await res.json()) as Raw;
    } catch (err) {
      console.error("[leaders] feed failed", data.sport, err instanceof Error ? err.message : err);
    }
    const byName = new Map((json?.leaders?.categories ?? []).map((c) => [c.name ?? "", c]));
    const categories = majors.flatMap((key) => {
      const c = byName.get(key);
      const leaders = (c?.leaders ?? []).slice(0, 3).flatMap((l) =>
        l.athlete?.id
          ? [{
              id: l.athlete.id,
              name: l.athlete.shortName ?? l.athlete.displayName ?? "",
              team: l.team?.abbreviation ?? "",
              headshot: l.athlete.headshot?.href ?? "",
              value: fmt(data.sport, key, l.value, l.displayValue),
            }]
          : [],
      );
      return leaders.length ? [{ key, label: c?.displayName ?? key, abbr: c?.abbreviation ?? "", leaders }] : [];
    });
    if (categories.length) cache.set(data.sport, { at: Date.now(), data: categories });
    return { categories };
  });

export const leagueLeadersQuery = (sport: SportKey) =>
  queryOptions({
    queryKey: ["league-leaders", sport],
    queryFn: () => getLeagueLeaders({ data: { sport } }),
    staleTime: 30 * 60_000,
  });
