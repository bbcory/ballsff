/**
 * Draft Night I/O: the public draft feed, cached for everyone.
 *
 * One stored copy per sport in lab_cache (`prodraft:v2:<sport>`), with a
 * per-instance copy in front. How long a copy counts as fresh follows the
 * draft itself: a few seconds while picks are being made, a minute in draft
 * week, half an hour to hours otherwise. A failed or empty feed read never
 * replaces a good copy.
 */
import {
  buildPool,
  inDraftWindow,
  landingRead,
  parseDraftFeed,
  PRO_DRAFT_PATH,
  projectPicks,
  pulseOf,
  draftWindowSports,
  type DraftLeagueContext,
  type DraftPulse,
  beforePick,
  type Incumbent,
  type LandingRead,
  type PickProjection,
  type PoolPlayer,
  type ProDraftPayload,
  type ProDraft,
  type ProDraftSport,
  upcomingDraftYear,
} from "./pro-draft";

/* eslint-disable @typescript-eslint/no-explicit-any */
async function db() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin as any;
}

const KEY = (sport: ProDraftSport) => `prodraft:v2:${sport}`;
const memory = new Map<string, { at: number; value: ProDraftPayload }>();
const inflight = new Map<string, Promise<ProDraftPayload | null>>();

function freshMs(sport: ProDraftSport, p: ProDraftPayload | undefined) {
  if (!p) return 0;
  if (p.draft.state === "live") return p.draft.stateLabel === "Live" ? 6_000 : 30_000;
  const window = inDraftWindow(sport);
  if (p.draft.state === "pre") return window ? 45_000 : 30 * 60_000;
  return window ? 5 * 60_000 : 6 * 3_600_000;
}

/* ---- Slow-moving inputs, reused between builds ---- */

const slow = new Map<string, { at: number; value: unknown }>();
async function reuse<T>(key: string, ms: number, build: () => Promise<T>): Promise<T> {
  const hit = slow.get(key);
  if (hit && Date.now() - hit.at < ms) return hit.value as T;
  const value = await build();
  slow.set(key, { at: Date.now(), value });
  return value;
}

async function prospectBoard(sport: ProDraftSport, year: number): Promise<PoolPlayer[]> {
  if (sport === "wnba") return [];
  return reuse(`board:${sport}:${year}`, 10 * 60_000, async () => {
    const { data } = await (await db()).from("draft_prospects").select("rank, name, position, school, espn_id").eq("sport", sport).eq("draft_year", year).order("rank").limit(400);
    return ((data ?? []) as any[]).map((r) => ({ id: String(r.espn_id ?? `r${r.rank}`), rank: Number(r.rank), name: String(r.name), pos: String(r.position ?? "").toUpperCase(), school: String(r.school ?? "") }));
  });
}

