import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { visibleSocial } from "@/lib/social-rules";

type Visibility = "public" | "friends" | "private";

function maySee(scope: Visibility, self: boolean, friends: boolean) {
  return visibleSocial(scope, self, friends);
}

export const getMemberProfile = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) =>
    z.object({ userId: z.string().uuid() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    const { data: blocked, error: blockError } = await context.supabase.rpc("social_blocked", {
      a: context.userId,
      b: data.userId,
    });
    if (blockError || blocked) throw new Error("Profile unavailable.");
    const { data: profile, error } = await context.supabase
      .from("profiles")
      .select(
        "user_id, username, display_name, avatar_path, banner_path, bio, location, created_at, profile_accent, favorite_teams, featured_players, social_visibility, leagues_visibility, activity_visibility",
      )
      .eq("user_id", data.userId)
      .maybeSingle();
    if (error || !profile) throw new Error("Profile not found.");
    const self = context.userId === data.userId;
    const { data: friend } = self
      ? { data: true }
      : await context.supabase.rpc("are_friends", { _a: context.userId, _b: data.userId });
    const friends = Boolean(friend);
    const { data: lastSeen } = await context.supabase.rpc("social_last_seen", {
      member_id: data.userId,
    });
    const socialVisibility = (profile.social_visibility ?? "friends") as Visibility;
    const leaguesVisibility = (profile.leagues_visibility ?? "friends") as Visibility;
    const activityVisibility = (profile.activity_visibility ?? "friends") as Visibility;
    const { data: follows, error: followsError } = await context.supabase.rpc(
      "social_profile_connections",
      { member_id: data.userId },
    );
    if (followsError) throw new Error("Could not load connections.");
    const followers = (follows ?? [])
      .filter((row) => row.followed_id === data.userId)
      .map((row) => row.follower_id);
    const following = (follows ?? [])
      .filter((row) => row.follower_id === data.userId)
      .map((row) => row.followed_id);
    const followingSet = new Set(following);
    const friendIds = followers.filter((id) => followingSet.has(id));
    const visibleIds = maySee(socialVisibility, self, friends)
      ? Array.from(new Set([...followers, ...following]))
      : [];
    const { data: people } = visibleIds.length
      ? await context.supabase
          .from("profiles")
          .select("user_id, username, display_name, avatar_path")
          .in("user_id", visibleIds)
      : { data: [] };
    const personById = new Map((people ?? []).map((row) => [row.user_id, row]));
    const mapPeople = (ids: string[]) =>
      ids.flatMap((id) => {
        const person = personById.get(id);
        return person ? [person] : [];
      });
    const { data: leagues } = maySee(leaguesVisibility, self, friends)
      ? await context.supabase.rpc("social_profile_leagues", { member_id: data.userId })
      : { data: [] };
    const { data: ownFollow } = await context.supabase
      .from("user_follows")
      .select("followed_id")
      .eq("follower_id", context.userId)
      .eq("followed_id", data.userId)
      .maybeSingle();
    const viewerFollows = Boolean(ownFollow);
    return {
      profile: {
        userId: profile.user_id,
        username: profile.username,
        displayName: profile.display_name || profile.username,
        avatarPath: profile.avatar_path,
        bannerPath: profile.banner_path,
        bio: profile.bio,
        location: profile.location,
        createdAt: profile.created_at,
        accent: profile.profile_accent,
        favoriteTeams: profile.favorite_teams as Record<string, string>,
        featuredPlayers: profile.featured_players as Array<{
          sport: string;
          id: string;
          name: string;
          team?: string;
          headshot?: string;
        }>,
        lastSeenAt: maySee(activityVisibility, self, friends) ? lastSeen : null,
      },
      social: {
        visible: maySee(socialVisibility, self, friends),
        followers: mapPeople(followers),
        following: mapPeople(following),
        friends: mapPeople(friendIds),
        followerCount: maySee(socialVisibility, self, friends) ? followers.length : null,
        followingCount: maySee(socialVisibility, self, friends) ? following.length : null,
        friendCount: maySee(socialVisibility, self, friends) ? friendIds.length : null,
      },
      leagues: (leagues ?? []).map((row) => ({
        role: row.member_role,
        leagues: { name: row.league_name },
      })),
      relationship: { self, friends, following: viewerFollows },
    };
  });

