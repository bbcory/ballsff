import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { easternDayKey, isSportKey, type SportKey } from "@/lib/sports-config";

function sportOf(input: { sport?: string } | undefined) {
  return (isSportKey(input?.sport) ? input!.sport : "nfl") as SportKey;
}

function dateOf(input: { date?: string } | undefined) {
  const raw = String(input?.date ?? "");
  return /^\d{4}-\d{2}-\d{2}$/.test(raw) ? raw : easternDayKey();
}

export const getMiniGames = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; date?: string; userId?: string } | undefined) => ({
    sport: sportOf(input),
    date: dateOf(input),
  }))
  .handler(async ({ data }) => {
    const { listQuestions } = await import("@/lib/mini-games.server");
    return { questions: await listQuestions(data.sport, data.date, null) };
  });

export const getMyMiniGames = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { sport?: string; date?: string } | undefined) => ({
    sport: sportOf(input),
    date: dateOf(input),
  }))
  .handler(async ({ data, context }) => {
    const { listQuestions } = await import("@/lib/mini-games.server");
    return { questions: await listQuestions(data.sport, data.date, context.userId) };
  });

export const saveMiniGamePick = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: { sport?: string; date?: string; questionKey: string; selection: string; label?: string }) => ({
      sport: sportOf(input),
      date: dateOf(input),
      questionKey: String(input.questionKey).slice(0, 40),
      selection: String(input.selection).slice(0, 80),
      label: String(input.label ?? "").slice(0, 120),
    }),
  )
  .handler(async ({ data, context }) => {
    const { savePick } = await import("@/lib/mini-games.server");
    return savePick(context.userId, data.sport, data.date, data.questionKey, data.selection, data.label);
  });

export const getMiniGameBoard = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string | null | undefined } | undefined) => ({
    sport: input?.sport && isSportKey(input.sport) ? (input.sport as SportKey) : null,
  }))
  .handler(async ({ data }) => {
    const { getMiniBoard } = await import("@/lib/mini-games.server");
    return { rows: await getMiniBoard(data.sport) };
  });
