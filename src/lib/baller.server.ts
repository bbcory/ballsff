/**
 * Ask the Big Baller (I/O): builds the league context from the same numbers
 * the rest of the app shows, calls Claude (Haiku for quick, Sonnet for deep),
 * enforces the daily limits and the hard monthly stop, and records costs.
 * The API key lives only in the ANTHROPIC_API_KEY secret.
 */
import {
  ANSWER_TOOL, DATA_TOOLS, MAX_OUTPUT, MAX_STEPS, MODELS, SYSTEM_PROMPT, checkAnswer, contextText, costMicros, crossedAlerts, monthKey, underCap,
  type BallerAnswer, type BallerContext, type BallerMode, type CtxPlayer,
} from "./baller";

type Db = any;
type J = any;

export async function admin(): Promise<Db> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Db;
}

export interface BallerSettings { enabled: boolean; quick: number; deep: number }

export async function ballerSettings(db: Db): Promise<BallerSettings> {
  const { QUICK_LIMIT, DEEP_LIMIT } = await import("./baller");
  const { data } = await db.from("site_settings").select("value").eq("key", "baller").maybeSingle();
  const v = (data?.value ?? {}) as Partial<BallerSettings>;
  return {
    enabled: v.enabled !== false,
    quick: Number.isFinite(v.quick) ? Math.max(0, Math.min(50, Number(v.quick))) : QUICK_LIMIT,
    deep: Number.isFinite(v.deep) ? Math.max(0, Math.min(20, Number(v.deep))) : DEEP_LIMIT,
  };
}

/** Shown in the app: switched on in /admin/baller and the API key is set (same rule as getBallerStatus). */
export async function ballerShown(db: Db): Promise<boolean> {
  if (!process.env["ANTHROPIC_API_KEY"]) return false;
  return (await ballerSettings(db)).enabled;
}

export async function isSiteAdmin(db: Db, userId: string): Promise<boolean> {
  const { data } = await db.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle();
  return Boolean(data);
}

export async function monthSpend(db: Db, month = monthKey()) {
  const { data } = await db.from("baller_spend").select("cost_micros, quick, deep, alerted_at").eq("month", month).maybeSingle();
  return { costMicros: Number(data?.cost_micros ?? 0), quick: Number(data?.quick ?? 0), deep: Number(data?.deep ?? 0), alertedAt: Number(data?.alerted_at ?? 0) };
}

/* ----------------------------------------------------------- context */

const CTX_MEMO = new Map<string, { at: number; value: BallerContext }>();
const CTX_MS = 3 * 60_000;

function toCtx(slot: string, slotId: string | undefined, p: J): CtxPlayer {
  return {
    id: String(p.id),
    name: String(p.name ?? ""),
    pos: String(p.position ?? ""),
    team: String(p.nflTeam ?? ""),
    slot,
    ...(slotId ? { slotId } : {}),
    proj: Number(p.projected ?? 0) || 0,
    injury: String(p.injury ?? ""),
    opp: String(p.opponent ?? ""),
    game: String(p.gameStatus ?? "pre"),
    points: Number(p.points ?? 0) || 0,
  };
}

function scoringLabel(s: J): string {
  const rec = Number(s?.rec ?? 1);
  const base = rec >= 1 ? "PPR" : rec >= 0.5 ? "Half PPR" : rec > 0 ? `${rec} per catch` : "Standard (no PPR)";
  const extra: string[] = [];
  if (Number(s?.rec_te_bonus ?? 0) > 0) extra.push(`TE premium +${s.rec_te_bonus} per catch`);
  if (Number(s?.pass_td ?? 4) !== 4) extra.push(`${s.pass_td}-pt passing TDs`);
  return [base, ...extra].join(", ");
}

