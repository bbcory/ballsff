/**
 * The Big Baller's lookups. Each handler answers from the app's own data —
 * the public Lab board (football usage, matchups, Value Grades), this
 * league's projections and rosters, and the daily-sports engine — as compact
 * text for the model. Players are matched by id; names are only used to
 * search. Nothing here writes.
 */
import type { BallerContext, DataToolName } from "./baller";

type Db = any;
type J = any;

const r1 = (n: number | null | undefined) => (n == null || !Number.isFinite(n) ? "—" : (Math.round(n * 10) / 10).toFixed(1));
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, "").trim();

async function admin(): Promise<Db> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Db;
}

/* ------------------------------------------------------- shared lookups */

let LAB: { at: number; pool: J; intel: J } | null = null;
/** The public PPR Lab board (players, usage, matchups, Value Grades). 10-minute memo. */
async function labBoard(): Promise<{ pool: J; intel: J } | null> {
  if (LAB && Date.now() - LAB.at < 10 * 60_000) return LAB;
  const db = await admin();
  const { data } = await db.from("public_lab_snapshots").select("pool, intel").eq("preset", "ppr").maybeSingle();
  if (!data?.pool) return null;
  LAB = { at: Date.now(), pool: data.pool, intel: data.intel };
  return LAB;
}

const OWN_MEMO = new Map<string, { at: number; owner: Map<string, string>; names: Map<string, string> }>();
/** Player id → owning team name in this league. */
async function ownership(leagueId: string, daily: boolean) {
  const hit = OWN_MEMO.get(leagueId);
  if (hit && Date.now() - hit.at < 60_000) return hit;
  const db = await admin();
  const [{ data: spots }, { data: teams }] = await Promise.all([
    db.from(daily ? "fantasy_rosters" : "roster_spots").select("player_id, team_id").eq("league_id", leagueId),
    db.from("teams_v2").select("id, name").eq("league_id", leagueId),
  ]);
  const names = new Map<string, string>(((teams ?? []) as J[]).map((t) => [String(t.id), String(t.name)]));
  const owner = new Map<string, string>(((spots ?? []) as J[]).map((s) => [String(s.player_id), String(s.team_id)]));
  const value = { at: Date.now(), owner, names };
  OWN_MEMO.set(leagueId, value);
  return value;
}

function ownerLabel(own: { owner: Map<string, string>; names: Map<string, string> }, id: string, ctx: BallerContext) {
  const t = own.owner.get(id);
  if (!t) return "free agent";
  if (t === ctx.teamId) return "your team";
  return own.names.get(t) ?? "another team";
}

async function leagueProj(ctx: BallerContext, ids: string[]): Promise<Map<string, number>> {
  if (!ids.length) return new Map();
  try {
    const wr = await import("./weekly-rankings.server");
    const target = await wr.upcomingNflWeek();
    return await wr.leagueProjectionMap(target.season, target.week, ids, ctx.leagueId);
  } catch {
    return new Map();
  }
}

/* -------------------------------------------------------- daily sports */

async function dailyPool(ctx: BallerContext) {
  const db = await admin();
  const { FANTASY_SPORTS } = await import("./fantasy-sports");
  const { loadPool } = await import("./hoops.server");
  const sport = ctx.sport as "nba" | "nhl" | "mlb" | "ncaaf";
  const { data: ls } = await db.from("league_settings").select("scoring_json").eq("league_id", ctx.leagueId).maybeSingle();
  const def = FANTASY_SPORTS[sport];
  const sj = ls?.scoring_json as Record<string, number> | null;
  const weights = sj && typeof sj === "object" && Object.keys(def.defaultPoints).some((k) => k in sj) ? sj : def.defaultPoints;
  return (await loadPool(db, weights, sport)) as J[];
}

