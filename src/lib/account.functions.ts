import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const USERNAME_DOMAIN = "ballsff.local";
export const DEMO_USERNAME = "demo";
export const DEMO_PASSWORD = "ballsdemo2026";

export const USERNAME_MIN = 4;
export const USERNAME_MAX = 12;
export const USERNAME_RULE = "4-12 characters, letters and numbers, single spaces allowed.";

export function normalizeUsername(raw: string) {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "");
}

/** Cleans up spacing so "  Big   Balls " becomes "Big Balls". */
export function tidyUsername(raw: string) {
  return (raw ?? "").replace(/\s+/g, " ").trim();
}

/** Returns an error message, or null when the name is allowed. */
export function usernameProblem(raw: string): string | null {
  const name = tidyUsername(raw);
  if (name.length < USERNAME_MIN) return `Usernames need at least ${USERNAME_MIN} characters.`;
  if (name.length > USERNAME_MAX) return `Usernames can be at most ${USERNAME_MAX} characters.`;
  if (!/^[A-Za-z0-9]+( [A-Za-z0-9]+)*$/.test(name)) {
    return "Usernames can only use letters, numbers and single spaces.";
  }
  if (normalizeUsername(name).length < USERNAME_MIN) {
    return `Usernames need at least ${USERNAME_MIN} letters or numbers.`;
  }
  return null;
}

export function usernameToEmail(raw: string) {
  return `${normalizeUsername(raw)}@${USERNAME_DOMAIN}`;
}

type RegisterInput = {
  username: string;
  password: string;
  displayName?: string;
  espnTeamId?: number | null;
  acceptedTerms?: boolean;
};

export const registerAccount = createServerFn({ method: "POST" })
  .inputValidator((data: RegisterInput) => data)
  .handler(async ({ data }) => {
    const name = tidyUsername(data.username);
    const problem = usernameProblem(name);
    if (problem) throw new Error(problem);
    const key = normalizeUsername(name);
    if ((data.password ?? "").length < 8) throw new Error("Password must be at least 8 characters.");
    if (!data.acceptedTerms) throw new Error("Please accept the Terms and Privacy Policy.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const existing = await supabaseAdmin
      .from("profiles")
      .select("user_id")
      .eq("username_key", key)
      .maybeSingle();
    if (existing.data) throw new Error("That username is already taken.");

    const created = await supabaseAdmin.auth.admin.createUser({
      email: `${key}@${USERNAME_DOMAIN}`,
      password: data.password,
      email_confirm: true,
    });
    if (created.error || !created.data.user) {
      throw new Error(created.error?.message ?? "Could not create that account.");
    }
    const userId = created.data.user.id;

    const profile = await supabaseAdmin.from("profiles").insert({
      user_id: userId,
      username: name,
      username_key: key,
      display_name: (data.displayName ?? name).trim(),
      espn_team_id: data.espnTeamId ?? null,
      terms_accepted_at: new Date().toISOString(),
    });
    if (profile.error) {
      await supabaseAdmin.auth.admin.deleteUser(userId);
      throw new Error("That username is already taken.");
    }

    await supabaseAdmin.from("user_roles").insert({ user_id: userId, role: "member" });

    return { ok: true as const };
  });

/** Creates the read-only demo login used for app store review, if it doesn't exist. */
export const ensureDemoAccount = createServerFn({ method: "POST" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const existing = await supabaseAdmin
    .from("profiles")
    .select("user_id")
    .eq("username_key", DEMO_USERNAME)
    .maybeSingle();
  if (existing.data) return { ok: true as const };

  const created = await supabaseAdmin.auth.admin.createUser({
    email: `${DEMO_USERNAME}@${USERNAME_DOMAIN}`,
    password: DEMO_PASSWORD,
    email_confirm: true,
  });
  if (created.error || !created.data.user) return { ok: false as const };

  await supabaseAdmin.from("profiles").insert({
    user_id: created.data.user.id,
    username: DEMO_USERNAME,
    username_key: DEMO_USERNAME,
    display_name: "Demo Reviewer",
    espn_team_id: null,
  });
  await supabaseAdmin
    .from("user_roles")
    .insert({ user_id: created.data.user.id, role: "member" });
  return { ok: true as const };
});

/**
 * The old commissioner PIN no longer grants any role. Roles are assigned in
 * the database only (league commissioner via league membership, site admin via
 * the user_roles table). This function remains only so stale clients get a
 * clear answer instead of a missing-function error.
 */
export const claimCommish = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { pin: string }) => data)
  .handler(async () => ({ ok: false as const }));

