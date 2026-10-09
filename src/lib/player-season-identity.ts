/** Historical franchise IDs can span cities; the season's slug identifies its era. */
export function careerTeamCode(teams: Record<string, { id?: string; abbreviation?: string }>, row: { teamId?: string; teamSlug?: string }) {
  const exact = row.teamSlug ? teams[row.teamSlug] : undefined;
  if (exact?.abbreviation) return exact.abbreviation;
  if (!row.teamId) return "";
  const codes = [...new Set(Object.values(teams).filter((t) => t.id === row.teamId).map((t) => t.abbreviation).filter(Boolean))];
  return codes.length === 1 ? codes[0] ?? "" : "";
}

export function selectedSeasonTeam(rows: Array<{ season: string; team: string }>, season: string) {
  return [...new Set(rows.filter((r) => r.season === season).map((r) => r.team).filter((t) => t && !/^(TOT|TOTAL|\d+TM)$/i.test(t)))].join("/");
}