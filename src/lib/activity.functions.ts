import { createServerFn } from "@tanstack/react-start";

export type Meta = Record<string, string | number | boolean | null>;

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export type ActivityEventInput = {
  kind: "screen" | "action";
  name: string;
  route?: string | null;
  leagueId?: string | null;
  meta?: Meta;
  at?: string;
};

type RecordInput = {
  sessionId: string;
  platform?: string;
  userAgent?: string | null;
  events: ActivityEventInput[];
};

/** Fire-and-forget activity capture for the signed-in user. */
export const recordActivity = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: RecordInput) => input)
  .handler(async ({ data, context }) => {
    const events = (data.events ?? []).slice(0, 60);
    if (!data.sessionId) return { ok: false };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const now = new Date().toISOString();

    const { data: existing } = await supabaseAdmin
      .from("user_sessions")
      .select("id, events")
      .eq("id", data.sessionId)
      .maybeSingle();

    await supabaseAdmin.from("user_sessions").upsert(
      {
        id: data.sessionId,
        user_id: context.userId,
        started_at: existing ? undefined : now,
        last_seen_at: now,
        events: (existing?.events ?? 0) + events.length,
        platform: data.platform ?? "web",
        user_agent: (data.userAgent ?? "").slice(0, 300) || null,
      } as never,
      { onConflict: "id" },
    );

    if (events.length > 0) {
      await supabaseAdmin.from("user_activity_events").insert(
        events.map((e) => ({
          user_id: context.userId,
          session_id: data.sessionId,
          kind: e.kind === "action" ? "action" : "screen",
          name: e.name.slice(0, 120),
          route: (e.route ?? "").slice(0, 200) || null,
          league_id: e.leagueId ?? null,
          meta: (e.meta ?? {}) as never,
          created_at: e.at ?? now,
        })) as never,
      );
    }

    await supabaseAdmin
      .from("profiles")
      .update({ last_seen_at: now } as never)
      .eq("user_id", context.userId);

    return { ok: true };
  });
