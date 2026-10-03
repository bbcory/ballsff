import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import type { SportKey } from "@/lib/sports-config";

export interface SearchHit {
  kind: "team" | "player";
  id: string;
  sport: SportKey;
  competition: string;
  name: string;
  subtitle: string;
  image: string;
}

const SLUG_TO_SPORT: Record<string, SportKey> = {
  nfl: "nfl",
  "college-football": "ncaaf",
  nba: "nba",
  "mens-college-basketball": "ncaam",
  "womens-college-basketball": "ncaaw",
  mlb: "mlb",
  nhl: "nhl",
  ufc: "ufc",
};

/** Teams and players across every Scores sport. Public. */
export const searchScores = createServerFn({ method: "GET" })
  .inputValidator((d: { q: string }) => z.object({ q: z.string().trim().min(2).max(60) }).parse(d))
  .handler(async ({ data }): Promise<{ hits: SearchHit[] }> => {
    const { isSoccerCompetition } = await import("@/lib/soccer-competitions");
    const url = `https://site.web.api.espn.com/apis/search/v2?query=${encodeURIComponent(data.q)}&limit=12`;
    const res = await fetch(url, { headers: { accept: "application/json" } }).catch(() => null);
    if (!res?.ok) return { hits: [] };
    const body = (await res.json().catch(() => null)) as {
      results?: Array<{ type?: string; contents?: Array<{ uid?: string; displayName?: string; subtitle?: string; defaultLeagueSlug?: string; image?: { default?: string; defaultDark?: string } }> }>;
    } | null;
    const hits: SearchHit[] = [];
    for (const group of body?.results ?? []) {
      if (group.type !== "team" && group.type !== "player") continue;
      for (const c of group.contents ?? []) {
        const slug = c.defaultLeagueSlug ?? "";
        const soccer = isSoccerCompetition(slug);
        const sport = soccer ? ("soccer" as SportKey) : SLUG_TO_SPORT[slug];
        const id = c.uid?.match(/~[ta]:(\d+)/)?.[1];
        if (!sport || !id || !c.displayName) continue;
        hits.push({
          kind: group.type,
          id,
          sport,
          competition: soccer ? slug : "",
          name: c.displayName,
          subtitle: c.subtitle ?? "",
          image: c.image?.defaultDark ?? c.image?.default ?? "",
        });
      }
    }
    return { hits: hits.slice(0, 24) };
  });
