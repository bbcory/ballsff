import { useEffect, useMemo, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./auth";

export type PresenceUser = {
  userId: string;
  name: string;
  teamId: number | null;
  onlineAt: string;
};

/**
 * Tracks who currently has the app open, using Supabase Realtime presence.
 */
export function useLeaguePresence() {
  const { user, profile } = useAuth();
  const [online, setOnline] = useState<PresenceUser[]>([]);

  const name = profile?.display_name || profile?.username || "Member";
  const teamId = profile?.espn_team_id ?? null;
  const userId = user?.id ?? null;

  useEffect(() => {
    if (!userId) {
      setOnline([]);
      return;
    }
    const channel = supabase.channel("league-presence", {
      config: { presence: { key: userId } },
    });

    const sync = () => {
      const state = channel.presenceState<PresenceUser>();
      const list: PresenceUser[] = [];
      for (const entries of Object.values(state)) {
        const first = entries[0] as unknown as PresenceUser | undefined;
        if (first?.userId) list.push(first);
      }
      list.sort((a, b) => a.name.localeCompare(b.name));
      setOnline(list);
    };

    channel
      .on("presence", { event: "sync" }, sync)
      .on("presence", { event: "join" }, sync)
      .on("presence", { event: "leave" }, sync)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          void channel.track({
            userId,
            name,
            teamId,
            onlineAt: new Date().toISOString(),
          } satisfies PresenceUser);
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [userId, name, teamId]);

  return useMemo(
    () => ({
      online,
      count: online.length,
      isOnline: (id: string | null | undefined) =>
        id != null && online.some((u) => u.userId === id),
      isTeamOnline: (espnTeamId: number | null | undefined) =>
        espnTeamId != null && online.some((u) => u.teamId === espnTeamId),
    }),
    [online],
  );
}
