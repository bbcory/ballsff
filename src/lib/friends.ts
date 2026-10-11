/**
 * Directed follows; reciprocal connections are friends.
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { contactAllowed } from "@/lib/social-rules";

export type Person = {
  userId: string;
  name: string;
  username: string;
  avatarPath: string | null;
  allowMessagesFrom: "friends" | "anyone";
};

export type FriendState = {
  friends: Person[];
  followers: Person[];
  following: Person[];
  friendIds: Set<string>;
  followerIds: Set<string>;
  followingIds: Set<string>;
};

const EMPTY: FriendState = {
  friends: [],
  followers: [],
  following: [],
  friendIds: new Set(),
  followerIds: new Set(),
  followingIds: new Set(),
};

export async function loadPeople(ids: string[]): Promise<Map<string, Person>> {
  const map = new Map<string, Person>();
  if (ids.length === 0) return map;
  const { data, error } = await supabase
    .from("profiles")
    .select("user_id, display_name, username, avatar_path, allow_messages_from")
    .in("user_id", ids);
  if (error) throw new Error("Could not load member identities.");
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
      const { data, error } = await supabase
        .from("user_follows")
        .select("follower_id, followed_id")
        .or(`follower_id.eq.${userId},followed_id.eq.${userId}`);
      if (error) throw new Error("Could not load connections.");
      const rows = data ?? [];
      const followerIds = new Set(
        rows.filter((r) => r.followed_id === userId).map((r) => r.follower_id),
      );
      const followingIds = new Set(
        rows.filter((r) => r.follower_id === userId).map((r) => r.followed_id),
      );
      const otherIds = Array.from(new Set([...followerIds, ...followingIds]));
      const people = await loadPeople(otherIds);

      const resolve = (id: string) => {
        const person = people.get(id);
        return person ? [person] : [];
      };
      const friends = otherIds
        .filter((id) => followerIds.has(id) && followingIds.has(id))
        .flatMap(resolve);
      const followers = Array.from(followerIds).flatMap(resolve);
      const following = Array.from(followingIds).flatMap(resolve);
      const byName = (a: Person, b: Person) => a.name.localeCompare(b.name);
      friends.sort(byName);
      followers.sort(byName);
      following.sort(byName);
      return {
        friends,
        followers,
        following,
        friendIds: new Set(friends.map((f) => f.userId)),
        followerIds,
        followingIds,
      };
    },
  });
}

export function useRefreshFriends(userId: string | null) {
  const qc = useQueryClient();
  return () => {
    void qc.invalidateQueries({ queryKey: friendsQueryKey(userId) });
    void qc.invalidateQueries({ queryKey: ["member-profile"] });
    void qc.invalidateQueries({ queryKey: ["contact-state"] });
    void qc.invalidateQueries({ queryKey: ["people-search"] });
    void qc.invalidateQueries({ queryKey: ["people-discovery"] });
  };
}

export async function sendFriendRequest(meId: string, otherId: string) {
  const { error } = await supabase
    .from("user_follows")
    .insert({ follower_id: meId, followed_id: otherId });
  if (error)
    throw new Error(
      error.message.includes("duplicate") ? "You're already following them." : error.message,
    );
}

export async function respondToRequest(meId: string, otherId: string, accept: boolean) {
  const query = accept
    ? supabase.from("user_follows").insert({ follower_id: meId, followed_id: otherId })
    : supabase.from("user_follows").delete().eq("follower_id", otherId).eq("followed_id", meId);
  const { error } = await query;
  if (error) throw new Error(error.message);
}

export async function removeFriend(meId: string, otherId: string) {
  const { error } = await supabase
    .from("user_follows")
    .delete()
    .eq("follower_id", meId)
    .eq("followed_id", otherId);
  if (error) throw new Error(error.message);
}

/** Username / display-name search across the whole site. */
export async function searchPeople(term: string, meId: string): Promise<Person[]> {
  const q = term.trim().slice(0, 60);
  if (q.length < 2) return [];
  const { data, error } = await supabase.rpc("social_people", { term: q });
  if (error) throw new Error("Could not search people.");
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

export async function discoverPeople(leagueId: string | null): Promise<Person[]> {
  const { data, error } = await supabase.rpc("social_people", {
    term: "",
    ...(leagueId ? { league: leagueId } : {}),
  });
  if (error) throw new Error("Could not load suggestions.");
  return (data ?? []).map((row) => ({
    userId: row.user_id,
    name: row.display_name || row.username || "Member",
    username: row.username ?? "",
    avatarPath: row.avatar_path,
    allowMessagesFrom: row.allow_messages_from === "anyone" ? "anyone" : "friends",
  }));
}

/** You can start a conversation with friends, or anyone who opened their inbox. */
export function canMessage(person: Person, friendIds: Set<string>) {
  return contactAllowed(
    friendIds.has(person.userId),
    person.allowMessagesFrom === "anyone",
    false,
    false,
  );
}
