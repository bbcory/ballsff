/**
 * Weekly written power rankings for football leagues. Each team gets a score
 * built from record, scoring, recent form and roster strength (rest-of-season
 * value of its best starters, minus injured players). The AI writer gets those
 * facts and may only move a team a couple of spots from the computed order;
 * it writes a short recap/outlook per team plus a league intro.
 * Saved into the same power-ranking tables the commissioner edits.
 */
import { powerScores, type PowerInput } from "./power-score";

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

const MODEL = "openai/gpt-6-astra";

/** Ranking rows point at the league's ranking-team list; create/refresh it from the league's teams. */
export async function ensureRankingTeams(leagueId: string) {
  const db = await admin();
  const [{ data: v2 }, { data: legacy }] = await Promise.all([
    db.from("teams_v2").select("id, name, abbr, draft_slot").eq("league_id", leagueId).order("draft_slot"),
    db.from("teams").select("id, sort_order, name").eq("league_id", leagueId),
  ]);
  const bySlot = new Map((legacy ?? []).map((t) => [t.sort_order, t]));
  const map = new Map<string, string>();
  for (const t of v2 ?? []) {
    const slot = t.draft_slot ?? 0;
    const have = bySlot.get(slot);
    if (have) {
      if (have.name !== t.name) await db.from("teams").update({ name: t.name }).eq("id", have.id);
      map.set(t.id, have.id);
    } else {
      const { data } = await db
        .from("teams")
        .insert({ league_id: leagueId, name: t.name, abbrev: (t.abbr ?? t.name).slice(0, 4).toUpperCase(), sort_order: slot } as never)
        .select("id")
        .single();
      if (data) map.set(t.id, data.id);
    }
  }
  return map;
}

async function gather(leagueId: string) {
  const db = await admin();
  const { getStandings, currentWeek } = await import("./lineup.server");
  const { season, week } = await currentWeek();
  const last = week - 1;
  const { standings } = await getStandings(leagueId);
  const [{ data: scores }, { data: games }, { data: spots }] = await Promise.all([
    db.from("team_week_scores").select("team_id, week, actual").eq("league_id", leagueId).lte("week", last),
    db.from("schedule_matchups").select("week, home_team_id, away_team_id").eq("league_id", leagueId).in("week", [last, week]),
    db.from("roster_spots").select("team_id, player_id").eq("league_id", leagueId),
  ]);
  const ids = [...new Set((spots ?? []).map((s) => s.player_id))];
  const { data: players } = ids.length
    ? await db.from("nfl_players").select("id, full_name, position, nfl_team, injury_status").in("id", ids)
    : { data: [] };
  const pById = new Map((players ?? []).map((p) => [p.id, p]));

  const { getLeagueSettings } = await import("./engine.server");
  const settings = await getLeagueSettings(leagueId);
  const { loadPlayerValues } = await import("./player-value.server");
  const values = await loadPlayerValues(settings).catch(() => null);
  const weeksLeft = Math.max(1, values?.weeks.length ?? 1);
  const starters = settings.slots.filter((s) => s.slot !== "BN" && s.slot !== "IR").reduce((n, s) => n + s.count, 0) || 9;

  const scoreOf = (team: string, w: number) => Number((scores ?? []).find((s) => s.team_id === team && s.week === w)?.actual ?? 0);
  const name = new Map(standings.map((s) => [s.id, s.name]));

  const inputs: (PowerInput & { facts: Record<string, unknown> })[] = standings.map((t) => {
    const played = t.wins + t.losses + t.ties;
    const weekly = Array.from({ length: Math.max(0, last) }, (_, i) => scoreOf(t.id, i + 1)).filter((x) => x > 0);
    const recent = weekly.slice(-3);
    const roster = (spots ?? [])
      .filter((s) => s.team_id === t.id)
      .map((s) => {
        const p = pById.get(s.player_id);
        const ros = values?.ros.get(s.player_id) ?? 0;
        return { name: p?.full_name ?? "?", pos: p?.position ?? "", injury: p?.injury_status ?? null, perWeek: Math.round((ros / weeksLeft) * 10) / 10 };
      })
      .sort((a, b) => b.perWeek - a.perWeek);
    const healthy = roster.filter((r) => !/^(out|ir|pup|doubtful|sus)/i.test(r.injury ?? ""));
    const strength = healthy.slice(0, starters).reduce((n, r) => n + r.perWeek, 0);
    const g = (games ?? []).find((m) => m.week === last && (m.home_team_id === t.id || m.away_team_id === t.id));
    const opp = g ? (g.home_team_id === t.id ? g.away_team_id : g.home_team_id) : null;
    const nx = (games ?? []).find((m) => m.week === week && (m.home_team_id === t.id || m.away_team_id === t.id));
    const nextOpp = nx ? (nx.home_team_id === t.id ? nx.away_team_id : nx.home_team_id) : null;
    return {
      id: t.id,
      winPct: played ? (t.wins + t.ties * 0.5) / played : 0.5,
      ppg: weekly.length ? weekly.reduce((a, b) => a + b, 0) / weekly.length : 0,
      recent: recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : 0,
      strength,
      facts: {
        team: t.name,
        record: `${t.wins}-${t.losses}${t.ties ? `-${t.ties}` : ""}`,
        standing: t.seed,
        pointsFor: t.pointsFor,
        pointsAgainst: t.pointsAgainst,
        weeklyScores: weekly.map((x) => Math.round(x * 10) / 10),
        lastWeek: g && opp ? { scored: scoreOf(t.id, last), allowed: scoreOf(opp, last), opponent: name.get(opp) } : null,
        nextOpponent: nextOpp ? name.get(nextOpp) : null,
        projectedStarterPointsPerWeek: Math.round(strength * 10) / 10,
        topPlayers: roster.slice(0, 6).map((r) => `${r.name} (${r.pos}, ${r.perWeek}/wk)`),
        injured: roster.filter((r) => r.injury && r.perWeek >= 6).slice(0, 4).map((r) => `${r.name} (${r.pos}) — ${r.injury}`),
      },
    };
  });
  return { season, week, last, inputs };
}

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["intro", "teams"],
  properties: {
    intro: { type: "string" },
    teams: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["team", "note"],
        properties: { team: { type: "string" }, note: { type: "string" } },
      },
    },
  },
} as const;

