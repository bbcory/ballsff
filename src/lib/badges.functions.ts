/** Badge case, showcase and reveal data. */

import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { BadgeSource, BadgeTier, BadgeView } from "./badges";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

async function predictIsEnabled(db: Awaited<ReturnType<typeof admin>>) {
  const { data } = await db
    .from("site_settings")
    .select("value")
    .eq("key", "predict_enabled")
    .maybeSingle();
  return Boolean(((data?.value ?? {}) as { enabled?: boolean }).enabled);
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function view(def: any, earned: any, progress: number): BadgeView {
  return {
    slug: def.slug,
    name: def.name,
    description: def.description,
    tier: def.tier as BadgeTier,
    source: def.source as BadgeSource,
    icon: def.icon ?? "",
    goal: Number(def.goal ?? 1),
    hint: def.hint ?? "",
    earnedAt: earned?.earned_at ?? null,
    detail: earned?.detail ?? "",
    progress,
    seen: earned ? Boolean(earned.seen) : true,
  };
}

async function loadCase(userId: string) {
  const db = await admin();
  const showPredict = await predictIsEnabled(db);
  const [{ data: defs }, { data: mine }, { data: prog }, { data: showcase }] = await Promise.all([
    db.from("badge_catalog").select("*").eq("active", true).order("sort_order", { ascending: true }),
    db.from("user_badges").select("*").eq("user_id", userId),
    db.from("badge_progress").select("badge_slug, value").eq("user_id", userId),
    db.from("user_badge_showcase").select("slot, badge_slug").eq("user_id", userId).order("slot"),
  ]);
  const earnedBy = new Map((mine ?? []).map((b: any) => [b.badge_slug, b]));
  const progBy = new Map((prog ?? []).map((p: any) => [p.badge_slug, Number(p.value ?? 0)]));
  const visibleDefs = (defs ?? []).filter((d: any) => showPredict || d.source !== "predict");
  const visibleSlugs = new Set(visibleDefs.map((d: any) => d.slug));
  const badges = visibleDefs.map((d: any) =>
    view(d, earnedBy.get(d.slug), progBy.get(d.slug) ?? (earnedBy.has(d.slug) ? Number(d.goal ?? 1) : 0)),
  );
  return {
    badges,
    showcase: (showcase ?? [])
      .filter((s: any) => visibleSlugs.has(s.badge_slug))
      .map((s: any) => ({ slot: s.slot as number, slug: s.badge_slug as string })),
  };
}

/** Full case, with locked badges showing what they take. */
export const getBadgeCase = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { evaluateBadges } = await import("./badges.server");
    let fresh: string[] = [];
    try {
      fresh = await evaluateBadges(context.userId);
    } catch {
      /* the case still opens even if a check hiccups */
    }
    return { ...(await loadCase(context.userId)), fresh };
  });

/** Anything earned but not yet shown, for the unlock reveal. */
export const getUnseenBadges = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const db = await admin();
    const showPredict = await predictIsEnabled(db);
    const { data } = await db
      .from("user_badges")
      .select("badge_slug, detail, earned_at, badge_catalog(name, description, tier, source, icon)")
      .eq("user_id", context.userId)
      .eq("seen", false)
      .order("earned_at", { ascending: true })
      .limit(5);
    return (data ?? []).filter((b: any) => showPredict || b.badge_catalog?.source !== "predict").map((b: any) => ({
      slug: b.badge_slug,
      detail: b.detail ?? "",
      earnedAt: b.earned_at,
      name: b.badge_catalog?.name ?? b.badge_slug,
      description: b.badge_catalog?.description ?? "",
      tier: (b.badge_catalog?.tier ?? "common") as BadgeTier,
      source: (b.badge_catalog?.source ?? "fantasy") as BadgeSource,
    }));
  });

export const markBadgesSeen = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { slugs: string[] }) => d)
  .handler(async ({ data, context }) => {
    if (!data.slugs.length) return { ok: true };
    const db = await admin();
    await db
      .from("user_badges")
      .update({ seen: true })
      .eq("user_id", context.userId)
      .in("badge_slug", data.slugs);
    return { ok: true };
  });

