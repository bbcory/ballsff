import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { useAuth } from "@/lib/auth";
import { cards3PreviewOn, onCards3Preview } from "@/lib/cards3";
import { cards3LiveQuery } from "@/lib/cards3.functions";

/**
 * Cards 3.0 is on for this person: everyone once the site admin has switched it live
 * (Look Lab → "Cards 3.0 for everyone"), or the admin's own device preview before then.
 */
export function useCards3(): boolean {
  const { user, isSiteAdmin } = useAuth();
  const [on, setOn] = useState(false);
  useEffect(() => {
    setOn(cards3PreviewOn());
    return onCards3Preview(() => setOn(cards3PreviewOn()));
  }, []);
  const live = useQuery(cards3LiveQuery(Boolean(user)));
  return Boolean(live.data?.live) || (isSiteAdmin && on);
}
