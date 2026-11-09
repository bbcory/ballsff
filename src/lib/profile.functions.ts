import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { appearanceSchema, type ProfileAccent, type ProfileBackground } from "./appearance";
import {
  normalizeUsername,
  tidyUsername,
  usernameProblem,
  USERNAME_DOMAIN,
} from "./account.functions";

const USERNAME_COOLDOWN_DAYS = 30;

export type ProfileUpdate = {
  displayName?: string;
  username?: string;
  bio?: string;
  favoriteNflTeam?: string | null;
  location?: string | null;
  avatarPath?: string | null;
  hideProfileDetails?: boolean;
  hidePublicPicks?: boolean;
  allowMessagesFrom?: "friends" | "anyone";
  bannerPath?: string | null;
  profileAccent?: ProfileAccent;
  profileBackground?: ProfileBackground;
  displayDensity?: "compact" | "comfortable";
  favoriteTeams?: Record<string, string>;
  preferredSports?: string[];
  featuredPlayers?: Array<{ sport: string; id: string; name: string; team?: string; headshot?: string }>;
  socialVisibility?: "public" | "friends" | "private";
  leaguesVisibility?: "public" | "friends" | "private";
  activityVisibility?: "public" | "friends" | "private";
};

/** Tells the app whether this account still has to pick a valid username. */
export const myAccountState = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await supabaseAdmin
      .from("profiles")
      .select("username, username_locked, terms_accepted_at, hide_profile_details, hide_public_picks, allow_messages_from, social_visibility, leagues_visibility, activity_visibility")
      .eq("user_id", context.userId)
      .maybeSingle();
    return {
      username: (data?.["username"] as string | null) ?? "",
      mustRename: Boolean(data?.["username_locked"]),
      termsAcceptedAt: (data?.["terms_accepted_at"] as string | null) ?? null,
      hideProfileDetails: Boolean(data?.["hide_profile_details"]),
      hidePublicPicks: Boolean(data?.["hide_public_picks"]),
      allowMessagesFrom: ((data?.["allow_messages_from"] as string | null) ?? "friends") as "friends" | "anyone",
      socialVisibility: ((data?.["social_visibility"] as string | null) ?? "friends") as "public" | "friends" | "private",
      leaguesVisibility: ((data?.["leagues_visibility"] as string | null) ?? "friends") as "public" | "friends" | "private",
      activityVisibility: ((data?.["activity_visibility"] as string | null) ?? "friends") as "public" | "friends" | "private",
    };
  });

/** Records that the signed-in member accepted the current terms. */
export const acceptTerms = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("profiles")
      .update({ terms_accepted_at: new Date().toISOString() })
      .eq("user_id", context.userId);
    return { ok: true as const };
  });

