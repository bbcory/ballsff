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

export type Step = "daily" | "enrich" | "pool" | "reload" | "reads" | "past" | "test";
/** Run one step now: the daily steps (boards, ranks, charting link) or one batch of college pages. */
export const runProspectStep = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { step: Step }) => ({ step: (["enrich", "pool", "reload", "reads", "past", "test"] as const).find((x) => x === d?.step) ?? ("daily" as const) }))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const m = await import("./prospects.server");
    const out = await runStep(data.step, m);
    // Whatever ran, the screens should show it on the next open.
    await m.refreshProspectCopies().catch(() => undefined);
    return out;
  });

async function runStep(step: Step, m: typeof import("./prospects.server")): Promise<{ message: string }> {
  const data = { step };
  {
    if (data.step === "past") return { message: (await (await import("./prospect-backtest.server")).pastChartingStep(2)).message };
    if (data.step === "test") return (await import("./prospect-backtest.server")).runBacktest();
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

/* ---------------- Prospects screens ---------------- */

// Open to everyone since Dec 4, 2026 for the sports in PUBLIC_PROSPECT_SPORTS (NFL), signed in
// or not. Everything else (other sports, or all of it while the admin switch is off) is for the
// site admin only. Each read has two doors: one for signed-in people (knows who is asking, so
// the admin gets through) and a public one that only opens what is public. The screens pick the
// door with prospectsSignedIn(); a person's own lists (watchlist, My board) always need sign-in.
async function isOpen(sport: string) {
  const m = await import("./prospects.server");
  return (m.PUBLIC_PROSPECT_SPORTS as readonly string[]).includes(sport) && (await m.prospectsLive());
}
async function assertOpen(userId: string | null, sport: string = "nfl") {
  if (await isOpen(sport)) return;
  if (!userId) throw new Error("Site admin only.");
  await assertAdmin(userId);
}
const sportOf = (v: unknown): ProspectSport => (PROSPECT_SPORTS as readonly string[]).includes(String(v)) ? (v as ProspectSport) : "nfl";
const boardYear = (v: unknown) => (Number(v) >= 2015 && Number(v) <= 2100 ? Math.round(Number(v)) : undefined);
const idOf = (v: unknown) => String(v ?? "").slice(0, 40);

async function homeFor(userId: string | null, sport: ProspectSport) { await assertOpen(userId, sport); return (await import("./prospects.server")).prospectsHome(sport); }
async function boardFor(userId: string | null, sport: ProspectSport, year?: number) { await assertOpen(userId, sport); return (await import("./prospects.server")).prospectBoard(sport, year); }
async function detailFor(userId: string | null, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const d = await (await import("./prospects.server")).prospectDetailCopy(id);
  if (!d) return null;
  await assertOpen(userId, d.sport);
  return d;
}
async function pastFor(userId: string | null, year?: number) { await assertOpen(userId, "nfl"); return (await import("./prospects.server")).pastClass(year); }
async function stockFor(userId: string | null, sport: ProspectSport) { await assertOpen(userId, sport); return (await import("./prospect-tools.server")).prospectStock(sport); }

export const getProspectsHome = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((d: { sport: string }) => ({ sport: sportOf(d?.sport) }))
  .handler(({ data, context }) => homeFor(context.userId, data.sport));
export const getProspectsHomePublic = createServerFn({ method: "GET" })
  .inputValidator((d: { sport: string }) => ({ sport: sportOf(d?.sport) }))
  .handler(({ data }) => homeFor(null, data.sport));

export const getProspectBoard = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((d: { sport: string; year?: number | undefined }) => ({ sport: sportOf(d?.sport), year: boardYear(d?.year) }))
  .handler(({ data, context }) => boardFor(context.userId, data.sport, data.year));
export const getProspectBoardPublic = createServerFn({ method: "GET" })
  .inputValidator((d: { sport: string; year?: number | undefined }) => ({ sport: sportOf(d?.sport), year: boardYear(d?.year) }))
  .handler(({ data }) => boardFor(null, data.sport, data.year));

export const getProspectDetail = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => ({ id: idOf(d?.id) }))
  .handler(({ data, context }) => detailFor(context.userId, data.id));
export const getProspectDetailPublic = createServerFn({ method: "GET" })
  .inputValidator((d: { id: string }) => ({ id: idOf(d?.id) }))
  .handler(({ data }) => detailFor(null, data.id));

export const getPastClass = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((d: { year?: number | undefined }) => ({ year: boardYear(d?.year) }))
  .handler(({ data, context }) => pastFor(context.userId, data.year));
export const getPastClassPublic = createServerFn({ method: "GET" })
  .inputValidator((d: { year?: number | undefined }) => ({ year: boardYear(d?.year) }))
  .handler(({ data }) => pastFor(null, data.year));

export const getProspectStock = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((d: { sport: string }) => ({ sport: sportOf(d?.sport) }))
  .handler(({ data, context }) => stockFor(context.userId, data.sport));
/** Scouting hub "This Week": coming college games and last-game lines for the class's fantasy positions. */
export const getProspectWeek = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => { await assertOpen(context.userId, "nfl"); return (await import("./prospect-week.server")).prospectWeek(); });
export const prospectWeekQuery = queryOptions({ queryKey: ["prospects", "week", "nfl"], queryFn: () => getProspectWeek(), staleTime: 15 * 60_000 });
export const getProspectStockPublic = createServerFn({ method: "GET" })
  .inputValidator((d: { sport: string }) => ({ sport: sportOf(d?.sport) }))
  .handler(({ data }) => stockFor(null, data.sport));

