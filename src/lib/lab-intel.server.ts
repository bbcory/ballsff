/**
 * Raw facts for the Lab boards: usage shares, points allowed, schedule,
 * game lines, weather, outside roster % and ROS rank snapshots.
 * Public data only — never the private admin Trade Lab model.
 */
import { canonicalTeamCode } from "./nfl-team-codes";
import { admin, buildBasePool, espnWeek, nflState, pageAll } from "./lab.server";
import { pointsFor, scoringKey, normalizeScoring, type LabScoring } from "./lab";
import { rosRanks, type LabIntel, type UsageWeek } from "./lab-boards";
import { packIntel, unpackIntel, type PackedCore, type PackedExtra } from "./lab-intel-pack";

const cache = new Map<string, { at: number; intel: LabIntel }>();
/** Last background rebuild per key for builds missing the depth stats (at most one per 2 min). */
const reprimed = new Map<string, number>();
const TTL = 10 * 60_000;
const num = (v: unknown) => (v === null || v === undefined || v === "" ? null : Number.isFinite(Number(v)) ? Number(v) : null);
const code = (t: string | null | undefined) => canonicalTeamCode(t) ?? (t ?? "");
/** Shares and per-play rates to four places (13.51%): the feed's sixteen digits were a fifth of what the Lab downloads. */
const r4 = (v: unknown) => { const x = num(v); return x === null ? null : Math.round(x * 10_000) / 10_000; };

const DEEP = ["xfp", "air_yd", "yac", "rec_fd", "rush_fd", "drops", "rec_btk", "rush_btk", "yaco", "ybc", "sep", "yacoe", "adot", "ryoe", "box8", "dpick", "rec_20", "rush_20"];
function deepOf(j: unknown) {
  const o = (j ?? {}) as Record<string, unknown>;
  const out: Record<string, number> = {};
  for (const k of DEEP) if (typeof o[k] === "number" && Number.isFinite(o[k])) out[k] = o[k] as number;
  return out;
}

/**
 * How the facts are kept (Dec 30, 2026): packed (lab-intel-pack.ts) and in two rows, `intelcore:` and `intelextra:`,
 * about 0.9 MB and 0.75 MB where one row of 3.3 MB was read and sent for every Lab visit. The Lab asks for the two
 * side by side (`intelCore`, `intelExtra`) and they go out as stored, with no unpacking and repacking here. Everything
 * on the server that wants the whole thing still calls `buildIntel`, which reads both and puts them together.
 * One build makes both rows; the extra row is written before the core one is returned, so a reader never finds a
 * core without its extra. Only the core row decides when to rebuild.
 */
type Parts = { core: PackedCore; extra: PackedExtra | null };
const building = new Map<string, Promise<Parts>>();
const extras = new Map<string, { at: number; extra: PackedExtra | null }>();

async function intelKey(raw: Partial<LabScoring> | null | undefined) {
  const scoring = normalizeScoring(raw);
  // (Side by side: each is a trip to the database on a server that has just started.)
  const [st, pffOn] = await Promise.all([nflState(), import("./pff-access.server").then((m) => m.pffPublic()).catch(() => true)]);
  return { scoring, pffOn, key: `context-v3:${st.season}:${st.week}:${scoringKey(scoring)}${pffOn ? "" : ":nopff"}` };
}

function buildParts(key: string, scoring: ReturnType<typeof normalizeScoring>, pffOn: boolean): Promise<Parts> {
  const cur = building.get(key);
  if (cur) return cur;
  const p = (async () => {
    const built = await buildIntelFresh(scoring, pffOn);
    const parts = packIntel(built);
    const db = await admin();
    await db.from("lab_cache").upsert({ key: "intelextra:" + key, payload: parts.extra as never, built_at: new Date().toISOString() }, { onConflict: "key" }).then(() => null, () => null);
    extras.set(key, { at: Date.now(), extra: parts.extra });
    if (hasDepthStats(built)) cache.set(key, { at: Date.now(), intel: built });
    return parts;
  })().finally(() => building.delete(key));
  building.set(key, p);
  return p;
}

async function coreFor(key: string, scoring: ReturnType<typeof normalizeScoring>, pffOn: boolean): Promise<PackedCore> {
  const { durableLab } = await import("./lab-cache.server");
  return durableLab<PackedCore>("intelcore:" + key, TTL, 3 * 86_400_000, () => buildParts(key, scoring, pffOn).then((x) => x.core));
}

