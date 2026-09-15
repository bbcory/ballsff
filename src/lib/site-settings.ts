import { queryOptions } from "@tanstack/react-query";
import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

export const FORMULAS_PUBLISHED_KEY = "formulas_published";

async function fetchFormulasPublished() {
  const { data } = await supabase
    .from("site_settings")
    .select("value")
    .eq("key", FORMULAS_PUBLISHED_KEY)
    .maybeSingle();
  const value = (data?.value ?? {}) as { enabled?: boolean };
  return Boolean(value.enabled);
}

export const formulasPublishedQuery = queryOptions({
  queryKey: ["site-settings", FORMULAS_PUBLISHED_KEY],
  queryFn: fetchFormulasPublished,
  staleTime: 60_000,
});

/** Whether the formula transparency page is visible to league members. */
export function useFormulasPublished() {
  return useQuery(formulasPublishedQuery).data ?? false;
}
