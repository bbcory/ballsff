import { queryOptions } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { getDailyAccuracy, getProjectionAccuracy } from "./projection-accuracy.functions";

export const dailyAccuracyQuery = (sport: "nba" | "nhl" | "mlb" | "ncaaf") =>
  queryOptions({
    queryKey: ["projection-accuracy", "daily", sport],
    queryFn: () => getDailyAccuracy({ data: { sport } }),
    staleTime: 5 * 60_000,
  });

export const ACCURACY_PUBLISHED_KEY = "projection_accuracy_published";

export const accuracyPublishedQuery = queryOptions({
  queryKey: ["site-settings", ACCURACY_PUBLISHED_KEY],
  queryFn: async () => {
    const { data } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", ACCURACY_PUBLISHED_KEY)
      .maybeSingle();
    return Boolean(((data?.value ?? {}) as { enabled?: boolean }).enabled);
  },
  staleTime: 60_000,
});

export const projectionAccuracyQuery = queryOptions({
  queryKey: ["projection-accuracy"],
  queryFn: () => getProjectionAccuracy({ data: {} }),
  staleTime: 5 * 60_000,
});

export const SOURCE_LABELS: Record<string, string> = {
  app: "BB Sports",
  sleeper: "Sleeper",
  espn: "ESPN",
};