export const toggleMemberFollow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; follow: boolean }) =>
    z.object({ userId: z.string().uuid(), follow: z.boolean() }).parse(input),
  )
  .handler(async ({ data, context }) => {
    if (data.userId === context.userId) throw new Error("You cannot follow yourself.");
    const query = data.follow
      ? context.supabase
          .from("user_follows")
          .upsert({ follower_id: context.userId, followed_id: data.userId })
      : context.supabase
          .from("user_follows")
          .delete()
          .eq("follower_id", context.userId)
          .eq("followed_id", data.userId);
    const { error } = await query;
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/* ------------------------------------------------------------------ */
/* Member overview: level, titles, leagues, you-vs-them, fantasy stats */
/* ------------------------------------------------------------------ */

const MAX_PROFILE_LEAGUES = 6;

type ProfileRow = Record<string, unknown> | null;

/** Who may see this member's fantasy stats. Defaults to everyone until 0293 adds the column. */
function statsScope(row: ProfileRow): Visibility {
  const v = row?.["stats_visibility"];
  return v === "friends" || v === "private" || v === "public" ? v : "public";
}

/**
 * Everything on a member's profile beyond the basics: BB Level, equipped title and frame,
 * championships, their leagues with records, your head-to-head in shared leagues, mutual
 * friends, Binder rank and this season's Fantasy Stats. Each part follows the member's
 * privacy settings; leagues you share are always shown (you can already see them).
 */
export const getMemberOverview = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string }) => z.object({ userId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: blocked } = await context.supabase.rpc("social_blocked", { a: context.userId, b: data.userId });
    if (blocked) throw new Error("Profile unavailable.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const db = supabaseAdmin as any;
    const self = context.userId === data.userId;
    const mp = await import("./member-profile");

    const [{ data: row }, { data: friend }] = await Promise.all([
      db.from("profiles").select("*").eq("user_id", data.userId).maybeSingle(),
      self ? Promise.resolve({ data: true }) : context.supabase.rpc("are_friends", { _a: context.userId, _b: data.userId }),
    ]);
    if (!row) throw new Error("Profile not found.");
    const friends = Boolean(friend);
    const seeLeagues = maySee(((row.leagues_visibility as Visibility | null) ?? "friends"), self, friends);
    const seeSocial = maySee(((row.social_visibility as Visibility | null) ?? "friends"), self, friends);
    const seeStats = maySee(statsScope(row), self, friends);

    const safe = async <T,>(p: Promise<T>, fallback: T): Promise<T> => {
      try { return await p; } catch (e) { console.error("[member-overview]", e); return fallback; }
    };

    // Level, cosmetics, Binder.
    const [level, showcase, binder] = await Promise.all([
      safe((async () => (await import("./points.server")).levelInfoFor(db, data.userId))(), null),
      safe((async () => (await db.from("user_showcase").select("equipped_frame, equipped_title").eq("user_id", data.userId).maybeSingle()).data)(), null),
      safe((async () => {
        const list = await (await import("./packs.server")).binderRankings(db);
        const mine = list.find((r) => r.userId === data.userId);
        return mine ? { rank: mine.rank, of: list.length, value: mine.value, cards: mine.cards, players: mine.players, best: mine.best ? { name: mine.best.name, finish: String(mine.best.finish), serial: mine.best.serial } : null } : null;
      })(), null),
    ]);

    // Teams and leagues.
    const [{ data: theirTeams }, { data: myTeams }] = await Promise.all([
      db.from("teams_v2").select("id, name, logo_url, league_id").eq("owner_user_id", data.userId).limit(40),
      self ? Promise.resolve({ data: [] }) : db.from("teams_v2").select("id, league_id").eq("owner_user_id", context.userId).limit(40),
    ]);
    const mineByLeague = new Map<string, Set<string>>();
    for (const t of (myTeams ?? []) as Array<{ id: string; league_id: string }>) {
      const s = mineByLeague.get(t.league_id) ?? new Set<string>();
      s.add(t.id);
      mineByLeague.set(t.league_id, s);
    }
    const teams = (theirTeams ?? []) as Array<{ id: string; name: string; logo_url: string | null; league_id: string }>;
    const leagueIds = [...new Set(teams.map((t) => t.league_id))];
    const { data: leagueRows } = leagueIds.length
      ? await db.from("leagues").select("id, name, sport, is_test_league, league_format").in("id", leagueIds)
      : { data: [] };
    const visibleLeagues = ((leagueRows ?? []) as Array<{ id: string; name: string; sport: string | null; is_test_league: boolean | null; league_format: string | null }>)
      .filter((l) => !l.is_test_league)
      .map((l) => ({ ...l, shared: mineByLeague.has(l.id) }))
      .filter((l) => l.shared || seeLeagues)
      .sort((a, b) => Number(b.shared) - Number(a.shared))
      .slice(0, MAX_PROFILE_LEAGUES);

    const { loadRivalryData } = await import("./rivalry-data.server");
    const perLeague = await Promise.all(visibleLeagues.map(async (l) => {
      const mineTeams = teams.filter((t) => t.league_id === l.id);
      const ids = new Set(mineTeams.map((t) => t.id));
      const games = await safe(loadRivalryData(l.id).then((d) => (d.games ?? []) as import("./member-profile").ProfileGame[]), []);
      const season = games.reduce((m, g) => Math.max(m, g.season), 0);
      const h2h = l.shared ? mp.headToHead(games, mineByLeague.get(l.id)!, ids) : null;
      return {
        leagueId: l.id,
        name: l.name,
        sport: String(l.sport ?? "nfl"),
        format: l.league_format,
        shared: l.shared,
        team: mineTeams[0]?.name ?? "Team",
        logo: mineTeams[0]?.logo_url ?? null,
        record: season ? mp.teamRecord(games, ids, season) : { w: 0, l: 0, t: 0 },
        allTime: mp.teamRecord(games, ids),
        h2h,
      };
    }));

    // Championships (finished seasons recorded in the app).
    const teamIds = teams.map((t) => t.id);
    const { data: titles } = teamIds.length
      ? await db.from("league_seasons").select("league_id, season, champion_team_id, runner_up_team_id").or(`champion_team_id.in.(${teamIds.join(",")}),runner_up_team_id.in.(${teamIds.join(",")})`)
      : { data: [] };
    const nameOf = new Map(((leagueRows ?? []) as Array<{ id: string; name: string }>).map((l) => [l.id, l.name]));
    const titleRows = ((titles ?? []) as Array<{ league_id: string; season: number; champion_team_id: string | null; runner_up_team_id: string | null }>);
    const championships = seeLeagues || self
      ? titleRows.filter((t) => t.champion_team_id && teamIds.includes(t.champion_team_id)).map((t) => ({ league: nameOf.get(t.league_id) ?? "League", season: t.season })).sort((a, b) => b.season - a.season)
      : [];
    const runnerUps = seeLeagues || self ? titleRows.filter((t) => t.runner_up_team_id && teamIds.includes(t.runner_up_team_id)).length : 0;

    // Mutual friends.
    let mutual: { count: number; people: Array<{ userId: string; name: string; avatarPath: string | null }> } = { count: 0, people: [] };
    if (!self && seeSocial) {
      mutual = await safe((async () => {
        const gs = await import("./games.server");
        const [a, b] = await Promise.all([gs.friendIds(db, context.userId), gs.friendIds(db, data.userId)]);
        const ids = mp.mutualIds(a, b, [context.userId, data.userId]);
        const { data: people } = ids.length ? await db.from("profiles").select("user_id, username, display_name, avatar_path").in("user_id", ids.slice(0, 6)) : { data: [] };
        return {
          count: ids.length,
          people: ((people ?? []) as Array<{ user_id: string; username: string | null; display_name: string | null; avatar_path: string | null }>).map((p) => ({ userId: p.user_id, name: p.display_name || p.username || "Member", avatarPath: p.avatar_path })),
        };
      })(), mutual);
    }

    // Fantasy Stats (this season, football).
    const fantasy = seeStats
      ? await safe((async () => {
          const s = await (await import("./fantasy-stats.server")).careerFantasyStats(data.userId);
          const c = s.career;
          return c ? { season: s.season, record: c.record, accuracy: c.accuracy, right: c.right, spots: c.spots, leftPerWeek: c.leftPerWeek, gut: c.gut, luck: c.luck, perfectWeeks: c.perfectWeeks, leagues: c.leagues.length } : null;
        })(), null)
      : null;

    const shared = perLeague.filter((l) => l.shared);
    const h2h = mp.mergeHeadToHead(shared.flatMap((l) => (l.h2h ? [l.h2h] : [])));
    const career = perLeague.reduce((r, l) => mp.addRecords(r, l.allTime), { w: 0, l: 0, t: 0 });

    return {
      self,
      level: level ? { level: level.level, tier: level.tier, progress: level.progress } : null,
      frame: (showcase?.equipped_frame as string | null) ?? null,
      title: (showcase?.equipped_title as string | null) ?? null,
      binder,
      leagues: perLeague.map(({ h2h: _h, allTime: _a, ...l }) => l),
      leaguesHidden: !seeLeagues && !self,
      career: seeLeagues || self ? career : null,
      championships,
      runnerUps,
      versus: self || !shared.length ? null : { sharedLeagues: shared.map((l) => l.name), h2h },
      mutual,
      fantasy,
      fantasyHidden: !seeStats,
    };
  });

export type MemberOverview = Awaited<ReturnType<typeof getMemberOverview>>;

/** Your own "who can see my fantasy stats" setting. Works before migration 0293 (reads as public). */
export const getMyStatsVisibility = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { data } = await (supabaseAdmin as any).from("profiles").select("*").eq("user_id", context.userId).maybeSingle();
    return { visibility: statsScope(data), ready: Boolean(data && "stats_visibility" in data) };
  });

export const setMyStatsVisibility = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { visibility: Visibility }) => z.object({ visibility: z.enum(["public", "friends", "private"]) }).parse(input))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const { error } = await (supabaseAdmin as any).from("profiles").update({ stats_visibility: data.visibility }).eq("user_id", context.userId);
    if (error) throw new Error("That setting isn't available yet. Try again after the next app update.");
    return { ok: true as const };
  });
