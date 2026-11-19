/**
 * Scouting I/O: the monthly BB mock (one stored edition per sport per month),
 * past classes for the class rating, a league's side of it, and a prospect's
 * college numbers.
 *
 * Editions live in lab_cache (`bbmock:v1:<sport>:<YYYY-MM>`). An edition is
 * built once, the first time it's asked for that month (or by the nightly job),
 * and then never changes, so everyone sees the same mock all month.
 */
import type { Incumbent } from "./pro-draft";
import {
  buildMock, COLLEGE_SPORT, monthKey, rateClass, rosterNeeds, tankRead,
  type ClassPick, type MockEdition, type ProspectProfile, type ScoutingHub, type ScoutingLeague, type ScoutProspect, type ScoutSport, type TankRead,
} from "./scouting";

/* eslint-disable @typescript-eslint/no-explicit-any */
async function db() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin as any;
}

const editionKey = (sport: ScoutSport, month: string) => `bbmock:v1:${sport}:${month}`;
const memory = new Map<string, MockEdition>();
const building = new Map<string, Promise<MockEdition | null>>();

/** The prospect board with its scouting details. */
export async function scoutBoard(sport: ScoutSport, year: number): Promise<ScoutProspect[]> {
  const { data } = await (await db()).from("draft_prospects").select("*").eq("sport", sport).eq("draft_year", year).order("rank").limit(400);
  return ((data ?? []) as any[]).map((r) => {
    const info = (r.info ?? {}) as Record<string, unknown>;
    return {
      id: String(r.espn_id ?? `r${r.rank}`),
      rank: Number(r.rank),
      name: String(r.name),
      pos: String(r.position ?? "").toUpperCase(),
      school: String(r.school ?? ""),
      athleteId: typeof info["athleteId"] === "string" ? info["athleteId"] : null,
      grade: typeof info["grade"] === "number" ? info["grade"] : null,
      size: typeof info["size"] === "string" ? info["size"] : "",
      headshot: typeof info["headshot"] === "string" ? info["headshot"] : null,
    };
  });
}

/** Where every player went in a past draft (position, pick, grade). Stored for good once the draft is final. */
async function pastClass(sport: ScoutSport, year: number): Promise<ClassPick[] | null> {
  const key = `scoutclass:v1:${sport}:${year}`;
  const conn = await db();
  const { data } = await conn.from("lab_cache").select("payload").eq("key", key).maybeSingle();
  if (Array.isArray(data?.payload)) return data.payload as ClassPick[];
  const { espnJson } = await import("./espn-http.server");
  const { parseDraftFeed, PRO_DRAFT_PATH } = await import("./pro-draft");
  const raw = await espnJson<unknown>(`https://site.api.espn.com/apis/site/v2/sports/${PRO_DRAFT_PATH[sport]}/draft?season=${year}`, { timeoutMs: 9_000 });
  const d = raw ? parseDraftFeed(raw, sport) : null;
  if (!d || d.state !== "done") return null;
  const picks: ClassPick[] = d.picks.flatMap((p) => (p.player ? [{ pos: p.player.pos, overall: p.overall, grade: p.player.grade }] : []));
  if (picks.length < 20) return null;
  await conn.from("lab_cache").upsert({ key, payload: picks, built_at: new Date().toISOString() }, { onConflict: "key" }).then(() => null, () => null);
  return picks;
}

async function readEdition(sport: ScoutSport, month: string): Promise<MockEdition | null> {
  const key = editionKey(sport, month);
  const mem = memory.get(key);
  if (mem) return mem;
  const { data } = await (await db()).from("lab_cache").select("payload").eq("key", key).maybeSingle();
  const e = (data?.payload ?? null) as MockEdition | null;
  if (e?.picks?.length) memory.set(key, e);
  return e?.picks?.length ? e : null;
}

/** Months that have an edition for this sport, newest first. */
export async function listEditions(sport: ScoutSport): Promise<string[]> {
  const { data } = await (await db()).from("lab_cache").select("key").like("key", `bbmock:v1:${sport}:%`).order("key", { ascending: false }).limit(24);
  return ((data ?? []) as { key: string }[]).map((r) => r.key.split(":")[3] ?? "").filter(Boolean);
}

