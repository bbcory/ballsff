/**
 * Dynasty rankings and reports (I/O). Math lives in dynasty-outlook.ts (pure, tested).
 *
 *  - dynastyRankings: Now vs Future ranks, window + reason, age & value profile for every team.
 *  - dynastyReport:   the weekly report for one team (value risers/fallers, aging core, taxi to promote).
 *  - dynastyTradeFor: the dynasty view of a trade (now vs later for each side), used by trade grades.
 */
import { teamOutlook, windowReason, dynastyTradeView, type OutlookPick, type OutlookPlayer, type TeamOutlook, type DynastySideView } from "./dynasty-outlook";

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export interface DynastyRankRow {
  teamId: string;
  name: string;
  logoUrl: string | null;
  mine: boolean;
  open: boolean;
  nowRank: number;
  /** This season's best starting lineup, points per week (team-strength). */
  nowPerWeek: number | null;
  futureRank: number;
  futureScore: number;
  window: string;
  reason: string;
  firsts: number;
  totalValue: number;
  outlook: TeamOutlook;
}

/** Everything per team that the dynasty screens need, from one read of rosters, values and picks. */
async function loadRosters(leagueId: string) {
  const db = await admin();
  const d = await import("./dynasty.server");
  const { getLeagueSettings } = await import("./engine.server");
  const [{ data: league }, settings, stage, { data: spots }, values, picks, profiles, taxi] = await Promise.all([
    db.from("leagues").select("season_year").eq("id", leagueId).maybeSingle(),
    getLeagueSettings(leagueId),
    d.getSeasonStage(leagueId),
    db.from("roster_spots").select("team_id, player_id, nfl_players(full_name, position, age)").eq("league_id", leagueId),
    d.dynastyValueMap(),
    d.listPickAssets(leagueId),
    d.teamAssetProfiles(leagueId),
    d.listTaxi(leagueId).catch(() => [] as Awaited<ReturnType<typeof d.listTaxi>>),
  ]);
  const { isSuperflexSlots } = await import("./league-settings");
  const { nextDraftClass } = await import("./dynasty");
  const superflex = isSuperflexSlots(settings.slots);
  const nextClass = nextDraftClass(Number(league?.season_year ?? new Date().getFullYear()), stage);
  const byTeam = new Map<string, OutlookPlayer[]>();
  for (const s of spots ?? []) {
    const v = values.get(s.player_id);
    const np = s.nfl_players as unknown as { full_name: string | null; position: string | null; age: number | null } | null;
    const p: OutlookPlayer = {
      id: s.player_id,
      name: v?.name ?? np?.full_name ?? "Player",
      position: (v?.position ?? np?.position ?? "") as string,
      age: v?.age ?? np?.age ?? null,
      value: v ? Math.round(superflex ? v.sf : v.value) : 0,
    };
    (byTeam.get(s.team_id) ?? byTeam.set(s.team_id, []).get(s.team_id)!).push(p);
  }
  const picksBy = new Map<string, OutlookPick[]>();
  for (const pk of picks) {
    if (pk.used) continue;
    (picksBy.get(pk.currentTeamId) ?? picksBy.set(pk.currentTeamId, []).get(pk.currentTeamId)!).push({ season: pk.season, round: pk.round, value: pk.value });
  }
  return { settings, superflex, nextClass, byTeam, picksBy, profiles, picks, taxi, values, seasonYear: Number(league?.season_year ?? new Date().getFullYear()) };
}