/** Each pro team's current players with their dynasty-value rank at their position. Keyed by team code. */
export async function teamRosters(sport: ProDraftSport): Promise<Map<string, Incumbent[]>> {
  if (sport === "wnba") return new Map();
  return reuse(`rosters3:${sport}`, 30 * 60_000, async () => {
    const rows: { id: string; feedId?: string | null; name: string; pos: string; team: string; value: number; age?: number | null }[] = [];
    if (sport === "nfl") {
      const { canonicalTeamCode } = await import("./nfl-team-codes");
      const conn = await db();
      const market = await (await import("./dynasty.server")).dynastyValueMap().catch(() => new Map<string, { value: number; sf: number }>());
      // Read exactly the players that have a dynasty value, by id and in pages. One wide read of
      // every active player is cut off at 1,000 rows by the database, which silently dropped
      // whole backfields (the Lions came back with no running back at all).
      const ids = [...market.entries()].filter(([, v]) => Number(v.value) > 0).map(([id]) => id);
      const pages = await Promise.all(
        Array.from({ length: Math.ceil(ids.length / 300) }, (_, i) => ids.slice(i * 300, i * 300 + 300)).map((part) =>
          conn.from("nfl_players").select("id, espn_id, full_name, position, nfl_team, age").in("id", part).in("position", ["QB", "RB", "WR", "TE"]).limit(300).then((r: { data: unknown[] | null }) => r.data ?? []),
        ),
      );
      const data = pages.flat();
      for (const p of (data ?? []) as any[]) {
        const value = Number(market.get(p.id)?.value ?? 0);
        if (value > 0 && p.nfl_team) rows.push({ id: p.id, feedId: p.espn_id ? String(p.espn_id) : null, name: p.full_name, pos: p.position, team: canonicalTeamCode(p.nfl_team), value, age: typeof p.age === "number" ? p.age : null });
      }
    } else {
      const values = await (await import("./hoops-dynasty.server")).dailyDynastyValues(sport);
      for (const [id, v] of values) if (v.value > 0 && v.team && v.position) rows.push({ id, name: v.name, pos: v.position, team: String(v.team).toUpperCase(), value: v.value });
    }
    const seen = new Map<string, number>();
    const out = new Map<string, Incumbent[]>();
    for (const r of rows.sort((a, b) => b.value - a.value)) {
      const primary = r.pos.split("/")[0] ?? r.pos;
      const rank = (seen.get(primary) ?? 0) + 1;
      seen.set(primary, rank);
      const list = out.get(r.team) ?? [];
      list.push({ id: r.id, name: r.name, pos: r.pos, posRank: rank, age: r.age ?? null, ...(r.feedId ? { feedId: r.feedId } : {}) });
      out.set(r.team, list);
    }
    return out;
  });
}

async function build(sport: ProDraftSport): Promise<ProDraftPayload | null> {
  const { espnJson } = await import("./espn-http.server");
  const url = `https://site.api.espn.com/apis/site/v2/sports/${PRO_DRAFT_PATH[sport]}/draft`;
  const read = async (season?: number) => {
    const raw = await espnJson<unknown>(season ? `${url}?season=${season}` : url, { timeoutMs: 9_000 });
    return raw ? parseDraftFeed(raw, sport) : null;
  };
  // The next draft when the feed has it, otherwise the last one, otherwise whatever the feed calls current.
  const next = upcomingDraftYear(sport);
  const draft = (await read(next)) ?? (await read(next - 1)) ?? (await read());
  if (!draft) return null;
  const [board, rosters] = await Promise.all([
    draft.state === "done" ? Promise.resolve([] as PoolPlayer[]) : prospectBoard(sport, draft.year).catch(() => [] as PoolPlayer[]),
    teamRosters(sport).catch(() => new Map<string, Incumbent[]>()),
  ]);
  const pool = buildPool(draft, board);
  const teamById = new Map(draft.teams.map((t) => [t.id, t]));
  const canonical = sport === "nfl" ? (await import("./nfl-team-codes")).canonicalTeamCode : null;
  const code = (abbr: string) => (canonical ? canonical(abbr) : abbr.toUpperCase());
  const reads: Record<number, LandingRead> = {};
  for (const p of draft.picks) {
    if (!p.player) continue;
    const team = teamById.get(p.teamId);
    const roster = beforePick(draft.picks, p, team ? rosters.get(code(team.abbr)) ?? [] : []);
    reads[p.overall] = landingRead(sport, { pos: p.player.pos, overall: p.overall, round: p.round }, team?.short ?? "the new team", roster);
  }
  return { draft, projections: projectPicks(draft, pool), pool: pool.slice(0, 80), reads, builtAt: new Date().toISOString() };
}

