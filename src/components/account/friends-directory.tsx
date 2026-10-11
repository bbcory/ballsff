import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check, LoaderCircle, Search, Settings2, UserPlus, Users, X } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth";
import { useActiveLeague } from "@/lib/active-league";
import {
  discoverPeople,
  removeFriend,
  searchPeople,
  sendFriendRequest,
  useFriends,
  useRefreshFriends,
  type Person,
} from "@/lib/friends";
import { UserAvatar } from "@/components/league/identity";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { ContactMember } from "@/components/account/contact-member";
import { useBlockedUsers } from "@/lib/moderation";

type View = "friends" | "followers" | "following" | "discover";

export function FriendsDirectory() {
  const { user } = useAuth();
  const blocked = useBlockedUsers(Boolean(user));
  const { activeLeagueId } = useActiveLeague();
  const discovery = useQuery({
    queryKey: ["people-discovery", user?.id, activeLeagueId],
    queryFn: () => discoverPeople(activeLeagueId),
    enabled: Boolean(user),
    staleTime: 30_000,
  });
  const query = useFriends(user?.id ?? null);
  const refresh = useRefreshFriends(user?.id ?? null);
  const [view, setView] = useState<View>("friends");
  const [term, setTerm] = useState("");
  const [debounced, setDebounced] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [unfollow, setUnfollow] = useState<Person | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(term.trim()), 300);
    return () => clearTimeout(timer);
  }, [term]);
  const search = useQuery({
    queryKey: ["people-search", user?.id, debounced],
    enabled: Boolean(user) && debounced.length >= 2,
    queryFn: () => (user ? searchPeople(debounced, user.id) : Promise.resolve([])),
    staleTime: 30_000,
  });
  const state = query.data;
  const isSearching = term.trim().length >= 2;
  const suggestions = discovery.data ?? [];
  const people = (
    isSearching ? (search.data ?? []) : view === "discover" ? suggestions : (state?.[view] ?? [])
  ).filter((person) => !blocked.isBlocked(person.userId));
  const loading = isSearching
    ? search.isFetching || term.trim() !== debounced
    : view === "discover"
      ? discovery.isLoading
      : query.isLoading;

  async function changeFollow(person: Person, follow: boolean) {
    if (!user || pending) return;
    setPending(person.userId);
    try {
      if (follow) await sendFriendRequest(user.id, person.userId);
      else await removeFriend(user.id, person.userId);
      refresh();
      setUnfollow(null);
      toast.success(follow ? `Following ${person.name}.` : `Unfollowed ${person.name}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update this connection.");
    } finally {
      setPending(null);
    }
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-base font-bold">
          <Users className="h-5 w-5 text-primary" />
          Your people
        </h2>
        <Button asChild variant="ghost" size="icon">
          <Link to="/profile-privacy" aria-label="Friends privacy" title="Friends privacy">
            <Settings2 />
          </Link>
        </Button>
      </div>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          aria-label="Find people"
          placeholder="Search name or username"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          className="h-11 bg-surface-2 pl-9 pr-10"
        />
        {term && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Clear search"
            className="absolute right-1 top-1 h-9 w-9"
            onClick={() => setTerm("")}
          >
            <X />
          </Button>
        )}
      </div>
      <Tabs
        value={view}
        onValueChange={(value) => {
          setView(value as View);
          setTerm("");
        }}
      >
        <TabsList className="grid h-12 w-full grid-cols-4 bg-surface-2">
          {(["friends", "followers", "following", "discover"] as const).map((key) => (
            <TabsTrigger
              key={key}
              value={key}
              className="h-10 min-w-0 flex-col gap-0 px-1 text-[11px]"
            >
              <span>
                {
                  {
                    friends: "Friends",
                    followers: "Followers",
                    following: "Following",
                    discover: "Discover",
                  }[key]
                }
              </span>
              {key !== "discover" && (
                <span className="text-[10px] tabular-nums text-muted-foreground">
                  {state?.[key].length ?? "–"}
                </span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <div aria-live="polite" aria-busy={loading}>
        {loading ? (
          <div className="space-y-4 py-3">
            {[0, 1, 2].map((i) => (
              <div key={i} className="flex items-center gap-3">
                <Skeleton className="h-11 w-11 rounded-full" />
                <Skeleton className="h-9 flex-1" />
              </div>
            ))}
          </div>
        ) : query.isError ||
          (isSearching && search.isError) ||
          (view === "discover" && discovery.isError) ? (
          <div className="py-6 text-center">
            <p className="text-sm text-muted-foreground">Couldn't load people.</p>
            <Button
              variant="ghost"
              onClick={() =>
                void (isSearching
                  ? search.refetch()
                  : view === "discover"
                    ? discovery.refetch()
                    : query.refetch())
              }
            >
              Try again
            </Button>
          </div>
        ) : people.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <Users className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm font-semibold">
              {isSearching
                ? "No matches"
                : view === "friends"
                  ? "No mutual friends yet"
                  : view === "followers"
                    ? "No followers yet"
                    : view === "following"
                      ? "You're not following anyone yet"
                      : "No suggestions right now"}
            </p>
            {view !== "discover" && !isSearching && (
              <Button variant="outline" size="sm" onClick={() => setView("discover")}>
                <UserPlus />
                Find people
              </Button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-border">
            {people.map((person) => {
              const mutual = state?.friendIds.has(person.userId) ?? false;
              const following = state?.followingIds.has(person.userId) ?? false;
              const followsYou = state?.followerIds.has(person.userId) ?? false;
              return (
                <div key={person.userId} className="flex min-h-20 items-center gap-2 py-3">
                  <Link
                    to="/people/$userId"
                    params={{ userId: person.userId }}
                    className="flex min-w-0 flex-1 items-center gap-3"
                    aria-label={`View ${person.name}'s profile`}
                  >
                    <UserAvatar name={person.name} path={person.avatarPath} size={42} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-semibold">{person.name}</span>
                      {person.username && (
                        <span className="block truncate text-xs text-muted-foreground">
                          {view === "discover" && !isSearching
                            ? person.username
                            : `@${person.username}`}
                        </span>
                      )}
                      <span
                        className={`block text-[10px] ${mutual ? "text-primary" : "text-muted-foreground"}`}
                      >
                        {mutual
                          ? "Friends"
                          : followsYou
                            ? "Follows you"
                            : following
                              ? "Following"
                              : ""}
                      </span>
                    </span>
                  </Link>
                  <ContactMember userId={person.userId} name={person.name} compact />
                  <Button
                    variant={following ? "outline" : "default"}
                    size="sm"
                    className="min-w-20 px-2"
                    disabled={pending !== null}
                    onClick={() =>
                      following ? setUnfollow(person) : void changeFollow(person, true)
                    }
                  >
                    {pending === person.userId ? (
                      <LoaderCircle className="animate-spin motion-reduce:animate-none" />
                    ) : following ? (
                      <Check />
                    ) : (
                      <UserPlus />
                    )}
                    {following ? "Following" : followsYou ? "Follow back" : "Follow"}
                  </Button>
                </div>
              );
            })}
          </div>
        )}
      </div>
      <Dialog
        open={Boolean(unfollow)}
        onOpenChange={(open) => {
          if (!open && !pending) setUnfollow(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Unfollow {unfollow?.name}?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            {unfollow && state?.friendIds.has(unfollow.userId)
              ? "You will no longer be mutual friends. They will still follow you."
              : "They will be removed from your following list."}
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" disabled={pending !== null} onClick={() => setUnfollow(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              disabled={pending !== null}
              onClick={() => {
                if (unfollow) void changeFollow(unfollow, false);
              }}
            >
              {pending ? "Updating…" : "Unfollow"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
