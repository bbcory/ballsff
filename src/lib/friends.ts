/**
 * Friend system: request, accept, remove, search, and who may message whom.
 *
 * Friendships are stored once per pair (user_low < user_high) so there is a
 * single row per relationship no matter who sent the request.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";

export type Person = {
  userId: string;
  name: string;
  username: string;
  avatarPath: string | null;
  allowMessagesFrom: "friends" | "anyone";
};

export type FriendState = {
  friends: Person[];
  incoming: Person[];
  outgoing: Person[];
  friendIds: Set<string>;
};

const EMPTY: FriendState = { friends: [], incoming: [], outgoing: [], friendIds: new Set() };

function pair(a: string, b: string) {
  return a < b ? { user_low: a, user_high: b } : { user_low: b, user_high: a };
}

export async function loadPeople(ids: string[]): Promise<Map<string, Person>> {
  const map = new Map<string, Person>();
  if (ids.length === 0) return map;
  const { data } = await supabase
    .from("profiles")
    .select("user_id, display_name, username, avatar_path, allow_messages_from")
    .in("user_id", ids);
  for (const row of data ?? []) {
    map.set(row.user_id, {
      userId: row.user_id,
      name: row.display_name || row.username || "Member",
      username: row.username ?? "",
      avatarPath: row.avatar_path,
      allowMessagesFrom: (row.allow_messages_from as Person["allowMessagesFrom"]) ?? "friends",
    });
  }
  return map;
}

export function friendsQueryKey(userId: string | null) {
  return ["friends", userId] as const;
}

export function useFriends(userId: string | null) {
  return useQuery({
    queryKey: friendsQueryKey(userId),
    enabled: Boolean(userId),
    staleTime: 15_000,
    queryFn: async (): Promise<FriendState> => {
      if (!userId) return EMPTY;
      const { data } = await supabase
        .from("friendships")
        .select("user_low, user_high, status, requested_by");
      const rows = data ?? [];
      const otherIds = rows.map((r) => (r.user_low === userId ? r.user_high : r.user_low));
      const people = await loadPeople(otherIds);

      const friends: Person[] = [];
      const incoming: Person[] = [];
      const outgoing: Person[] = [];
      for (const row of rows) {
        const otherId = row.user_low === userId ? row.user_high : row.user_low;
        const person = people.get(otherId);
        if (!person) continue;
        if (row.status === "accepted") friends.push(person);
        else if (row.requested_by === userId) outgoing.push(person);
        else incoming.push(person);
      }
      const byName = (a: Person, b: Person) => a.name.localeCompare(b.name);
      friends.sort(byName);
      incoming.sort(byName);
      outgoing.sort(byName);
      return { friends, incoming, outgoing, friendIds: new Set(friends.map((f) => f.userId)) };
    },
  });
}

export function useRefreshFriends(userId: string | null) {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: friendsQueryKey(userId) });
  };
}

export async function sendFriendRequest(meId: string, otherId: string) {
  const { error } = await supabase
    .from("friendships")
    .insert({ ...pair(meId, otherId), requested_by: meId, status: "pending" });
  if (error) throw new Error(error.message.includes("duplicate") ? "You already have a request with them." : error.message);
}

export async function respondToRequest(meId: string, otherId: string, accept: boolean) {
  const keys = pair(meId, otherId);
  if (!accept) {
    const { error } = await supabase
      .from("friendships")
      .delete()
      .eq("user_low", keys.user_low)
      .eq("user_high", keys.user_high);
    if (error) throw new Error(error.message);
    return;
  }
  const { error } = await supabase
    .from("friendships")
    .update({ status: "accepted", responded_at: new Date().toISOString() })
    .eq("user_low", keys.user_low)
    .eq("user_high", keys.user_high);
  if (error) throw new Error(error.message);
}

export async function removeFriend(meId: string, otherId: string) {
  await respondToRequest(meId, otherId, false);
}

/** Username / display-name search across the whole site. */
export async function searchPeople(term: string, meId: string): Promise<Person[]> {
  const q = term.trim();
  if (q.length < 2) return [];
  const { data } = await supabase
    .from("profiles")
    .select("user_id, display_name, username, avatar_path, allow_messages_from")
    .or(`username.ilike.%${q}%,display_name.ilike.%${q}%`)
    .limit(20);
  return (data ?? [])
    .filter((row) => row.user_id !== meId)
    .map((row) => ({
      userId: row.user_id,
      name: row.display_name || row.username || "Member",
      username: row.username ?? "",
      avatarPath: row.avatar_path,
      allowMessagesFrom: (row.allow_messages_from as Person["allowMessagesFrom"]) ?? "friends",
    }));
}

/** You can start a conversation with friends, or anyone who opened their inbox. */
export function canMessage(person: Person, friendIds: Set<string>) {
  return friendIds.has(person.userId) || person.allowMessagesFrom === "anyone";
}