export async function dynastyRankings(leagueId: string, userId: string | null, loaded?: Awaited<ReturnType<typeof loadRosters>>): Promise<{ nextClass: number; teams: DynastyRankRow[] }> {
  const { settings, nextClass, byTeam, picksBy, profiles } = loaded ?? (await loadRosters(leagueId));
  const [strength, myTeam] = await Promise.all([
    import("./team-strength.server").then((m) => m.computeLeagueStrength(leagueId)).catch(() => null),
    userId ? import("./team-access.server").then((m) => m.myTeamInLeague<{ id: string }>(leagueId, userId, "id")).catch(() => null) : Promise.resolve(null),
  ]);
  const perWeek = new Map((strength?.teams ?? []).map((t) => [t.team_id, t.starters]));
  const rows = profiles.map((p) => ({ p, o: teamOutlook(byTeam.get(p.teamId) ?? [], picksBy.get(p.teamId) ?? [], settings.slots, nextClass) }));
  // Now: this season's lineup strength (points per week); value of today's lineup breaks ties / fills gaps.
  const nowKey = (r: (typeof rows)[number]) => (perWeek.get(r.p.teamId) ?? 0) * 1000 + r.o.nowValue / 1000;
  const nowOrder = [...rows].sort((a, b) => nowKey(b) - nowKey(a)).map((r) => r.p.teamId);
  const futOrder = [...rows].sort((a, b) => b.o.futureScore - a.o.futureScore).map((r) => r.p.teamId);
  const n = rows.length;

  // Facts for the write-ups: position rooms, depth, top asset, age rank, picks, value trend.
  const { bestLineup, projectValue } = await import("./dynasty-outlook");
  const { dynastyBlurbs, dynastyWindow } = await import("./dynasty-blurbs");
  const facts = rows.map(({ p, o }) => {
    const roster = byTeam.get(p.teamId) ?? [];
    const lineup = bestLineup(roster, settings.slots);
    const inLineup = new Set(lineup.map((x) => x.id));
    const roomValue: Record<string, number> = { QB: 0, RB: 0, WR: 0, TE: 0 };
    for (const x of lineup) if (x.position in roomValue) roomValue[x.position]! += x.value;
    const depth = roster.filter((x) => !inLineup.has(x.id)).sort((a, b) => b.value - a.value).slice(0, 6).reduce((s, x) => s + x.value, 0);
    const total = roster.reduce((s, x) => s + x.value, 0) || 1;
    const top = [...roster].sort((a, b) => b.value - a.value)[0] ?? null;
    const now0 = roster.reduce((s, x) => s + x.value, 0);
    const now2 = roster.reduce((s, x) => s + projectValue(x.value, x.position, x.age, 2), 0);
    return { id: p.teamId, roomValue, depth, top: top ? { ...top, share: top.value / total } : null, trend: now0 ? now2 / now0 - 1 : 0, age: o.avgStarterAge, firsts: p.firsts };
  });
  const rankBy = (val: (f: (typeof facts)[number]) => number, high = true) => (id: string) => {
    const me = val(facts.find((f) => f.id === id)!);
    return 1 + facts.filter((f) => (high ? val(f) > me : val(f) < me)).length;
  };
  const firstsSame = new Set(facts.map((f) => f.firsts)).size <= 1;
  const blurbInput = rows.map(({ p, o }) => {
    const f = facts.find((x) => x.id === p.teamId)!;
    const nowRank = nowOrder.indexOf(p.teamId) + 1;
    const futureRank = futOrder.indexOf(p.teamId) + 1;
    return {
      id: p.teamId,
      name: p.name,
      nowRank,
      futureRank,
      n,
      avgStarterAge: o.avgStarterAge,
      ageRank: rankBy((x) => x.age ?? 99, false)(p.teamId),
      firsts: p.firsts,
      firstsRank: firstsSame ? null : rankBy((x) => x.firsts)(p.teamId),
      top: f.top ? { name: f.top.name, position: f.top.position, age: f.top.age, share: f.top.share } : null,
      young: o.youngest.map((x) => ({ name: x.name, position: x.position, age: x.age })),
      aging: o.aging.map((x) => ({ name: x.name, position: x.position, age: x.age })),
      trend: f.trend,
      rooms: (["QB", "RB", "WR", "TE"] as const).map((pos) => ({ position: pos, rank: rankBy((x) => x.roomValue[pos] ?? 0)(p.teamId) })),
      depthRank: rankBy((x) => x.depth)(p.teamId),
    };
  });
  // Seeded by league and ET week: wording shifts week to week, not on every refresh.
  const wk = Math.floor((Date.now() - 5 * 3600_000) / (7 * 86400_000));
  const blurbs = dynastyBlurbs(blurbInput, `${leagueId}:${wk}`);
  const teams: DynastyRankRow[] = rows.map(({ p, o }) => {
    const nowRank = nowOrder.indexOf(p.teamId) + 1;
    const futureRank = futOrder.indexOf(p.teamId) + 1;
    return {
      teamId: p.teamId,
      name: p.name,
      logoUrl: p.logoUrl,
      mine: p.teamId === myTeam?.id,
      open: p.open,
      nowRank,
      nowPerWeek: perWeek.has(p.teamId) ? Math.round(perWeek.get(p.teamId)! * 10) / 10 : null,
      futureRank,
      futureScore: o.futureScore,
      // Window from the same ranks the screen shows, so tag, order and words agree.
      window: dynastyWindow(nowRank, futureRank, n),
      reason: blurbs.get(p.teamId) ?? windowReason({ window: p.window, nowRank, futureRank, teams: n, firsts: p.firsts, avgStarterAge: o.avgStarterAge, youngPct: p.youngValuePct }),
      firsts: p.firsts,
      totalValue: p.totalValue,
      outlook: o,
    };
  });
  return { nextClass, teams: teams.sort((a, b) => a.nowRank - b.nowRank) };
}

