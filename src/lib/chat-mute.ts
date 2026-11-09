/**
 * Mute a chat for yourself (chat_mutes, 0219). Pushes from a muted room are
 * skipped server-side in notify.server (mentions still come through).
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { SupabaseClient } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";

// chat_mutes isn't in the generated types yet.
const db = supabase as unknown as SupabaseClient;

export type MuteLength = "8h" | "week" | "forever";

export function muteUntil(length: MuteLength, now = Date.now()): string | null {
  if (length === "8h") return new Date(now + 8 * 3_600_000).toISOString();
  if (length === "week") return new Date(now + 7 * 86_400_000).toISOString();
  return null;
}

export function useChatMute(userId: string | null, roomKey: string | null) {
  const qc = useQueryClient();
  const key = ["chat-mute", userId, roomKey];
  const query = useQuery({
    queryKey: key,
    enabled: Boolean(userId && roomKey),
    staleTime: 60_000,
    queryFn: async (): Promise<{ muted: boolean; until: string | null }> => {
      const { data, error } = await db
        .from("chat_mutes")
        .select("muted_until")
        .eq("user_id", userId!)
        .eq("room_key", roomKey!)
        .maybeSingle();
      if (error || !data) return { muted: false, until: null };
      const until = (data.muted_until as string | null) ?? null;
      return { muted: !until || until > new Date().toISOString(), until };
    },
  });

  const mute = async (length: MuteLength) => {
    if (!userId || !roomKey) return false;
    const { error } = await db
      .from("chat_mutes")
      .upsert({ user_id: userId, room_key: roomKey, muted_until: muteUntil(length) }, { onConflict: "user_id,room_key" });
    if (error) return false;
    await qc.invalidateQueries({ queryKey: key });
    return true;
  };

  const unmute = async () => {
    if (!userId || !roomKey) return false;
    const { error } = await db.from("chat_mutes").delete().eq("user_id", userId).eq("room_key", roomKey);
    if (error) return false;
    await qc.invalidateQueries({ queryKey: key });
    return true;
  };

  return { muted: query.data?.muted ?? false, until: query.data?.until ?? null, mute, unmute };
}
