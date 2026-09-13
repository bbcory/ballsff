import { useEffect, useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import type { ChatMember } from "@/components/chat/chat-room";

/** Everyone with a team in the active league, for @mentions and DMs. */
export function useLeagueChatMembers(leagueId: string | null): ChatMember[] {
  const [members, setMembers] = useState<ChatMember[]>([]);

  useEffect(() => {
    if (!leagueId) {
      setMembers([]);
      return;
    }
    let active = true;
    void (async () => {
      const { data: teams } = await supabase
        .from("teams_v2")
        .select("owner_user_id, name")
        .eq("league_id", leagueId)
        .not("owner_user_id", "is", null);
      const ids = (teams ?? []).map((t) => t.owner_user_id).filter((id): id is string => !!id);
      if (ids.length === 0) {
        if (active) setMembers([]);
        return;
      }
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, display_name, username")
        .in("user_id", ids);
      const nameById = new Map(
        (profiles ?? []).map((p) => [p.user_id, p.display_name || p.username || "Member"]),
      );
      if (!active) return;
      setMembers(
        (teams ?? [])
          .filter((t) => t.owner_user_id)
          .map((t) => ({
            userId: t.owner_user_id as string,
            name: nameById.get(t.owner_user_id as string) ?? "Member",
            teamName: t.name,
          }))
          .sort((a, b) => a.name.localeCompare(b.name)),
      );
    })();
    return () => {
      active = false;
    };
  }, [leagueId]);

  return members;
}

/** Finds or creates the one-on-one thread between two users. */
export async function openDmThread(meId: string, otherId: string): Promise<string | null> {
  const [low, high] = meId < otherId ? [meId, otherId] : [otherId, meId];
  const { data: existing } = await supabase
    .from("dm_threads")
    .select("id")
    .eq("user_low", low)
    .eq("user_high", high)
    .maybeSingle();
  if (existing?.id) return existing.id;
  const { data, error } = await supabase
    .from("dm_threads")
    .insert({ user_low: low, user_high: high })
    .select("id")
    .single();
  if (error) return null;
  return data.id;
}