export interface ValueMove { id: string; name: string; position: string; from: number; to: number; pct: number }

export interface DynastyReport {
  teamId: string | null;
  /** Days back the value moves are measured over (0 = no history yet). */
  days: number;
  risers: ValueMove[];
  fallers: ValueMove[];
  aging: { id: string; name: string; position: string; age: number; value: number; note: string }[];
  promote: { id: string; name: string; position: string; value: number; note: string }[];
  window: string | null;
  nowRank: number | null;
  futureRank: number | null;
}

/** The weekly dynasty report for the signed-in manager's team. */
type Loaded = { rosters: Awaited<ReturnType<typeof loadRosters>>; ranks: Awaited<ReturnType<typeof dynastyRankings>> };

export async function dynastyReport(leagueId: string, userId: string, pre?: Loaded): Promise<DynastyReport> {
  const db = await admin();
  const team = await (await import("./team-access.server")).myTeamInLeague<{ id: string }>(leagueId, userId, "id").catch(() => null);
  const empty: DynastyReport = { teamId: team?.id ?? null, days: 0, risers: [], fallers: [], aging: [], promote: [], window: null, nowRank: null, futureRank: null };
  if (!team) return empty;
  const rosters = pre?.rosters ?? (await loadRosters(leagueId));
  const ranks = pre?.ranks ?? (await dynastyRankings(leagueId, userId, rosters));
  const { superflex, byTeam, taxi, settings } = rosters;
  const mine = byTeam.get(team.id) ?? [];
  const row = ranks.teams.find((t) => t.teamId === team.id);
  const out: DynastyReport = { ...empty, window: row?.window ?? null, nowRank: row?.nowRank ?? null, futureRank: row?.futureRank ?? null };

  // Value moves over the last week (closest saved day 6–10 days back).
  const ids = mine.map((p) => p.id);
  if (ids.length) {
    const since = new Date(Date.now() - 10 * 86400_000).toISOString().slice(0, 10);
    const until = new Date(Date.now() - 6 * 86400_000).toISOString().slice(0, 10);
    const { data: hist, error } = await db.from("dynasty_value_history" as never).select("day, player_id, value, sf_value").in("player_id", ids).gte("day", since).lte("day", until).order("day", { ascending: false });
    if (!error && hist && (hist as unknown[]).length) {
      const then = new Map<string, number>();
      let oldest = until;
      for (const h of hist as { day: string; player_id: string; value: number; sf_value: number }[]) {
        if (!then.has(h.player_id)) then.set(h.player_id, Number(superflex ? h.sf_value : h.value));
        if (h.day < oldest) oldest = h.day;
      }
      out.days = Math.max(1, Math.round((Date.now() - Date.parse(oldest)) / 86400_000));
      const moves: ValueMove[] = mine.flatMap((p) => {
        const from = then.get(p.id);
        if (from == null || from < 300) return [];
        const pct = Math.round(((p.value - from) / from) * 100);
        return Math.abs(p.value - from) >= 150 && Math.abs(pct) >= 4 ? [{ id: p.id, name: p.name, position: p.position, from: Math.round(from), to: p.value, pct }] : [];
      });
      out.risers = moves.filter((m) => m.pct > 0).sort((a, b) => b.to - b.from - (a.to - a.from)).slice(0, 4);
      out.fallers = moves.filter((m) => m.pct < 0).sort((a, b) => a.to - a.from - (b.to - b.from)).slice(0, 4);
    }
  }

  // Aging core: valuable players at or past the age their position falls off.
  const SELL: Record<string, number> = { QB: 32, RB: 26, WR: 28, TE: 29 };
  out.aging = mine
    .filter((p) => p.age != null && p.age >= (SELL[p.position] ?? 30) && p.value >= 1500)
    .sort((a, b) => b.value - a.value)
    .slice(0, 3)
    .map((p) => ({ id: p.id, name: p.name, position: p.position, age: p.age!, value: p.value, note: p.age! > (SELL[p.position] ?? 30) ? "past the age his position drops off" : "at the age his position starts to drop off" }));

  // Taxi players worth promoting: worth more than someone in today's lineup or bench depth.
  const myTaxi = new Set(taxi.filter((t) => t.teamId === team.id).map((t) => t.playerId));
  if (myTaxi.size) {
    const { bestLineup } = await import("./dynasty-outlook");
    const active = mine.filter((p) => !myTaxi.has(p.id));
    const lineup = bestLineup(active, settings.slots);
    const weakest = lineup.reduce((m, p) => Math.min(m, p.value), Infinity);
    out.promote = mine
      .filter((p) => myTaxi.has(p.id) && p.value > 0 && (p.value >= weakest * 0.9))
      .sort((a, b) => b.value - a.value)
      .slice(0, 3)
      .map((p) => ({ id: p.id, name: p.name, position: p.position, value: p.value, note: p.value >= weakest ? "worth more than one of your starters" : "about as valuable as your weakest starter" }));
  }
  return out;
}

