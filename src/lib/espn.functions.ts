import { createServerFn } from "@tanstack/react-start";
import { fetchEspnBoxscore, fetchEspnLeague } from "./espn.server";
import { requireSiteAdmin } from "./session.server";

export const getEspnLeague = createServerFn({ method: "GET" }).handler(async () => {
  return fetchEspnLeague();
});

export const getEspnBoxscore = createServerFn({ method: "GET" })
  .inputValidator((data: { week: number; homeTeamId: number }) => data)
  .handler(async ({ data }) => fetchEspnBoxscore(data.week, data.homeTeamId));

/** Owner-only: mirror the ESPN league's rosters into the featured league. */
export const previewEspnRosterSync = createServerFn({ method: "POST" })
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data }) => {
    await requireSiteAdmin();
    const { assertFeaturedLeague, previewEspnRosters } = await import("./espn-roster-sync.server");
    await assertFeaturedLeague(data.leagueId);
    return previewEspnRosters(data.leagueId);
  });

export const applyEspnRosterSync = createServerFn({ method: "POST" })
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data }) => {
    const userId = await requireSiteAdmin();
    const { assertFeaturedLeague, applyEspnRosters } = await import("./espn-roster-sync.server");
    await assertFeaturedLeague(data.leagueId);
    return applyEspnRosters(data.leagueId, userId);
  });