async function gamesLeftFor(ctx: BallerContext, teams: string[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  const days = ctx.daily?.days ?? [];
  if (!days.length || !teams.length) return out;
  const db = await admin();
  const { data } = await db.from("hoops_game_times").select("game_date, home_code, away_code, state").eq("sport", ctx.sport).in("game_date", days);
  for (const g of (data ?? []) as J[]) {
    if (g.state === "post") continue;
    for (const code of [g.home_code, g.away_code]) if (teams.includes(code)) out.set(code, (out.get(code) ?? 0) + 1);
  }
  return out;
}

function statBits(avg: Record<string, number> | null | undefined): string {
  if (!avg) return "";
  const keys = Object.entries(avg).filter(([, v]) => Number.isFinite(v) && v !== 0).slice(0, 10);
  return keys.map(([k, v]) => `${k} ${r1(v)}`).join(", ");
}

/* --------------------------------------------------------------- tools */

async function searchPlayers(ctx: BallerContext, input: J): Promise<string> {
  const q = norm(String(input?.query ?? ""));
  const pos = String(input?.position ?? "").toUpperCase();
  if (q.length < 2) return "Give me at least two letters of a name.";
  const daily = Boolean(ctx.daily);
  const own = await ownership(ctx.leagueId, daily);
  if (daily) {
    const pool = await dailyPool(ctx);
    const hits = pool.filter((p) => norm(p.name).includes(q) && (!pos || (p.positions ?? []).includes(pos))).slice(0, 8);
    if (!hits.length) return `No ${ctx.sport.toUpperCase()} players match "${input?.query}".`;
    return hits.map((p) => `${p.id} | ${p.name} | ${(p.positions ?? []).join("/")} ${p.team ?? "FA"} | ${ownerLabel(own, p.id, ctx)} | ${r1(p.proj)} per game | rank ${p.rank}${p.injury ? ` | ${p.injury}` : ""}`).join("\n");
  }
  const lab = await labBoard();
  const players = ((lab?.pool?.players ?? []) as J[]).filter((p) => norm(p.name).includes(q) && (!pos || p.pos === pos)).slice(0, 8);
  if (!players.length) return `No football players match "${input?.query}".`;
  const proj = await leagueProj(ctx, players.map((p) => p.id));
  return players.map((p) => `${p.id} | ${p.name} | ${p.pos} ${p.team} | ${ownerLabel(own, p.id, ctx)} | proj ${r1(proj.get(p.id) ?? p.week)} (league scoring) | ${p.opp ? `vs ${p.opp}` : "BYE"}${p.injury ? ` | ${p.injury}` : ""}`).join("\n");
}

async function playerReport(ctx: BallerContext, input: J): Promise<string> {
  const id = String(input?.player_id ?? "");
  if (!id) return "Need a player id (use search_players first).";
  const daily = Boolean(ctx.daily);
  const own = await ownership(ctx.leagueId, daily);
  if (daily) {
    const pool = await dailyPool(ctx);
    const p = pool.find((x) => x.id === id);
    if (!p) return "No player with that id in this sport.";
    const left = await gamesLeftFor(ctx, p.team ? [p.team] : []);
    const ranks = p.posRanks ? Object.entries(p.posRanks as Record<string, number>).map(([k, v]) => `${k} #${v}`).join(", ") : "";
    return [
      `${p.name} — ${(p.positions ?? []).join("/")} ${p.team ?? "FA"} — ${ownerLabel(own, p.id, ctx)}`,
      `Projection ${r1(p.proj)} fantasy points per game (league scoring); season value ${r1(p.value)}; overall rank ${p.rank}${ranks ? ` (${ranks})` : ""}; ${p.gp} games played.`,
      `Season averages: ${statBits(p.avg) || "not available"}.`,
      `Games left this week: ${left.get(p.team) ?? 0}.`,
      p.injury ? `Injury: ${p.injury}.` : "Healthy.",
      p.market?.owned != null ? `Rostered in ${Math.round(p.market.owned)}% of ESPN leagues${p.market.started != null ? `, started in ${Math.round(p.market.started)}%` : ""}.` : "",
      p.basis ? `Projection basis: ${p.basis}.` : "",
    ].filter(Boolean).join("\n");
  }
  const lab = await labBoard();
  const p = ((lab?.pool?.players ?? []) as J[]).find((x) => x.id === id);
  if (!p) return "No football player with that id on the board (he may not be fantasy-relevant).";
  const intel = lab!.intel as J;
  const boards = await import("./lab-boards");
  const u = boards.usageSummary(intel?.usage?.[id]);
  const ranks = boards.matchupRanks(intel);
  const mRank = p.opp ? ranks.get(`${p.opp}|${p.pos}`) ?? null : null;
  const weekNow = Number(lab!.pool.week ?? ctx.week);
  const recentWeeks = [...((intel?.usage?.[id] ?? []) as J[])].sort((a, b) => b.w - a.w).slice(0, 4);
  const snaps = recentWeeks.map((w) => boards.snapPct(intel, id, w.w)).filter((x): x is number => x != null);
  const sched = ((intel?.games ?? []) as J[]).filter((g) => g.week > weekNow && g.week <= weekNow + 3 && (g.home === p.team || g.away === p.team))
    .map((g) => `W${g.week} ${g.home === p.team ? `vs ${g.away}` : `@ ${g.home}`}`);
  const proj = await leagueProj(ctx, [id]);
  let news: Array<{ headline: string; published: string }> = [];
  try {
    const { playerNews } = await import("./player-detail.server");
    news = (await playerNews(id, p.name)).slice(0, 3);
  } catch { news = []; }
  return [
    `${p.name} — ${p.pos} ${p.team} — ${ownerLabel(own, id, ctx)}`,
    `This week: ${p.opp ? `vs ${p.opp}` : "BYE"}, projected ${r1(proj.get(id) ?? p.week)} with this league's scoring (PPR board ${r1(p.week)}, range ${r1(p.floor)}–${r1(p.ceiling)}), position rank ${p.posRank ?? "—"}.`,
    mRank != null ? `Matchup: ${mRank} of 32 for ${p.pos}s (1 = easiest).` : "",
    `Season: ${r1(p.ppg)} PPR per game over ${p.games} games; boom rate ${Math.round((p.boom ?? 0) * 100)}%; trend ${p.trend >= 0 ? "+" : ""}${r1(p.trend)} vs last week's projection.`,
    `Rest of season: ${r1(p.perWeek)} per week (${r1(p.ros)} total); Value Grade ${p.value} of 99; playoff schedule ease ${p.schedule}/100.`,
    `Last 3 weeks usage: ${[u.tgt != null ? `${u.tgt} targets/g` : "", u.tgtShare != null ? `${u.tgtShare}% target share` : "", u.car ? `${u.car} carries/g` : "", u.carShare != null ? `${u.carShare}% of carries` : "", u.air != null ? `${u.air}% air yards share` : "", u.last3Ppr != null ? `${u.last3Ppr} PPR/g` : ""].filter(Boolean).join(", ") || "not available"}.`,
    snaps.length ? `Snap share last ${snaps.length}: ${snaps.map((s) => `${Math.round(s)}%`).join(", ")}.` : "",
    intel?.rostered?.[id] != null ? `Rostered in ${Math.round(intel.rostered[id])}% of outside leagues.` : "",
    sched.length ? `Next: ${sched.join(", ")}.` : "",
    p.injury ? `Injury: ${p.injury}.` : "Healthy.",
    p.why?.length ? `Projection notes: ${(p.why as string[]).join("; ")}.` : "",
    news.length ? `Recent headlines: ${news.map((n) => `"${n.headline}"${n.published ? ` (${n.published.slice(0, 10)})` : ""}`).join("; ")}.` : "",
  ].filter(Boolean).join("\n");
}

async function leagueTeam(ctx: BallerContext, input: J): Promise<string> {
  const db = await admin();
  const q = norm(String(input?.team ?? ""));
  const { data: teams } = await db.from("teams_v2").select("id, name").eq("league_id", ctx.leagueId);
  const t = ((teams ?? []) as J[]).find((x) => norm(x.name) === q) ?? ((teams ?? []) as J[]).find((x) => norm(x.name).includes(q));
  if (!t) return `No team in this league matches "${input?.team}". Teams: ${((teams ?? []) as J[]).map((x) => x.name).join(", ")}.`;
  const tw: J = ctx.daily
    ? await (await import("./hoops.server")).getHoopsTeamWeek(ctx.leagueId, t.id, ctx.week)
    : await (await import("./lineup.server")).getTeamWeek(ctx.leagueId, t.id, ctx.week);
  const rows = ((tw?.slots ?? []) as J[]).filter((s) => s.player).map((s) => `${s.player.id} | ${s.player.name} | ${s.player.position} ${s.player.nflTeam} | ${s.slot} | proj ${r1(s.player.projected)}${s.player.injury ? ` | ${s.player.injury}` : ""}`);
  return [`${t.name} — week ${ctx.week} lineup${t.id === ctx.teamId ? " (yours)" : ""}:`, ...rows].join("\n");
}

async function standings(ctx: BallerContext): Promise<string> {
  const rows: J[] = ctx.daily
    ? ((await (await import("./hoops.server")).getHoopsStandings(ctx.leagueId)).standings as J[])
    : ((await (await import("./lineup.server")).getStandings(ctx.leagueId)).standings as J[]);
  return rows.map((r, i) => `${r.seed ?? i + 1}. ${r.name}${r.id === ctx.teamId ? " (you)" : ""} ${r.wins}-${r.losses}${r.ties ? `-${r.ties}` : ""}, ${r1(r.pointsFor)} PF`).join("\n");
}

async function freeAgents(ctx: BallerContext, input: J): Promise<string> {
  const pos = String(input?.position ?? "").toUpperCase();
  if (ctx.daily) {
    const own = await ownership(ctx.leagueId, true);
    const pool = await dailyPool(ctx);
    const free = pool.filter((p) => !own.owner.has(p.id) && p.team && p.proj > 0 && (!pos || (p.positions ?? []).includes(pos))).slice(0, 15);
    const left = await gamesLeftFor(ctx, [...new Set(free.map((p) => p.team as string))]);
    return free.map((p) => `${p.id} | ${p.name} | ${(p.positions ?? []).join("/")} ${p.team} | ${r1(p.proj)} per game | ${left.get(p.team) ?? 0} games left | rank ${p.rank}${p.injury ? ` | ${p.injury}` : ""}`).join("\n") || "No free agents found.";
  }
  const { getPlayerPool } = await import("./engine.server");
  const pool = await getPlayerPool(ctx.leagueId, { limit: 300, ...(pos ? { position: pos } : {}) });
  const list = (pool.players as J[]).filter((p) => !p.ownedByTeamId && !p.played && Number(p.projected) > 0).sort((a, b) => Number(b.projected) - Number(a.projected)).slice(0, 15);
  return list.map((p) => `${p.id} | ${p.name} | ${p.position} ${p.nflTeam} | proj ${r1(p.projected)} (league scoring)${p.injury ? ` | ${p.injury}` : ""}`).join("\n") || "No free agents found.";
}

async function tradeValues(ctx: BallerContext, input: J): Promise<string> {
  const ids = (Array.isArray(input?.player_ids) ? (input.player_ids as unknown[]) : []).filter((x): x is string => typeof x === "string").slice(0, 12);
  if (!ids.length) return "Need player ids.";
  const own = await ownership(ctx.leagueId, Boolean(ctx.daily));
  if (ctx.daily) {
    const pool = await dailyPool(ctx);
    return ids.map((id) => {
      const p = pool.find((x) => x.id === id);
      return p ? `${p.id} | ${p.name} | season value ${r1(p.value)} | overall rank ${p.rank} | ${r1(p.proj)} per game | ${ownerLabel(own, id, ctx)}` : `${id} | not found`;
    }).join("\n");
  }
  const lab = await labBoard();
  const byId = new Map(((lab?.pool?.players ?? []) as J[]).map((p) => [p.id, p]));
  return ids.map((id) => {
    const p = byId.get(id);
    return p ? `${p.id} | ${p.name} ${p.pos} | Value Grade ${p.value}/99 | rest of season ${r1(p.ros)} (${r1(p.perWeek)}/wk) | ${ownerLabel(own, id, ctx)}${p.injury ? ` | ${p.injury}` : ""}` : `${id} | not on the board`;
  }).join("\n");
}

/** Run one lookup. Errors come back as text so the model can carry on. */
export async function runTool(ctx: BallerContext, name: DataToolName | string, input: unknown): Promise<string> {
  try {
    switch (name) {
      case "search_players": return await searchPlayers(ctx, input);
      case "player_report": return await playerReport(ctx, input);
      case "league_team": return await leagueTeam(ctx, input);
      case "standings": return await standings(ctx);
      case "free_agents": return await freeAgents(ctx, input);
      case "trade_values": return await tradeValues(ctx, input);
      default: return `Unknown lookup ${name}.`;
    }
  } catch (e) {
    console.error("[baller] tool", name, e);
    return "That lookup failed; answer with what you have and say what you couldn't check.";
  }
}

/** Search for the @ tag picker: up to 8 players by name with team and owner. */
export async function tagSearch(ctx: BallerContext, q: string) {
  const query = norm(q);
  if (query.length < 2) return [];
  const own = await ownership(ctx.leagueId, Boolean(ctx.daily));
  if (ctx.daily) {
    const pool = await dailyPool(ctx);
    return pool.filter((p) => norm(p.name).includes(query)).slice(0, 8).map((p) => ({ id: String(p.id), name: String(p.name), pos: (p.positions ?? []).join("/"), team: String(p.team ?? "FA"), owner: ownerLabel(own, p.id, ctx) }));
  }
  const lab = await labBoard();
  return ((lab?.pool?.players ?? []) as J[]).filter((p) => norm(p.name).includes(query)).slice(0, 8).map((p) => ({ id: String(p.id), name: String(p.name), pos: String(p.pos), team: String(p.team), owner: ownerLabel(own, p.id, ctx) }));
}

/** Reports for players the person tagged, attached up front so no lookup turn is spent on them. */
export async function taggedReports(ctx: BallerContext, ids: string[]): Promise<string> {
  const out: string[] = [];
  for (const id of ids.slice(0, 4)) out.push(await playerReport(ctx, { player_id: id }));
  return out.join("\n\n");
}

/** Card data for players the answer mentions that weren't in the starting context (found through lookups). */
export async function resolvePlayers(ctx: BallerContext, ids: string[]): Promise<import("./baller").CtxPlayer[]> {
  if (!ids.length) return [];
  const own = await ownership(ctx.leagueId, Boolean(ctx.daily));
  const slotFor = (id: string) => (own.owner.get(id) === ctx.teamId ? "BN" : "");
  if (ctx.daily) {
    const pool = await dailyPool(ctx);
    return ids.map((id) => pool.find((p) => p.id === id)).filter(Boolean).map((p: J) => ({
      id: String(p.id), name: String(p.name), pos: (p.positions ?? []).join("/"), team: String(p.team ?? "FA"), slot: slotFor(p.id),
      proj: Number(p.proj ?? 0), injury: String(p.injury ?? ""), opp: ownerLabel(own, p.id, ctx), game: "pre",
    }));
  }
  const lab = await labBoard();
  const byId = new Map(((lab?.pool?.players ?? []) as J[]).map((p) => [p.id, p]));
  const proj = await leagueProj(ctx, ids);
  return ids.map((id) => byId.get(id)).filter(Boolean).map((p: J) => ({
    id: String(p.id), name: String(p.name), pos: String(p.pos), team: String(p.team), slot: slotFor(p.id),
    proj: Number(proj.get(p.id) ?? p.week ?? 0), injury: String(p.injury ?? ""), opp: p.opp ? `vs ${p.opp}` : "BYE", game: "pre",
  }));
}