async function extraFor(key: string, scoring: ReturnType<typeof normalizeScoring>, pffOn: boolean): Promise<PackedExtra | null> {
  const hit = extras.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.extra;
  const db = await admin();
  const { data } = await db.from("lab_cache").select("payload").eq("key", "intelextra:" + key).maybeSingle();
  // No row at all: nothing has been built for this week and scoring yet (the core read beside this one is building it).
  const extra = data ? ((data.payload ?? null) as unknown as PackedExtra | null) : (await buildParts(key, scoring, pffOn)).extra;
  extras.set(key, { at: Date.now(), extra });
  if (extras.size > 30) for (const k of [...extras.keys()].slice(0, 10)) extras.delete(k);
  return extra;
}

/** The Lab's first answer: everything but the week-by-week extra stats, packed. */
export async function intelCore(raw: Partial<LabScoring> | null | undefined): Promise<PackedCore> {
  const { scoring, pffOn, key } = await intelKey(raw);
  return coreFor(key, scoring, pffOn);
}

/** The Lab's second answer, asked for beside the first: snaps, red zone and the advanced stats by week, packed. */
export async function intelExtra(raw: Partial<LabScoring> | null | undefined): Promise<PackedExtra | null> {
  const { scoring, pffOn, key } = await intelKey(raw);
  return extraFor(key, scoring, pffOn);
}

export async function buildIntel(raw: Partial<LabScoring> | null | undefined, options: { fresh?: boolean } = {}): Promise<LabIntel> {
  const { scoring, pffOn, key } = await intelKey(raw);
  // Scheduled snapshot writes must await current facts, not republish the
  // stale-while-rebuild result with a misleading new snapshot timestamp.
  if (options.fresh) {
    const built = await buildIntelFresh(scoring, pffOn);
    cache.set(key, { at: Date.now(), intel: built });
    return built;
  }
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.intel;
  const [core, extra] = await Promise.all([coreFor(key, scoring, pffOn), extraFor(key, scoring, pffOn)]);
  const built = unpackIntel(core, extra);
  // A build missing the play-by-play depth stats (the nflverse rebuild failed or
  // was still running) is not kept in memory, and the next request rebuilds it.
  if (!hasDepthStats(built)) {
    if (Date.now() - (reprimed.get(key) ?? 0) < 2 * 60_000) return built;
    reprimed.set(key, Date.now());
    extras.delete(key);
    void import("./lab-cache.server").then(({ primeLab }) => primeLab("intelcore:" + key, () => buildParts(key, scoring, pffOn).then((x) => x.core))).catch(() => null);
    return built;
  }
  cache.set(key, { at: Date.now(), intel: built });
  return built;
}

/** True once any player-week carries the play-by-play depth stats (deep targets etc.). */
function hasDepthStats(intel: LabIntel): boolean {
  if (!intel.lastWeek) return true;
  return Object.values(intel.extra ?? {}).some((e) => e.adv?.["deepTgt"] !== undefined);
}

