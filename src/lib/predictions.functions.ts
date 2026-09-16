import { createServerFn } from "@tanstack/react-start";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isSportKey, type SportKey } from "@/lib/sports-config";

/** Pregame prediction endpoints. Reading is public; picking needs an account. */

function sportOf(input: { sport?: string }) {
  return (isSportKey(input.sport) ? input.sport : "nfl") as SportKey;
}

export const getPredictionMarkets = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string; gameId: string }) => ({
    sport: sportOf(input ?? {}),
    gameId: String(input.gameId).slice(0, 40),
  }))
  .handler(async ({ data }) => {
    const { listMarkets } = await import("@/lib/predictions.server");
    const { markets, locked } = await listMarkets(data.sport, data.gameId);
    return { markets, locked };
  });

export const getMyPicks = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { sport?: string; gameId: string }) => ({
    sport: sportOf(input ?? {}),
    gameId: String(input.gameId).slice(0, 40),
  }))
  .handler(async ({ data, context }) => {
    const { listMyPicks } = await import("@/lib/predictions.server");
    return { picks: await listMyPicks(context.userId, data.sport, data.gameId) };
  });

export const submitPrediction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    (input: {
      sport?: string;
      gameId: string;
      kind: "winner" | "spread" | "total" | "prop";
      propKey?: string;
      selection: string;
      line?: number | null;
      label?: string;
    }) => ({
      sport: sportOf(input ?? {}),
      gameId: String(input.gameId).slice(0, 40),
      kind: input.kind,
      propKey: String(input.propKey ?? "").slice(0, 80),
      selection: String(input.selection).slice(0, 20),
      line: input.line == null ? null : Number(input.line),
      label: String(input.label ?? "").slice(0, 120),
    }),
  )
  .handler(async ({ data, context }) => {
    const { savePrediction } = await import("@/lib/predictions.server");
    return savePrediction({
      userId: context.userId,
      sport: data.sport,
      externalGameId: data.gameId,
      kind: data.kind,
      propKey: data.propKey,
      selection: data.selection,
      line: data.line,
      label: data.label,
    });
  });

export const removePrediction = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { sport?: string; gameId: string; kind: string; propKey?: string }) => ({
    sport: sportOf(input ?? {}),
    gameId: String(input.gameId).slice(0, 40),
    kind: String(input.kind).slice(0, 20),
    propKey: String(input.propKey ?? "").slice(0, 80),
  }))
  .handler(async ({ data, context }) => {
    const { clearPrediction } = await import("@/lib/predictions.server");
    return clearPrediction(context.userId, data.sport, data.gameId, data.kind, data.propKey);
  });

export const getMyAccuracy = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { getAccuracy } = await import("@/lib/predictions.server");
    return { rows: await getAccuracy(context.userId) };
  });

export const getPredictionLeaderboard = createServerFn({ method: "GET" })
  .inputValidator((input: { sport?: string | undefined } | undefined) => ({
    sport: input?.sport && isSportKey(input.sport) ? (input.sport as SportKey) : null,
  }))
  .handler(async ({ data }) => {
    const { getLeaderboard } = await import("@/lib/predictions.server");
    return { rows: await getLeaderboard(data.sport) };
  });
