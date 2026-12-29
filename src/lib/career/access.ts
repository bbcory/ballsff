import { useAuth } from "@/lib/auth";
import { arcadeOn } from "@/lib/rebuild/arcade";

/**
 * The career switch. While Career is being built it is open to the site admin, and to a tester who has turned on
 * "Try the new version" on this device, whatever the Rebuild launch switch says. Every career screen and every entry point to one checks this.
 * Local preview: `VITE_CAREER_OPEN=1` in .env.local opens it without signing in.
 */
const LOCAL_OPEN = import.meta.env.DEV && import.meta.env["VITE_CAREER_OPEN"] === "1";

export function useCareerAccess(): { allowed: boolean; loading: boolean } {
  const { isSiteAdmin, isBeta, ready, user, profile } = useAuth();
  if (LOCAL_OPEN) return { allowed: true, loading: false };
  return { allowed: isSiteAdmin || (isBeta && arcadeOn()), loading: !ready || (user != null && profile == null) };
}