export const listMembers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const profiles = await supabaseAdmin
    .from("profiles")
    .select("user_id, username, display_name, espn_team_id, created_at")
    .order("created_at", { ascending: true });
  const roles = await supabaseAdmin.from("user_roles").select("user_id, role");
  const commishIds = new Set(
    (roles.data ?? []).filter((r) => r.role === "commish").map((r) => r.user_id),
  );
    return (profiles.data ?? []).map((p) => ({ ...p, is_commish: commishIds.has(p.user_id) }));
  });

export const setMemberPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { userId: string; password: string }) => data)
  .handler(async ({ data, context }) => {
    if ((data.password ?? "").length < 6) throw new Error("Password must be at least 6 characters.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const actor = await supabaseAdmin
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId)
      .in("role", ["commish", "admin"]);
    if (!(actor.data ?? []).length) throw new Error("Commissioner access required.");

    const res = await supabaseAdmin.auth.admin.updateUserById(data.userId, {
      password: data.password,
    });
    if (res.error) throw new Error(res.error.message);
    return { ok: true as const };
  });

/**
 * Lets a member delete their own account. Personal data goes away immediately;
 * the league, its history and its scores stay so everyone else can keep playing.
 */
export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const userId = context.userId;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Release any teams so a commissioner can reassign them.
    await supabaseAdmin.from("teams_v2").update({ owner_user_id: null }).eq("owner_user_id", userId);
    await supabaseAdmin.from("team_branding").delete().eq("owner_user_id", userId);

    // Keep the conversation readable, drop the identity.
    await supabaseAdmin
      .from("chat_messages")
      .update({ display_name: "Deleted user", team_name: "" })
      .eq("user_id", userId);
    await supabaseAdmin
      .from("dm_messages")
      .update({ body: "[message removed]" })
      .eq("user_id", userId);

    await supabaseAdmin.from("chat_reactions").delete().eq("user_id", userId);
    await supabaseAdmin.from("dm_reactions").delete().eq("user_id", userId);
    await supabaseAdmin.from("chat_reads").delete().eq("user_id", userId);
    await supabaseAdmin.from("user_preferences").delete().eq("user_id", userId);
    await supabaseAdmin.from("league_members").delete().eq("user_id", userId);
    await supabaseAdmin.from("user_roles").delete().eq("user_id", userId);
    await supabaseAdmin.from("profiles").delete().eq("user_id", userId);

    const res = await supabaseAdmin.auth.admin.deleteUser(userId);
    if (res.error) throw new Error("We couldn't finish deleting the account. Please email support.");
    return { ok: true as const };
  });

/** Warns if you're the only commissioner somewhere before you delete. */
export const soleCommishLeagues = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const mine = await supabaseAdmin
      .from("league_members")
      .select("league_id, role")
      .eq("user_id", context.userId);
    const commishLeagues = (mine.data ?? []).filter((m) => m.role === "commissioner");
    if (!commishLeagues.length) return { leagues: [] as string[] };

    const others = await supabaseAdmin
      .from("league_members")
      .select("league_id, user_id, role")
      .in(
        "league_id",
        commishLeagues.map((m) => m.league_id),
      )
      .eq("role", "commissioner");

    const soleIds = commishLeagues
      .map((m) => m.league_id)
      .filter(
        (id) =>
          (others.data ?? []).filter((o) => o.league_id === id && o.user_id !== context.userId)
            .length === 0,
      );
    if (!soleIds.length) return { leagues: [] as string[] };

    const leagues = await supabaseAdmin.from("leagues").select("id, name").in("id", soleIds);
    return { leagues: (leagues.data ?? []).map((l) => l.name as string) };
  });
