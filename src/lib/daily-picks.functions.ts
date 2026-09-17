import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { easternDayKey, isSportKey, type SportKey } from "@/lib/sports-config";

/** Daily Pick 5 endpoints. Boards are public; entries need an account. */

function sportOf(input: { sport?: string } | undefined) {
  return (isSportKey(input?.sport) ? input!.sport : "nfl") as SportKey;
}

function dateOf(input: { date?: string } | undefined) {
  const raw = String(input?.date ?? "");
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : easternDayKey();
}

export const getPickCandidates = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; date?: string } | undefined) => ({
    sport: sportOf(input),
    date: dateOf(input),
  }))
  .handler(async ({ data }) => {
    const { listCandidates } = await import("@/lib/daily-picks.server");
    return { candidates: await listCandidates(data.sport, data.date) };
  });

export const getMyPickEntry = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { sport?: string; date?: string } | undefined) => ({
    sport: sportOf(input),
    date: dateOf(input),
  }))
  .handler(async ({ data, context }) => {
    const { getEntry } = await import("@/lib/daily-picks.server");
    return { entry: await getEntry(context.userId, data.sport, data.date) };
  });

export const saveMyPicks = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      sport?: string;
      date?: string;
      picks: Array<{
        athleteId: string;
        name: string;
        team?: string;
        position?: string;
        gameId: string;
      }>;
    }) => ({
      sport: sportOf(input),
      date: dateOf(input),
      picks: (input.picks ?? []).slice(0, 10).map((p) => ({
        athleteId: String(p.athleteId).slice(0, 40),
        name: String(p.name).slice(0, 80),
        team: String(p.team ?? "").slice(0, 10),
        position: String(p.position ?? "").slice(0, 10),
        gameId: String(p.gameId).slice(0, 40),
      })),
    }),
  )
  .handler(async ({ data, context }) => {
    const { savePicks } = await import("@/lib/daily-picks.server");
    return savePicks(context.userId, data.sport, data.date, data.picks);
  });

export const getPickBoard = createServerFn({ method: "GET" })
  .inputValidator(
    (input: { sport?: string | null | undefined; date?: string; range?: string } | undefined) => ({
      sport: input?.sport && isSportKey(input.sport) ? (input.sport as SportKey) : null,
      date: dateOf(input),
      range: (["day", "week", "season"].includes(String(input?.range))
        ? input!.range
        : "day") as "day" | "week" | "season",
    }),
  )
  .handler(async ({ data }) => {
    const { getBoard } = await import("@/lib/daily-picks.server");
    return { rows: await getBoard(data.sport, data.range, data.date) };
  });