/** The on/off switch. Anyone can read it; only the site admin can change it. */
export const getProspectsLive = createServerFn({ method: "GET" }).handler(async () => ({ live: await (await import("./prospects.server")).prospectsLive() }));
export const setProspectsLive = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: { live: boolean }) => ({ live: d?.live === true }))
  .handler(async ({ data, context }) => { await assertAdmin(context.userId); return (await import("./prospects.server")).setProspectsLive(data.live); });
export const prospectsLiveQuery = queryOptions({ queryKey: ["prospects", "live"], queryFn: () => getProspectsLive(), staleTime: 5 * 60_000 });

/** Set by the Prospects screen from the session, before any of its queries run. */
let signedIn = false;
export function prospectsSignedIn(v: boolean) { signedIn = v; }
export const pastClassQuery = (year?: number) => queryOptions({ queryKey: ["prospects", "past", year ?? null, signedIn], queryFn: () => (signedIn ? getPastClass({ data: { year } }) : getPastClassPublic({ data: { year } })), staleTime: 60 * 60_000 });
export const prospectsHomeQuery = (sport: ProspectSport) => queryOptions({ queryKey: ["prospects", "home", sport, signedIn], queryFn: () => (signedIn ? getProspectsHome({ data: { sport } }) : getProspectsHomePublic({ data: { sport } })), staleTime: 5 * 60_000 });
export const prospectBoardQuery = (sport: ProspectSport, year?: number) => queryOptions({ queryKey: ["prospects", "board", sport, year ?? null, signedIn], queryFn: () => (signedIn ? getProspectBoard({ data: { sport, year } }) : getProspectBoardPublic({ data: { sport, year } })), staleTime: 5 * 60_000 });
export const prospectDetailQuery = (id: string) => queryOptions({ queryKey: ["prospects", "detail", id, signedIn], queryFn: () => (signedIn ? getProspectDetail({ data: { id } }) : getProspectDetailPublic({ data: { id } })), staleTime: 5 * 60_000 });
export const prospectStockQuery = (sport: ProspectSport) => queryOptions({ queryKey: ["prospects", "stock", sport, signedIn], queryFn: () => (signedIn ? getProspectStock({ data: { sport } }) : getProspectStockPublic({ data: { sport } })), staleTime: 10 * 60_000 });

/* ---------------- Phase 4: stock, watchlist, my board ---------------- */
const uuid = (v: unknown) => (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v)) ? String(v) : "");
const yearOf = (v: unknown) => (Number(v) >= 2015 && Number(v) <= 2100 ? Math.round(Number(v)) : 0);

/** The signed-in person's watchlist and own board. Always his own: the id comes from the session. */
export const getMyProspects = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { sport: string; year: number }) => ({ sport: sportOf(d?.sport), year: yearOf(d?.year) }))
  .handler(async ({ data, context }) => {
    await assertOpen(context.userId, data.sport);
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
    await assertOpen(context.userId, data.sport);
    if (!data.year) throw new Error("Pick a class first.");
    return (await import("./prospect-tools.server")).saveMyBoard(context.userId, data.sport, data.year, data.ids);
  });

/* Scouting hub My Board: private note, "do not draft" mark and tier breaks. Always the caller's own. */
export const saveProspectNote = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; text: string }) => ({ id: uuid(d?.id), text: String(d?.text ?? "").slice(0, 200) }))
  .handler(async ({ data, context }) => {
    await assertOpen(context.userId);
    if (!data.id) throw new Error("That prospect isn't in a class.");
    return (await import("./prospect-tools.server")).saveMyNote(context.userId, data.id, data.text);
  });
export const setProspectAvoid = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; on: boolean }) => ({ id: uuid(d?.id), on: d?.on === true }))
  .handler(async ({ data, context }) => {
    await assertOpen(context.userId);
    if (!data.id) throw new Error("That prospect isn't in a class.");
    return (await import("./prospect-tools.server")).saveMyAvoid(context.userId, data.id, data.on);
  });
export const saveProspectTiers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { sport: string; year: number; ids: string[] }) => ({ sport: sportOf(d?.sport), year: yearOf(d?.year), ids: (Array.isArray(d?.ids) ? d.ids : []).slice(0, 200).map(uuid).filter(Boolean) }))
  .handler(async ({ data, context }) => {
    await assertOpen(context.userId, data.sport);
    if (!data.year) throw new Error("Pick a class first.");
    return (await import("./prospect-tools.server")).saveMyTiers(context.userId, data.sport, data.year, data.ids);
  });

export const myProspectsQuery = (sport: ProspectSport, year: number) => queryOptions({ queryKey: ["prospects", "mine", sport, year], queryFn: () => getMyProspects({ data: { sport, year } }), staleTime: 60_000 });


export const getPastCharting = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => { await assertAdmin(context.userId); return (await import("./prospect-backtest.server")).pastChartingStatus(); });
export const pastChartingQuery = queryOptions({ queryKey: ["admin", "prospect-pastchart"], queryFn: () => getPastCharting(), staleTime: 15_000 });

export const prospectCoverageQuery = queryOptions({ queryKey: ["admin", "prospect-coverage"], queryFn: () => getProspectCoverage(), staleTime: 30_000 });
