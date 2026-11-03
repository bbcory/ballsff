import type { HistorySource } from "./espn-history";
import { historySeason, historyUrl } from "./espn-history";

export async function historySource(a: any, leagueId: string): Promise<HistorySource> {
  const { data: league } = await a.from("leagues").select("sport,season_year").eq("id", leagueId).single();
  if (league?.sport === "nba") {
    const { data } = await a.from("site_settings").select("value").eq("key", "espn_hoops_links").maybeSingle();
    const link = data?.value?.links?.find((l: any) => l.league_id === leagueId);
    if (!link) throw new Error("This basketball league is not linked to ESPN");
    return { sport: "nba", espnId: String(link.espn_id), season: Number(link.season) - 1, teams: link.teams ?? {} };
  }
  if (league?.sport !== "nfl" || leagueId !== "f1d20746-4f05-4f58-b75b-8d45d309b832") throw new Error("This league is not linked to ESPN");
  return { sport: "nfl", espnId: "1275383238", season: Number(league.season_year), teams: {} };
}

export async function historyJson(source: HistorySource, season: number, query: string, cookie: string | null) {
  const res = await fetch(historyUrl(source, season, query), { headers: { accept: "application/json", ...(cookie ? { cookie } : {}) }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(res.status === 401 || res.status === 403 ? `ESPN needs valid league cookies for ${season}` : `ESPN returned ${res.status} for ${season}`);
  const data = await res.json() as any;
  if (!Array.isArray(data.teams)) throw new Error(`ESPN did not return league data for ${season}`);
  return data;
}

export async function historyMetadata(a: any, leagueId: string) {
  const source = await historySource(a, leagueId);
  const { data: cred } = await a.from("league_espn_credentials").select("swid,espn_s2").eq("league_id", leagueId).maybeSingle();
  const cookie = cred ? `SWID=${cred.swid}; espn_s2=${cred.espn_s2}` : null;
  const current = await historyJson(source, source.season, "view=mTeam&view=mMatchupScore&view=mSettings&view=mDraftDetail", cookie);
  return { source, cookie, current, seasons: [...(current.status?.previousSeasons ?? []).map((s: number) => historySeason(source, s)), source.season].sort((a: number, b: number) => a - b) };
}