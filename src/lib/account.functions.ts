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
  /** Username of the friend whose invite link brought them here. */
  ref?: string | null;
  /** The source tag of the link that first brought this device (?src=). */
  src?: string | null;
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
    const { hasBlockedName, BLOCKED_NAME_MESSAGE } = await import("./word-filter");
    if (hasBlockedName(name) || hasBlockedName(data.displayName ?? "")) throw new Error(BLOCKED_NAME_MESSAGE);
    // Bots: a handful of new accounts per network per hour, and a daily ceiling.
    const { takeRate, clientIp } = await import("./rate-limit.server");
    const ip = clientIp();
    if (ip !== "unknown" && (!(await takeRate(`signup:${ip}`, 3600, 5)) || !(await takeRate(`signup-day:${ip}`, 86_400, 15)))) {
      throw new Error("Too many new accounts from this network. Try again in a little while.");
    }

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
    if (data.ref) await (await import("./growth.server")).recordReferral(userId, String(data.ref).slice(0, 40)).catch(() => null);
    // Which link brought them (?src= on the link they first opened), for the admin's sign-up counts.
    if (data.src) await (await import("./growth.server")).recordSource(userId, String(data.src).slice(0, 24)).catch(() => null);

    return { ok: true as const };
  });

/** Live check while someone types a username on sign-up. Rate limited per network. */
export const checkUsername = createServerFn({ method: "POST" })
  .inputValidator((d: { username: string }) => ({ username: String(d?.username ?? "").slice(0, 40) }))
  .handler(async ({ data }) => {
    const name = tidyUsername(data.username);
    const problem = usernameProblem(name);
    if (problem) return { ok: false as const, problem };
    const { hasBlockedName, BLOCKED_NAME_MESSAGE } = await import("./word-filter");
    if (hasBlockedName(name)) return { ok: false as const, problem: BLOCKED_NAME_MESSAGE };
    const { takeRate, clientIp } = await import("./rate-limit.server");
    if (!(await takeRate(`username-check:${clientIp()}`, 60, 60))) return { ok: true as const, problem: null };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: taken } = await supabaseAdmin.from("profiles").select("user_id").eq("username_key", normalizeUsername(name)).maybeSingle();
    return taken ? { ok: false as const, problem: "That username is already taken." } : { ok: true as const, problem: null };
  });

/**
 * Creates the demo login used for app store review, or puts it back the way it
 * should be. The password is public, so anyone could change it; resetting it
 * every time the demo link is used means reviewers are never locked out.
 */
export const ensureDemoAccount = createServerFn({ method: "POST" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const existing = await supabaseAdmin
    .from("profiles")
    .select("user_id")
    .eq("username_key", DEMO_USERNAME)
    .maybeSingle();
  if (existing.data) {
    await supabaseAdmin.auth.admin.updateUserById(existing.data.user_id, {
      email: `${DEMO_USERNAME}@${USERNAME_DOMAIN}`,
      email_confirm: true,
      password: DEMO_PASSWORD,
    });
    await supabaseAdmin
      .from("profiles")
      .update({ username: DEMO_USERNAME, display_name: "Demo Reviewer" })
      .eq("user_id", existing.data.user_id);
    return { ok: true as const };
  }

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

/**
 * Lets a member delete their own account. Personal data goes away immediately;
 * the league, its history and its scores stay so everyone else can keep playing.
 */
export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const userId = context.userId;
    const { assertNotDemo } = await import("./demo-account.server");
    await assertNotDemo(userId, "be deleted");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    // Release any teams so a commissioner can reassign them.
    await supabaseAdmin.from("teams_v2").update({ owner_user_id: null }).eq("owner_user_id", userId);
    await supabaseAdmin.from("team_branding").delete().eq("owner_user_id", userId);
    // The "how you found us" tag kept with the account (growth.server recordSource).
    await supabaseAdmin.from("lab_cache").delete().eq("key", `growth-src:${userId}`).then(() => null, () => null);

    // Keep the conversation readable, drop the identity.
    await supabaseAdmin
      .from("chat_messages")
      .update({ display_name: "Deleted user", team_name: "" })
      .eq("user_id", userId);
    await supabaseAdmin
      .from("dm_messages")
      .update({ body: "[message removed]" })
      .eq("user_id", userId);

    // Everything else tied to the person: notifications, push tokens, activity,
    // sessions, follows, badges, picks, feedback and more (see delete_user_data).
    // Shared league records keep the row and lose only the link to this user.
    {
      const { data: cleanup, error: cleanupError } = await (
        supabaseAdmin as unknown as import("@supabase/supabase-js").SupabaseClient
      ).rpc("delete_user_data", { _user_id: userId });
      if (cleanupError) console.error("[deleteMyAccount] cleanup failed", cleanupError.message);
      const failures = (cleanup as { failures?: unknown[] } | null)?.failures ?? [];
      if (failures.length) console.error("[deleteMyAccount] cleanup steps failed", failures);
    }

    // Private stub photos live in storage under the person's folder.
    try {
      const { data: files } = await supabaseAdmin.storage.from("stub-photos").list(userId, { limit: 1000 });
      const paths = (files ?? []).map((f) => `${userId}/${f.name}`);
      if (paths.length) await supabaseAdmin.storage.from("stub-photos").remove(paths);
    } catch { /* bucket may not exist before 0216 */ }
    // Brackets, poll votes and keeper picks (rows also cascade with the auth user).
    const loose = supabaseAdmin as unknown as import("@supabase/supabase-js").SupabaseClient;
    await loose.from("bracket_entries").delete().eq("user_id", userId);
    await loose.from("chat_poll_votes").delete().eq("user_id", userId);
    await loose.from("season_finale_views").delete().eq("user_id", userId);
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
