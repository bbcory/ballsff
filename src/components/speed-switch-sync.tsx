import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";

import { useAuth } from "@/lib/auth";
import { speedSwitchesQuery } from "@/lib/speed-switches.functions";
import { rememberSpeedSwitches } from "@/lib/speed-switches";

/**
 * Keeps this phone's copy of the speed switches (lib/speed-switches.ts) up to date, along with
 * whether the signed-in person is the site admin, so the NEXT launch can use them before sign-in
 * is back. Nothing changes during the launch that hears the news.
 */
export function SpeedSwitchSync() {
  const { ready, user, isSiteAdmin, profile } = useAuth();
  const q = useQuery(speedSwitchesQuery(ready && Boolean(user)));
  useEffect(() => {
    // Wait for the real roles (the profile read), so "admin only" is never decided from a guess.
    if (!q.data || !user || !profile) return;
    rememberSpeedSwitches(q.data.modes, isSiteAdmin);
  }, [q.data, user, profile, isSiteAdmin]);
  return null;
}
