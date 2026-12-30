import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { CITY_FRIENDS } from "@/lib/park/net/city-friends-switch";
import { cityPath, cityWords, mayAsk, MOST } from "./friends-invite";

/**
 * Sends friends a notification that brings them onto your street. Refuses while the City's friends switch is off, and until
 * the rooms are locked only the site admin may send one. Says how many were sent: never who was left out, or why.
 */
export const inviteToCity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { to: string[]; code: string }) =>
    z.object({ to: z.array(z.string().uuid()).min(1).max(MOST), code: z.string().regex(/^[A-Z]{5}$/) }).parse(input),
  )
  .handler(async ({ data, context }) => {
    if (!CITY_FRIENDS.on) throw new Error("Friends in the City isn't open yet.");
    const me = context.userId;
    const { data: admin } = await context.supabase.rpc("has_role", { _user_id: me, _role: "admin" });
    if (!admin) throw new Error("Friends in the City isn't open yet.");
    const [from, to, mine] = await Promise.all([
      context.supabase.from("user_follows").select("follower_id, followed_id").eq("follower_id", me).in("followed_id", data.to),
      context.supabase.from("user_follows").select("follower_id, followed_id").eq("followed_id", me).in("follower_id", data.to),
      context.supabase.from("profiles").select("display_name, username").eq("user_id", me).maybeSingle(),
    ]);
    if (from.error || to.error) throw new Error("Couldn't send the invite. Try again.");
    const blocked = new Set<string>();
    for (const id of data.to) {
      const { data: is, error } = await context.supabase.rpc("social_blocked", { a: me, b: id });
      // (Not known: not asked.)
      if (error || is) blocked.add(id);
    }
    const ids = mayAsk(me, data.to, [...(from.data ?? []), ...(to.data ?? [])], blocked);
    if (ids.length) {
      const { notify } = await import("@/lib/notify.server");
      await notify(ids, "games", { ...cityWords(mine.data?.display_name || mine.data?.username || "A friend"), path: cityPath(data.code) });
    }
    return { sent: ids.length };
  });
