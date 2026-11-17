/**
 * Cards 3.0 is on for everyone (Cory, Nov 16, 2026: "push the full update … give
 * them every part of it now"): the new Cards section, the 3.0 card look and the
 * 3D pack and box openings on the LED stage. The Card Room stays a site-admin
 * test (lib/cards3.ts cardRoomTestOn). To pull 3.0 back from members, set
 * EVERYONE to false: then only the site switch (Look Lab "Cards 3.0 for
 * everyone") or the admin's device preview turn it on.
 */
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";

import { useAuth } from "@/lib/auth";
import { cards3PreviewOn, onCards3Preview } from "@/lib/cards3";
import { cards3LiveQuery } from "@/lib/cards3.functions";

const EVERYONE = true;

export function useCards3(): boolean {
  const { user, isSiteAdmin } = useAuth();
  const [on, setOn] = useState(false);
  useEffect(() => {
    setOn(cards3PreviewOn());
    return onCards3Preview(() => setOn(cards3PreviewOn()));
  }, []);
  const live = useQuery(cards3LiveQuery(Boolean(user) && !EVERYONE));
  return EVERYONE || Boolean(live.data?.live) || (isSiteAdmin && on);
}