/** Dynasty view of a trade: players by dynasty value (superflex when the lineup is), picks by projected value. */
export async function dynastyTradeFor(leagueId: string, sendA: string[], sendB: string[], picksA: string[], picksB: string[]): Promise<{ a: DynastySideView; b: DynastySideView; nextClass: number } | null> {
  const db = await admin();
  const d = await import("./dynasty.server");
  const { isDynastyFormat } = await import("./dynasty");
  const { data: lg } = await db.from("leagues").select("league_format, season_year").eq("id", leagueId).maybeSingle();
  const { data: ls } = await db.from("league_settings").select("dynasty_json, roster_slots_json").eq("league_id", leagueId).maybeSingle();
  const { normalizeFormat } = await import("./dynasty");
  if (!isDynastyFormat(normalizeFormat(ls?.dynasty_json, lg?.league_format ?? null))) return null;
  const { isSuperflexSlots } = await import("./league-settings");
  const superflex = isSuperflexSlots(Array.isArray(ls?.roster_slots_json) ? (ls!.roster_slots_json as unknown as { slot: string; count: number }[]) : []);
  const ids = [...sendA, ...sendB];
  const [values, picks, stage, { data: players }] = await Promise.all([
    d.dynastyValueMap(),
    picksA.length || picksB.length ? d.listPickAssets(leagueId) : Promise.resolve([] as Awaited<ReturnType<typeof d.listPickAssets>>),
    d.getSeasonStage(leagueId),
    ids.length ? db.from("nfl_players").select("id, full_name, position, age").in("id", ids) : Promise.resolve({ data: [] as { id: string; full_name: string; position: string | null; age: number | null }[] }),
  ]);
  const { nextDraftClass } = await import("./dynasty");
  const nextClass = nextDraftClass(Number(lg?.season_year ?? new Date().getFullYear()), stage);
  type P = { id: string; full_name: string | null; position: string | null; age: number | null };
  const pById = new Map(((players ?? []) as P[]).map((p) => [p.id, p] as const));
  const asset = (id: string) => {
    const v = values.get(id), p = pById.get(id);
    return { id, name: v?.name ?? p?.full_name ?? "Player", position: (v?.position ?? p?.position ?? "") as string, age: v?.age ?? p?.age ?? null, value: v ? Math.round(superflex ? v.sf : v.value) : 0 };
  };
  const pick = (id: string) => {
    const pk = picks.find((x) => x.id === id);
    return pk ? { id, name: `${pk.season} round ${pk.round}`, position: "PICK", age: null, value: pk.value, pick: { season: pk.season } } : null;
  };
  // Startup picks ("su:…") only exist before the first draft; they're graded by the main board.
  const aGives = [...sendA.map(asset), ...picksA.filter((x) => !x.startsWith("su:")).map(pick).filter((x): x is NonNullable<typeof x> => Boolean(x))];
  const bGives = [...sendB.map(asset), ...picksB.filter((x) => !x.startsWith("su:")).map(pick).filter((x): x is NonNullable<typeof x> => Boolean(x))];
  if (!aGives.length && !bGives.length) return null;
  return { ...dynastyTradeView(aGives, bGives, nextClass), nextClass };
}