export const updateMyProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: ProfileUpdate) => ({ ...d, ...appearanceSchema.parse(d) }))
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const userId = context.userId;

    const { data: current } = await supabaseAdmin
      .from("profiles")
      .select("username, username_key, username_changed_at, username_locked")
      .eq("user_id", userId)
      .maybeSingle();
    if (!current) throw new Error("We couldn't find your profile.");

    type ProfilePatch = {
      display_name?: string;
      bio?: string | null;
      favorite_nfl_team?: string | null;
      location?: string | null;
      avatar_path?: string | null;
      username?: string;
      username_key?: string;
      username_changed_at?: string;
      username_locked?: boolean;
      hide_profile_details?: boolean;
      hide_public_picks?: boolean;
      allow_messages_from?: string;
      banner_path?: string | null;
      profile_accent?: string;
      profile_background?: string;
      display_density?: string;
      favorite_teams?: Record<string, string>;
      preferred_sports?: string[];
      featured_players?: Array<{ sport: string; id: string; name: string; team?: string; headshot?: string }>;
      social_visibility?: string;
      leagues_visibility?: string;
      activity_visibility?: string;
    };
    const patch: ProfilePatch = {};

    if (data.displayName !== undefined) {
      const name = data.displayName.trim().slice(0, 40);
      if (name.length < 2) throw new Error("Display name needs at least 2 characters.");
      patch["display_name"] = name;
    }
    if (data.bio !== undefined) patch["bio"] = data.bio.trim().slice(0, 160) || null;
    if (data.favoriteNflTeam !== undefined) patch["favorite_nfl_team"] = data.favoriteNflTeam || null;
    if (data.location !== undefined) patch["location"] = (data.location ?? "").trim().slice(0, 60) || null;
    if (data.avatarPath !== undefined) patch["avatar_path"] = data.avatarPath;
    if (data.hideProfileDetails !== undefined) patch["hide_profile_details"] = data.hideProfileDetails;
    if (data.hidePublicPicks !== undefined) patch["hide_public_picks"] = data.hidePublicPicks;
    if (data.allowMessagesFrom !== undefined) patch["allow_messages_from"] = data.allowMessagesFrom;
    if (data.bannerPath !== undefined) patch["banner_path"] = data.bannerPath;
    if (data.profileAccent !== undefined) patch["profile_accent"] = data.profileAccent;
    if (data.profileBackground !== undefined) patch["profile_background"] = data.profileBackground;
    if (data.displayDensity !== undefined) patch["display_density"] = data.displayDensity;
    if (data.favoriteTeams !== undefined) patch["favorite_teams"] = data.favoriteTeams;
    if (data.preferredSports !== undefined) patch["preferred_sports"] = data.preferredSports.slice(0, 10);
    if (data.featuredPlayers !== undefined) patch["featured_players"] = data.featuredPlayers.slice(0, 4);
    if (data.socialVisibility !== undefined) patch["social_visibility"] = data.socialVisibility;
    if (data.leaguesVisibility !== undefined) patch["leagues_visibility"] = data.leaguesVisibility;
    if (data.activityVisibility !== undefined) patch["activity_visibility"] = data.activityVisibility;

    if (data.username !== undefined) {
      const name = tidyUsername(data.username);
      const key = normalizeUsername(name);
      const mustRename = Boolean(current["username_locked"]);
      if (key !== current["username_key"] || name !== (current["username"] ?? "") || mustRename) {
        const { assertNotDemo } = await import("./demo-account.server");
        await assertNotDemo(userId, "change its username");
        const problem = usernameProblem(name);
        if (problem) throw new Error(problem);

        // Someone forced to pick a new name isn't held to the change cooldown.
        const last =
          !mustRename && current["username_changed_at"]
            ? new Date(current["username_changed_at"])
            : null;
        if (last && key !== current["username_key"]) {
          const days = (Date.now() - last.getTime()) / 86_400_000;
          if (days < USERNAME_COOLDOWN_DAYS) {
            throw new Error(
              `You can change your username again in ${Math.ceil(USERNAME_COOLDOWN_DAYS - days)} days.`,
            );
          }
        }
        const { data: taken } = await supabaseAdmin
          .from("profiles")
          .select("user_id")
          .eq("username_key", key)
          .maybeSingle();
        if (taken && taken.user_id !== userId) throw new Error("That username is already taken.");

        patch["username"] = name;
        patch["username_key"] = key;
        patch["username_changed_at"] = new Date().toISOString();
        patch["username_locked"] = false;

        if (key !== current["username_key"]) {
          const { error: authErr } = await supabaseAdmin.auth.admin.updateUserById(userId, {
            email: `${key}@${USERNAME_DOMAIN}`,
            email_confirm: true,
          });
          if (authErr) throw new Error("That username is already taken.");
        }
      }
    }

    if (Object.keys(patch).length === 0) return { ok: true as const };
    {
      const { hasBlockedName, BLOCKED_NAME_MESSAGE } = await import("./word-filter");
      if (hasBlockedName(String(patch["username"] ?? "")) || hasBlockedName(String(patch["display_name"] ?? "")) || hasBlockedName(String(patch["bio"] ?? ""))) {
        throw new Error(BLOCKED_NAME_MESSAGE);
      }
    }

    const { error } = await supabaseAdmin.from("profiles").update(patch).eq("user_id", userId);
    if (error) throw new Error("Couldn't save your profile.");
    return { ok: true as const };
  });

export type TeamUpdate = {
  leagueId: string;
  teamId: string;
  name?: string;
  abbr?: string;
  slogan?: string | null;
  logoPath?: string | null;
};

export const updateMyTeam = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: TeamUpdate) => d)
  .handler(async ({ data, context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: team } = await supabaseAdmin
      .from("teams_v2")
      .select("id, league_id, owner_user_id")
      .eq("id", data.teamId)
      .maybeSingle();
    if (!team || team.league_id !== data.leagueId) throw new Error("Team not found.");

    if (!(await (await import("./team-access.server")).managesTeam(team.id, context.userId, team.owner_user_id))) {
      const { data: role } = await supabaseAdmin
        .from("league_members")
        .select("role")
        .eq("league_id", data.leagueId)
        .eq("user_id", context.userId)
        .eq("status", "active")
        .maybeSingle();
      if (!role || !["commissioner", "co_commissioner"].includes(role["role"])) {
        throw new Error("You can only edit your own team.");
      }
    }

    type TeamPatch = { name?: string; abbr?: string; slogan?: string | null; logo_url?: string | null };
    const patch: TeamPatch = {};
    if (data.name !== undefined) {
      const name = data.name.trim().slice(0, 40);
      if (name.length < 2) throw new Error("Give your team a name.");
      patch["name"] = name;
    }
    if (data.abbr !== undefined) {
      const abbr = data.abbr.trim().toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4);
      if (abbr.length < 2) throw new Error("Abbreviation needs 2-4 letters.");
      patch["abbr"] = abbr;
    }
    if (data.slogan !== undefined) patch["slogan"] = (data.slogan ?? "").trim().slice(0, 80) || null;
    if (data.logoPath !== undefined) patch["logo_url"] = data.logoPath;

    if (Object.keys(patch).length === 0) return { ok: true as const };

    const { error } = await supabaseAdmin.from("teams_v2").update(patch).eq("id", data.teamId);
    if (error) throw new Error("Couldn't save the team.");
    return { ok: true as const };
  });