/** Everything the model may use about this person's team this week. Throws when they aren't in the league. */
export async function buildContext(userId: string, leagueId: string): Promise<BallerContext> {
  const memoKey = `${userId}:${leagueId}`;
  const hit = CTX_MEMO.get(memoKey);
  if (hit && Date.now() - hit.at < CTX_MS) return hit.value;
  const db = await admin();
  const [{ data: member }, { data: league }] = await Promise.all([
    db.from("league_members").select("role").eq("league_id", leagueId).eq("user_id", userId).eq("status", "active").maybeSingle(),
    db.from("leagues").select("id, name, sport, league_format").eq("id", leagueId).maybeSingle(),
  ]);
  if (!member || !league) throw new Error("You're not in this league.");
  const sport = String(league.sport ?? "nfl");
  const { isDailySport } = await import("./fantasy-sports");
  const daily = isDailySport(sport);

  let m: J;
  let teamWeek: (teamId: string, week: number) => Promise<J>;
  if (daily) {
    const h = await import("./hoops.server");
    m = await h.getHoopsMyMatchup(leagueId, userId);
    teamWeek = (t, w) => h.getHoopsTeamWeek(leagueId, t, w);
  } else {
    const l = await import("./lineup.server");
    m = await l.getMyMatchup(leagueId, userId);
    teamWeek = (t, w) => l.getTeamWeek(leagueId, t, w);
  }
  const teamId: string | null = m?.myTeamId ?? null;
  if (!teamId) throw new Error("You don't have a team in this league yet.");
  const week = Number(m.week ?? 1);
  const game = m.game ?? null;
  const mineSide = game ? (game.home.id === teamId ? game.home : game.away) : null;
  const theirSide = game ? (game.home.id === teamId ? game.away : game.home) : null;

  const [mine, theirs, settingsRow, standings] = await Promise.all([
    teamWeek(teamId, week),
    theirSide ? teamWeek(theirSide.id, week).catch(() => null) : Promise.resolve(null),
    db.from("league_settings").select("scoring_json, roster_slots_json").eq("league_id", leagueId).maybeSingle(),
    daily
      ? import("./hoops.server").then((h) => h.getHoopsStandings(leagueId)).catch(() => null)
      : import("./lineup.server").then((l) => l.getStandings(leagueId)).catch(() => null),
  ]);

  const roster: CtxPlayer[] = ((mine?.slots ?? []) as J[]).filter((s) => s.player).map((s) => toCtx(String(s.slot), String(s.slotId), s.player));
  const oppStarters: CtxPlayer[] = ((theirs?.slots ?? []) as J[])
    .filter((s) => s.player && s.slot !== "BN" && s.slot !== "IR")
    .map((s) => toCtx(String(s.slot), undefined, s.player));

  let winPct: number | null = null;
  if (mineSide && theirSide) {
    try {
      const { winChance } = await import("./win-probability");
      winPct = winChance(mineSide, theirSide).mine;
    } catch { winPct = null; }
  }

  // This season's head-to-head with this week's opponent, by team id.
  let rival: BallerContext["rival"] = null;
  if (theirSide && !daily) {
    const [{ data: sched }, { data: scores }] = await Promise.all([
      db.from("schedule_matchups").select("week, home_team_id, away_team_id").eq("league_id", leagueId).lt("week", week)
        .or(`and(home_team_id.eq.${teamId},away_team_id.eq.${theirSide.id}),and(home_team_id.eq.${theirSide.id},away_team_id.eq.${teamId})`),
      db.from("team_week_scores").select("team_id, week, actual").eq("league_id", leagueId).in("team_id", [teamId, theirSide.id]),
    ]);
    const pts = new Map(((scores ?? []) as J[]).map((s) => [`${s.team_id}:${s.week}`, Number(s.actual)]));
    let w = 0, l = 0, t = 0;
    for (const g of (sched ?? []) as J[]) {
      const a = pts.get(`${teamId}:${g.week}`), b = pts.get(`${theirSide.id}:${g.week}`);
      if (a == null || b == null) continue;
      if (a > b) w++; else if (a < b) l++; else t++;
    }
    if (w + l + t > 0) rival = { wins: w, losses: l, ties: t, streak: "this season" };
  }

  // Daily-lineup sports: games left this week, best streams, category matchup, season series.
  let dailyExtras: BallerContext["daily"];
  if (daily) {
    const h = await import("./hoops.server");
    const { easternDayKey } = await import("./sports-config");
    const today = easternDayKey();
    const [grid, streams, lore] = await Promise.all([
      h.getHoopsWeekGrid(leagueId, userId, teamId, week).catch(() => null),
      h.getHoopsStreams(leagueId, userId, teamId).catch(() => null),
      theirSide ? h.hoopsLoreGames(leagueId).catch(() => null) : Promise.resolve(null),
    ]);
    const gamesLeft: Record<string, number> = {};
    for (const pl of (grid?.players ?? []) as J[]) {
      gamesLeft[pl.id] = Object.entries(pl.cells as Record<string, J>).filter(([d, c]) => c && d >= today && !c.locked).length;
    }
    const cats = mineSide?.categories ?? null;
    dailyExtras = {
      gamesLeft,
      days: ((grid?.days ?? []) as string[]).filter((d) => d >= today),
      streams: ((streams?.streams ?? []) as J[]).slice(0, 8).map((x) => ({ id: String(x.id), name: String(x.name), pos: ((x.positions ?? []) as string[]).join("/"), team: String(x.team ?? ""), games: Number(x.games ?? 0), gain: Number(x.gain ?? 0), proj: Number(x.proj ?? 0) })),
      categories: cats ? { wins: cats.wins, losses: cats.losses, ties: cats.ties, results: (cats.results as J[]).map((r) => ({ label: String(r.label), mine: String(r.mine), theirs: String(r.theirs), winner: String(r.winner) })) } : null,
      format: String((await db.from("leagues").select("scoring_format").eq("id", leagueId).maybeSingle()).data?.scoring_format ?? "points"),
    };
    if (theirSide && lore) {
      let w = 0, l = 0, t = 0;
      for (const g of lore.games) {
        const mineHome = g.home === teamId && g.away === theirSide.id;
        const mineAway = g.away === teamId && g.home === theirSide.id;
        if (!mineHome && !mineAway) continue;
        const a = mineHome ? g.homePts : g.awayPts, b = mineHome ? g.awayPts : g.homePts;
        if (a > b) w++; else if (a < b) l++; else t++;
      }
      if (w + l + t > 0) rival = { wins: w, losses: l, ties: t, streak: "this season" };
    }
  }

  // Best free agents this week (season-long football leagues), by this league's scoring.
  let freeAgents: CtxPlayer[] = [];
  if (!daily) {
    try {
      const { getPlayerPool } = await import("./engine.server");
      const pool = await getPlayerPool(leagueId, { limit: 250 });
      freeAgents = (pool.players as J[])
        .filter((p) => !p.ownedByTeamId && !p.played && Number(p.projected) > 0 && p.position !== "DEF" && p.position !== "K")
        .sort((a, b) => Number(b.projected) - Number(a.projected))
        .slice(0, 12)
        .map((p) => ({ id: String(p.id), name: String(p.name), pos: String(p.position), team: String(p.nflTeam ?? ""), slot: "", proj: Number(p.projected), injury: String(p.injury ?? ""), opp: "", game: "pre" }));
    } catch { freeAgents = []; }
  }

  const st = (standings?.standings ?? []) as J[];
  const row = st.find((s) => s.id === teamId);
  const seedOf = (id: string) => { const i = st.findIndex((s) => s.id === id); return i >= 0 ? (st[i].seed ?? i + 1) : null; };
  const { DEFAULT_SCORING } = await import("./league-settings");
  const scoring = { ...DEFAULT_SCORING, ...((settingsRow?.data?.scoring_json ?? {}) as object) };
  const { FLEX_POSITIONS } = await import("./lineup.server");
  const { FANTASY_SPORTS } = await import("./fantasy-sports");
  const dailyRules = daily ? { ...(FANTASY_SPORTS[sport as "nba"]?.slotEligibility ?? {}) } : null;

  const value: BallerContext = {
    format: String(league.league_format ?? "redraft"),
    sport,
    league: String(league.name ?? "League"),
    leagueId,
    teamId,
    team: String(mineSide?.name ?? mine?.team?.name ?? "Your team"),
    week,
    scoring: daily ? "League points settings" : scoringLabel(scoring),
    roster,
    opponent: theirSide ? { team: String(theirSide.name ?? "Opponent"), starters: oppStarters } : null,
    matchup: mineSide && theirSide
      ? { mine: Number(mineSide.actual ?? 0), theirs: Number(theirSide.actual ?? 0), myProj: Number(mineSide.liveProjected ?? mineSide.projected ?? 0), theirProj: Number(theirSide.liveProjected ?? theirSide.projected ?? 0), winPct }
      : null,
    rival,
    standing: row ? { record: `${row.wins}-${row.losses}${row.ties ? `-${row.ties}` : ""}`, seed: seedOf(teamId), teams: st.length } : null,
    freeAgents,
    slotRules: dailyRules ?? { FLEX: [...FLEX_POSITIONS], SUPERFLEX: ["QB", ...FLEX_POSITIONS], OP: ["QB", ...FLEX_POSITIONS] },
    daily: dailyExtras,
  };
  CTX_MEMO.set(memoKey, { at: Date.now(), value });
  if (CTX_MEMO.size > 500) CTX_MEMO.delete(CTX_MEMO.keys().next().value!);
  return value;
}

