import { createServerFn } from "@tanstack/react-start";
import { requireCommissioner, db } from "./session.server";
import { fetchEspnLeague } from "./espn.server";

/**
 * Pulls every ESPN team's post-draft roster into the site's own roster tables,
 * matching on each league team's stored ESPN id.
 */
export const syncEspnRosters = createServerFn({ method: "POST" }).handler(async () => {
  await requireCommissioner();
  const supabase = await db();
  const league = await fetchEspnLeague();
  if (league.error) throw new Error(league.error);
  if (league.teams.length === 0) throw new Error("ESPN returned no teams.");

  const { data: teams, error: teamsError } = await supabase
    .from("teams")
    .select("id, espn_team_id");
  if (teamsError) throw new Error(teamsError.message);

  let teamsSynced = 0;
  let playersSynced = 0;

  for (const team of teams ?? []) {
    const espnTeam = league.teams.find((t) => t.id === team.espn_team_id);
    if (!espnTeam) continue;

    await supabase
      .from("teams")
      .update({
        name: espnTeam.name,
        abbrev: espnTeam.abbrev || "",
        ...(espnTeam.owner ? { owner_name: espnTeam.owner } : {}),
      })
      .eq("id", team.id);

    await supabase.from("roster_players").delete().eq("team_id", team.id);

    if (espnTeam.roster.length > 0) {
      const rows = espnTeam.roster.map((p, i) => ({
        team_id: team.id,
        name: p.name,
        position: p.position,
        nfl_team: p.proTeam,
        notes: p.injury,
        sort_order: i,
        espn_player_id: p.playerId || null,
        lineup_slot: p.slot,
      }));
      const { error } = await supabase.from("roster_players").insert(rows);
      if (error) throw new Error(error.message);
      playersSynced += rows.length;
    }
    teamsSynced += 1;
  }

  return { teamsSynced, playersSynced };
});
