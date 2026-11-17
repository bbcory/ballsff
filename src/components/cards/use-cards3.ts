import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { useAuth } from "@/lib/auth";
import { cards3PreviewOn, onCards3Preview } from "@/lib/cards3";
import { cards3LiveQuery } from "@/lib/cards3.functions";

/**
 * Cards 3.0 is on for this person: everyone once the site admin has switched it live
 * (Look Lab → "Cards 3.0 for everyone"), or the admin's own device preview before then.
 */
const HONOR_SITE_SWITCH = false;

export function useCards3(): boolean {
  const { user, isSiteAdmin } = useAuth();
  const [on, setOn] = useState(false);
  useEffect(() => {
    setOn(cards3PreviewOn());
    return onCards3Preview(() => setOn(cards3PreviewOn()));
  }, []);
  // The site switch is held off in code while the 3.0 rework happens (Nov 16, 2026): members stay on
  // classic Cards whatever the switch says. Put `Boolean(live.data?.live) ||` back to honor it again.
  const live = useQuery(cards3LiveQuery(Boolean(user) && HONOR_SITE_SWITCH));
  return (HONOR_SITE_SWITCH && Boolean(live.data?.live)) || (isSiteAdmin && on);
}
