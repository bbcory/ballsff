import { createServerFn } from "@tanstack/react-start";

import { db, requireLeagueCommish, requireMember, requireSiteAdmin } from "./session.server";
import { assertAllInLeague } from "./league-write-scope";
import {
  STREAK_BADGES,
  computeWeeklyAwards,
  weekIsFinal,
  type BadgeDefinition,
  type TeamBadge,
  type WeeklyAwardRow,
} from "./awards";

export interface AwardsData {
  definitions: BadgeDefinition[];
  badges: TeamBadge[];
  awards: WeeklyAwardRow[];
}

/** Awards/badges here come from the private ESPN-synced league only; every other league starts empty. */
async function onFeaturedLeague() {
  const { currentLeague } = await import("./session.server");
  const { leagueId } = await currentLeague();
  if (!leagueId) return false;
  const { assertFeaturedLeague } = await import("./espn-roster-sync.server");
  try {
    await assertFeaturedLeague(leagueId);
    return true;
  } catch {
    return false;
  }
}

/**
 * Commissioner of the featured (ESPN-synced) league, plus that league's own
 * legacy team ids. Badge writes use the service-role client, so every team id
 * a write touches must come from this set — never another league's team.
 */
async function featuredCommishTeams() {
  const { leagueId } = await requireLeagueCommish();
  if (!(await onFeaturedLeague())) throw new Error("Awards are only available in the ESPN-synced league.");
  const supabase = await db();
  const { data, error } = await supabase.from("teams").select("id").eq("league_id", leagueId);
  if (error) throw new Error(error.message);
  return { supabase, teamIds: new Set((data ?? []).map((t) => t.id as string)) };
}

export const getAwardsData =createServerFn({ method: "GET" }).handler(async (): Promise<AwardsData> => {
  await requireMember();
  if (!(await onFeaturedLeague())) return { definitions: [], badges: [], awards: [] };
  const supabase = await db();
  const [defs, badges, awards] = await Promise.all([
    supabase.from("badge_definitions").select("*").order("sort_order"),
    supabase.from("team_badges").select("*").order("created_at"),
    supabase
      .from("weekly_awards")
      .select("*")
      .order("season", { ascending: false })
      .order("week", { ascending: false }),
  ]);

  return {
    definitions: (defs.data ?? []) as BadgeDefinition[],
    badges: (badges.data ?? []) as TeamBadge[],
    awards: ((awards.data ?? []) as WeeklyAwardRow[]).map((a) => ({ ...a, value: Number(a.value) })),
  };
});

/**
 * Saves the automatic awards for every finished week that hasn't been saved yet,
 * then re-evaluates the streak badges. Safe to call repeatedly.
 */
export const syncWeeklyAwards = createServerFn({ method: "POST" }).handler(async () => {
  await requireMember();
  if (!(await onFeaturedLeague())) return { inserted: 0 };
  const supabase = await db();
  const { fetchEspnLeague } = await import("./espn.server");
  const league = await fetchEspnLeague();
  if (league.error) return { inserted: 0 };

  const season = league.season;
  const names = new Map(league.teams.map((t) => [t.id, t.name]));
  const teamName = (id: number | null) => (id == null ? "Bye" : (names.get(id) ?? `Team ${id}`));

  const { data: existing } = await supabase
    .from("weekly_awards")
    .select("week, kind")
    .eq("season", season);
  const have = new Set((existing ?? []).map((r) => `${r.week}:${r.kind}`));

  const weeks = Array.from(new Set(league.matchups.map((m) => m.week))).sort((a, b) => a - b);
  const rows: WeeklyAwardRow[] = [];

  for (const week of weeks) {
    const games = league.matchups.filter((m) => m.week === week);
    if (!weekIsFinal(games)) continue;
    for (const row of computeWeeklyAwards(season, week, games, teamName)) {
      if (!have.has(`${week}:${row.kind}`)) rows.push(row);
    }
  }

  if (rows.length) await supabase.from("weekly_awards").insert(rows);

  await evaluateStreakBadges(supabase, season);
  return { inserted: rows.length };
});