export function forgetContext(userId: string, leagueId: string) {
  CTX_MEMO.delete(`${userId}:${leagueId}`);
}

/* ------------------------------------------------------------ the model */

export interface ModelResult { answer: BallerAnswer; usage: Record<string, number>; micros: number }

type Msg = { role: "user" | "assistant"; content: J };

const FAILURE_KEY = "baller:lastfailure";

/** Keep the last failed model call (status and the service's own reason, never the key or the question) for the admin page. */
export async function noteFailure(status: number, text: string) {
  let type = "", message = text.slice(0, 240);
  try {
    const j = JSON.parse(text) as { error?: { type?: unknown; message?: unknown } };
    if (typeof j.error?.type === "string") type = j.error.type;
    if (typeof j.error?.message === "string") message = j.error.message.slice(0, 240);
  } catch { /* not JSON: keep the raw start */ }
  try {
    await (await admin()).from("lab_cache").upsert({ key: FAILURE_KEY, payload: { at: new Date().toISOString(), status, type, message }, built_at: new Date().toISOString() }, { onConflict: "key" });
  } catch { /* best effort */ }
}

/** The last failed model call, if it is newer than a day. */
export async function lastFailure(db: Db): Promise<import("./baller").BallerFailure | null> {
  const { data } = await db.from("lab_cache").select("payload").eq("key", FAILURE_KEY).maybeSingle();
  const f = (data?.payload ?? null) as import("./baller").BallerFailure | null;
  return f && typeof f.at === "string" && Date.now() - new Date(f.at).getTime() < 24 * 3600_000 ? f : null;
}

