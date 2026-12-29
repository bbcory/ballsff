import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

/**
 * Rebuild beta testers. The site admin lets people in one at a time; a tester
 * gets the `beta` role (user_roles, migration 0284), which opens Rebuild and
 * Jump In online to them, and the "Try the new version" switch, and nothing else. Only the site admin can grant or
 * remove it. It is not an admin role.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */

export interface BetaPerson {
  id: string;
  name: string;
  username: string;
  tester: boolean;
}

async function adminOnly(userId: string) {
  const gs = await import("./games.server");
  const db = await gs.gamesAdmin();
  const { data } = await db.rpc("has_role", { _user_id: userId, _role: "admin" });
  if (!data) throw new Error("Site admin only.");
  return { gs, db };
}

/** The role doesn't exist yet: the migration that adds it hasn't been applied. */
const notReady = (e: any) => !!e && /invalid input value for enum|app_role|22P02/i.test(`${e.code ?? ""} ${e.message ?? ""}`);
const NOT_READY = "Beta access isn't set up yet. Publish in Lovable so migration 0284 runs, then try again.";

/** Everyone who has beta access now. */
export const rebuildTesters = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }): Promise<{ ready: boolean; people: BetaPerson[] }> => {
    const { gs, db } = await adminOnly(context.userId);
    const { data, error } = await db.from("user_roles").select("user_id").eq("role", "beta");
    if (notReady(error)) return { ready: false, people: [] };
    const ids = ((data ?? []) as any[]).map((r) => String(r.user_id));
    const names = await gs.namesFor(db, ids);
    return { ready: true, people: ids.map((id) => ({ id, name: names.get(id)?.name ?? "Player", username: names.get(id)?.username ?? "", tester: true })).sort((a, b) => a.name.localeCompare(b.name)) };
  });

/** Find accounts by name or username, to let them in. */
export const rebuildFindPeople = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ q: z.string().trim().min(2).max(40) }).parse(d))
  .handler(async ({ data, context }): Promise<BetaPerson[]> => {
    const { db } = await adminOnly(context.userId);
    const q = data.q.replace(/[%_,()]/g, "");
    if (q.length < 2) return [];
    const { data: rows } = await db.from("profiles").select("user_id, username, display_name").or(`username.ilike.%${q}%,display_name.ilike.%${q}%`).limit(12);
    const ids = ((rows ?? []) as any[]).map((r) => String(r.user_id));
    if (!ids.length) return [];
    const { data: roles } = await db.from("user_roles").select("user_id, role").in("user_id", ids);
    const testers = new Set(((roles ?? []) as any[]).filter((r) => r.role === "beta" || r.role === "admin").map((r) => String(r.user_id)));
    return ((rows ?? []) as any[]).map((r) => ({ id: String(r.user_id), name: String(r.display_name || r.username || "Player"), username: String(r.username ?? ""), tester: testers.has(String(r.user_id)) }));
  });

/** Let someone into the beta, or take them out. Letting them in sends them the app's pop-up with a link. */
export const setRebuildTester = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ user: z.string().uuid(), on: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    const { gs, db } = await adminOnly(context.userId);
    if (!data.on) {
      const { error } = await db.from("user_roles").delete().eq("user_id", data.user).eq("role", "beta");
      if (notReady(error)) throw new Error(NOT_READY);
      if (error) throw new Error(`Couldn't remove access: ${String(error.message).slice(0, 140)}`);
      return { ok: true };
    }
    const { data: has, error: readError } = await db.from("user_roles").select("user_id").eq("user_id", data.user).eq("role", "beta").limit(1);
    if (notReady(readError)) throw new Error(NOT_READY);
    if (!has?.length) {
      const { error } = await db.from("user_roles").insert({ user_id: data.user, role: "beta" });
      if (notReady(error)) throw new Error(NOT_READY);
      if (error) throw new Error(`Couldn't give access: ${String(error.message).slice(0, 140)}`);
      const names = await gs.namesFor(db, [context.userId]);
      const { notify } = await import("./notify.server");
      await notify([data.user], "games", { title: "You're in the Gameday beta", body: `${names.get(context.userId)?.name ?? "The admin"} gave you early access: run a franchise, play the games yourself, and go head to head online. To try the new version too: Gameday, You, Try the new version. Tap to open it.`, path: "/rebuild" }).catch(() => undefined);
    }
    return { ok: true };
  });
