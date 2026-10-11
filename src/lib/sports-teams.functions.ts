import { createServerFn } from "@tanstack/react-start";

import { isSportKey, sportHasTeamProfiles, type SportKey } from "@/lib/sports-config";
import { normalizeCompetition } from "@/lib/college-divisions";

/** Public team profile and statistics endpoints. All work signed out. */

function cleanSport(value: unknown): SportKey {
  return (isSportKey(value) ? value : "nfl") as SportKey;
}

function cleanId(value: unknown) {
  return String(value ?? "").slice(0, 24);
}

export const getTeamPage = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; teamId: string; competition?: string }) => ({
    sport: cleanSport(input?.sport),
    teamId: cleanId(input?.teamId),
    competition: normalizeCompetition(cleanSport(input?.sport), input?.competition),
  }))
  .handler(async ({ data }) => {
    const { getTeamProfile, getTeamSchedule, getTeamNews, getTeamInjuries, sportHasDeepTeamStats } =
      await import("@/lib/sports-teams.server");

    if (!sportHasTeamProfiles(data.sport)) return { profile: null, schedule: [], news: [], injuries: [], deep: false };

    const profile = await getTeamProfile(data.sport, data.teamId);
    if (!profile) return { profile: null, schedule: [], news: [], injuries: [], deep: false };

    const [schedule, news, injuries] = await Promise.all([
      getTeamSchedule(data.sport, data.teamId, data.competition).catch(() => []),
      getTeamNews(data.sport, data.teamId).catch(() => []),
      getTeamInjuries(data.sport, profile.id, profile.code).catch(() => []),
    ]);

    return {
      profile,
      schedule,
      news,
      injuries,
      deep: sportHasDeepTeamStats(data.sport),
    };
  });

export const getTeamRosterList = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; teamId: string }) => ({
    sport: cleanSport(input?.sport),
    teamId: cleanId(input?.teamId),
  }))
  .handler(async ({ data }) => {
    if (!sportHasTeamProfiles(data.sport)) return { groups: [] };
    const { getTeamRoster } = await import("@/lib/sports-teams.server");
    return { groups: await getTeamRoster(data.sport, data.teamId).catch(() => []) };
  });

export const getPlayerStatTable = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; teamId?: string; season?: number; page?: number; limit?: number; playerId?: string }) => ({
    sport: cleanSport(input?.sport),
    teamId: input?.teamId ? cleanId(input.teamId) : undefined,
    season: Number.isFinite(input?.season) ? Number(input?.season) : undefined,
    page: Math.min(Math.max(Number(input?.page ?? 1) || 1, 1), 40),
    limit: Math.min(Math.max(Number(input?.limit ?? 50) || 50, 10), 100),
    playerId: input?.playerId ? cleanId(input.playerId) : undefined,
  }))
  .handler(async ({ data }) => {
    if (data.sport === "ufc") return { season: new Date().getFullYear(), seasonLabel: "UFC", isCurrentSeason: true, categories: [], rows: [], pages: 1 };
    const { getPlayerStats } = await import("@/lib/sports-teams.server");
    return getPlayerStats({
      sport: data.sport,
      ...(data.teamId ? { teamId: data.teamId } : {}),
      ...(data.season ? { season: data.season } : {}),
      page: data.page,
      limit: data.limit,
      ...(data.playerId ? { playerId: data.playerId } : {}),
    });
  });

export const getTeamStatTable = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; season?: number }) => ({
    sport: cleanSport(input?.sport),
    season: Number.isFinite(input?.season) ? Number(input?.season) : undefined,
  }))
  .handler(async ({ data }) => {
    if (!sportHasTeamProfiles(data.sport)) return { season: new Date().getFullYear(), seasonLabel: "UFC", isCurrentSeason: true, categories: [], rows: [], pages: 1 };
    const { getLeagueTeamStats } = await import("@/lib/sports-teams.server");
    return getLeagueTeamStats(data.sport, data.season);
  });
