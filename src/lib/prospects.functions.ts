/** Prospects: site-admin data check for the Rookie Research Center's storage (phase 1). */
import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { PROSPECT_SPORTS, type ProspectSport } from "./prospects";

async function assertAdmin(userId: string) {
  const { isSiteAdmin, admin } = await import("./baller.server");
  if (!(await isSiteAdmin(await admin(), userId))) throw new Error("Site admin only.");
}

export const getProspectCoverage = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.userId);
    return (await import("./prospects.server")).prospectCoverage();
  });

/** Run one step now: the daily steps (boards, ranks, charting link) or one batch of college pages. */
export const runProspectStep = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { step: "daily" | "enrich" | "pool" | "reload" | "reads" }) => ({ step: (["enrich", "pool", "reload", "reads"] as const).find((x) => x === d?.step) ?? ("daily" as const) }))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const m = await import("./prospects.server");
    const out = await runStep(data.step, m);
    // Whatever ran, the screens should show it on the next open.
    await m.refreshProspectCopies().catch(() => undefined);
    return out;
  });

async function runStep(step: "daily" | "enrich" | "pool" | "reload" | "reads", m: typeof import("./prospects.server")): Promise<{ message: string }> {
  const data = { step };
  {
    if (data.step === "enrich") {
      const r = await m.enrich(12);
      return { message: r.tried ? `Read ${r.tried} college pages, saved ${r.saved}.` : "Nobody is due for a refresh right now." };
    }
    if (data.step === "reads") {
      const rm = await import("./prospect-report.server");
      const r = await rm.writeReports(2);
      const st = await rm.reportStatus().catch(() => null);
      return { message: r.note ?? `Researched ${r.researched ?? 0}, wrote ${r.wrote}${r.failed ? `, ${r.failed} didn't pass the check` : ""}. ${Math.max(0, r.due - r.wrote)} still to write.${r.why?.length ? ` What went wrong: ${r.why.join(" ")}` : ""}${st ? ` ${st.reports} saved; $${st.spentUsd.toFixed(2)} of $${st.limitUsd} used this month.` : ""}` };
    }
    if (data.step === "pool") {
      const r = await m.widenPool();
      return { message: r.note ?? `Added ${r.added} players. Pool is ${r.pool}. Checked ${r.rosters} eligible players against ${r.charted} charted players; ${r.linked} matched.` };
    }
    if (data.step === "reload") {
      const r = await m.reloadCollegeCharting(3);
      return { message: r.done.length ? `Re-read ${r.season} weeks ${r.done.join(", ")} with linemen and defenders. ${r.left} weeks left.` : "Every loaded week already includes linemen and defenders." };
    }
    const r = await m.prospectsDaily();
    if (!r.ready) return { message: "The database update (0289) isn't applied yet. Publish in Lovable and apply it." };
    const { sync, pff, ranks } = r;
    return { message: `Boards: ${sync.rows} prospects synced${sync.offBoard ? `, ${sync.offBoard} left a board` : ""}. Rank rows today: ${String(ranks)}. Charting: ${typeof pff === "string" ? pff : `${pff.linked} linked of ${pff.candidates} name matches`}.` };
  }
}

/* ---------------- Prospects screens (phase 2) ---------------- */

// Until Cory opens it (site_settings prospects_live), only the site admin can read these.
// At launch the screens are public: drop the sign-in requirement here then, not before.
async function assertOpen(userId: string) {
  const m = await import("./prospects.server");
  if (await m.prospectsLive()) return;
  await assertAdmin(userId);
}
const sportOf = (v: unknown): ProspectSport => (PROSPECT_SPORTS as readonly string[]).includes(String(v)) ? (v as ProspectSport) : "nfl";

export const getProspectsHome = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { sport: string }) => ({ sport: sportOf(d?.sport) }))
  .handler(async ({ data, context }) => {
    await assertOpen(context.userId);
    return (await import("./prospects.server")).prospectsHome(data.sport);
  });

export const getProspectBoard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { sport: string; year?: number | undefined }) => ({ sport: sportOf(d?.sport), year: Number(d?.year) >= 2015 && Number(d?.year) <= 2100 ? Math.round(Number(d.year)) : undefined }))
  .handler(async ({ data, context }) => {
    await assertOpen(context.userId);
    return (await import("./prospects.server")).prospectBoard(data.sport, data.year);
  });

