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

export const PFF_PUBLIC_KEY = "pff_public";

async function fetchPffPublic() {
  const { data } = await supabase.from("site_settings").select("value").eq("key", PFF_PUBLIC_KEY).maybeSingle();
  const value = (data?.value ?? null) as { enabled?: boolean } | null;
  return value?.enabled !== false;
}

/** Whether PFF data is used on public pages and projections (default on). */
export const pffPublicQuery = queryOptions({
  queryKey: ["site-settings", PFF_PUBLIC_KEY],
  queryFn: fetchPffPublic,
  staleTime: 60_000,
});
