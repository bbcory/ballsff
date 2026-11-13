/** Pure helpers for the season rollover (dynasty-season.server.ts). Tested. */

/** History rows call the bench "BE" (ESPN's name); everything else keeps its slot. */
export function archiveSlot(slotType: string) {
  return slotType === "BN" ? "BE" : slotType;
}

/**
 * Each team's number in the History tables: 1..N, oldest team first (id breaks
 * ties), so the same league gives the same numbers every time it is saved.
 */
export function archiveTeamNumbers(teams: { id: string; created_at?: string | null }[]) {
  const sorted = [...teams].sort((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? "") || a.id.localeCompare(b.id));
  return new Map(sorted.map((t, i) => [t.id, i + 1]));
}

/** Teams whose active roster (taxi squad not counted) is over the limit. */
export function overLimitTeams(teams: { id: string; name: string }[], roster: { team_id: string; player_id: string }[], taxi: Set<string>, limit: number) {
  const count = new Map<string, number>();
  for (const r of roster) if (!taxi.has(r.player_id)) count.set(r.team_id, (count.get(r.team_id) ?? 0) + 1);
  return teams.map((t) => ({ id: t.id, name: t.name, count: count.get(t.id) ?? 0 })).filter((t) => t.count > limit);
}
