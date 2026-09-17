/**
 * Weekly lineup nudge.
 *
 * Runs from the scheduled score refresh. For every active league it looks at
 * each team's current starting lineup and sends one alert per owner naming the
 * exact problem — an empty slot, a bye-week starter, or someone ruled out.
 * Alerts are de-duplicated per owner, per week, per problem.
 */
import { currentWeek, getTeamWeek } from "./lineup.server";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const OUT_STATUSES = ["out", "ir", "doubtful", "suspended"];

/** One short sentence describing what's wrong with a lineup, or null when it's fine. */
function describeProblem(slots: Awaited<ReturnType<typeof getTeamWeek>>["slots"]) {
  const starters = slots.filter((s) => s.slot !== "BN" && s.slot !== "IR");
  const empty = starters.filter((s) => !s.player);
  const bye = starters.filter((s) => s.player && s.player.gameStatus === "bye");
  const out = starters.filter(
    (s) => s.player && OUT_STATUSES.includes((s.player.injury || "").toLowerCase()),
  );

  if (empty.length) {
    const slotNames = [...new Set(empty.map((s) => s.slot))].join(", ");
    return { key: "empty", text: `You have ${empty.length} empty starting spot${empty.length > 1 ? "s" : ""} (${slotNames}).` };
  }
  if (bye.length) {
    const names = bye.map((s) => s.player!.name).slice(0, 2).join(" and ");
    return { key: "bye", text: `${names} ${bye.length > 1 ? "are" : "is"} on bye and still in your lineup.` };
  }
  if (out.length) {
    const first = out[0]!.player!;
    const extra = out.length > 1 ? ` (+${out.length - 1} more)` : "";
    return {
      key: "out",
      text: `${first.name} is ${(first.injury || "out").toUpperCase()}${extra} and still starting.`,
    };
  }
  return null;
}

/** Check every in-season league and nudge owners whose lineup needs work. */
export async function sweepLineupAlerts() {
  const db = await admin();
  const { week } = await currentWeek();
  const { data: leagues } = await db
    .from("leagues")
    .select("id")
    .eq("status", "in_season")
    .limit(100);

  const n = await import("./notify.server");
  let sent = 0;

  for (const league of leagues ?? []) {
    const leagueId = league.id as string;
    const { data: teams } = await db
      .from("teams_v2")
      .select("id, owner_user_id")
      .eq("league_id", leagueId);

    for (const team of teams ?? []) {
      if (!team.owner_user_id) continue;
      const teamWeek = await getTeamWeek(leagueId, team.id as string, week).catch(() => null);
      if (!teamWeek) continue;
      // Once games are running it's too late to be useful.
      if (teamWeek.inPlay > 0 || teamWeek.yetToPlay === 0) continue;

      const problem = describeProblem(teamWeek.slots);
      if (!problem) continue;

      await n
        .notifyLineupIssue({
          userId: team.owner_user_id as string,
          week,
          problem: problem.text,
          dedupeKey: `lineup:${leagueId}:${week}:${team.id}:${problem.key}`,
        })
        .catch(() => null);
      sent += 1;
    }
  }

  return { week, checked: leagues?.length ?? 0, sent };
}