/** One line summing up a report for a push ("Bijan +12% · Henry is at the age his position drops off"). */
export function reportHeadline(r: DynastyReport): string | null {
  const parts: string[] = [];
  const up = r.risers[0], down = r.fallers[0];
  if (up) parts.push(`${up.name} +${up.pct}%`);
  if (down) parts.push(`${down.name} ${down.pct}%`);
  if (r.aging[0]) parts.push(`${r.aging[0].name} is in his sell window`);
  if (r.promote[0]) parts.push(`promote ${r.promote[0].name} from the taxi squad`);
  return parts.length ? parts.slice(0, 3).join(" · ") : null;
}

/**
 * Weekly (Tuesday rollover): each manager in a dynasty league gets their own report as a
 * "Weekly recap" notification, once per league per week, and only when there's something in it.
 */
export async function sendDynastyReports(leagueId: string, week: number) {
  const db = await admin();
  const { isDynastyFormat, normalizeFormat } = await import("./dynasty");
  const [{ data: lg }, { data: ls }] = await Promise.all([
    db.from("leagues").select("league_format").eq("id", leagueId).maybeSingle(),
    db.from("league_settings").select("dynasty_json").eq("league_id", leagueId).maybeSingle(),
  ]);
  if (!isDynastyFormat(normalizeFormat(ls?.dynasty_json, lg?.league_format ?? null))) return 0;
  const { data: teams } = await db.from("teams_v2").select("id, owner_user_id").eq("league_id", leagueId).not("owner_user_id", "is", null);
  if (!teams?.length) return 0;
  const n = await import("./notify.server");
  const rosters = await loadRosters(leagueId);
  const ranks = await dynastyRankings(leagueId, null, rosters);
  let sent = 0;
  for (const t of teams ?? []) {
    const uid = t.owner_user_id as string;
    const r = await dynastyReport(leagueId, uid, { rosters, ranks }).catch(() => null);
    const line = r && reportHeadline(r);
    if (!line) continue;
    if (!(await n.once(`dynasty-report:${leagueId}:${week}:${uid}`))) continue;
    await n.notify([uid], "weekly_recap", { title: "Your dynasty this week", body: line.slice(0, 140), path: "/dynasty", group: `dynasty-${leagueId}` }).catch(() => null);
    sent++;
  }
  return sent;
}

/** Dynasty rankings only for dynasty leagues (null otherwise) — used as colour in power rankings. */
export async function dynastyRankingsIfDynasty(leagueId: string) {
  const db = await admin();
  const { isDynastyFormat, normalizeFormat } = await import("./dynasty");
  const [{ data: lg }, { data: ls }] = await Promise.all([
    db.from("leagues").select("league_format, sport").eq("id", leagueId).maybeSingle(),
    db.from("league_settings").select("dynasty_json").eq("league_id", leagueId).maybeSingle(),
  ]);
  if (!isDynastyFormat(normalizeFormat(ls?.dynasty_json, lg?.league_format ?? null))) return null;
  // Daily sports have their own outlook (daily tables, sport age curves).
  const { isDailySport } = await import("./fantasy-sports");
  if (isDailySport(lg?.sport)) return (await import("./hoops-dynasty.server")).dailyDynastyRankings(leagueId, null);
  return dynastyRankings(leagueId, null);
}

/**
 * The five-year forecast for every team in a football dynasty league
 * (pure math in dynasty-forecast.ts). One read of rosters, values and picks.
 */
export async function dynastyForecast(leagueId: string, userId: string | null) {
  const loaded = await loadRosters(leagueId);
  const { leagueForecast } = await import("./dynasty-forecast");
  const myTeam = userId ? await import("./team-access.server").then((m) => m.myTeamInLeague<{ id: string }>(leagueId, userId, "id")).catch(() => null) : null;
  // The season on the field: the class before the next one to be drafted, never earlier than the league's own season.
  const base = Math.max(loaded.seasonYear, loaded.nextClass - 1);
  const f = leagueForecast(
    loaded.profiles.map((p) => ({ id: p.teamId, name: p.name, players: loaded.byTeam.get(p.teamId) ?? [], picks: loaded.picksBy.get(p.teamId) ?? [] })),
    loaded.settings.slots,
    base,
    undefined,
    loaded.nextClass,
  );
  return { ...f, myTeamId: myTeam?.id ?? null, superflex: loaded.superflex, logos: Object.fromEntries(loaded.profiles.map((p) => [p.teamId, p.logoUrl ?? null])) };
}
