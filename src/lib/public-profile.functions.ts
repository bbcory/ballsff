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
  .inputValidator((input: { userId: string }) => z.object({ userId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    const { data: blocked, error: blockError } = await context.supabase.rpc("social_blocked", { a: context.userId, b: data.userId });
    if (blockError || blocked) throw new Error("Profile unavailable.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profile, error } = await context.supabase
      .from("profiles")
      .select("user_id, username, display_name, avatar_path, banner_path, bio, location, created_at, profile_accent, favorite_teams, featured_players, social_visibility, leagues_visibility, activity_visibility")
      .eq("user_id", data.userId)
      .maybeSingle();
    if (error || !profile) throw new Error("Profile not found.");
    const self = context.userId === data.userId;
    const { data: friend } = self
      ? { data: true }
      : await context.supabase.rpc("are_friends", { _a: context.userId, _b: data.userId });
    const friends = Boolean(friend);
    const { data: lastSeen } = await context.supabase.rpc("social_last_seen", { member_id: data.userId });
    const socialVisibility = (profile.social_visibility ?? "friends") as Visibility;
    const leaguesVisibility = (profile.leagues_visibility ?? "friends") as Visibility;
    const activityVisibility = (profile.activity_visibility ?? "friends") as Visibility;
    const { data: follows } = await context.supabase
      .from("user_follows")
      .select("follower_id, followed_id")
      .or(`follower_id.eq.${data.userId},followed_id.eq.${data.userId}`);
    const followers = (follows ?? []).filter((row) => row.followed_id === data.userId).map((row) => row.follower_id);
    const following = (follows ?? []).filter((row) => row.follower_id === data.userId).map((row) => row.followed_id);
    const followingSet = new Set(following);
    const friendIds = followers.filter((id) => followingSet.has(id));
    const visibleIds = maySee(socialVisibility, self, friends) ? Array.from(new Set([...followers, ...following])) : [];
    const { data: people } = visibleIds.length
      ? await context.supabase.from("profiles").select("user_id, username, display_name, avatar_path").in("user_id", visibleIds)
      : { data: [] };
    const personById = new Map((people ?? []).map((row) => [row.user_id, row]));
    const mapPeople = (ids: string[]) => ids.flatMap((id) => { const person = personById.get(id); return person ? [person] : []; });
    const { data: leagues } = maySee(leaguesVisibility, self, friends)
      ? await supabaseAdmin.from("league_members").select("league_id, role, leagues(name)").eq("user_id", data.userId).eq("status", "active")
      : { data: [] };
    const viewerFollows = (follows ?? []).some((row) => row.follower_id === context.userId && row.followed_id === data.userId);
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
        featuredPlayers: profile.featured_players as Array<{ sport: string; id: string; name: string; team?: string }>,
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
      leagues: leagues ?? [],
      relationship: { self, friends, following: viewerFollows },
    };
  });

export const toggleMemberFollow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { userId: string; follow: boolean }) => z.object({ userId: z.string().uuid(), follow: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    if (data.userId === context.userId) throw new Error("You cannot follow yourself.");
    const query = data.follow
      ? context.supabase.from("user_follows").upsert({ follower_id: context.userId, followed_id: data.userId })
      : context.supabase.from("user_follows").delete().eq("follower_id", context.userId).eq("followed_id", data.userId);
    const { error } = await query;
    if (error) throw new Error(error.message);
    return { ok: true };
  });