import { useCallback } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

export const REPORT_REASONS = [
  "Harassment or bullying",
  "Hate speech",
  "Sexual or explicit content",
  "Threats or violence",
  "Spam or scam",
  "Something else",
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

/** The people this account has blocked. Their messages are hidden everywhere. */
export function useBlockedUsers(enabled = true) {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["blocked-users"],
    enabled,
    staleTime: 60_000,
    queryFn: async () => {
      const { data } = await supabase.from("blocked_users").select("blocked_user_id");
      return new Set((data ?? []).map((r) => r.blocked_user_id as string));
    },
  });

  const block = useMutation({
    mutationFn: async (userId: string) => {
      const { data: auth } = await supabase.auth.getUser();
      const me = auth.user?.id;
      if (!me) throw new Error("Sign in first.");
      const { error } = await supabase
        .from("blocked_users")
        .upsert({ user_id: me, blocked_user_id: userId });
      if (error) throw new Error("Couldn't block that person.");
    },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["blocked-users"] }); for (const key of ["friends", "people-search", "member-profile", "contact-state", "social-inbox", "game-social", "chat"]) void qc.invalidateQueries({queryKey:[key]}); },
  });

  const unblock = useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase
        .from("blocked_users")
        .delete()
        .eq("blocked_user_id", userId);
      if (error) throw new Error("Couldn't unblock that person.");
    },
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["blocked-users"] }); for (const key of ["friends", "member-profile", "contact-state", "social-inbox", "game-social", "chat"]) void qc.invalidateQueries({queryKey:[key]}); },
  });

  const isBlocked = useCallback(
    (userId: string) => Boolean(query.data?.has(userId)),
    [query.data],
  );

  return { blocked: query.data ?? new Set<string>(), isBlocked, block, unblock };
}

export type ReportInput = {
  leagueId?: string | null;
  messageId?: string | null;
  messageKind?: "chat" | "dm";
  reportedUserId?: string | null;
  bodySnapshot?: string | null;
  reason: string;
  note?: string;
};

export async function submitReport(input: ReportInput) {
  const { data: auth } = await supabase.auth.getUser();
  const me = auth.user?.id;
  if (!me) throw new Error("Sign in first.");
  const { error } = await supabase.from("content_reports").insert({
    reporter_id: me,
    league_id: input.leagueId ?? null,
    message_id: input.messageId ?? null,
    message_kind: input.messageKind ?? "chat",
    reported_user_id: input.reportedUserId ?? null,
    body_snapshot: (input.bodySnapshot ?? "").slice(0, 500) || null,
    reason: input.reason,
    note: (input.note ?? "").slice(0, 500) || null,
  });
  if (error) throw new Error("Couldn't send that report. Please try again.");
}