async function buildIntelFresh(scoring: ReturnType<typeof normalizeScoring>, pffOn = true): Promise<LabIntel> {

  const db = await admin();
  const { season, week } = await nflState();
  const key = `${season}:${week}:${scoringKey(scoring)}`;

  type ARow = { player_id: string; week: number; team: string | null; targets: number | null; carries: number | null; target_share: number | null; air_yards_share: number | null; fantasy_ppr: number | null; wopr: number | null; receptions: number | null; attempts: number | null; rec_epa: number | null; rush_epa: number | null; pass_epa: number | null; cpoe: number | null; explosive: number | null; rush_tds: number | null; rec_tds: number | null; stats_json: unknown };
  type WRow = { week: number; position: string; opponent: string | null; points_ppr: number | null };
  const [adv, weeks, gamesRes, oddsRes, wxRes, pool, market, snaps] = await Promise.all([
    pageAll<ARow>((a, b) => db.from("nfl_advanced_weekly").select("player_id, week, team, targets, carries, target_share, air_yards_share, fantasy_ppr, wopr, receptions, attempts, rec_epa, rush_epa, pass_epa, cpoe, explosive, rush_tds, rec_tds, stats_json").eq("season", season).range(a, b)),
    pageAll<WRow>((a, b) => db.from("nfl_player_weeks").select("week, position, opponent, points_ppr").eq("season", season).in("position", ["QB", "RB", "WR", "TE", "DEF"]).range(a, b)),
    db.from("nfl_games").select("week, home_team, away_team").eq("season", season).lte("week", 18),
    db.from("game_odds").select("home_team, away_team, total, spread_home, implied_home, implied_away").eq("season", season).eq("week", week),
    db.from("game_weather").select("home_team, wind_mph, precip_pct, temp_f, is_dome").eq("season", season).eq("week", week),
    // Ids, positions and values only — the per-request weekly refresh isn't needed here.
    buildBasePool(scoring),
    import("./market-roster.server").then((m) => m.readMarketRoster("nfl")).catch(() => null),
    db.from("lab_ros_snapshots").select("week, ranks").eq("season", season).eq("scoring_key", key).lt("week", week).order("week", { ascending: false }).limit(1),
  ]);

  // Usage, with carry share computed against team totals each week.
  const teamCar = new Map<string, number>();
  for (const r of adv) teamCar.set(`${r.team}|${r.week}`, (teamCar.get(`${r.team}|${r.week}`) ?? 0) + (r.carries ?? 0));
  const usage: Record<string, UsageWeek[]> = {};
  let lastWeek: number | null = null;
  for (const r of adv) {
    const played = (r.targets ?? 0) + (r.carries ?? 0) > 0 || (r.fantasy_ppr ?? 0) !== 0;
    if (!played) continue;
    const tc = teamCar.get(`${r.team}|${r.week}`) ?? 0;
    (usage[r.player_id] ??= []).push({
      w: r.week,
      team: code(r.team),
      tgt: num(r.targets),
      tgtShare: r4(r.target_share),
      air: r4(r.air_yards_share),
      car: r.carries ?? 0,
      carShare: tc > 0 ? r4((r.carries ?? 0) / tc) : null,
      ppr: Math.round((r.fantasy_ppr ?? 0) * 10) / 10,
      wopr: r4(r.wopr),
      rec: num(r.receptions),
      recYd: num((r.stats_json as Record<string, unknown> | null)?.["rec_yd"]),
      rushYd: num((r.stats_json as Record<string, unknown> | null)?.["rush_yd"]),
      recEpa: r4(r.rec_epa),
      rushEpa: r4(r.rush_epa),
      passEpa: r4(r.pass_epa),
      att: num(r.attempts),
      cpoe: r4(r.cpoe),
      explosive: num(r.explosive),
      tds: (num(r.rush_tds) ?? 0) + (num(r.rec_tds) ?? 0),
      x: deepOf(r.stats_json),
    });
    lastWeek = Math.max(lastWeek ?? 0, r.week);
  }

  // Current-week games our live box scores already have but the slow public
  // feed (nflverse) publishes days later — merge so Monday recaps include
  // Sunday's games. A feed-backed week always wins over the live row.
  const posById = new Map(pool.players.map((p) => [p.id, p.pos]));
  const liveRows = await pageAll<{ player_id: string; week: number; pts_std: number | null; stats_json: unknown }>((a, b) =>
    db.from("player_stats").select("player_id, week, pts_std, stats_json").eq("season", season).eq("season_type", "regular").gt("week", lastWeek ?? 0).range(a, b));
  const { mergeLiveUsage } = await import("./live-usage");
  const partialWeeks = mergeLiveUsage(usage, liveRows, posById, scoring);
  for (const w of partialWeeks) lastWeek = Math.max(lastWeek ?? 0, w);

  // Pre-game projections we saved for each played week, scored for this
  // preset — recaps compare outcomes to what we projected, never to today's
  // numbers. Same source order as the weekly board: app model, then feed.
  type PRow = { player_id: string; week: number; points_ppr?: number | null; proj_std?: number | null; rec: unknown; ptd: unknown };
  const [appProj, feedProj] = await Promise.all([
    pageAll<PRow>((a, b) => db.from("player_projections_app").select("player_id, week, points_ppr, rec:stats_json->rec, ptd:stats_json->pass_td").eq("season", season).lte("week", week).range(a, b) as never).catch(() => [] as PRow[]),
    pageAll<PRow>((a, b) => db.from("player_projections").select("player_id, week, proj_std, rec:stats_json->rec, ptd:stats_json->pass_td").eq("season", season).eq("season_type", "regular").lte("week", week).gt("proj_std", 0).range(a, b) as never).catch(() => [] as PRow[]),
  ]);
  const projByWeek: Record<string, Record<string, number>> = {};
  const putProj = (r: PRow, std: number) => {
    const pos = posById.get(r.player_id);
    if (!pos || !["QB", "RB", "WR", "TE"].includes(pos) || !usage[r.player_id]) return;
    const slot = (projByWeek[r.player_id] ??= {});
    if (slot[String(r.week)] !== undefined) return;
    const pts = pointsFor(std, { rec: num(r.rec) ?? 0, pass_td: num(r.ptd) ?? 0 }, pos, scoring);
    if (pts > 0) slot[String(r.week)] = Math.round(pts * 10) / 10;
  };
  // A week our model had him at zero (out, doubtful) is an answer, not a gap: the feed's number is
  // not shown in its place (Dec 13, 2026; the Lab player page listed a feed projection for weeks we
  // had projected him at 0).
  const oursKnown = new Set<string>();
  for (const r of appProj) {
    oursKnown.add(`${r.player_id}:${r.week}`);
    putProj(r, (r.points_ppr ?? 0) - (num(r.rec) ?? 0));
  }
  for (const r of feedProj) if (!oursKnown.has(`${r.player_id}:${r.week}`)) putProj(r, r.proj_std ?? 0);

  // Points allowed by defense and position (PPR), season and last three games.
  const per = new Map<string, Map<number, number>>();
  for (const r of weeks) {
    if (!r.opponent) continue;
    const k = `${code(r.opponent)}|${r.position}`;
    const m = per.get(k) ?? per.set(k, new Map()).get(k)!;
    m.set(r.week, (m.get(r.week) ?? 0) + (r.points_ppr ?? 0));
  }
  const allowed: LabIntel["allowed"] = [];
  for (const [k, m] of per) {
    const [team, pos] = k.split("|") as [string, string];
    const list = [...m.entries()].sort((a, b) => b[0] - a[0]).map((x) => x[1]);
    const mean = (xs: number[]) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 10) / 10 : null);
    allowed.push({ team, pos, season: mean(list), last3: list.length >= 3 ? mean(list.slice(0, 3)) : null, games: list.length });
  }

  // Schedule: our game table first, ESPN for weeks not synced yet.
  const games: LabIntel["games"] = [];
  const known = new Set<number>();
  for (const g of gamesRes.data ?? []) { games.push({ week: g.week, home: code(g.home_team), away: code(g.away_team) }); known.add(g.week); }
  const missing: number[] = [];
  for (let w = week; w <= 17; w++) if (!known.has(w)) missing.push(w);
  for (const { w, gs } of await Promise.all(missing.map((w) => espnWeek(season, w).then((gs) => ({ w, gs }))))) for (const g of gs) games.push({ week: w, home: g.home, away: g.away });

  const rostered: Record<string, number> = {};
  const started: Record<string, number> = {};
  if (market) for (const p of pool.players) {
    const m = p.espnId ? market.players[p.espnId] : undefined;
    if (m) rostered[p.id] = Math.round(m.rostered * 10) / 10;
    if (m && typeof m.started === "number") started[p.id] = Math.round(m.started * 10) / 10;
  }

  // Snaps / red zone / goal line from nflverse, linked by ESPN id.
  const extraRaw = await import("./lab-usage-extra.server").then((m) => m.readUsageExtra(season)).catch(() => ({}) as Record<string, never>);
  const extra: NonNullable<LabIntel["extra"]> = {};
  // PFF is licensed data; the Site Admin switch can keep it out of the public Lab.
  const pffSeason = pffOn ? await import("./pff.server").then((m) => m.readPffSeason("nfl", season)).catch(() => null) : null;
  for (const p of pool.players) {
    const base = p.espnId ? extraRaw[p.espnId] : undefined;
    const pf = p.espnId ? pffSeason?.players[p.espnId] : undefined;
    if (!base && !pf) continue;
    const e = base ? { ...base, adv: { ...(base.adv ?? {}) } } : { snap: {}, rz: {}, gl: {}, adv: {} as Record<string, Record<string, number>> };
    // PFF Pro charting: stat -> week -> value, alongside the free advanced stats.
    for (const [w, v] of Object.entries(pf?.w ?? {})) for (const [k, x] of Object.entries(v)) if (typeof x === "number") (e.adv![`pff_${k}`] ??= {})[w] = x;
    extra[p.id] = e;
  }

  // Rest-of-season rank snapshot for this week; movement compares with the last saved week.
  const ranks = rosRanks(pool.players).slice(0, 400);
  const now: Record<string, number> = Object.fromEntries(ranks.map((r) => [r.player.id, r.rank]));
  await db.from("lab_ros_snapshots").upsert({ season, week, scoring_key: key, ranks: now }, { onConflict: "season,week,scoring_key", ignoreDuplicates: true });
  const profile: Record<string, { age: number | null; exp: number | null }> = {};
  const pids = pool.players.filter((p) => ["QB", "RB", "WR", "TE"].includes(p.pos)).map((p) => p.id);
  for (let i = 0; i < pids.length; i += 200) {
    const { data } = await db.from("nfl_players").select("id, age, years_exp").in("id", pids.slice(i, i + 200));
    for (const r of data ?? []) profile[r.id] = { age: r.age ?? null, exp: r.years_exp ?? null };
  }
  const rosPrev = ((snaps.data?.[0]?.ranks ?? {}) as Record<string, number>);

  const storedOdds = (oddsRes.data ?? []).length, storedWx = (wxRes.data ?? []).length;
  let odds: LabIntel["odds"] = (oddsRes.data ?? []).map((o) => ({ home: code(o.home_team), away: code(o.away_team), total: num(o.total), spreadHome: num(o.spread_home), impliedHome: num(o.implied_home), impliedAway: num(o.implied_away) }));
  let weather: LabIntel["weather"] = (wxRes.data ?? []).map((w) => ({ home: code(w.home_team), windMph: num(w.wind_mph), precipPct: num(w.precip_pct), tempF: num(w.temp_f), dome: Boolean(w.is_dome) }));
  if (!odds.length || !weather.length) {
    const fb = await scoreboardFallback(season, week);
    if (!odds.length) odds = fb.odds;
    if (!weather.length) weather = fb.weather;
  }

  const at = new Date().toISOString();
  await db.from("data_source_runs").upsert([
    { source: "usage", ran_at: at, used_fallback: false, rows: Object.keys(usage).length, note: `Through week ${lastWeek ?? "—"}` },
    { source: "game_lines", ran_at: at, used_fallback: storedOdds === 0, rows: odds.length, note: storedOdds ? "Saved lines" : odds.length ? "ESPN scoreboard backup" : "No lines posted yet" },
    { source: "weather", ran_at: at, used_fallback: storedWx === 0, rows: weather.length, note: storedWx ? "Saved forecast" : weather.length ? "Open-Meteo stadium backup" : "No forecast yet" },
    { source: "roster_pct", ran_at: at, used_fallback: false, rows: Object.keys(rostered).length, note: market ? "ESPN leagues" : "Unavailable" },
    { source: "snaps_redzone", ran_at: at, used_fallback: false, rows: Object.keys(extra).length, note: "nflverse public data" },
  ], { onConflict: "source" }).then(() => undefined, () => undefined);

  // Freshness comes from persisted source timestamps, never this request's read time.
  const { currentWeek } = await import("./lineup.server");
  const clock = await currentWeek();
  const expected = clock.season === season ? clock.week - 1 : 0;
  const [completed, latest, extraFetch] = await Promise.all([
    db.from("nfl_games").select("week, status").eq("season", season).lte("week", Math.max(expected, lastWeek ?? 0)),
    db.from("nfl_advanced_weekly").select("updated_at").eq("season", season).order("updated_at", { ascending: false }).limit(1),
    db.from("lab_usage_extra").select("fetched_at").eq("season", season).maybeSingle(),
  ]);
  const finalWeeks = new Set((completed.data ?? []).map(g => g.week).filter(w => {
    const gs = (completed.data ?? []).filter(g => g.week === w);
    return gs.length > 0 && gs.every(g => g.status === "post");
  }));
  const statsThrough = [...new Set(adv.map(r => r.week))].filter(w => finalWeeks.has(w)).sort((a,b) => b-a)[0] ?? null;
  const timestamps = [latest.data?.[0]?.updated_at, extraFetch.data?.fetched_at].filter((v): v is string => Boolean(v)).sort((a,b) => Date.parse(b)-Date.parse(a));
  // Drive and kick context for Kicker streams; missing until the weekly play-by-play import has run.
  const pbp = week > 1 ? await import("./pbp-context.server").then((m) => m.loadPbpContext(season, week - 1)).catch(() => null) : null;
  const kicking = pbp?.kicking && Object.keys(pbp.kicking.off).length ? pbp.kicking : undefined;
  const teamCtx = pbp?.teams && Object.keys(pbp.teams.def).length ? pbp.teams : undefined;
  const chances = pbp?.scoring && Object.keys(pbp.scoring).length ? pbp.scoring : undefined;
  const intel: LabIntel = {
    statsThrough, statsPulledAt: timestamps[0] ?? null, expectedThrough: expected > 0 && finalWeeks.has(expected) ? expected : null,
    season, week, lastWeek, usage, ...(partialWeeks.length ? { partialWeeks } : {}), allowed, games, odds, weather,
    rostered, ...(Object.keys(started).length ? { started } : {}), extra, rosPrev, profile, projByWeek,
    ...(kicking ? { kicking } : {}),
    ...(teamCtx ? { teams: teamCtx } : {}),
    ...(chances ? { scoring: chances } : {}),
  };
  return intel;
}

