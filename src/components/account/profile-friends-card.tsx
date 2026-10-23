import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight, UserPlus, Users } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { useFriends } from "@/lib/friends";
import { useMarkFollowersSeen, useNewFollowers, type NewFollower } from "@/lib/new-followers";
import { UserAvatar } from "@/components/league/identity";

/** Friends front and center on the profile; shows who just followed, then clears the badge. */
export function ProfileFriendsCard() {
  const { user } = useAuth();
  const friends = useFriends(user?.id ?? null);
  const fresh = useNewFollowers();
  const markSeen = useMarkFollowersSeen();
  const [recent, setRecent] = useState<NewFollower[]>([]);
  const marked = useRef(false);

  useEffect(() => {
    if (marked.current || !fresh.data?.length) return;
    marked.current = true;
    setRecent(fresh.data);
    void markSeen();
  }, [fresh.data, markSeen]);

  const f = friends.data;
  const stats = [
    { label: "Friends", value: f?.friends.length },
    { label: "Followers", value: f?.followers.length },
    { label: "Following", value: f?.following.length },
  ];
  const faces = (f?.friends.length ? f.friends : f?.followers ?? []).slice(0, 5);

  return (
    <section className="mt-3 rounded-lg border border-border bg-surface-1 p-3">
      <Link to="/friends" className="flex items-center gap-2">
        <Users className="h-4 w-4 text-primary" />
        <h2 className="flex-1 text-sm font-bold">Friends</h2>
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
      </Link>
      <Link to="/friends" className="mt-2 grid grid-cols-3 gap-2">
        {stats.map((s) => (
          <span key={s.label} className="rounded-md bg-surface-2 py-2 text-center">
            <span className="block font-display text-lg leading-none tabular-nums">{s.value ?? "–"}</span>
            <span className="mt-0.5 block text-[10px] font-bold uppercase text-muted-foreground">{s.label}</span>
          </span>
        ))}
      </Link>
      {recent.length > 0 && (
        <div className="mt-3">
          <p className="mb-1 text-[9px] font-bold uppercase text-primary">New followers</p>
          {recent.slice(0, 4).map((r) => {
            const mutual = f?.followingIds.has(r.person.userId);
            return (
              <Link
                key={r.eventId}
                to="/people/$userId"
                params={{ userId: r.person.userId }}
                className="flex items-center gap-2.5 border-b border-border py-2 last:border-0"
              >
                <UserAvatar name={r.person.name} path={r.person.avatarPath} size={30} />
                <span className="min-w-0 flex-1 truncate text-sm">
                  <b>{r.person.name}</b> <span className="text-muted-foreground">followed you</span>
                </span>
                {mutual ? (
                  <span className="text-[10px] font-bold uppercase text-muted-foreground">Friends</span>
                ) : (
                  <span className="flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground">
                    <UserPlus className="h-3 w-3" />
                    Follow back
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      )}
      {recent.length === 0 && (
        <Link to="/friends" className="mt-3 flex items-center gap-2">
          <span className="flex -space-x-2">
            {faces.map((p) => (
              <span key={p.userId} className="rounded-full ring-2 ring-surface-1">
                <UserAvatar name={p.name} path={p.avatarPath} size={26} />
              </span>
            ))}
          </span>
          <span className="text-xs text-muted-foreground">
            {faces.length ? "See everyone and find people" : "Find people from your leagues"}
          </span>
        </Link>
      )}
    </section>
  );
}