async function buildEdition(sport: ScoutSport, month: string): Promise<MockEdition | null> {
  const { getMockSetup } = await import("./real-mock.server");
  const setup = await getMockSetup(sport);
  const prospects = await scoutBoard(sport, setup.year);
  if (prospects.length < 20 || setup.teams.length < 4) return null;
  const [rosterMap, months, past] = await Promise.all([
    (await import("./pro-draft.server")).teamRosters(sport).catch(() => new Map<string, Incumbent[]>()),
    listEditions(sport).catch(() => [] as string[]),
    Promise.all([1, 2, 3, 4].map(async (back) => ({ year: setup.year - back, picks: await pastClass(sport, setup.year - back).catch(() => null) }))),
  ]);
  const canonical = sport === "nfl" ? (await import("./nfl-team-codes")).canonicalTeamCode : (c: string) => c.toUpperCase();
  const teams = setup.teams.map((t) => ({ ...t, code: canonical(t.code) }));
  const prevMonth = months.find((m) => m < month) ?? null;
  const previous = prevMonth ? await readEdition(sport, prevMonth).catch(() => null) : null;
  // Team needs for every position, when the draft feed already lists them for this class.
  const feedNeeds = new Map<string, string[]>();
  const feed = await (await import("./pro-draft.server")).getProDraft(sport).catch(() => null);
  if (feed && feed.draft.year === setup.year && feed.draft.state !== "done") {
    for (const t of feed.draft.teams) if (t.needs.length) feedNeeds.set(canonical(t.abbr), t.needs.filter((n) => !n.met).map((n) => n.pos));
  }
  const first = buildMock({ sport, year: setup.year, month, builtAt: new Date().toISOString(), teams, prospects, rosters: rosterMap, previous: previous?.year === setup.year ? previous : null, feedNeeds });
  if (!first) return null;
  // Rate the class on where this mock sends everyone, with board grades where the import has them.
  const current: ClassPick[] = first.picks.map((p) => ({ pos: p.prospect.pos, overall: p.overall, grade: p.prospect.grade }));
  const rating = rateClass(sport, current, past.filter((p): p is { year: number; picks: ClassPick[] } => Array.isArray(p.picks)));
  const edition: MockEdition = { ...first, rating };
  await (await db()).from("lab_cache").upsert({ key: editionKey(sport, month), payload: edition, built_at: edition.builtAt }, { onConflict: "key" }).then(() => null, () => null);
  memory.set(editionKey(sport, month), edition);
  return edition;
}

/** This month's edition (built on first ask), or an earlier month's as it was published. */
export async function getMockEdition(sport: ScoutSport, month?: string): Promise<MockEdition | null> {
  const now = monthKey();
  const want = month && /^\d{4}-\d{2}$/.test(month) && month <= now ? month : now;
  const have = await readEdition(sport, want).catch(() => null);
  if (have || want !== now) return have;
  const key = editionKey(sport, want);
  const running = building.get(key);
  if (running) return running;
  const run = buildEdition(sport, want)
    .catch((e: unknown) => { console.error("[scouting] mock build failed", sport, e instanceof Error ? e.message : e); return null; })
    .finally(() => building.delete(key));
  building.set(key, run);
  return run;
}

export async function scoutingHub(sport: ScoutSport, month?: string): Promise<ScoutingHub> {
  const { draftYear } = await import("./real-mock");
  const edition = await getMockEdition(sport, month);
  const year = edition?.year ?? draftYear(sport);
  const [editions, board] = await Promise.all([listEditions(sport).catch(() => [] as string[]), scoutBoard(sport, year).catch(() => [] as ScoutProspect[])]);
  return { sport, year, edition, editions, board: board.slice(0, 200) };
}

/* ---------------- One league's side ---------------- */