async function evaluateStreakBadges(supabase: any, season: number) {
  const { data: awards } = await supabase
    .from("weekly_awards")
    .select("kind, espn_team_id")
    .eq("season", season);
  const { data: teams } = await supabase.from("teams").select("id, espn_team_id");
  if (!awards || !teams) return;

  const teamByEspn = new Map<number, string>();
  for (const t of teams) if (t.espn_team_id != null) teamByEspn.set(t.espn_team_id, t.id);

  const counts = new Map<string, number>();
  for (const a of awards) {
    if (a.espn_team_id == null) continue;
    const key = `${a.kind}:${a.espn_team_id}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const grants: { team_id: string; badge_slug: string; season: number; note: string; source: string }[] =
    [];
  for (const { kind, slug, needed } of STREAK_BADGES) {
    for (const [key, count] of counts) {
      const [k, espnId] = key.split(":");
      if (k !== kind || count < needed) continue;
      const teamId = teamByEspn.get(Number(espnId));
      if (!teamId) continue;
      grants.push({
        team_id: teamId,
        badge_slug: slug,
        season,
        note: `${count} weekly ${kind} awards`,
        source: "auto",
      });
    }
  }

  if (grants.length) {
    await supabase
      .from("team_badges")
      .upsert(grants, { onConflict: "team_id,badge_slug,season" });
  }
}

/* ---------------- Commissioner actions ---------------- */

export const saveWeeklyAward = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      season: number;
      week: number;
      kind: string;
      espn_team_id: number | null;
      team_name: string;
      value?: number;
      detail?: string;
    }) => data,
  )
  .handler(async ({ data }) => {
    const { supabase } = await featuredCommishTeams();
    const { error } = await supabase.from("weekly_awards").upsert(
      {
        season: data.season,
        week: data.week,
        kind: data.kind,
        espn_team_id: data.espn_team_id,
        team_name: data.team_name,
        value: data.value ?? 0,
        detail: data.detail ?? "",
        is_override: true,
      },
      { onConflict: "season,week,kind" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const deleteWeeklyAward = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    // Weekly awards exist only for the featured league, so its commissioner owns them all.
    const { supabase } = await featuredCommishTeams();
    await supabase.from("weekly_awards").delete().eq("id", data.id);
    return { ok: true };
  });

export const grantBadge = createServerFn({ method: "POST" })
  .inputValidator(
    (data: { team_id: string; badge_slug: string; season: number | null; note?: string }) => data,
  )
  .handler(async ({ data }) => {
    const { supabase, teamIds } = await featuredCommishTeams();
    assertAllInLeague([data.team_id], teamIds, "That team isn't in this league.");
    const { error } = await supabase.from("team_badges").upsert(
      {
        team_id: data.team_id,
        badge_slug: data.badge_slug,
        season: data.season,
        note: data.note ?? "",
        source: "manual",
      },
      { onConflict: "team_id,badge_slug,season" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const revokeBadge = createServerFn({ method: "POST" })
  .inputValidator((data: { id: string }) => data)
  .handler(async ({ data }) => {
    const { supabase, teamIds } = await featuredCommishTeams();
    await supabase.from("team_badges").delete().eq("id", data.id).in("team_id", [...teamIds]);
    return { ok: true };
  });

export const saveBadgeDefinition = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      slug: string;
      name: string;
      description?: string;
      icon?: string;
      color?: string;
      tier?: string;
      sort_order?: number;
      active?: boolean;
    }) => data,
  )
  .handler(async ({ data }) => {
    // The badge catalog is app-wide, so only the site admin edits it.
    await requireSiteAdmin();
    const supabase = await db();
    const { error } = await supabase.from("badge_definitions").upsert(
      {
        slug: data.slug,
        name: data.name,
        description: data.description ?? "",
        icon: data.icon ?? "trophy",
        color: data.color ?? "amber",
        tier: data.tier ?? "legacy",
        sort_order: data.sort_order ?? 50,
        active: data.active ?? true,
      },
      { onConflict: "slug" },
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Season-end badges: points crown + regular season banner, plus optional manual picks. */
export const closeSeason = createServerFn({ method: "POST" })
  .inputValidator(
    (data: {
      season: number;
      championTeamId?: string | null;
      runnerUpTeamId?: string | null;
      lastTeamId?: string | null;
    }) => data,
  )
  .handler(async ({ data }) => {
    const { supabase, teamIds } = await featuredCommishTeams();
    assertAllInLeague(
      [data.championTeamId, data.runnerUpTeamId, data.lastTeamId].filter(Boolean),
      teamIds,
      "That team isn't in this league.",
    );
    const { fetchEspnLeague } = await import("./espn.server");
    const league = await fetchEspnLeague();

    const { data: teams } = await supabase.from("teams").select("id, espn_team_id").in("id", [...teamIds]);
    const teamByEspn = new Map<number, string>();
    for (const t of teams ?? []) if (t.espn_team_id != null) teamByEspn.set(t.espn_team_id, t.id);

    const grants: { team_id: string; badge_slug: string; season: number; note: string; source: string }[] =
      [];

    if (!league.error && league.teams.length) {
      const points = [...league.teams].sort((a, b) => b.pointsFor - a.pointsFor)[0];
      const record = [...league.teams].sort(
        (a, b) => b.wins - a.wins || b.pointsFor - a.pointsFor,
      )[0];
      const pointsId = points ? teamByEspn.get(points.id) : undefined;
      const recordId = record ? teamByEspn.get(record.id) : undefined;
      if (pointsId && points)
        grants.push({
          team_id: pointsId,
          badge_slug: "points_crown",
          season: data.season,
          note: `${Math.round(points.pointsFor)} points scored`,
          source: "auto",
        });
      if (recordId && record)
        grants.push({
          team_id: recordId,
          badge_slug: "regular_season",
          season: data.season,
          note: `${record.wins}-${record.losses} regular season`,
          source: "auto",
        });
    }

    const manual: [string | null | undefined, string][] = [
      [data.championTeamId, "champion"],
      [data.runnerUpTeamId, "runner_up"],
      [data.lastTeamId, "last_place"],
    ];
    for (const [teamId, slug] of manual) {
      if (teamId)
        grants.push({ team_id: teamId, badge_slug: slug, season: data.season, note: "", source: "manual" });
    }

    if (grants.length)
      await supabase.from("team_badges").upsert(grants, { onConflict: "team_id,badge_slug,season" });

    return { granted: grants.length };
  });
