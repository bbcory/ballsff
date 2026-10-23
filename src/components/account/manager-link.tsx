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