async function postMessages(key: string, body: J, timeoutMs: number): Promise<J> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    const text = (await res.text().catch(() => "")).slice(0, 600);
    console.error("[baller] model call failed", res.status, text.slice(0, 300));
    await noteFailure(res.status, text);
    throw new Error(res.status === 429 || res.status === 529 ? "Big Baller is swamped. Try again in a minute." : "Big Baller couldn't answer that. Try again.");
  }
  return res.json();
}

/**
 * Ask the model. It may look things up (search_players, player_report,
 * league_team, standings, free_agents, trade_values) for up to MAX_STEPS
 * turns, then must call the answer tool. Usage adds up across turns.
 */
/** Prompt-size guard: a huge roster/league context or tagged reports can't blow past the monthly budget in one call. */
const MAX_CONTEXT_CHARS = 28_000;
const MAX_ASK_CHARS = 14_000;
export function capText(text: string, max: number) {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const lastBreak = cut.lastIndexOf("\n");
  return `${cut.slice(0, lastBreak > max * 0.8 ? lastBreak : max)}\n[…trimmed to keep this question within budget]`;
}

export async function callBaller(
  mode: BallerMode,
  ctx: BallerContext,
  question: string,
  history: Array<{ role: string; body: string }>,
  tagged: string[] = [],
): Promise<ModelResult> {
  const key = process.env["ANTHROPIC_API_KEY"];
  if (!key) throw new Error("Big Baller isn't connected yet.");
  const tools = await import("./baller-tools.server");
  const recent = history.slice(-6).map((h) => `${h.role === "user" ? "They asked" : "You answered"}: ${h.body.slice(0, 600)}`).join("\n");
  const taggedText = tagged.length ? await tools.taggedReports(ctx, tagged) : "";
  const ask = [
    recent ? `Earlier in this chat:\n${recent}` : "",
    taggedText ? `Players they tagged (full reports):\n${taggedText}` : "",
    mode === "deep"
      ? "This is a DEEP BREAKDOWN: look up whatever you need, then give up to 4 reasons and a fuller text in short labeled paragraphs (Matchup, Role, Risk, What would change it)."
      : "This is a QUICK answer: look up only what you need, then give the verdict plus 2–3 short reasons. Keep text empty unless the question needs it.",
    `Question: ${question}`,
  ].filter(Boolean).join("\n\n");

  const messages: Msg[] = [
    {
      role: "user",
      content: [
        { type: "text", text: `Context for this person (today's app data):\n${capText(contextText(ctx), MAX_CONTEXT_CHARS)}`, cache_control: { type: "ephemeral" } },
        { type: "text", text: capText(ask, MAX_ASK_CHARS) },
      ],
    },
  ];
  const usage: Record<string, number> = {};
  const add = (u: J) => { for (const [k, v] of Object.entries(u ?? {})) if (typeof v === "number") usage[k] = (usage[k] ?? 0) + v; };
  const steps = MAX_STEPS[mode];
  const deadline = Date.now() + (mode === "deep" ? 75_000 : 35_000);
  let answerInput: J = null;

  try {
  for (let step = 0; step < steps && answerInput == null; step++) {
    const last = step === steps - 1 || Date.now() > deadline - 12_000;
    const j = await postMessages(key, {
      model: MODELS[mode],
      max_tokens: MAX_OUTPUT[mode],
      system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
      tools: [...DATA_TOOLS, { ...ANSWER_TOOL, cache_control: { type: "ephemeral" } }],
      tool_choice: last ? { type: "tool", name: "answer" } : { type: "any" },
      messages,
    }, Math.max(8_000, deadline - Date.now()));
    add(j.usage);
    const blocks = (j.content ?? []) as J[];
    const answer = blocks.find((c) => c.type === "tool_use" && c.name === "answer");
    if (answer) { answerInput = answer.input; break; }
    const calls = blocks.filter((c) => c.type === "tool_use");
    if (!calls.length) break;
    messages.push({ role: "assistant", content: blocks });
    const results = await Promise.all(calls.map(async (c) => ({ type: "tool_result", tool_use_id: c.id, content: (await tools.runTool(ctx, c.name, c.input)).slice(0, 6000) })));
    messages.push({ role: "user", content: results });
  }
  // No answer (the model declined or stopped early): a clear message, and the question is refunded.
  if (answerInput == null) throw new Error("I couldn't answer that one. Try asking it a different way.");
  } catch (e) {
    // Steps that already ran were billed: carry their cost out so it still counts toward the monthly cap.
    // A cut-off call is not always a normal Error on this server, which used to turn it into the
    // vague "couldn't answer" line. Name it, and keep the reason for the admin page.
    const name = String((e as { name?: unknown })?.name ?? "");
    const timedOut = name === "AbortError" || name === "TimeoutError";
    const known = e instanceof Error && /Big Baller|couldn't answer that one/.test(e.message);
    if (timedOut) await noteFailure(0, JSON.stringify({ error: { type: "timeout", message: `No reply within ${mode === "deep" ? 75 : 35} seconds (${mode}).` } }));
    else if (!known) await noteFailure(0, JSON.stringify({ error: { type: "internal", message: String((e as { message?: unknown })?.message ?? e).slice(0, 200) } }));
    const out = timedOut ? new Error("That took too long and got cut off. Ask again, or try Quick.") : e instanceof Error ? e : new Error("Big Baller couldn't answer that. Try again.");
    throw Object.assign(out, { ballerMicros: costMicros(mode, usage) });
  }

  const raw = (answerInput ?? {}) as J;
  const ids = Array.isArray(raw.player_ids) ? (raw.player_ids as unknown[]).filter((x): x is string => typeof x === "string") : [];
  const known = new Set([...ctx.roster, ...ctx.freeAgents, ...(ctx.opponent?.starters ?? [])].map((p) => p.id));
  const looked = await tools.resolvePlayers(ctx, ids.filter((id) => !known.has(id)));
  return { answer: checkAnswer(raw, ctx, looked), usage, micros: costMicros(mode, usage) };
}

