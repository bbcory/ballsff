/**
 * Push a manager the moment a player on his team changes status (NFL).
 *
 * Called from news.server writeStatuses with every real change, whether it came from ESPN's
 * official report or a clear news headline. Who hears about it:
 *  - Out / IR / Doubtful / Suspended / PUP: everyone who rosters him.
 *  - Questionable: only managers starting him this week.
 *  - Cleared (back to no tag from Out/Doubtful): only managers who roster him, as good news.
 * One push per manager per player per status per week (once()), and the player's news alert
 * state is updated so the same story from the headline feeds doesn't ping them again.
 */
import type { StatusChange } from "./news.server";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

const BAD = /^(out|o|ir|injured reserve|doubtful|d|sus|suspended|pup)$/i;
const Q = /^(questionable|q)$/i;
const WORD: Record<string, string> = { out: "OUT", o: "OUT", ir: "on IR", "injured reserve": "on IR", doubtful: "DOUBTFUL", d: "DOUBTFUL", sus: "SUSPENDED", suspended: "SUSPENDED", pup: "on PUP", questionable: "QUESTIONABLE", q: "QUESTIONABLE" };
const ALERT_KEY: Record<string, string> = { out: "out", o: "out", ir: "ir", "injured reserve": "ir", doubtful: "doubtful", d: "doubtful", questionable: "questionable", q: "questionable", "": "cleared" };

export async function notifyStatusChanges(changes: StatusChange[]) {
  // Sleeper syncs re-apply the report on top; those are restorations, not news.
  const real = changes.filter((c) => c.source !== "sleeper");
  if (!real.length) return 0;
  const db = await admin();
  const ids = real.map((c) => c.playerId);
  const { currentWeek } = await import("./lineup.server");
  const { week } = await currentWeek();
  const [{ data: players }, { data: spots }] = await Promise.all([
    db.from("nfl_players").select("id, full_name, position, nfl_team, espn_id").in("id", ids),
    db.from("roster_spots").select("player_id, team_id, league_id, teams_v2(owner_user_id, name), leagues(name, league_format)").in("player_id", ids),
  ]);
  if (!spots?.length) return 0;
  // Is he in a starting spot this week? (one read for every team involved)
  const teamIds = [...new Set(spots.map((s) => s.team_id as string))];
  const { data: lineups } = await db.from("lineups").select("id, team_id").in("team_id", teamIds).eq("week", week);
  const lineupTeam = new Map((lineups ?? []).map((l) => [l.id as string, l.team_id as string]));
  const { data: slots } = lineupTeam.size
    ? await db.from("lineup_slots").select("lineup_id, slot_type, player_id").in("lineup_id", [...lineupTeam.keys()]).in("player_id", ids)
    : { data: [] as { lineup_id: string; slot_type: string; player_id: string | null }[] };
  const starting = new Set((slots ?? []).filter((s) => s.slot_type !== "BN" && s.slot_type !== "IR" && s.slot_type !== "TAXI").map((s) => `${lineupTeam.get(s.lineup_id as string)}|${s.player_id}`));
  const pById = new Map((players ?? []).map((p) => [p.id as string, p]));
  const n = await import("./notify.server");
  let sent = 0;
  for (const c of real) {
    const p = pById.get(c.playerId);
    if (!p) continue;
    const to = c.to.trim().toLowerCase();
    const from = c.from.trim().toLowerCase();
    const bad = BAD.test(to), q = Q.test(to), cleared = to === "" && /^(out|o|doubtful|d)$/.test(from);
    if (!bad && !q && !cleared) continue;
    for (const s of spots.filter((x) => x.player_id === c.playerId)) {
      const team = s.teams_v2 as { owner_user_id: string | null; name: string } | null;
      const league = s.leagues as { name: string; league_format: string | null } | null;
      if (!team?.owner_user_id || league?.league_format === "playoff") continue;
      const starter = starting.has(`${s.team_id}|${c.playerId}`);
      if (q && !starter) continue;
      if (!(await n.once(`status:${c.playerId}:${to || "clear"}:${week}:${team.owner_user_id}:${s.league_id}`))) continue;
      const name = p.full_name as string;
      const tag = `${p.position}${p.nfl_team ? ` · ${p.nfl_team}` : ""}`;
      const title = cleared ? `${name} is good to go` : `${name} is ${WORD[to] ?? c.to.toUpperCase()}`;
      const where = `${team.name} (${league?.name ?? "your league"})`;
      const body = cleared
        ? `${tag} · No longer listed${starter ? ` and still in your lineup for ${where}` : ` · On your bench in ${where}`}.`
        : starter
          ? `${tag} · He's in your starting lineup for ${where}. Tap to swap him out.`
          : `${tag} · On ${where}.${c.headline ? ` ${c.headline.slice(0, 80)}` : ""}`;
      await n.notify([team.owner_user_id], "player_news", {
        title: title.slice(0, 80),
        body: body.slice(0, 180),
        path: starter && !cleared ? `/roster?league=${s.league_id}` : `/status?sport=nfl${p.espn_id ? `&player=${p.espn_id}` : ""}`,
        group: `status-${c.playerId}`,
      }).catch(() => null);
      sent++;
    }
    // The same story from the headline feeds shouldn't ping again.
    await db.from("player_injury_alert_state").upsert({ player_id: c.playerId, last_status: ALERT_KEY[to] ?? "other", last_headline: (c.headline ?? title(c)).slice(0, 300), last_alerted_at: new Date().toISOString() }).then(() => null, () => null);
  }
  return sent;
}

const title = (c: StatusChange) => `Status: ${c.to || "cleared"}`;
