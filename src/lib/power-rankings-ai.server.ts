/**
 * Weekly written power rankings for football leagues. Each team gets a score
 * built from record, scoring, recent form and roster strength (rest-of-season
 * value of its best starters, minus injured players). The AI writer gets those
 * facts and may only move a team a couple of spots from the computed order;
 * it writes a short recap/outlook per team plus a league intro.
 * Saved into the same power-ranking tables the commissioner edits.
 */
import { scheduleMetrics, powerScores, type PowerInput } from "./power-score";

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

/** Attach schedule metrics to the score inputs and to the facts the writer sees. */
function applySchedule(
  inputs: (PowerInput & { facts: Record<string, unknown> })[],
  sched: ReturnType<typeof scheduleMetrics>,
  name: Map<string, string>,
) {
  const rank = (key: "sosPast" | "sosFuture") => {
    const order = [...sched.entries()].sort((a, b) => b[1][key] - a[1][key]).map(([id]) => id);
    return (id: string) => order.indexOf(id) + 1;
  };
  const pastRank = rank("sosPast"), futureRank = rank("sosFuture");
  for (const i of inputs) {
    const m = sched.get(i.id);
    if (!m) continue;
    i.allPlay = m.allPlay;
    i.sosPast = m.sosPast;
    i.sosFuture = m.sosFuture;
    i.facts["allPlayWinPct"] = Math.round(m.allPlay * 1000) / 10;
    i.facts["scheduleSoFar"] = `${pastRank(i.id)} of ${inputs.length} toughest (opponents avg ${m.sosPast.toFixed(1)} pts)`;
    i.facts["upcomingSchedule"] = `${futureRank(i.id)} of ${inputs.length} toughest over the next 3 weeks`;
  }
  void name;
}

/** Current win/loss streak per team from finished weeks, e.g. "W5". */
function addStreaks(
  inputs: { id: string; facts: Record<string, unknown> }[],
  games: { week: number; a: string; b: string }[],
  scoreOf: (team: string, week: number) => number,
  last: number,
) {
  for (const i of inputs) {
    const res: string[] = [];
    for (let w = 1; w <= last; w++) {
      const g = games.find((x) => x.week === w && (x.a === i.id || x.b === i.id));
      if (!g) continue;
      const me = scoreOf(i.id, w), op = scoreOf(g.a === i.id ? g.b : g.a, w);
      if (!(me > 0) && !(op > 0)) continue;
      res.push(me > op ? "W" : me < op ? "L" : "T");
    }
    if (!res.length) continue;
    const kind = res[res.length - 1]!;
    let n = 0;
    for (let k = res.length - 1; k >= 0 && res[k] === kind; k--) n++;
    i.facts["streak"] = `${kind}${n}`;
  }
}

