import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const USERNAME_DOMAIN = "ballsff.local";
export const DEMO_USERNAME = "demo";
export const DEMO_PASSWORD = "ballsdemo2026";

export function normalizeUsername(raw: string) {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, "");
}

export function usernameToEmail(raw: string) {
  return `${normalizeUsername(raw)}@${USERNAME_DOMAIN}`;
}

type RegisterInput = {
  username: string;
  password: string;
  displayName?: string;
  espnTeamId?: number | null;
};

export const registerAccount = createServerFn({ method: "POST" })
  .inputValidator((data: RegisterInput) => data)
  .handler(async ({ data }) => {
    const key = normalizeUsername(data.username);
    if (key.length < 3) throw new Error("Username must be at least 3 characters.");
    if ((data.password ?? "").length < 6) throw new Error("Password must be at least 6 characters.");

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
      username: data.username.trim(),
      username_key: key,
      display_name: (data.displayName ?? data.username).trim(),
      espn_team_id: data.espnTeamId ?? null,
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

/** One-time upgrade: trade the commissioner PIN for the commissioner role. */
export const claimCommish = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: { pin: string }) => data)
  .handler(async ({ data, context }) => {
    const expected = process.env["COMMISSIONER_PASSWORD"];
    if (!expected) throw new Error("Commissioner PIN is not configured.");
    if ((data.pin ?? "").trim() !== expected) return { ok: false as const };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await supabaseAdmin
      .from("user_roles")
      .upsert({ user_id: context.userId, role: "commish" }, { onConflict: "user_id,role" });
    return { ok: true as const };
  });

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
      .eq("role", "commish")
      .maybeSingle();
    if (!actor.data) throw new Error("Commissioner access required.");

    const res = await supabaseAdmin.auth.admin.updateUserById(data.userId, {
      password: data.password,
    });
    if (res.error) throw new Error(res.error.message);
    return { ok: true as const };
  });