export const getProspectDetail = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => ({ id: String(d?.id ?? "").slice(0, 40) }))
  .handler(async ({ data, context }) => {
    await assertOpen(context.userId);
    if (!/^[0-9a-f-]{36}$/i.test(data.id)) return null;
    return (await import("./prospects.server")).prospectDetail(data.id);
  });

export const getPastClass = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { year?: number | undefined }) => ({ year: Number(d?.year) >= 2015 && Number(d?.year) <= 2100 ? Math.round(Number(d.year)) : undefined }))
  .handler(async ({ data, context }) => {
    await assertOpen(context.userId);
    return (await import("./prospects.server")).pastClass(data.year);
  });
export const pastClassQuery = (year?: number) => queryOptions({ queryKey: ["prospects", "past", year ?? null], queryFn: () => getPastClass({ data: { year } }), staleTime: 60 * 60_000 });

/* ---------------- Phase 4: stock, watchlist, my board ---------------- */
const uuid = (v: unknown) => (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v)) ? String(v) : "");
const yearOf = (v: unknown) => (Number(v) >= 2015 && Number(v) <= 2100 ? Math.round(Number(v)) : 0);

export const getProspectStock = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { sport: string }) => ({ sport: sportOf(d?.sport) }))
  .handler(async ({ data, context }) => {
    await assertOpen(context.userId);
    return (await import("./prospect-tools.server")).prospectStock(data.sport);
  });

/** The signed-in person's watchlist and own board. Always his own: the id comes from the session. */
export const getMyProspects = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { sport: string; year: number }) => ({ sport: sportOf(d?.sport), year: yearOf(d?.year) }))
  .handler(async ({ data, context }) => {
    await assertOpen(context.userId);
    return (await import("./prospect-tools.server")).myProspects(context.userId, data.sport, data.year);
  });

export const setProspectWatch = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; on: boolean }) => ({ id: uuid(d?.id), on: d?.on === true }))
  .handler(async ({ data, context }) => {
    await assertOpen(context.userId);
    if (!data.id) throw new Error("That prospect isn't in a class.");
    return (await import("./prospect-tools.server")).watchProspect(context.userId, data.id, data.on);
  });

export const saveProspectBoard = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { sport: string; year: number; ids: string[] }) => ({ sport: sportOf(d?.sport), year: yearOf(d?.year), ids: (Array.isArray(d?.ids) ? d.ids : []).slice(0, 200).map(uuid).filter(Boolean) }))
  .handler(async ({ data, context }) => {
    await assertOpen(context.userId);
    if (!data.year) throw new Error("Pick a class first.");
    return (await import("./prospect-tools.server")).saveMyBoard(context.userId, data.sport, data.year, data.ids);
  });

export const prospectStockQuery = (sport: ProspectSport) => queryOptions({ queryKey: ["prospects", "stock", sport], queryFn: () => getProspectStock({ data: { sport } }), staleTime: 10 * 60_000 });
export const myProspectsQuery = (sport: ProspectSport, year: number) => queryOptions({ queryKey: ["prospects", "mine", sport, year], queryFn: () => getMyProspects({ data: { sport, year } }), staleTime: 60_000 });

export const prospectsHomeQuery = (sport: ProspectSport) => queryOptions({ queryKey: ["prospects", "home", sport], queryFn: () => getProspectsHome({ data: { sport } }), staleTime: 5 * 60_000 });
export const prospectBoardQuery = (sport: ProspectSport, year?: number) => queryOptions({ queryKey: ["prospects", "board", sport, year ?? null], queryFn: () => getProspectBoard({ data: { sport, year } }), staleTime: 5 * 60_000 });
export const prospectDetailQuery = (id: string) => queryOptions({ queryKey: ["prospects", "detail", id], queryFn: () => getProspectDetail({ data: { id } }), staleTime: 5 * 60_000 });

export const prospectCoverageQuery = queryOptions({ queryKey: ["admin", "prospect-coverage"], queryFn: () => getProspectCoverage(), staleTime: 30_000 });