/** The draft for a sport, as fresh as its state calls for. Null only when the feed has never answered. */
export async function getProDraft(sport: ProDraftSport): Promise<ProDraftPayload | null> {
  const key = KEY(sport);
  const mem = memory.get(key);
  if (mem && Date.now() - mem.at < freshMs(sport, mem.value)) return mem.value;

  let stored: ProDraftPayload | undefined = mem?.value;
  let storedAt = mem?.at ?? 0;
  try {
    const { data } = await (await db()).from("lab_cache").select("payload, built_at").eq("key", key).maybeSingle();
    if (data?.payload) {
      const at = new Date(data.built_at as string).getTime();
      if (at > storedAt) { stored = data.payload as ProDraftPayload; storedAt = at; }
    }
  } catch {
    /* cache unavailable: read the feed directly */
  }
  if (stored && Date.now() - storedAt < freshMs(sport, stored)) {
    memory.set(key, { at: storedAt, value: stored });
    return stored;
  }

  const running = inflight.get(key);
  if (running) return (await running) ?? stored ?? null;
  const run = build(sport)
    .then(async (built) => {
      if (!built) return null;
      memory.set(key, { at: Date.now(), value: built });
      const conn = await db();
      await conn.from("lab_cache").upsert({ key, payload: built, built_at: built.builtAt }, { onConflict: "key" }).then(() => null, () => null);
      return built;
    })
    .catch((err: unknown) => {
      console.error("[pro-draft] build failed", sport, err instanceof Error ? err.message : err);
      return null;
    })
    .finally(() => inflight.delete(key));
  inflight.set(key, run);
  const built = await run;
  if (built) return built;
  // Keep serving the last good copy, and don't hammer a feed that is down.
  if (stored) memory.set(key, { at: Date.now() - Math.max(0, freshMs(sport, stored) - 15_000), value: stored });
  return stored ?? null;
}

/** Small "is a draft on" read for banners. Only sports in their draft weeks are looked at. */
export async function getDraftPulses(): Promise<DraftPulse[]> {
  const sports = draftWindowSports();
  if (!sports.length) return [];
  const all = await Promise.all(sports.map((s) => getProDraft(s).catch(() => null)));
  return all.flatMap((p) => (p ? [pulseOf(p.draft)] : []));
}

/* ---------------- League lens ---------------- */

/** What a league needs to read the real draft through its own rookie draft. Caller checks membership. */
export async function draftLeagueContext(leagueId: string, userId: string): Promise<DraftLeagueContext> {
  const conn = await db();
  const { data: lg } = await conn.from("leagues").select("name, sport, league_format").eq("id", leagueId).maybeSingle();
  const sport = String(lg?.sport ?? "nfl");
  const { isDynastyFormat } = await import("./dynasty");
  const { isDailySport } = await import("./fantasy-sports");
  const dynasty = isDynastyFormat(lg?.league_format as string | null);
  const daily = isDailySport(sport);
  const [{ data: teamRows }, myTeam, { data: roster }, { data: settings }] = await Promise.all([
    conn.from("teams_v2").select("id, name, logo_url").eq("league_id", leagueId),
    (await import("./team-access.server")).myTeamInLeague<{ id: string }>(leagueId, userId, "id"),
    daily
      ? conn.from("fantasy_rosters").select("team_id, player_id").eq("league_id", leagueId)
      : conn.from("roster_spots").select("team_id, player_id").eq("league_id", leagueId),
    conn.from("league_settings").select("roster_slots_json").eq("league_id", leagueId).maybeSingle(),
  ]);
  const owners: Record<string, string> = {};
  for (const r of (roster ?? []) as any[]) owners[String(r.player_id)] = String(r.team_id);
  const { isSuperflexSlots } = await import("./league-settings");
  const slots = Array.isArray(settings?.roster_slots_json) ? (settings.roster_slots_json as never) : [];

  let nextClass: number | null = null;
  let picks: DraftLeagueContext["picks"] = [];
  let rookieDraftLive = false;
  if (dynasty) {
    type Asset = { id: string; season: number; round: number; slot: number | null; projectedSlot?: number | null; currentTeamId: string; originalTeamId: string; used: boolean };
    let assets: Asset[] = [];
    if (daily) {
      const o = await (await import("./hoops-dynasty.server")).dailyDynastyOverview(leagueId, userId).catch(() => null);
      if (o) { assets = o.picks as Asset[]; nextClass = o.nextClass; rookieDraftLive = o.rookieDraftLive; }
    } else {
      const d = await import("./dynasty.server");
      assets = (await d.listPickAssets(leagueId).catch(() => [])) as Asset[];
      rookieDraftLive = (await d.getSeasonStage(leagueId).catch(() => null)) === "rookie_draft";
    }
    const open = assets.filter((a) => !a.used);
    nextClass = nextClass ?? (open.length ? Math.min(...open.map((a) => a.season)) : null);
    picks = open
      .filter((a) => a.season === nextClass)
      .map((a) => ({ id: a.id, round: a.round, slot: a.slot ?? a.projectedSlot ?? null, teamId: a.currentTeamId, originalTeamId: a.originalTeamId, final: a.slot != null }))
      .sort((a, b) => a.round - b.round || (a.slot ?? 99) - (b.slot ?? 99));
  }
  return {
    leagueId,
    leagueName: String(lg?.name ?? ""),
    sport,
    dynasty,
    superflex: !daily && isSuperflexSlots(slots),
    myTeamId: myTeam?.id ?? null,
    teams: ((teamRows ?? []) as any[]).map((t) => ({ id: t.id, name: t.name ?? "Team", logoUrl: t.logo_url ?? null })),
    nextClass,
    picks,
    owners,
    rookieDraftLive,
  };
}

