import { useAwards } from "@/lib/awards-hooks";
import { useLeague } from "@/lib/league-hooks";
import { BadgeRow } from "./badge-row";

/** Badge chips for an ESPN team id — safe to drop next to any team name. */
export function TeamBadges({
  espnId,
  max = 3,
  className = "",
}: {
  espnId: number | null | undefined;
  max?: number;
  className?: string;
}) {
  const league = useLeague();
  const { definitions, badges } = useAwards();
  if (espnId == null) return null;
  const team = league.teams.find((t) => t.espn_team_id === espnId);
  if (!team) return null;
  return (
    <BadgeRow
      teamId={team.id}
      badges={badges}
      definitions={definitions}
      max={max}
      className={className}
    />
  );
}
