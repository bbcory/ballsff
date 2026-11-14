import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { RevealEntry, RevealMethod } from "./draft-reveal";

export type DraftReveal = { id: string; kind: "draft" | "rookie"; method: RevealMethod; entries: RevealEntry[]; createdAt: string };

async function role(leagueId: string, userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("league_members")
    .select("role")
    .eq("league_id", leagueId)
    .eq("user_id", userId)
    .eq("status", "active")
    .maybeSingle();
  if (!data) throw new Error("You are not in this league.");
  return data.role as string;
}

/** Latest draft-order reveal for the league (members only via RLS). */
export const getLatestReveal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }): Promise<DraftReveal | null> => {
    const { data: row } = await context.supabase
      .from("draft_order_reveals")
      .select("id, kind, method, entries, created_at")
      .eq("league_id", data.leagueId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!row) return null;
    const entries = (row.entries ?? []) as unknown as RevealEntry[];
    // Who runs each team now, so the reveal shows the manager with the team.
    try {
      const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
      const { data: teams } = await db.from("teams_v2").select("id, owner_user_id").in("id", entries.map((e) => e.teamId));
      const ownerOf = new Map((teams ?? []).map((t) => [t.id as string, t.owner_user_id as string | null]));
      const ids = [...new Set([...ownerOf.values()].filter(Boolean) as string[])];
      const { data: profs } = ids.length ? await db.from("profiles").select("user_id, display_name, username").in("user_id", ids) : { data: [] as { user_id: string; display_name: string | null; username: string | null }[] };
      const nameOf = new Map((profs ?? []).map((p) => [p.user_id, p.display_name || p.username || null]));
      for (const e of entries) { const o = ownerOf.get(e.teamId); e.ownerName = o ? nameOf.get(o) ?? null : null; }
    } catch { /* names are a nice-to-have */ }
    return {
      id: row.id,
      kind: row.kind as "draft" | "rookie",
      method: row.method as RevealMethod,
      entries,
      createdAt: row.created_at,
    };
  });

/** Commissioner: draw the draft order live (equal odds), save it and broadcast the reveal. */
export const runDraftOrderLottery = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => d)
  .handler(async ({ data, context }) => {
    const r = await role(data.leagueId, context.userId);
    if (r !== "commissioner" && r !== "co_commissioner") throw new Error("Commissioner only.");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: draft } = await db.from("drafts").select("status").eq("league_id", data.leagueId).maybeSingle();
    if (draft && (draft.status === "live" || draft.status === "paused")) throw new Error("The draft has already started.");
    const { data: teams } = await db.from("teams_v2").select("id, name, logo_url").eq("league_id", data.leagueId);
    const list = teams ?? [];
    if (list.length < 2) throw new Error("Need at least two teams.");
    const { drawOrder, topOdds } = await import("./draft-reveal");
    const odds = topOdds(list.map(() => 1));
    const drawn = drawOrder(list.map((t) => ({ ...t, weight: 1 })));
    const { writeDraftOrder } = await import("./engine.server");
    await writeDraftOrder(data.leagueId, drawn.map((t) => t.id));
    const entries: RevealEntry[] = drawn.map((t, i) => ({
      pick: i + 1,
      teamId: t.id,
      teamName: t.name,
      logoUrl: t.logo_url ?? null,
      oddsTop: odds[0] ?? 0,
      projected: null,
    }));
    await saveReveal(data.leagueId, context.userId, "draft", "equal", entries);
    return { ok: true };
  });

export async function saveReveal(leagueId: string, userId: string, kind: "draft" | "rookie", method: RevealMethod, entries: RevealEntry[]) {
  const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
  await db.from("draft_order_reveals").insert({ league_id: leagueId, kind, method, entries: entries as never, created_by: userId });
  try {
    await db.from("chat_messages").insert({
      league_id: leagueId,
      user_id: userId,
      display_name: "Draft Lottery",
      team_name: "League",
      body: `🎟️ The official ${kind === "rookie" ? "rookie draft" : "draft"} order has been drawn! Open the app to watch the live envelope reveal.`,
      mentions: [] as never,
    } as never);
  } catch {
    /* chat is best-effort */
  }
  // Everyone in the league gets a push; opening the app plays the reveal.
  try {
    const n = await import("./notify.server");
    await n.notifyDraftOrderDrawn({ leagueId, actorId: userId, kind });
  } catch {
    /* pushes are best-effort */
  }
}

/** Commissioner: set the draft order to the latest drawn lottery (for a draw whose order didn't save). */
export const applyLatestReveal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { leagueId: string }) => ({ leagueId: String(d.leagueId).slice(0, 40) }))
  .handler(async ({ data, context }) => {
    const r = await role(data.leagueId, context.userId);
    if (r !== "commissioner" && r !== "co_commissioner") throw new Error("Commissioner only.");
    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const { data: draft } = await db.from("drafts").select("status").eq("league_id", data.leagueId).maybeSingle();
    if (draft && (draft.status === "live" || draft.status === "paused")) throw new Error("The draft has already started.");
    const { data: row } = await db.from("draft_order_reveals").select("entries").eq("league_id", data.leagueId).eq("kind", "draft").order("created_at", { ascending: false }).limit(1).maybeSingle();
    const entries = ((row?.entries ?? []) as unknown as RevealEntry[]).slice().sort((a, b) => a.pick - b.pick);
    if (!entries.length) throw new Error("No lottery has been drawn yet.");
    const { writeDraftOrder } = await import("./engine.server");
    await writeDraftOrder(data.leagueId, entries.map((e) => e.teamId));
    return { ok: true };
  });