/** Pin up to three badges to the profile. */
export const setShowcase = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { slugs: string[] }) => d)
  .handler(async ({ data, context }) => {
    const db = await admin();
    const slugs = data.slugs.filter(Boolean).slice(0, 3);
    const { data: owned } = await db
      .from("user_badges")
      .select("badge_slug")
      .eq("user_id", context.userId)
      .in("badge_slug", slugs.length ? slugs : ["_none_"]);
    const allowed = new Set((owned ?? []).map((b: any) => b.badge_slug));
    await db.from("user_badge_showcase").delete().eq("user_id", context.userId);
    const rows = slugs
      .filter((s) => allowed.has(s))
      .map((slug, i) => ({ user_id: context.userId, slot: i + 1, badge_slug: slug }));
    if (rows.length) await db.from("user_badge_showcase").insert(rows);
    return { ok: true, slugs: rows.map((r) => r.badge_slug) };
  });

/** Someone else's showcase and earned badges, for public profiles. */
export const getMemberBadges = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string }) => d)
  .handler(async ({ data }) => {
    const db = await admin();
    const showPredict = await predictIsEnabled(db);
    const [{ data: earned }, { data: showcase }] = await Promise.all([
      db
        .from("user_badges")
        .select("badge_slug, detail, earned_at, badge_catalog(name, description, tier, source, icon)")
        .eq("user_id", data.userId)
        .order("earned_at", { ascending: false })
        .limit(100),
      db.from("user_badge_showcase").select("slot, badge_slug").eq("user_id", data.userId).order("slot"),
    ]);
    const list = (earned ?? []).filter((b: any) => showPredict || b.badge_catalog?.source !== "predict").map((b: any) => ({
      slug: b.badge_slug,
      name: b.badge_catalog?.name ?? b.badge_slug,
      description: b.badge_catalog?.description ?? "",
      tier: (b.badge_catalog?.tier ?? "common") as BadgeTier,
      source: (b.badge_catalog?.source ?? "fantasy") as BadgeSource,
      detail: b.detail ?? "",
      earnedAt: b.earned_at as string,
    }));
    const visibleSlugs = new Set(list.map((b: any) => b.slug));
    const pinned = (showcase ?? [])
      .map((s: any) => s.badge_slug as string)
      .filter((slug: string) => visibleSlugs.has(slug));
    return { badges: list, showcase: pinned };
  });

/** Compact pinned badges for identity surfaces such as chat. */
export const getBadgeShowcases = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userIds: string[] }) => ({ userIds: [...new Set(d.userIds.filter(Boolean))].slice(0, 50) }))
  .handler(async ({ data }) => {
    if (!data.userIds.length) return {} as Record<string, BadgeView[]>;
    const db = await admin();
    const showPredict = await predictIsEnabled(db);
    const [{ data: rows }, { data: earnedRows }, { data: definitions }] = await Promise.all([
      db.from("user_badge_showcase").select("user_id, slot, badge_slug").in("user_id", data.userIds).order("slot"),
      db.from("user_badges").select("user_id, badge_slug, earned_at, detail, seen").in("user_id", data.userIds),
      db.from("badge_catalog").select("slug, name, description, tier, source, icon, goal, hint").eq("active", true),
    ]);
    const earnedBy = new Map((earnedRows ?? []).map((item: any) => [`${item.user_id}:${item.badge_slug}`, item]));
    const definitionBy = new Map((definitions ?? []).map((item: any) => [item.slug, item]));
    const result: Record<string, BadgeView[]> = {};
    for (const row of rows ?? []) {
      const earned = earnedBy.get(`${row.user_id}:${row.badge_slug}`);
      const catalog = definitionBy.get(row.badge_slug);
      if (!earned || !catalog || (!showPredict && catalog.source === "predict")) continue;
      const item = view({ slug: row.badge_slug, ...catalog }, earned, Number(catalog.goal ?? 1));
      result[row.user_id] = [...(result[row.user_id] ?? []), item];
    }
    return result;
  });
