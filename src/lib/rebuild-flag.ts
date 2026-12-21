import { queryOptions, useQuery } from "@tanstack/react-query";

import { useAuth } from "@/lib/auth";
import { getRebuildPublic } from "@/lib/rebuild-flag.functions";

/**
 * The Rebuild launch switch. Off: Rebuild and Jump In are open to the site admin and the beta
 * testers he let in. On: open to everyone, and Rebuild becomes the headline game in Games.
 * One row in site_settings; only the site admin can flip it (rebuild-flag.functions.ts).
 */
export const REBUILD_PUBLIC_KEY = "rebuild_public";

export const rebuildPublicQuery = queryOptions({
  queryKey: ["site-settings", REBUILD_PUBLIC_KEY],
  // Asked through the server: site_settings only lets the public read an allowlist of keys.
  queryFn: async () => {
    try {
      return (await getRebuildPublic()).enabled;
    } catch {
      return false;
    }
  },
  // Asked on every screen (the launch pop-up listens for it), so it is kept for a while.
  staleTime: 300_000,
});

/** Local preview only (`VITE_REBUILD_OPEN=1` in .env.local): lets a developer open Rebuild without signing in. */
const LOCAL_OPEN = import.meta.env.DEV && import.meta.env["VITE_REBUILD_OPEN"] === "1";
export const REBUILD_LOCAL_OPEN = LOCAL_OPEN;

/** Is Rebuild open to everyone? */
export function useRebuildPublic(): boolean {
  return (useQuery(rebuildPublicQuery).data ?? false) || LOCAL_OPEN;
}

/** Can this person open Rebuild? `loading` while roles or the switch are still arriving. */
export function useRebuildAccess(): { allowed: boolean; loading: boolean; isPublic: boolean } {
  const { isBeta, ready, user, profile } = useAuth();
  const flag = useQuery(rebuildPublicQuery);
  const isPublic = (flag.data ?? false) || LOCAL_OPEN;
  // Roles arrive together with the profile; wait for it (and the switch) before deciding.
  const rolesLoading = !ready || (user != null && profile == null);
  if (isPublic || LOCAL_OPEN) return { allowed: true, loading: false, isPublic };
  if (isBeta) return { allowed: true, loading: false, isPublic };
  return { allowed: false, loading: rolesLoading || flag.isLoading, isPublic };
}