export async function gather(leagueId: string) {
  const db = await admin();
  const { data: lg } = await db.from("leagues").select("sport").eq("id", leagueId).maybeSingle();
  const sport = String(lg?.sport ?? "nfl");
  const { isDailySport } = await import("./fantasy-sports");
  if (isDailySport(sport)) return gatherDaily(leagueId, sport);
  const { getStandings, currentWeek } = await import("./lineup.server");
  const { season, week } = await currentWeek();
  const last = week - 1;
  const { standings } = await getStandings(leagueId);
  const [{ data: scores }, { data: games }, { data: spots }] = await Promise.all([
    db.from("team_week_scores").select("team_id, week, actual").eq("league_id", leagueId).lte("week", last),
    db.from("schedule_matchups").select("week, home_team_id, away_team_id").eq("league_id", leagueId),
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

  const lineupStrength = await (await import("./team-strength.server")).computeLeagueStrength(leagueId).then((r) => new Map(r.teams.map((t) => [t.team_id, t.starters]))).catch(() => null);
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
    // Best legal lineup per week (1-QB leagues don't credit a second QB); old top-N fallback.
    const strength = lineupStrength?.get(t.id) ?? healthy.slice(0, starters).reduce((n, r) => n + r.perWeek, 0);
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
  const sched = scheduleMetrics(
    inputs.map((i) => i.id),
    (games ?? []).map((g) => ({ week: g.week, a: g.home_team_id, b: g.away_team_id })),
    scoreOf,
    (id) => inputs.find((i) => i.id === id)?.strength ?? 0,
    last,
    week,
  );
  applySchedule(inputs, sched, name);
  addStreaks(inputs, (games ?? []).map((g) => ({ week: g.week, a: g.home_team_id, b: g.away_team_id })), scoreOf, last);
  const allGames = (games ?? []).map((g) => ({ week: g.week, a: g.home_team_id, b: g.away_team_id }));
  return { season, week, last, inputs, sportWord: "football", unit: "week", games: allGames, scoreOf, regularWeeks: settings.schedule.regular_season_weeks, fieldSize: settings.schedule.playoff_teams };
}

/** Daily sports (basketball, hockey, baseball…): same inputs from the daily engine. */
async function gatherDaily(leagueId: string, sport: string) {
  const h = await import("./hoops.server");
  const { season, week } = await h.getHoopsWeekInfo(leagueId);
  // Early in week 1 there is no finished week yet: rank off the week in progress.
  const last = week > 1 ? week - 1 : 1;
  const table = await h.getHoopsStandings(leagueId);
  const { standings } = table;
  // Roto leagues: no won-lost record; standing comes from roto points (share of the most possible).
  const rotoMax = Math.max(1, standings.length * (table.categories?.length ?? 0));
  const boards = await Promise.all(Array.from({ length: last }, (_, i) => h.getHoopsScoreboard(leagueId, i + 1)));
  const next = week > last ? await h.getHoopsScoreboard(leagueId, week) : null;
  const scoreOf = (team: string, w: number) => {
    const g = boards[w - 1]?.games.find((x) => x.home.id === team || x.away.id === team);
    return g ? Number((g.home.id === team ? g.home : g.away).actual ?? 0) : 0;
  };
  const oppOf = (games: { home: { id: string }; away: { id: string } }[] | undefined, team: string) => {
    const g = games?.find((x) => x.home.id === team || x.away.id === team);
    return g ? (g.home.id === team ? g.away.id : g.home.id) : null;
  };
  const name = new Map(standings.map((s) => [s.id, s.name]));
  const teamWeeks = await Promise.all(standings.map((t) => h.getHoopsTeamWeek(leagueId, t.id, week)));
  const word: Record<string, string> = { nba: "basketball", wnba: "basketball", ncaam: "basketball", ncaaw: "basketball", nhl: "hockey", mlb: "baseball" };
  const inputs = standings.map((t, idx) => {
    const played = t.wins + t.losses + t.ties;
    const roto = "roto" in t ? t.roto : undefined;
    const weekly = Array.from({ length: last }, (_, i) => scoreOf(t.id, i + 1)).filter((x) => x > 0);
    const recent = weekly.slice(-3);
    const slots = teamWeeks[idx]?.slots ?? [];
    const starters = slots.filter((x) => x.slot !== "BN" && x.slot !== "IR").length || 10;
    const roster = slots.flatMap((x) => (x.player ? [x.player] : [])).map((p) => ({ name: p.name, pos: p.position, injury: p.injury || null, perGame: Math.round(Number(p.projected ?? 0) * 10) / 10 })).sort((a, b) => b.perGame - a.perGame);
    const healthy = roster.filter((r) => !/^(out|ir|o$|inj|sus)/i.test(r.injury ?? ""));
    const strength = healthy.slice(0, starters).reduce((n, r) => n + r.perGame, 0);
    const opp = oppOf(boards[last - 1]?.games, t.id);
    const nextOpp = oppOf(next?.games, t.id);
    return {
      id: t.id,
      winPct: roto ? roto.points / rotoMax : played ? (t.wins + t.ties * 0.5) / played : 0.5,
      ppg: weekly.length ? weekly.reduce((a, b) => a + b, 0) / weekly.length : 0,
      recent: recent.length ? recent.reduce((a, b) => a + b, 0) / recent.length : 0,
      strength,
      facts: {
        team: t.name,
        record: roto ? `${roto.points} roto points (${idx + 1} of ${standings.length})` : `${t.wins}-${t.losses}${t.ties ? `-${t.ties}` : ""}`,
        pointsFor: t.pointsFor,
        weeklyScores: weekly.map((x) => Math.round(x * 10) / 10),
        lastWeek: opp ? { week: last, scored: scoreOf(t.id, last), allowed: scoreOf(opp, last), opponent: name.get(opp), inProgress: last === week } : null,
        nextOpponent: nextOpp ? name.get(nextOpp) : null,
        projectedStarterPointsPerGame: Math.round(strength * 10) / 10,
        topPlayers: roster.slice(0, 6).map((r) => `${r.name} (${r.pos}, ${r.perGame}/game)`),
        injured: roster.filter((r) => r.injury && r.perGame >= 15).slice(0, 4).map((r) => `${r.name} (${r.pos}) — ${r.injury}`),
      },
    };
  });
  const { data: hm } = await (await admin()).from("hoops_matchups").select("week,team_a,team_b").eq("league_id", leagueId);
  const sched = scheduleMetrics(
    inputs.map((i) => i.id),
    (hm ?? []).filter((g) => g.team_b).map((g) => ({ week: g.week, a: g.team_a, b: g.team_b! })),
    scoreOf,
    (id) => inputs.find((i) => i.id === id)?.strength ?? 0,
    last,
    week,
  );
  applySchedule(inputs, sched, name);
  addStreaks(inputs, (hm ?? []).filter((g) => g.team_b).map((g) => ({ week: g.week, a: g.team_a, b: g.team_b! })), scoreOf, last);
  const { getLeagueSettings: dailySettings } = await import("./engine.server");
  const ds = await dailySettings(leagueId).catch(() => null);
  const { weeks: regularWeeks } = await h.getHoopsWeekInfo(leagueId);
  return { season, week, last, inputs, sportWord: word[sport] ?? sport, unit: "week", games: (hm ?? []).filter((g) => g.team_b).map((g) => ({ week: g.week, a: g.team_a, b: g.team_b! })), scoreOf, regularWeeks, fieldSize: ds?.schedule.playoff_teams ?? 6 };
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

async function write(week: number, last: number, ordered: { facts: Record<string, unknown> }[], sportWord = "football", prevNotes: string[] = []) {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) throw new Error("AI key missing");
  const prompt = [
    last === week ? `Write fantasy ${sportWord} power rankings for a friends' league during Week ${week}, which is still in progress (scores so far).` : `Write fantasy ${sportWord} power rankings for a friends' league, published before Week ${week} (after Week ${last}).`,
    "Teams are listed in the order computed from record, points, all-play record, strength of schedule, recent form and roster strength. Keep that order, but you may move a team up or down at most 2 spots when the facts clearly justify it. Return every team exactly once, in your final order, using the exact team names given.",
    "VOICE: a sharp manager in the league talking to the group chat — casual, specific, a little edge when the ranking earns it (never forced, never mean about real people). Not a press release, not an AI. Vary sentence length: some short and punchy, some longer.",
    "Each note: 1–3 sentences, under ~40 words, about WHY the team sits here right now — not a season recap. Anchor it on concrete facts (record, last result with score, streak, points for vs against, a top player, an injury, the schedule behind or ahead). If a team's facts are thin, keep it short and honest. Never invent stats, trades, news or playoff odds.",
    "Good: \"Still the most consistent team in the league. Even the losses have been close, and the schedule doesn't get much harder.\" / \"Rode a hot stretch to climb, but three of the next four are against top-half teams. This ranking might not stick.\" / \"The record looks fine until you notice the points against. They've been lucky more than dominant.\" / \"Lost their top receiver two weeks ago and the offense hasn't looked the same since. Drop feels earned.\"",
    "Banned: \"In conclusion\", \"Overall\", \"It is important to note\", \"This team has shown\", \"continues to\", \"moving forward\", \"solid squad\", \"bounce back\", \"step up\", \"one to watch\", \"poised\", \"dangerous\", \"potential\". Don't open with the team name or 'They'. No betting talk, hashtags or emojis. Forward-looking lines are fine only when tied to the given schedule facts.",
    "Facts: streak (e.g. W5), allPlayWinPct (luck-free record), scheduleSoFar and upcomingSchedule, weeklyScores, topPlayers, injured, nextOpponent.",
    "VARIETY IS REQUIRED. Each team has an assigned `angle` — build its note around THAT angle (one supporting fact allowed). Angles: recent form/streak, last week's game (blowout/nail-biter), points for vs against (luck), schedule behind or ahead, scoring trend, key player or injury, next opponent. Never mention all-play % more than twice total. No two notes may share an opening word or the same sentence shape; mix statements, fragments and contrasts.",
    prevNotes.length ? `Last week's notes — do NOT reuse their phrasing, openings or angles for the same team:\n${prevNotes.join("\n")}` : "",
    "Intro: one plain sentence with the week's most interesting fact. No throat-clearing like \"Week X is here\".",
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

/** Build and write this week's rankings as a draft. Nothing is posted — the commissioner reviews and posts it. */
export async function draftPowerRankings(leagueId: string) {
  const db = await admin();
  const { season, week, last, inputs, sportWord } = await gather(leagueId);
  if (last < 1 || !inputs.length) throw new Error("No games played yet.");
  const scored = powerScores(inputs);
  const ordered = scored.map((s) => inputs.find((i) => i.id === s.id)!);
  assignAngles(ordered);
  const { data: prevWeek } = await db.from("power_ranking_weeks").select("id").eq("league_id", leagueId).eq("season", season).lt("week", week).order("week", { ascending: false }).limit(1).maybeSingle();
  const { data: prevRows } = prevWeek ? await db.from("power_ranking_entries").select("note").eq("week_id", prevWeek.id) : { data: [] };
  const prevNotes = (prevRows ?? []).map((r: { note: string | null }) => r.note ?? "").filter(Boolean);
  const out = await write(week, last, ordered, sportWord, prevNotes);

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
  const { data: existing } = await db.from("power_ranking_weeks").select("id").eq("league_id", leagueId).eq("season", season).eq("week", week).maybeSingle();
  return {
    season,
    week,
    intro: out.intro,
    existingId: existing?.id ?? null,
    entries: final.map((id) => ({ team_id: teamMap.get(id) ?? "", note: notes.get(id) ?? "" })).filter((e) => e.team_id),
  };
}


/**
 * Auto-publish this week's rankings. Skips a week the commissioner already
 * posted by hand; replaces an earlier auto-written version.
 */
export async function publishPowerRankings(leagueId: string) {
  const db = await admin();
  const d = await draftPowerRankings(leagueId);
  let weekId = d.existingId;
  if (weekId) {
    const { data: w } = await db.from("power_ranking_weeks").select("auto_generated").eq("id", weekId).maybeSingle();
    if (w && !w.auto_generated) return { skipped: "commissioner posted", week: d.week };
    await db.from("power_ranking_weeks").update({ intro: d.intro, auto_generated: true }).eq("id", weekId);
    await db.from("power_ranking_entries").delete().eq("week_id", weekId);
  } else {
    const { data, error } = await db
      .from("power_ranking_weeks")
      .insert({ league_id: leagueId, season: d.season, week: d.week, intro: d.intro, auto_generated: true })
      .select("id")
      .single();
    if (error || !data) throw new Error(error?.message ?? "Could not save rankings.");
    weekId = data.id;
  }
  const rows = d.entries.map((e, i) => ({ week_id: weekId!, team_id: e.team_id, rank: i + 1, note: e.note }));
  const { error } = await db.from("power_ranking_entries").insert(rows);
  if (error) throw new Error(error.message);
  return { id: weekId, week: d.week, count: rows.length };
}

/** Tuesday rollover step: every live league, every sport (knockout leagues have no matchups to rank). */
export async function publishAllFootballRankings() {
  const db = await admin();
  const { data } = await db.from("leagues").select("id, league_format").eq("is_test_league", false);
  const errors: string[] = [];
  for (const l of (data ?? []).filter((x) => x.league_format !== "knockout")) {
    try {
      await publishPowerRankings(l.id);
    } catch (e) {
      const m = e instanceof Error ? e.message : "failed";
      if (!/No games played|no teams|not started/i.test(m)) errors.push(m);
    }
  }
  if (errors.length) throw new Error(errors.slice(0, 3).join(" · "));
}

/**
 * Give each team its own story angle (streak, close game, luck, schedule,
 * trend, injury…) so the notes don't all say the same thing. Greedy by how
 * notable each angle is; an angle is used for at most 2 teams.
 */
export function assignAngles(teams: { winPct: number; facts: Record<string, unknown> }[]) {
  const n = teams.length;
  const cands: { t: number; angle: string; why: string; score: number }[] = [];
  teams.forEach((tm, t) => {
    const f = tm.facts;
    const streak = String(f["streak"] ?? "");
    const sn = Number(streak.slice(1)) || 0;
    if (sn >= 2) cands.push({ t, angle: "streak", why: `${streak[0] === "W" ? "winning" : "losing"} streak of ${sn}`, score: sn });
    const lw = f["lastWeek"] as { scored: number; allowed: number } | null;
    if (lw) {
      const m = Math.abs(lw.scored - lw.allowed);
      if (m < 6) cands.push({ t, angle: "close game", why: `last week decided by ${m.toFixed(2)}`, score: 4.5 - m / 2 });
      if (m > 35) cands.push({ t, angle: "blowout", why: `last week's margin was ${m.toFixed(1)}`, score: 2 + m / 25 });
    }
    const ap = Number(f["allPlayWinPct"] ?? NaN) / 100;
    if (Number.isFinite(ap)) {
      const gap = ap - tm.winPct;
      if (Math.abs(gap) > 0.15) cands.push({ t, angle: "luck", why: gap > 0 ? "record worse than its scoring deserves" : "record better than its scoring deserves", score: Math.abs(gap) * 12 });
    }
    const past = parseInt(String(f["scheduleSoFar"] ?? ""), 10);
    if (past && (past <= 2 || past >= n - 1)) cands.push({ t, angle: "schedule so far", why: past <= 2 ? "one of the toughest schedules so far" : "one of the softest schedules so far", score: 2.6 });
    const next = parseInt(String(f["upcomingSchedule"] ?? ""), 10);
    if (next && (next <= 2 || next >= n - 1)) cands.push({ t, angle: "schedule ahead", why: next <= 2 ? "brutal next 3 weeks" : "soft next 3 weeks", score: 2.3 });
    const ws = (f["weeklyScores"] as number[] | undefined) ?? [];
    if (ws.length >= 3) {
      const lastS = ws[ws.length - 1]!, prev = ws.slice(0, -1);
      if (lastS >= Math.max(...prev)) cands.push({ t, angle: "season high", why: `season-high ${lastS} last week`, score: 3.2 });
      else if (lastS <= Math.min(...prev)) cands.push({ t, angle: "season low", why: `season-low ${lastS} last week`, score: 3.2 });
      const r3 = ws.slice(-3).reduce((a, b) => a + b, 0) / 3, all = ws.reduce((a, b) => a + b, 0) / ws.length;
      if (Math.abs(r3 - all) / (all || 1) > 0.1) cands.push({ t, angle: "trend", why: r3 > all ? "scoring trending up over 3 weeks" : "scoring trending down over 3 weeks", score: 2.4 });
    }
    const inj = (f["injured"] as string[] | undefined) ?? [];
    if (inj.length) cands.push({ t, angle: "injury", why: `injury: ${inj[0]}`, score: 2.8 });
    if (f["nextOpponent"]) cands.push({ t, angle: "next matchup", why: `faces ${f["nextOpponent"]} next`, score: 1.2 });
  });
  cands.sort((a, b) => b.score - a.score);
  const used = new Map<string, number>();
  const got = new Set<number>();
  for (const c of cands) {
    if (got.has(c.t) || (used.get(c.angle) ?? 0) >= 2) continue;
    got.add(c.t);
    used.set(c.angle, (used.get(c.angle) ?? 0) + 1);
    teams[c.t]!.facts["angle"] = `${c.angle}: ${c.why}`;
  }
  // Thin facts: fall back to the team's best player rather than repeat an angle.
  teams.forEach((tm, t) => { if (!got.has(t)) tm.facts["angle"] = "star player: lean on its best player from topPlayers"; });
}
