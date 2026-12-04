/** Prospects: site-admin data check for the Rookie Research Center's storage (phase 1). */
import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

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
  .inputValidator((d: { step: "daily" | "enrich" }) => ({ step: d?.step === "enrich" ? ("enrich" as const) : ("daily" as const) }))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.userId);
    const m = await import("./prospects.server");
    if (data.step === "enrich") {
      const r = await m.enrich(12);
      return { message: r.tried ? `Read ${r.tried} college pages, saved ${r.saved}.` : "Nobody is due for a refresh right now." };
    }
    const r = await m.prospectsDaily();
    if (!r.ready) return { message: "The database update (0289) isn't applied yet. Publish in Lovable and apply it." };
    const sync = r["sync"] as { rows: number; offBoard: number };
    const pff = r["pff"] as { linked?: number; candidates?: number } | string;
    return { message: `Boards: ${sync.rows} prospects synced${sync.offBoard ? `, ${sync.offBoard} left a board` : ""}. Rank rows today: ${String(r["ranks"])}. Charting: ${typeof pff === "string" ? pff : `${pff.linked ?? 0} linked of ${pff.candidates ?? 0} name matches`}.` };
  });

export const prospectCoverageQuery = queryOptions({ queryKey: ["admin", "prospect-coverage"], queryFn: () => getProspectCoverage(), staleTime: 30_000 });
