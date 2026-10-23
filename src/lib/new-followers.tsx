/**
 * Unread "followed you" events: drives the pop-up, the profile badge and the
 * profile's New followers list. Opening the profile marks them seen.
 */
import { useEffect, useRef } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { loadPeople, type Person } from "@/lib/friends";

export type NewFollower = { eventId: string; at: string; person: Person };

export const newFollowersKey = (userId: string | null | undefined) => ["new-followers", userId ?? null] as const;

export function useNewFollowers() {
  const { user } = useAuth();
  return useQuery({
    queryKey: newFollowersKey(user?.id),
    enabled: Boolean(user),
    refetchInterval: 20_000,
    staleTime: 10_000,
    queryFn: async (): Promise<NewFollower[]> => {
      if (!user) return [];
      const { data, error } = await supabase
        .from("social_events")
        .select("id, actor_id, created_at")
        .eq("user_id", user.id)
        .eq("kind", "follow")
        .is("read_at", null)
        .order("created_at", { ascending: false })
        .limit(20);
      if (error) return [];
      const rows = data ?? [];
      const people = await loadPeople(Array.from(new Set(rows.map((r) => r.actor_id))));
      return rows.flatMap((r) => {
        const person = people.get(r.actor_id);
        return person ? [{ eventId: r.id, at: r.created_at, person }] : [];
      });
    },
  });
}

export function useMarkFollowersSeen() {
  const { user } = useAuth();
  const qc = useQueryClient();
  return async () => {
    if (!user) return;
    await supabase
      .from("social_events")
      .update({ read_at: new Date().toISOString() })
      .eq("user_id", user.id)
      .eq("kind", "follow")
      .is("read_at", null);
    void qc.invalidateQueries({ queryKey: ["new-followers"] });
  };
}

const SHOWN_KEY = "bb-follow-popups";

/** Mounted once in the app shell: pops a notice the first time each new follow is seen. */
export function FollowPopups() {
  const { data } = useNewFollowers();
  const navigate = useNavigate();
  const shown = useRef<Set<string> | null>(null);
  useEffect(() => {
    if (!data?.length) return;
    if (!shown.current) {
      try {
        shown.current = new Set(JSON.parse(localStorage.getItem(SHOWN_KEY) ?? "[]") as string[]);
      } catch {
        shown.current = new Set();
      }
    }
    const fresh = data.filter((f) => !shown.current!.has(f.eventId));
    if (!fresh.length) return;
    fresh.forEach((f) => shown.current!.add(f.eventId));
    localStorage.setItem(SHOWN_KEY, JSON.stringify(Array.from(shown.current).slice(-100)));
    const first = fresh[0]!.person;
    const text = fresh.length === 1 ? `${first.name} followed you` : `${first.name} and ${fresh.length - 1} more followed you`;
    toast(text, {
      description: "Follow back to become friends.",
      action: { label: "View", onClick: () => void navigate({ to: "/profile" }) },
    });
  }, [data, navigate]);
  return null;
}