/** Caller checks membership. */
export async function scoutingLeague(leagueId: string, userId: string): Promise<ScoutingLeague> {
  const { draftLeagueContext, teamRosters } = await import("./pro-draft.server");
  const { isScoutSport } = await import("./scouting");
  const { isDailySport } = await import("./fantasy-sports");
  const ctx = await draftLeagueContext(leagueId, userId);
  const ranks = !ctx.dynasty ? null
    : isDailySport(ctx.sport) ? await (await import("./hoops-dynasty.server")).dailyDynastyRankings(leagueId, userId).catch(() => null)
    : await (await import("./dynasty-outlook.server")).dynastyRankings(leagueId, userId).catch(() => null);
  const row = ranks?.teams.find((t) => t.teamId === ctx.myTeamId) ?? null;
  const mine = Object.entries(ctx.owners).filter(([, team]) => team === ctx.myTeamId).map(([id]) => id);
  const myPicks = ctx.picks.filter((p) => p.teamId === ctx.myTeamId).map((p) => ({ id: p.id, round: p.round, slot: p.slot, own: p.originalTeamId === ctx.myTeamId }));
  let needs: string[] = [];
  let tank: TankRead | null = null;
  if (ctx.dynasty && ctx.myTeamId && isScoutSport(ctx.sport)) {
    const sport = ctx.sport;
    if (sport === "nfl") {
      const all = await teamRosters("nfl").catch(() => new Map<string, Incumbent[]>());
      const mineSet = new Set(mine);
      needs = rosterNeeds([...all.values()].flat().filter((p) => mineSet.has(p.id)), ctx.superflex);
    }
    if (row) {
      const edition = await getMockEdition(sport).catch(() => null);
      const own = myPicks.find((p) => p.round === 1 && p.own) ?? null;
      const order = edition ? [...edition.rookies].sort((a, b) => (ctx.superflex ? b.scoreSf - a.scoreSf : b.score - a.score)) : [];
      const target = own?.slot && edition?.year === ctx.nextClass ? order[own.slot - 1]?.name ?? null : null;
      tank = tankRead({ tier: edition?.year === ctx.nextClass ? edition?.rating?.tier ?? null : null, teams: Math.max(2, ctx.teams.length), nowRank: row.nowRank, futureRank: row.futureRank, ownsFirst: Boolean(own), slot: own?.slot ?? null, target });
    }
  }
  return {
    leagueId, leagueName: ctx.leagueName, sport: ctx.sport, superflex: ctx.superflex, teams: ctx.teams.length, myTeamId: ctx.myTeamId,
    nextClass: ctx.nextClass, nowRank: row?.nowRank ?? null, futureRank: row?.futureRank ?? null, window: row?.window ?? null,
    picks: myPicks, needs, mine, tank,
  };
}

/* ---------------- A prospect's college numbers ---------------- */

export async function prospectProfile(sport: ScoutSport, athleteId: string): Promise<ProspectProfile | null> {
  const college = COLLEGE_SPORT[sport];
  if (!college || !/^\d{3,12}$/.test(athleteId)) return null;
  const { durableFeed } = await import("./lab-cache.server");
  return durableFeed<ProspectProfile | null>(`prospect:v1:${college}:${athleteId}`, 24 * 3_600_000, 14 * 86_400_000, async () => {
    const page = await (await import("./sports-players.server")).getPlayerPage(college as never, athleteId);
    if (!page) throw new Error("No college page for this player.");
    return {
      headshot: page.profile.headshot, height: page.profile.height, weight: page.profile.weight, age: page.profile.age,
      classYear: page.profile.experience, birthPlace: page.profile.birthPlace,
      season: page.season ? { title: page.season.title, labels: page.season.labels, values: page.season.values } : null,
      career: page.career ? { title: page.career.title, labels: page.career.labels, rows: page.career.rows.slice(-5) } : null,
    };
  }).catch(() => null);
}

/* ---------------- Nightly upkeep ---------------- */

/**
 * Called from the nightly cleanup: refreshes one sport's board a night (only
 * boards that came from the import, never one the site admin pasted, and only
 * when it's over six days old), then makes sure this month's editions exist.
 */
export async function scoutingNightly(): Promise<string> {
  const { SCOUT_SPORTS } = await import("./scouting");
  const { draftYear } = await import("./real-mock");
  const sport = SCOUT_SPORTS[new Date().getUTCDate() % SCOUT_SPORTS.length]!;
  const year = draftYear(sport);
  const { data } = await (await db()).from("draft_prospects").select("source, updated_at").eq("sport", sport).eq("draft_year", year).order("rank").limit(1).maybeSingle();
  let imported = "kept";
  if (!data || (data.source === "espn" && Date.now() - new Date(data.updated_at as string).getTime() > 6 * 86_400_000)) {
    const r = await (await import("./real-mock.server")).importFromEspn(sport, year).catch(() => ({ imported: 0 }));
    imported = `imported ${r.imported}`;
  }
  let built = 0;
  for (const s of SCOUT_SPORTS) if (await getMockEdition(s).catch(() => null)) built++;
  return `${sport} board ${imported}; ${built} editions ready`;
}
