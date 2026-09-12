import { useEffect, useMemo, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "./auth";

export type PresenceUser = {
  userId: string;
  name: string;
  teamId: number | null;
  onlineAt: string;
};

type Channel = ReturnType<typeof supabase.channel>;

// A single shared presence channel for the whole app — multiple components can
// subscribe without re-creating (or re-binding) the realtime channel.
let channel: Channel | null = null;
let channelKey = "";
let current: PresenceUser[] = [];
const listeners = new Set<(users: PresenceUser[]) => void>();

function teardown() {
  if (channel) {
    const c = channel;
    channel = null;
    channelKey = "";
    void supabase.removeChannel(c);
  }
  current = [];
}

function ensureChannel(me: PresenceUser) {
  const key = `${me.userId}|${me.name}|${me.teamId ?? ""}`;
  if (channel && channelKey === key) return;
  teardown();
  channelKey = key;

  const c = supabase.channel("league-presence", {
    config: { presence: { key: me.userId } },
  });
  channel = c;

  const sync = () => {
    const state = c.presenceState<PresenceUser>();
    const list: PresenceUser[] = [];
    for (const entries of Object.values(state)) {
      const first = entries[0] as unknown as PresenceUser | undefined;
      if (first?.userId) list.push(first);
    }
    list.sort((a, b) => a.name.localeCompare(b.name));
    current = list;
    listeners.forEach((l) => l(list));
  };

  c.on("presence", { event: "sync" }, sync)
    .on("presence", { event: "join" }, sync)
    .on("presence", { event: "leave" }, sync)
    .subscribe((status) => {
      if (status === "SUBSCRIBED") void c.track(me);
    });
}

/**
 * Tracks who currently has the app open, using Supabase Realtime presence.
 */
export function useLeaguePresence() {
  const { user, profile } = useAuth();
  const [online, setOnline] = useState<PresenceUser[]>(current);

  const name = profile?.display_name || profile?.username || "Member";
  const teamId = profile?.espn_team_id ?? null;
  const userId = user?.id ?? null;

  useEffect(() => {
    if (!userId) {
      teardown();
      setOnline([]);
      return;
    }

    ensureChannel({ userId, name, teamId, onlineAt: new Date().toISOString() });
    setOnline(current);
    listeners.add(setOnline);

    return () => {
      listeners.delete(setOnline);
      if (listeners.size === 0) teardown();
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