/** When our stored lines/weather are missing: ESPN scoreboard lines + Open-Meteo forecast at each stadium. */
export async function scoreboardFallback(season: number, week: number): Promise<{ odds: LabIntel["odds"]; weather: LabIntel["weather"] }> {
  type Ev = { date: string; competitions?: { odds?: { spread?: number; overUnder?: number }[]; competitors?: { homeAway: string; team?: { abbreviation?: string } }[] }[] };
  const { espnJson } = await import("./espn-http.server");
  const { stadiumFor } = await import("./nfl-stadiums");
  const body = await espnJson<{ events?: Ev[] }>(`https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard?seasontype=2&week=${week}&dates=${season}`);
  const odds: LabIntel["odds"] = [];
  const weather: LabIntel["weather"] = [];
  await Promise.all((body?.events ?? []).map(async (e) => {
    const c = e.competitions?.[0];
    const home = code(c?.competitors?.find((x) => x.homeAway === "home")?.team?.abbreviation);
    const away = code(c?.competitors?.find((x) => x.homeAway === "away")?.team?.abbreviation);
    if (!home || !away) return;
    const o = c?.odds?.[0];
    const total = num(o?.overUnder), spreadHome = num(o?.spread);
    if (total !== null && spreadHome !== null) odds.push({ home, away, total, spreadHome, impliedHome: Math.round((total / 2 - spreadHome / 2) * 10) / 10, impliedAway: Math.round((total / 2 + spreadHome / 2) * 10) / 10 });
    const st = stadiumFor(home);
    if (!st) return;
    if (st.dome) { weather.push({ home, windMph: 0, precipPct: 0, tempF: null, dome: true }); return; }
    const kick = new Date(e.date);
    if (Number.isNaN(kick.getTime()) || kick.getTime() - Date.now() > 15 * 86400_000) return;
    try {
      const d = kick.toISOString().slice(0, 10);
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${st.lat}&longitude=${st.lon}&hourly=temperature_2m,wind_speed_10m,precipitation_probability&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=UTC&start_date=${d}&end_date=${d}`, { signal: AbortSignal.timeout(6_000) });
      if (!r.ok) return;
      const j = (await r.json()) as { hourly?: { time?: string[]; temperature_2m?: number[]; wind_speed_10m?: number[]; precipitation_probability?: number[] } };
      const times = j.hourly?.time ?? [];
      if (!times.length) return;
      let best = 0;
      times.forEach((t, i) => { if (Math.abs(Date.parse(`${t}Z`) - kick.getTime()) < Math.abs(Date.parse(`${times[best]}Z`) - kick.getTime())) best = i; });
      weather.push({ home, windMph: num(j.hourly?.wind_speed_10m?.[best]), precipPct: num(j.hourly?.precipitation_probability?.[best]), tempF: num(j.hourly?.temperature_2m?.[best]), dome: false });
    } catch { /* forecast optional */ }
  }));
  return { odds, weather };
}