async function write(week: number, last: number, ordered: { facts: Record<string, unknown> }[]) {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) throw new Error("AI key missing");
  const prompt = [
    `Write fantasy football power rankings for a friends' league, published before Week ${week} (after Week ${last}).`,
    "Teams are listed in the order computed from record, points, recent form and roster strength. Keep that order, but you may move a team up or down at most 2 spots when the facts clearly justify it (e.g. a stacked roster with a bad-luck record, or a hot record propped up by an easy schedule). Return every team exactly once, in your final order, using the exact team names given.",
    "For each team write 1-2 short sentences (max ~35 words): a quick recap of last week and an outlook, naming real players, the score, injuries or the next opponent where it matters. Casual, a little funny, never mean-spirited, no betting talk, no hashtags or emojis. Use only the facts given — never invent stats, trades or news.",
    "Intro: one or two sentences summing up the week in the league.",
    "",
    JSON.stringify(ordered.map((o) => o.facts)),
  ].join("\n");
  const res = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: MODEL,
      reasoning: { effort: "low" },
      input: prompt,
      text: { format: { type: "json_schema", name: "power_rankings", strict: true, schema: SCHEMA } },
    }),
  });
  if (!res.ok) throw new Error(`AI request failed [${res.status}]: ${(await res.text()).slice(0, 300)}`);
  const json = (await res.json()) as { output_text?: string; output?: { content?: { type: string; text?: string }[] }[] };
  const text = json.output_text ?? json.output?.flatMap((o) => o.content ?? []).find((c) => c.type === "output_text")?.text;
  if (!text) throw new Error("The writer returned nothing.");
  return JSON.parse(text) as { intro: string; teams: { team: string; note: string }[] };
}

/** Build, write and publish this week's rankings. `force` replaces an existing week. */
export async function generatePowerRankings(leagueId: string, opts: { force?: boolean } = {}) {
  const db = await admin();
  const { season, week, last, inputs } = await gather(leagueId);
  if (last < 1) return { skipped: "no games played yet" };
  const { data: existing } = await db
    .from("power_ranking_weeks")
    .select("id, auto_generated")
    .eq("league_id", leagueId)
    .eq("season", season)
    .eq("week", week)
    .maybeSingle();
  if (existing && !opts.force) return { skipped: "already posted", id: existing.id };

  const scored = powerScores(inputs);
  const ordered = scored.map((s) => inputs.find((i) => i.id === s.id)!);
  const out = await write(week, last, ordered);

  // Trust the writer's order only if every team appears once and nobody moved more than 2 spots.
  const nameToId = new Map(ordered.map((o) => [String(o.facts["team"]).trim().toLowerCase(), o.id]));
  const picked = out.teams.map((t) => ({ id: nameToId.get(t.team.trim().toLowerCase()), note: t.note.trim() }));
  const valid =
    picked.length === ordered.length &&
    new Set(picked.map((p) => p.id)).size === ordered.length &&
    picked.every((p, i) => p.id && Math.abs(ordered.findIndex((o) => o.id === p.id) - i) <= 2);
  const notes = new Map(picked.filter((p) => p.id).map((p) => [p.id!, p.note]));
  const final = valid ? picked.map((p) => p.id!) : ordered.map((o) => o.id);

  const teamMap = await ensureRankingTeams(leagueId);
  let weekId = existing?.id;
  if (weekId) {
    await db.from("power_ranking_weeks").update({ intro: out.intro, auto_generated: true } as never).eq("id", weekId);
    await db.from("power_ranking_entries").delete().eq("week_id", weekId);
  } else {
    const { data, error } = await db
      .from("power_ranking_weeks")
      .insert({ league_id: leagueId, season, week, intro: out.intro, auto_generated: true } as never)
      .select("id")
      .single();
    if (error || !data) throw new Error(error?.message ?? "Could not save rankings.");
    weekId = data.id;
  }
  const rows = final
    .map((id, i) => ({ week_id: weekId!, team_id: teamMap.get(id)!, rank: i + 1, note: notes.get(id) ?? "" }))
    .filter((r) => r.team_id);
  const { error } = await db.from("power_ranking_entries").insert(rows);
  if (error) throw new Error(error.message);
  return { id: weekId, week, count: rows.length };
}

/** Rollover step: every live football league that hasn't posted this week yet. */
export async function generateAllFootballRankings() {
  const db = await admin();
  const { data } = await db
    .from("leagues")
    .select("id")
    .eq("sport", "nfl")
    .eq("is_test_league", false)
    .eq("status", "in_season")
    .limit(25);
  const errors: string[] = [];
  for (const l of data ?? []) {
    try { await generatePowerRankings(l.id); } catch (e) { errors.push(e instanceof Error ? e.message : "failed"); }
  }
  if (errors.length) throw new Error(errors.slice(0, 3).join(" · "));
}