/** Record spend; alert admins once at each threshold. */
export async function recordSpend(db: Db, mode: BallerMode, micros: number) {
  const month = monthKey();
  const before = await monthSpend(db, month);
  const { data: total } = await db.rpc("baller_add_spend", { _month: month, _micros: micros, _mode: mode });
  const after = Number(total ?? before.costMicros + micros);
  const crossed = crossedAlerts(before.costMicros, after, before.alertedAt);
  if (crossed.length) {
    const top = Math.max(...crossed);
    await db.from("baller_spend").update({ alerted_at: top }).eq("month", month);
    try {
      const { data: admins } = await db.from("user_roles").select("user_id").eq("role", "admin");
      const ids = ((admins ?? []) as J[]).map((a) => String(a.user_id));
      const { notify } = await import("./notify.server");
      const { MONTHLY_CAP_USD } = await import("./baller");
      if (ids.length) await notify(ids, "league_announcements", { title: `Big Baller has spent $${top} this month`, body: `The hard stop is $${MONTHLY_CAP_USD}. Usage and limits are in Site admin.`, path: "/admin/baller" });
    } catch (e) {
      console.error("[baller] spend alert", e);
    }
  }
  return after;
}

export async function canSpend(db: Db, mode: BallerMode) {
  const s = await monthSpend(db);
  return underCap(s.costMicros, mode);
}
