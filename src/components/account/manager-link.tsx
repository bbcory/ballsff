import { Link } from "@tanstack/react-router";
import { UserRound } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useActiveLeague } from "@/lib/active-league";
import { leagueBundleQuery } from "@/lib/engine-queries";
export function ManagerLink({ teamId }: { teamId: string }) {
  const { activeLeagueId } = useActiveLeague();
  const bundle = useQuery(leagueBundleQuery(activeLeagueId));
  const owner = bundle.data?.teams.find((t) => t.id === teamId)?.owner_user_id;
  if (!owner) return null;
  return (
    <Link
      to="/people/$userId"
      params={{ userId: owner }}
      title="Manager profile"
      aria-label="Manager profile"
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center text-muted-foreground hover:text-primary"
    >
      <UserRound className="h-3.5 w-3.5" />
    </Link>
  );
}
