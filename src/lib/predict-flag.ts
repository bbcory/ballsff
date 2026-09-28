import { queryOptions, useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

/** Site-wide switch for the Predict / picks features. Off unless the site admin turns it on. */
export const PREDICT_ENABLED_KEY = "predict_enabled";

export const predictEnabledQuery = queryOptions({
  queryKey: ["site-settings", PREDICT_ENABLED_KEY],
  queryFn: async () => {
    const { data } = await supabase
      .from("site_settings")
      .select("value")
      .eq("key", PREDICT_ENABLED_KEY)
      .maybeSingle();
    return Boolean(((data?.value ?? {}) as { enabled?: boolean }).enabled);
  },
  staleTime: 60_000,
});

export function usePredictEnabled() {
  return useQuery(predictEnabledQuery).data ?? false;
}
