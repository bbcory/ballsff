/**
 * Live fantasy matchup swing alerts — the phone-lock-screen layer of the win
 * chance bar. Every scoreboard sweep compares each matchup against the last
 * alerted state and pings both owners when the lead changes hands or the win
 * chance makes a big move. Throttled so it informs without spamming.
 */
import { notify } from "./notify.server";
import { winChance } from "./win-probability";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

/** At most one swing alert per matchup every ten minutes. */
const MIN_ALERT_GAP_MS = 10 * 60_000;
/** A win-chance move this large is worth waking the lock screen for. */
const BIG_SWING_PCT = 15;

interface AlertSide {
  id: string;
  liveProjected?: number | null;
}

interface AlertGame {
  home: AlertSide;
  away: AlertSide;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * Called from the win-history sweep with the freshly built scoreboard.
 * The first sighting of a matchup only records a baseline; after that, lead
 * changes and 15-point win-chance swings send alerts to both owners.
 */
export async function checkMatchupSwings(leagueId: string, week: number, games: AlertGame[]) {
  if (!games.length) return { alerted: 0 };
  const db = await admin();

  const homeIds = games.map((g) => g.home.id);
  const awayIds = games.map((g) => g.away.id);
  const [{ data: states }, { data: teams }] = await Promise.all([
    db
      .from("matchup_alert_state")
      .select("*")
      .eq("league_id", leagueId)
      .eq("week", week)
      .in("home_team_id", homeIds),
    db.from("teams_v2").select("id, name, owner_user_id").in("id", [...homeIds, ...awayIds]),
  ]);
  const byHome = new Map((states ?? []).map((s) => [s.home_team_id as string, s]));
  const teamById = new Map((teams ?? []).map((t) => [t.id as string, t]));

  const now = new Date();
  const nowIso = now.toISOString();
  let alerted = 0;

  for (const g of games) {
    const homeTeam = teamById.get(g.home.id);
    const awayTeam = teamById.get(g.away.id);
    if (!homeTeam?.owner_user_id || !awayTeam?.owner_user_id) continue;

    const chance = winChance(g.home as never, g.away as never);
    const pct = chance.mine; // home perspective
    const margin = (Number(g.home.liveProjected) || 0) - (Number(g.away.liveProjected) || 0);

    const state = byHome.get(g.home.id) as
      | {
          last_home_win_pct: number | string | null;
          last_home_margin: number | string | null;
          last_alerted_at: string | null;
        }
      | undefined;

    if (!state || state.last_home_win_pct == null) {
      // First reading of the week — remember it, never alert on it.
      await db.from("matchup_alert_state").upsert(
        {
          league_id: leagueId,
          week,
          home_team_id: g.home.id,
          away_team_id: g.away.id,
          last_home_win_pct: pct,
          last_home_margin: margin,
          updated_at: nowIso,
        },
        { onConflict: "league_id,week,home_team_id" },
      );
      continue;
    }

    const lastPct = Number(state.last_home_win_pct);
    const lastMargin = Number(state.last_home_margin ?? 0);
    const sinceAlert = state.last_alerted_at
      ? now.getTime() - new Date(state.last_alerted_at).getTime()
      : Number.POSITIVE_INFINITY;

    const tookLead = (lastMargin > 0.5 && margin < -0.5) || (lastMargin < -0.5 && margin > 0.5);
    const swing = pct - lastPct;
    const bigSwing = Math.abs(swing) >= BIG_SWING_PCT;
    const shouldAlert = (tookLead || bigSwing) && sinceAlert >= MIN_ALERT_GAP_MS;

    if (!shouldAlert) {
      // Keep the remembered values fresh so slow drift doesn't pile up into a
      // phantom swing later.
      await db
        .from("matchup_alert_state")
        .update({ last_home_win_pct: pct, last_home_margin: margin, updated_at: nowIso })
        .eq("league_id", leagueId)
        .eq("week", week)
        .eq("home_team_id", g.home.id);
      continue;
    }

    const line = `${homeTeam.name} ${r1(Number(g.home.liveProjected) || 0)} – ${awayTeam.name} ${r1(Number(g.away.liveProjected) || 0)}`;
    const group = `matchup:${leagueId}:${g.home.id}`;

    for (const [team, isHome] of [
      [homeTeam, true],
      [awayTeam, false],
    ] as const) {
      const myPct = isHome ? pct : 100 - pct;
      const ahead = isHome ? margin > 0 : margin < 0;
      const inMyFavor = (isHome && swing > 0) || (!isHome && swing < 0);
      const title = tookLead
        ? ahead
          ? "You've taken the lead"
          : "You've lost the lead"
        : inMyFavor
          ? `Your win chance jumped to ${Math.round(myPct)}%`
          : `Your win chance slipped to ${Math.round(myPct)}%`;
      await notify([team.owner_user_id as string], "matchup_swings", {
        title,
        body: `${line} · ${Math.round(myPct)}% win chance`,
        path: `/scores/${week}/${g.home.id}`,
        group,
      });
ality: ;
    }
    alerted += 1;

    await db
      .from("matchup_alert_state")
      .update({
        last_home_win_pct: pct,
        last_home_margin: margin,
        last_alerted_at: nowIso,
        updated_at: nowIso,
      })
      .eq("league_id", leagueId)
      .eq("week", week)
      .eq("home_team_id", g.home.id);
  }

  // Retire stale weeks.
  await db
    .from("matchup_alert_state")
    .delete()
    .lt("updated_at", new Date(now.getTime() - 45 * 24 * 60 * 60_000).toISOString())
    .then(() => null, () => null);

  return { alerted };
}
