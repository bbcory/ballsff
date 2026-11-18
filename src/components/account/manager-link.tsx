import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery } from "@/lib/engine-queries";
import { UserAvatar } from "@/components/league/identity";

/** Small profile chip for a person; shared so their face is the tap target. */
export function useMemberFace(userId: string | null | undefined) {
  return useQuery({
    queryKey: ["member-face", userId],
    enabled: Boolean(userId),
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("display_name, username, avatar_path").eq("user_id", userId!).maybeSingle();
      return { name: data?.display_name || data?.username || "Manager", avatar: data?.avatar_path ?? null };
    },
  });
}

/** Tappable manager face that opens their profile. */
export function ManagerLink({ teamId, size = 24 }: { teamId: string; size?: number }) {
  const { activeLeagueId } = useActiveLeague();
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const owner = bundle.data?.teams.find((t) => t.id === teamId)?.owner_user_id;
  const face = useMemberFace(owner);
  if (!owner) return null;
  const name = face.data?.name ?? "Manager";
  return (
    <Link
      to="/people/$userId"
      params={{ userId: owner }}
      title={`${name}'s profile`}
      aria-label={`${name}'s profile`}
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full active:scale-95"
    >
      <UserAvatar name={name} path={face.data?.avatar ?? null} size={size} className="ring-1 ring-primary/40" />
    </Link>
  );
}

/**
 * Every manager in the active league by team: @username (display name when no username).
 * One profiles read per league, shared by every ManagerTag on the screen.
 */
export function useLeagueManagers() {
  const { activeLeagueId } = useActiveLeague();
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const owners = (bundle.data?.teams ?? []).map((t) => [t.id, t.owner_user_id] as const).filter((x): x is readonly [string, string] => Boolean(x[1]));
  const ids = [...new Set(owners.map(([, u]) => u))].sort();
  const q = useQuery({
    queryKey: ["league-managers", activeLeagueId, ids.join(",")],
    enabled: ids.length > 0,
    staleTime: 10 * 60_000,
    queryFn: async () => {
      const { data } = await supabase.from("profiles").select("user_id, username, display_name").in("user_id", ids);
      return new Map((data ?? []).map((p) => [p.user_id as string, { username: (p.username as string | null) ?? null, name: (p.display_name as string | null) ?? null }]));
    },
  });
  const byTeam = new Map<string, { userId: string; label: string }>();
  for (const [teamId, userId] of owners) {
    const p = q.data?.get(userId);
    const label = p?.username ? `@${p.username}` : p?.name ?? "";
    if (label) byTeam.set(teamId, { userId, label });
  }
  return byTeam;
}

/**
 * "@username" for a team's manager. Tappable to their profile unless `link` is false
 * (use that inside rows that are already links). Renders nothing for an open team.
 */
export function ManagerTag({ teamId, className = "", link = true }: { teamId: string; className?: string; link?: boolean }) {
  const m = useLeagueManagers().get(teamId);
  if (!m) return null;
  if (!link) return <span className={`block truncate text-[11px] font-medium text-muted-foreground ${className}`}>{m.label}</span>;
  return (
    <Link to="/people/$userId" params={{ userId: m.userId }} className={`block truncate text-[11px] font-medium text-muted-foreground active:text-foreground ${className}`}>
      {m.label}
    </Link>
  );
}