/**
 * NFL rosters with each player's health and recent share of his team's work added, for the
 * mock draft (job-holder.ts byRole). Health comes from the player table; shares from the same
 * usage read the Lab's depth charts use. Either read failing leaves that field off, and the
 * mock then judges that player on value alone, as it did before. Used only by the weekly mock
 * build, so the usage read never rides along with ordinary screens.
 */
export async function teamRostersWithRoles(): Promise<Map<string, Incumbent[]>> {
  const base = await teamRosters("nfl");
  const ids = [...base.values()].flat().map((p) => p.id);
  if (!ids.length) return base;
  const [{ availability }, { recentShare }, { canonicalTeamCode }] = await Promise.all([import("./player-context"), import("./job-holder"), import("./nfl-team-codes")]);
  const statusOf = new Map<string, string>();
  try {
    const conn = await db();
    const pages = await Promise.all(
      Array.from({ length: Math.ceil(ids.length / 300) }, (_, i) => ids.slice(i * 300, i * 300 + 300)).map((part) =>
        conn.from("nfl_players").select("id, injury_status").in("id", part).limit(300).then((r: { data: unknown[] | null }) => r.data ?? []),
      ),
    );
    for (const r of pages.flat() as { id: string; injury_status: string | null }[]) statusOf.set(String(r.id), String(r.injury_status ?? ""));
  } catch { /* no health read: leave status off */ }
  let usage: Record<string, { w: number; team?: string; carShare: number | null; tgtShare: number | null; att?: number | null }[]> = {};
  let lastWeek = 0;
  try {
    const intel = await (await import("./lab-intel.server")).buildIntel(null);
    usage = intel.usage ?? {};
    lastWeek = intel.lastWeek ?? 0;
  } catch { /* no usage read: leave shares off */ }
  const same = (a: string, b: string) => canonicalTeamCode(a) === canonicalTeamCode(b);
  const out = new Map<string, Incumbent[]>();
  for (const [team, list] of base) {
    out.set(team, list.map((p) => {
      const next: Incumbent = { ...p };
      if (statusOf.has(p.id)) next.status = availability(statusOf.get(p.id));
      const weeks = usage[p.id];
      // A player with usage rows but none lately has a share of zero; one with no rows at all has no read.
      if (lastWeek > 0 && weeks) next.share = recentShare(p.pos, weeks, team, lastWeek, same) ?? 0;
      return next;
    }));
  }
  return out;
}
