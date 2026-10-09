import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { honorChangeSchema, honorKeySchema, type ProfileHonor } from "./profile-honors";

export const getProfileHonors = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ userId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }): Promise<ProfileHonor[]> => {
    const { data: rows, error } = await context.supabase.from("profile_honors")
      .select("honor_key, granted_at, citation").eq("user_id", data.userId).is("revoked_at", null).order("granted_at");
    if (error) throw new Error("Could not load profile honors.");
    return (rows ?? []).flatMap(row => { const key = honorKeySchema.safeParse(row.honor_key); return key.success ? [{ key: key.data, grantedAt: row.granted_at, citation: row.citation }] : []; });
  });

export const changeProfileHonor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => honorChangeSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { checkHonorAdmin } = await import("./profile-honors.server");
    await checkHonorAdmin(() => context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }));
    if (data.award) {
      const { error } = await context.supabase.from("profile_honors").upsert({ user_id: data.userId, honor_key: data.key, granted_by: context.userId, granted_at: new Date().toISOString(), citation: data.citation, revoked_at: null }, { onConflict: "user_id,honor_key", ignoreDuplicates: false });
      if (error) throw new Error("Could not award this honor.");
    } else {
      const { error } = await context.supabase.from("profile_honors").update({ revoked_at: new Date().toISOString(), granted_by: context.userId }).eq("user_id", data.userId).eq("honor_key", data.key);
      if (error) throw new Error("Could not remove this honor.");
    }
    return { ok: true };
  });

export const searchHonorMembers = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ search: z.string().trim().max(80).default("") }).parse(input))
  .handler(async ({ data, context }) => {
    const { checkHonorAdmin } = await import("./profile-honors.server");
    await checkHonorAdmin(() => context.supabase.rpc("has_role", { _user_id: context.userId, _role: "admin" }));
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let query = supabaseAdmin.from("profiles").select("user_id, display_name, username, avatar_path, created_at").order("created_at", { ascending: true }).limit(40);
    const search = data.search.replace(/[^\p{L}\p{N} _-]/gu, "");
    if (search) query = query.or(`display_name.ilike.%${search}%,username.ilike.%${search}%`);
    const { data: rows, error } = await query;
    if (error) throw new Error("Could not load members.");
    return rows ?? [];
  });
