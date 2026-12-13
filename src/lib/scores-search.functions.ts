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
  wnba: "wnba",
  "college-baseball": "ncaabsb",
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
    const { espnJsonAny } = await import("@/lib/espn-http.server");
    const qs = `query=${encodeURIComponent(data.q)}&limit=40`;
    // Our own player lists, matched without punctuation ("jamarr" finds Ja'Marr; the outside
    // search only matches the name as spelled). Runs beside the outside search and goes first.
    const own = ownPlayerHits(data.q).catch(() => [] as SearchHit[]);
    // site.web refuses requests from the published app's servers; plain host first.
    const body = (await espnJsonAny([`https://site.api.espn.com/apis/search/v2?${qs}`, `https://site.web.api.espn.com/apis/search/v2?${qs}`]).catch(() => null)) as {
      results?: Array<{ type?: string; contents?: Array<{ uid?: string; displayName?: string; subtitle?: string; defaultLeagueSlug?: string; image?: { default?: string; defaultDark?: string } }> }>;
    } | null;
    const hits: SearchHit[] = [];
    for (const group of body?.results ?? []) {
      if (group.type !== "team" && group.type !== "player") continue;
      for (const c of group.contents ?? []) {
        const slug = c.defaultLeagueSlug ?? "";
        const soccer = isSoccerCompetition(slug);
        const sport = soccer ? ("soccer" as SportKey) : SLUG_TO_SPORT[slug] ?? (String(c.uid ?? "").startsWith("s:3301") ? ("ufc" as SportKey) : undefined);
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
    const mine = await own;
    const seen = new Set(hits.map((h) => `${h.kind}:${h.sport}:${h.id}`));
    const extra = mine.filter((h) => !seen.has(`${h.kind}:${h.sport}:${h.id}`));
    // Ours first only when the outside search found no player at all; otherwise after its matches.
    const merged = hits.some((h) => h.kind === "player") ? [...hits.slice(0, 24), ...extra] : [...extra, ...hits];
    return { hits: merged.slice(0, 36) };
  });

/** Players from our own tables whose name matches the typed letters, punctuation ignored. */
async function ownPlayerHits(q: string): Promise<SearchHit[]> {
  const { namePattern, nameRank } = await import("@/lib/name-search");
  const pattern = namePattern(q);
  if (!pattern) return [];
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  const [nfl, daily] = await Promise.all([
    db.from("nfl_players").select("espn_id, full_name, position, nfl_team, is_active").filter("full_name", "imatch", pattern).not("espn_id", "is", null).order("is_active", { ascending: false }).limit(12),
    db.from("fantasy_players").select("id, full_name, sport, team_code, positions, headshot_url").filter("full_name", "imatch", pattern).in("sport", ["nba", "nhl", "mlb", "ncaaf"]).limit(16),
  ]);
  const out: SearchHit[] = [];
  for (const p of nfl.data ?? []) {
    out.push({
      kind: "player", id: String(p.espn_id), sport: "nfl", competition: "", name: String(p.full_name),
      subtitle: [p.position, p.nfl_team].filter(Boolean).join(" · "),
      image: `https://a.espncdn.com/i/headshots/nfl/players/full/${p.espn_id}.png`,
    });
  }
  for (const p of daily.data ?? []) {
    out.push({
      kind: "player", id: String(p.id), sport: p.sport as SportKey, competition: "", name: String(p.full_name),
      subtitle: [((p.positions ?? []) as string[])[0], p.team_code].filter(Boolean).join(" · "),
      image: String(p.headshot_url ?? ""),
    });
  }
  return out.sort((a, b) => nameRank(a.name, q) - nameRank(b.name, q)).slice(0, 14);
}

const teamDirCache = new Map<string, { at: number; v: Promise<SearchHit[]> }>();
const DIV_GROUP: Record<string, string> = { "": "80", fcs: "81", d2: "57", d3: "58" };

/** Every team (or UFC fighter) in one sport/competition matching a partial name. Public. */
export const searchSportEntities = createServerFn({ method: "GET" })
  .inputValidator((d: { q: string; sport: string; competition?: string }) =>
    z.object({ q: z.string().trim().min(1).max(60), sport: z.string().max(20), competition: z.string().max(40).optional() }).parse(d))
  .handler(async ({ data }): Promise<{ hits: SearchHit[] }> => {
    const { sportConfig } = await import("@/lib/sports-config");
    const sport = data.sport as SportKey;
    const q = data.q.toLowerCase();
    if (sport === "ufc") {
      const { espnJsonAny } = await import("@/lib/espn-http.server");
      const qs = `query=${encodeURIComponent(data.q)}&limit=50&type=player`;
      const body = (await espnJsonAny([`https://site.api.espn.com/apis/search/v2?${qs}`, `https://site.web.api.espn.com/apis/search/v2?${qs}`])) as any;
      const hits: SearchHit[] = [];
      for (const g of body?.results ?? []) for (const c of g.contents ?? []) {
        if (!String(c.uid ?? "").startsWith("s:3301")) continue;
        const id = c.uid.match(/~a:(\d+)/)?.[1];
        if (id && c.displayName) hits.push({ kind: "player", id, sport, competition: "", name: c.displayName, subtitle: c.subtitle ?? "UFC", image: c.image?.defaultDark ?? c.image?.default ?? "" });
      }
      return { hits: hits.slice(0, 15) };
    }
    const comp = data.competition ?? "";
    const path = sport === "soccer" && comp ? `soccer/${comp}` : sportConfig(sport).path;
    const groups = sport === "ncaaf" ? `&groups=${DIV_GROUP[comp] ?? "80"}` : "";
    const key = path + groups;
    let entry = teamDirCache.get(key);
    if (!entry || Date.now() - entry.at > 24 * 3_600_000) {
      const v = fetch(`https://site.api.espn.com/apis/site/v2/sports/${path}/teams?limit=1000${groups}`)
        .then((r) => r.json())
        .then((b: any) => (b?.sports?.[0]?.leagues?.[0]?.teams ?? []).map(({ team: t }: any): SearchHit => ({
          kind: "team", id: String(t.id), sport, competition: sport === "soccer" ? comp : "",
          name: t.displayName ?? t.location ?? "", subtitle: [t.abbreviation, t.location].filter(Boolean).join(" · "),
          image: t.logos?.[0]?.href ?? "",
        })))
        .catch(() => [] as SearchHit[]);
      entry = { at: Date.now(), v };
      teamDirCache.set(key, entry);
    }
    const all = await entry.v;
    const score = (h: SearchHit) => {
      const n = h.name.toLowerCase(), s = h.subtitle.toLowerCase();
      if (n.startsWith(q) || s.startsWith(q)) return 0;
      if (n.split(/\s+/).some((w) => w.startsWith(q))) return 1;
      if (n.includes(q) || s.includes(q)) return 2;
      return 9;
    };
    return { hits: all.map((h) => [score(h), h] as const).filter(([s]) => s < 9).sort((a, b) => a[0] - b[0] || a[1].name.localeCompare(b[1].name)).slice(0, 15).map(([, h]) => h) };
  });
