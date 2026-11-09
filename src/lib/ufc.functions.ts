import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";

/** Public UFC endpoints. Everything here works signed out. */

const isDate = (v: unknown) => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v);

export const getUfcRankingsFn = createServerFn({ method: "GET" }).handler(async () => {
  const { getUfcRankings } = await import("./ufc.server");
  return getUfcRankings();
});

export const getUfcFighterFn = createServerFn({ method: "GET" })
  .inputValidator((input: { id: string }) => ({ id: String(input?.id ?? "").replace(/\D/g, "") }))
  .handler(async ({ data }) => {
    const { getUfcFighter } = await import("./ufc.server");
    return getUfcFighter(data.id);
  });

export const getUfcCardFn = createServerFn({ method: "GET" })
  .inputValidator((input: { date: string }) => ({ date: isDate(input?.date) ? input.date : "" }))
  .handler(async ({ data }) => {
    if (!data.date) return [];
    const { getUfcCard } = await import("./ufc.server");
    return getUfcCard(data.date);
  });

export const getUfcFightFn = createServerFn({ method: "GET" })
  .inputValidator((input: { gameId: string }) => ({ gameId: String(input?.gameId ?? "").replace(/\D/g, "") }))
  .handler(async ({ data }) => {
    const { createClient } = await import("@supabase/supabase-js");
    const db = createClient(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, {
      auth: { persistSession: false },
    });
    const { data: row } = await db
      .from("sport_games")
      .select("game_date")
      .eq("sport", "ufc")
      .eq("external_id", data.gameId)
      .maybeSingle();
    const date = (row?.game_date as string | undefined) ?? new Date().toISOString().slice(0, 10);
    const { getUfcFight } = await import("./ufc.server");
    return getUfcFight(data.gameId, date);
  });

/** Grade a just-finished fight for both fighters (idempotent; safe to call repeatedly). */
export const gradeUfcFinalFn = createServerFn({ method: "POST" })
  .inputValidator((input: { gameId: string; fighterIds: string[] }) => ({
    gameId: String(input?.gameId ?? "").replace(/\D/g, ""),
    fighterIds: (Array.isArray(input?.fighterIds) ? input.fighterIds : []).map((x) => String(x).replace(/\D/g, "")).filter(Boolean).slice(0, 2),
  }))
  .handler(async ({ data }) => {
    if (!data.gameId || data.fighterIds.length !== 2) return { graded: false };
    const { takeRate, clientIp } = await import("./rate-limit.server");
    if (!(await takeRate(`ufc-grade:${clientIp()}`, 60, 20))) return { graded: false };
    const { gradeUfcFinal } = await import("./career-moments.server");
    return { graded: await gradeUfcFinal(data.gameId, data.fighterIds) };
  });

export const ufcRankingsQuery = queryOptions({
  queryKey: ["ufc", "rankings", "english-v2"],
  queryFn: () => getUfcRankingsFn(),
  staleTime: 30 * 60_000,
});

export const ufcFighterQuery = (id: string) =>
  queryOptions({
    queryKey: ["ufc", "fighter", id, "english-v2"],
    queryFn: () => getUfcFighterFn({ data: { id } }),
    staleTime: 30 * 60_000,
    enabled: Boolean(id),
  });

export const ufcCardQuery = (date: string) =>
  queryOptions({
    queryKey: ["ufc", "card", date, "english-v2"],
    queryFn: () => getUfcCardFn({ data: { date } }),
    staleTime: 10_000,
    refetchInterval: (q) => (q.state.data?.some((e) => e.fights.some((f) => f.state === "in")) ? 15_000 : 120_000),
    enabled: Boolean(date),
  });

export const ufcFightQuery = (gameId: string) =>
  queryOptions({
    queryKey: ["ufc", "fight", gameId, "english-v2"],
    queryFn: () => getUfcFightFn({ data: { gameId } }),
    staleTime: 5_000,
    refetchInterval: (q) => (q.state.data?.state === "in" ? 7_000 : q.state.data?.state === "pre" ? 120_000 : false),
  });
