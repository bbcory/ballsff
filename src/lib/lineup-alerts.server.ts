/**
 * Weekly lineup nudge.
 *
 * Runs from the scheduled score refresh. For every active league it looks at
 * each team's current starting lineup and sends one alert per owner naming the
 * exact problem — an empty slot, a bye-week starter, or someone ruled out.
 * Alerts are de-duplicated per owner, per week, per problem.
 */
import { nflSlotAccepts } from "./nfl-slots";
import { currentWeek, getTeamWeek } from "./lineup.server";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

// Long names and the short codes the feeds use (O, D, IR, SUS, PUP).
const OUT_STATUSES = ["out", "o", "ir", "doubtful", "d", "suspended", "sus", "pup"];

type Slots = Awaited<ReturnType<typeof getTeamWeek>>["slots"];

/** The best healthy bench player who can fill this slot this week, if any. */
function benchFix(slots: Slots, slot: string): string {
  const fits = (pos: string) => nflSlotAccepts(slot, pos);
  const pick = slots
    .filter((s) => s.slot === "BN" && s.player && s.player.gameStatus === "pre" && !OUT_STATUSES.includes((s.player.injury || "").toLowerCase()) && fits(s.player.position))
    .map((s) => s.player!)
    .sort((a, b) => b.projected - a.projected)[0];
  return pick ? ` Swap in ${pick.name} (${pick.projected.toFixed(1)} proj).` : " Nobody on your bench fits — check Players.";
}

/** One short sentence describing what's wrong with a lineup, or null when it's fine. */
function describeProblem(slots: Slots) {
  const starters = slots.filter((s) => s.slot !== "BN" && s.slot !== "IR");
  const empty = starters.filter((s) => !s.player);
  const bye = starters.filter((s) => s.player && s.player.gameStatus === "bye");
  // Only someone who can still be moved: a starter hurt in a game that's already played is locked in.
  const out = starters.filter(
    (s) => s.player && s.player.gameStatus === "pre" && OUT_STATUSES.includes((s.player.injury || "").toLowerCase()),
  );

  if (empty.length) {
    const slotNames = [...new Set(empty.map((s) => s.slot))].join(", ");
    // Keys name the slots/players, so a second problem later in the week still gets its own alert
    // (Dec 21, 2026: one "out" alert per week covered every player ruled out after it).
    return { key: `empty:${[...new Set(empty.map((s) => s.slot))].sort().join("+")}`, text: `You have ${empty.length} empty starting spot${empty.length > 1 ? "s" : ""} (${slotNames}).${benchFix(slots, empty[0]!.slot)}` };
  }
  if (bye.length) {
    const names = bye.map((s) => s.player!.name).slice(0, 2).join(" and ");
    return { key: `bye:${bye.map((s) => s.player!.id).sort().join("+")}`, text: `${names} ${bye.length > 1 ? "are" : "is"} on bye and still in your ${bye[0]!.slot} spot.${benchFix(slots, bye[0]!.slot)}` };
  }
  if (out.length) {
    const first = out[0]!.player!;
    const extra = out.length > 1 ? ` (+${out.length - 1} more)` : "";
    return {
      key: `out:${out.map((s) => s.player!.id).sort().join("+")}`,
      text: `${first.name} is ${(first.injury || "out").toUpperCase()}${extra} and still starting at ${out[0]!.slot}.${benchFix(slots, out[0]!.slot)}`,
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
    .select("id, name, sport")
    .eq("status", "in_season")
    .limit(100);

  const n = await import("./notify.server");
  const [{ jobCopy }, { teamWeekCopy }] = await Promise.all([import("./fantasy-copy.server"), import("./fantasy-copy-builders.server")]);
  let sent = 0;

  for (const league of leagues ?? []) {
    const leagueId = league.id as string;
    // Daily sports have their own lineup alerts (hoops-alerts.server.ts).
    if (league.sport && league.sport !== "nfl") continue;
    const [{ data: teams }, { data: games }] = await Promise.all([
      db.from("teams_v2").select("id, owner_user_id").eq("league_id", leagueId),
      db.from("schedule_matchups").select("home_team_id, away_team_id").eq("league_id", leagueId).eq("week", week),
    ]);
    // In the playoffs a team that's out (or done with the consolation games) has no game this week: no nudge.
    // Leagues with no matchups at all (Knockout: every team's total counts) still check everyone.
    const playing = new Set((games ?? []).flatMap((g) => [g.home_team_id as string, g.away_team_id as string]));

    for (const team of teams ?? []) {
      if (!team.owner_user_id) continue;
      if (playing.size > 0 && !playing.has(team.id as string)) continue;
      // A copy from the last 5 minutes (auto-sub just above leaves one, and so do open screens on game days),
      // or built now and kept for whoever opens the team next. Kept short so a player ruled out just before
      // kickoff is still caught in time.
      const teamWeek = await jobCopy(await teamWeekCopy(leagueId, team.id as string, week), 5 * 60_000).catch(() => null);
      if (!teamWeek) continue;
      // Once games are running it's too late to be useful.
      if (teamWeek.inPlay > 0 || teamWeek.yetToPlay === 0) continue;

      const problem = describeProblem(teamWeek.slots);
      if (!problem) continue;

      await n
        .notifyLineupIssue({
          userId: team.owner_user_id as string,
          week,
          problem: `${league.name ? `${league.name}: ` : ""}${problem.text}`,
          dedupeKey: `lineup:${leagueId}:${week}:${team.id}:${problem.key}`,
        })
        .catch(() => null);
      sent += 1;
    }
  }

  return { week, checked: leagues?.length ?? 0, sent };
}
