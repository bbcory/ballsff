/**
 * Scouting I/O: the weekly BB mock (one stored edition per sport per week),
 * past classes for the class rating, a league's side of it, and a prospect's
 * college numbers.
 *
 * Editions live in lab_cache (`bbmock:v5:<sport>:<key>`; key = the Tuesday the
 * week starts, "2026-12-01"; editions before Dec 2026 were monthly, "2026-11",
 * and stay readable as history). An edition is built once, the first time it's
 * asked for that week (or by the nightly job), and then stays as published, so
 * everyone sees the same mock all week. Only the site admin can rebuild one.
 */
import type { Incumbent } from "./pro-draft";
import {
  buildMock, MOCK_RULES, COLLEGE_SPORT, isEditionKey, leagueMockDigest, previousEdition, rateClass, rosterNeeds, tankRead, weekKey,
  type LeagueMockChange,
  type ClassPick, type LeagueRookieMock, type MockEdition, type ProspectProfile, type ScoutingHub, type ScoutingLeague, type ScoutProspect, type ScoutSport, type TankRead,
  type RecentPick,
} from "./scouting";

/* eslint-disable @typescript-eslint/no-explicit-any */
async function db() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin as any;
}

// v2: editions before the board-rank fix (boards ordered by position rank) are not read.
const editionKey = (sport: ScoutSport, month: string) => `bbmock:v5:${sport}:${month}`;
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

const ESPN_NFL: Record<string, string> = { 1: "ATL", 2: "BUF", 3: "CHI", 4: "CIN", 5: "CLE", 6: "DAL", 7: "DEN", 8: "DET", 9: "GB", 10: "TEN", 11: "IND", 12: "KC", 13: "LV", 14: "LAR", 15: "MIA", 16: "MIN", 17: "NE", 18: "NO", 19: "NYG", 20: "NYJ", 21: "PHI", 22: "ARI", 23: "PIT", 24: "LAC", 25: "SF", 26: "SEA", 27: "TB", 28: "WSH", 29: "CAR", 30: "JAX", 33: "BAL", 34: "HOU" };

/**
 * What each team spent its first two rounds on in the last two drafts (football). The mock
 * uses it so a team that just drafted a quarterback early doesn't take another. Kept once
 * both drafts are read; an unreadable draft just leaves that year out.
 */
async function recentPicks(sport: ScoutSport, year: number): Promise<Map<string, RecentPick[]>> {
  const out = new Map<string, RecentPick[]>();
  if (sport !== "nfl") return out;
  const key = `recentpicks:v1:${sport}:${year}`;
  const conn = await db();
  const { data } = await conn.from("lab_cache").select("payload").eq("key", key).maybeSingle();
  let rows = (Array.isArray(data?.payload) ? data.payload : null) as (RecentPick & { team: string })[] | null;
  if (!rows) {
    const { espnJson } = await import("./espn-http.server");
    const { parseDraftFeed, PRO_DRAFT_PATH } = await import("./pro-draft");
    const { canonicalTeamCode } = await import("./nfl-team-codes");
    rows = [];
    let complete = true;
    for (const back of [1, 2]) {
      const raw = await espnJson<unknown>(`https://site.api.espn.com/apis/site/v2/sports/${PRO_DRAFT_PATH[sport]}/draft?season=${year - back}`, { timeoutMs: 9_000 }).catch(() => null);
      const d = raw ? parseDraftFeed(raw, sport) : null;
      if (!d || d.state !== "done") { complete = false; continue; }
      const abbr = new Map(d.teams.map((t) => [t.id, t.abbr]));
      for (const p of d.picks) {
        if (!p.player || p.round > 2) continue;
        const code = abbr.get(p.teamId) || ESPN_NFL[p.teamId];
        if (code) rows.push({ team: canonicalTeamCode(code), pos: p.player.pos, round: p.round, overall: p.overall, back, name: p.player.name });
      }
    }
    if (complete && rows.length >= 100) await conn.from("lab_cache").upsert({ key, payload: rows, built_at: new Date().toISOString() }, { onConflict: "key" }).then(() => null, () => null);
  }
  for (const r of rows) (out.get(r.team) ?? (out.set(r.team, []), out.get(r.team)!)).push({ pos: r.pos, round: r.round, overall: r.overall, back: r.back, name: r.name });
  return out;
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

/** The newest edition already stored, without building one. For readers that must never wait on a build. */
export async function latestStoredEdition(sport: ScoutSport): Promise<MockEdition | null> {
  const keys = await listEditions(sport).catch(() => [] as string[]);
  return keys[0] ? readEdition(sport, keys[0]).catch(() => null) : null;
}

/** Editions this sport has (week keys, and month keys from before Dec 2026), newest first. */
export async function listEditions(sport: ScoutSport): Promise<string[]> {
  const { data } = await (await db()).from("lab_cache").select("key").like("key", `bbmock:v5:${sport}:%`).order("key", { ascending: false }).limit(24);
  return ((data ?? []) as { key: string }[]).map((r) => r.key.split(":")[3] ?? "").filter(Boolean);
}

/** Why the last build of a sport's mock came up empty (shown to the site admin on the screen). */
const whyNot = new Map<ScoutSport, string>();
const whyKey = (sport: ScoutSport) => `bbmock:why:${sport}`;
/** The recorded reason, from this server instance or the saved copy (any instance may have tried the build). */
export async function mockWhyNot(sport: ScoutSport): Promise<string | null> {
  const mem = whyNot.get(sport);
  if (mem) return mem;
  try {
    const { data } = await (await db()).from("lab_cache").select("payload, built_at").eq("key", whyKey(sport)).maybeSingle();
    const p = (data?.payload ?? null) as { why?: string } | null;
    return p?.why ? `${p.why} (${new Date(data!.built_at as string).toISOString().slice(0, 16).replace("T", " ")} UTC)` : null;
  } catch {
    return null;
  }
}
async function saveWhy(sport: ScoutSport, why: string) {
  whyNot.set(sport, why);
  await (await db()).from("lab_cache").upsert({ key: whyKey(sport), payload: { why }, built_at: new Date().toISOString() }, { onConflict: "key" }).then(() => null, () => null);
}

/** Resolve with `fallback` if `work` takes longer than `ms`: optional extras must never hold up a mock. */
function within<T>(work: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([work.catch(() => fallback), new Promise<T>((r) => setTimeout(() => r(fallback), ms))]);
}

async function buildEdition(sport: ScoutSport, month: string): Promise<MockEdition | null> {
  const real = await import("./real-mock.server");
  const setup = await real.getMockSetup(sport);
  const stop = async (why: string) => { await saveWhy(sport, why); console.error("[scouting] no mock", sport, why); return null; };
  // A board imported before the rank fix is ordered by position rank. Never publish from it:
  // re-import first (boards the site admin pasted are left alone).
  const { data: head } = await (await db()).from("draft_prospects").select("source").eq("sport", sport).eq("draft_year", setup.year).order("rank").limit(1).maybeSingle();
  if (head?.source === "espn") {
    let fail = "";
    const r = await real.importFromEspn(sport, setup.year).catch((e: unknown) => { fail = e instanceof Error ? e.message : String(e); return { imported: 0, listed: 0, read: 0, note: "" }; });
    // The feed can be unreachable from the server: fall back to the board order kept with the app.
    const seeded = r.imported ? 0 : await real.reorderFromSeed(sport, setup.year).catch((e: unknown) => { fail = `${fail || r.note || ""}; re-ordering from the saved order also failed: ${e instanceof Error ? e.message : String(e)}`; return 0; });
    if (!r.imported && !seeded) return stop(`The ${setup.year} board needs a fresh import (the saved one is in the old order) and the import didn't finish: ${fail || r.note || `${r.read} of ${r.listed} prospects read`}. No saved order for this class matched the board either.`);
  }
  let prospects = await scoutBoard(sport, setup.year);
  if (prospects.length < 20) {
    // No usable board: import it here (getMockSetup only tries twice a day per server instance).
    let fail = "";
    const r = await real.importFromEspn(sport, setup.year).catch((e: unknown) => { fail = e instanceof Error ? e.message : String(e); return { imported: 0, listed: 0, read: 0, note: "" }; });
    if (r.imported) prospects = await scoutBoard(sport, setup.year);
    if (prospects.length < 20) return stop(`The ${setup.year} prospect board has ${prospects.length} players (20 needed). Import: ${fail || r.note || `${r.read} of ${r.listed} read`}.`);
  }
  if (setup.teams.length < 4) return stop(`Standings came back with ${setup.teams.length} teams.`);
  const [rosterMap, months, past] = await Promise.all([
    within(sport === "nfl"
      // The mock reads who holds each job (health + recent work), not value alone; if that longer read is slow, value-only rosters stand in.
      ? (await import("./pro-draft.server")).teamRostersWithRoles().catch(async () => (await import("./pro-draft.server")).teamRosters(sport))
      : (await import("./pro-draft.server")).teamRosters(sport), 20_000, new Map<string, Incumbent[]>()),
    listEditions(sport).catch(() => [] as string[]),
    // Past classes only feed the class rating; a slow read just means "no rating yet".
    Promise.all([1, 2, 3, 4].map(async (back) => ({ year: setup.year - back, picks: await within(pastClass(sport, setup.year - back), 6_000, null) }))),
  ]);
  // Landing reads are written from each team's current players. Without them the mock would
  // call every depth chart empty, and an edition is kept for good once written: don't write one.
  if ((sport === "nfl" || sport === "nba") && rosterMap.size < setup.teams.length * 0.8) return stop(`Only ${rosterMap.size} of ${setup.teams.length} teams' current players loaded, so landing reads would be wrong. Try again in a minute.`);
  const canonical = sport === "nfl" ? (await import("./nfl-team-codes")).canonicalTeamCode : (c: string) => c.toUpperCase();
  const teams = setup.teams.map((t) => ({ ...t, code: canonical(t.code) }));
  const prevMonth = previousEdition(months, month);
  const previous = prevMonth ? await readEdition(sport, prevMonth).catch(() => null) : null;
  // Team needs for every position, when the draft feed already lists them for this class.
  const feedNeeds = new Map<string, string[]>();
  const feed = await within((await import("./pro-draft.server")).getProDraft(sport), 6_000, null);
  if (feed && feed.draft?.year === setup.year && feed.draft.state !== "done") {
    for (const t of feed.draft.teams ?? []) if (t.needs?.length) feedNeeds.set(canonical(t.abbr), t.needs.filter((n) => !n.met).map((n) => n.pos));
  }
  const recent = await within(recentPicks(sport, setup.year), 12_000, new Map<string, RecentPick[]>());
  // Without it the mock sends quarterbacks to teams that just drafted one, and editions are permanent.
  if (sport === "nfl" && recent.size < 20) return stop(`The last two drafts didn't load (${recent.size} teams read), so team needs would be wrong. Try again in a minute.`);
  const first = buildMock({ sport, year: setup.year, month, builtAt: new Date().toISOString(), teams, prospects, rosters: rosterMap, previous: previous?.year === setup.year ? previous : null, feedNeeds, recent });
  if (!first) return stop(`The mock couldn't be laid out from ${prospects.length} prospects and ${teams.length} teams.`);
  whyNot.delete(sport);
  // Rate the class on where this mock sends everyone, with board grades where the import has them.
  const current: ClassPick[] = first.picks.map((p) => ({ pos: p.prospect.pos, overall: p.overall, grade: p.prospect.grade }));
  const rating = rateClass(sport, current, past.filter((p): p is { year: number; picks: ClassPick[] } => Array.isArray(p.picks)));
  const edition: MockEdition = { ...first, rating, rules: MOCK_RULES };
  await (await db()).from("lab_cache").upsert({ key: editionKey(sport, month), payload: edition, built_at: edition.builtAt }, { onConflict: "key" }).then(() => null, () => null);
  memory.set(editionKey(sport, month), edition);
  return edition;
}

/** This week's edition (built on first ask), or an earlier one as it was published. */
export async function getMockEdition(sport: ScoutSport, month?: string): Promise<MockEdition | null> {
  const now = weekKey();
  const want = month && isEditionKey(month) && month <= now ? month : now;
  const have = await readEdition(sport, want).catch(() => null);
  // This week's edition built under older rules is rebuilt once (a fixed rule should not wait a week to show).
  const stale = have != null && want === now && (have.rules ?? 1) < MOCK_RULES;
  if ((have && !stale) || want !== now) return have;
  const key = editionKey(sport, want);
  const running = building.get(key);
  if (running) return running;
  const run = buildEdition(sport, want)
    .catch(async (e: unknown) => { await saveWhy(sport, `The build stopped with an error: ${e instanceof Error ? e.message : String(e)}`).catch(() => undefined); console.error("[scouting] mock build failed", sport, e instanceof Error ? e.message : e); return null; })
    // A week whose build didn't go through shows the last edition that did, never an empty screen.
    .then(async (built) => built ?? have ?? (await listEditions(sport).then((keys) => (keys[0] ? readEdition(sport, keys[0]) : null)).catch(() => null)))
    .finally(() => building.delete(key));
  building.set(key, run);
  return run;
}

export async function scoutingHub(sport: ScoutSport, month?: string): Promise<ScoutingHub> {
  const { draftYear } = await import("./real-mock");
  const edition = await getMockEdition(sport, month);
  const year = edition?.year ?? draftYear(sport);
  const [editions, board] = await Promise.all([listEditions(sport).catch(() => [] as string[]), scoutBoard(sport, year).catch(() => [] as ScoutProspect[])]);
  return { sport, year, edition, editions, board: board.slice(0, 200), ...(edition ? {} : { why: (await mockWhyNot(sport)) ?? `No reason recorded. Board: ${board.length} players for ${year}.` }) };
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

/**
 * The league's rookie draft as it projects today: each next-class pick in order,
 * the team holding it and the rookie this week's mock puts there. Caller checks membership.
 */
export async function leagueRookieMock(leagueId: string, userId: string): Promise<LeagueRookieMock> {
  const { draftLeagueContext } = await import("./pro-draft.server");
  const { isScoutSport } = await import("./scouting");
  const { isDailySport } = await import("./fantasy-sports");
  const ctx = await draftLeagueContext(leagueId, userId);
  const teams = Math.max(2, ctx.teams.length);
  const name = (id: string) => ctx.teams.find((t) => t.id === id)?.name ?? "Team";
  const daily = isDailySport(ctx.sport);
  let rule = "";
  const record = new Map<string, string>();
  if (ctx.dynasty && !daily) {
    const conn = await db();
    const { data: s } = await conn.from("league_settings").select("dynasty_json").eq("league_id", leagueId).maybeSingle();
    const { clampDynasty, normalizeDynasty, ORDER_RULE_LABELS } = await import("./dynasty");
    rule = ORDER_RULE_LABELS[clampDynasty(normalizeDynasty(s?.dynasty_json)).orderRule] ?? "";
    const st = await (await import("./lineup.server")).getStandings(leagueId).catch(() => null);
    ((st?.standings ?? []) as { id: string; wins: number; losses: number; ties: number }[]).forEach((t, i) => {
      if (t.wins + t.losses + t.ties > 0) record.set(t.id, `${t.wins}-${t.losses}${t.ties ? `-${t.ties}` : ""}, ${i + 1} of ${teams} in the standings`);
    });
  }
  const edition = ctx.dynasty && isScoutSport(ctx.sport) ? await getMockEdition(ctx.sport).catch(() => null) : null;
  const same = Boolean(edition && edition.year === ctx.nextClass);
  const order = same ? [...edition!.rookies].sort((a, b) => (ctx.superflex ? b.scoreSf - a.scoreSf : b.score - a.score)) : [];
  // Later rounds run past the mock: fill them from the board, in board order.
  const beyond = new Map<string, number>();
  if (same && isScoutSport(ctx.sport)) {
    const { FANTASY_POS } = await import("./pro-draft");
    const fantasy = FANTASY_POS[ctx.sport];
    const have = new Set(order.map((r) => r.id));
    for (const b of await scoutBoard(ctx.sport, edition!.year).catch(() => [])) {
      if (have.has(b.id) || (fantasy && !fantasy.includes(b.pos))) continue;
      beyond.set(b.id, b.rank);
      order.push({ id: b.id, name: b.name, pos: b.pos, school: b.school, overall: 0, team: b.school, score: 0, scoreSf: 0, grade: null, label: "Outside the mock" });
    }
  }
  const boardById = new Map((same && isScoutSport(ctx.sport) ? await scoutBoard(ctx.sport, edition!.year).catch(() => [] as ScoutProspect[]) : []).map((b) => [b.id, b]));
  const { rookieMockNotes } = await import("./scouting");
  const byId = new Map((same ? edition!.picks : []).map((p) => [p.prospect.id, p]));
  // Rank at his position and the next player there, by board rank, among everyone in the mock.
  const byPos = new Map<string, { id: string; name: string; rank: number }[]>();
  for (const p of byId.values()) (byPos.get(p.prospect.pos) ?? (byPos.set(p.prospect.pos, []), byPos.get(p.prospect.pos)!)).push({ id: p.prospect.id, name: p.prospect.name, rank: p.prospect.rank });
  for (const list of byPos.values()) list.sort((x, y) => x.rank - y.rank);
  // Each fantasy team's thin positions (football), so close calls can lean toward need.
  const needsByTeam = new Map<string, string[]>();
  if (same && ctx.sport === "nfl") {
    const all = [...(await (await import("./pro-draft.server")).teamRosters("nfl").catch(() => new Map<string, Incumbent[]>())).values()].flat();
    const { rosterNeeds } = await import("./scouting");
    for (const t of ctx.teams) needsByTeam.set(t.id, rosterNeeds(all.filter((pl) => ctx.owners[pl.id] === t.id), ctx.superflex));
  }
  const { simulateRookieDraft } = await import("./scouting");
  const slotted = ctx.picks.filter((p) => p.slot != null).sort((x, y) => x.round - y.round || x.slot! - y.slot!);
  const sim = simulateRookieDraft(order, slotted.map((p) => ({ needs: needsByTeam.get(p.teamId) ?? [] })), (r) => (ctx.superflex ? r.scoreSf : r.score));
  const simBy = new Map(slotted.map((p, i) => [p.id, sim[i]!]));
  const rows = ctx.picks.map((p) => {
    const hit = simBy.get(p.id) ?? null;
    const label = p.slot != null ? `${p.round}.${String(p.slot).padStart(2, "0")}` : `R${p.round}`;
    return { p, r: hit?.chosen ?? null, passed: hit?.passed ?? null, next: hit?.next ?? [], label };
  });
  const notes = rookieMockNotes(rows.map(({ p, r, passed, next: after, label }) => {
    const mp = r ? byId.get(r.id) : undefined;
    const list = mp ? byPos.get(mp.prospect.pos) ?? [] : [];
    const at = mp ? list.findIndex((x) => x.id === mp.prospect.id) : -1;
    const next = at >= 0 ? list[at + 1] : undefined;
    return {
      label, round: p.round, final: p.final, slotKnown: p.slot != null, holder: name(p.teamId), orig: name(p.originalTeamId), traded: p.originalTeamId !== p.teamId,
      record: record.get(p.originalTeamId) ?? null,
      rookie: r && mp ? { name: r.name, pos: r.pos, boardRank: mp.prospect.rank, posRank: at + 1, nflTeam: mp.team.name, nflPick: mp.overall, landing: mp.read.label, landingLine: mp.read.lines[0] ?? "" } : null,
      nextSamePos: next ? { name: next.name, boardRank: next.rank } : null,
      fallback: after.map((x) => `${x.name} (${x.pos})`),
      needOver: passed ? { name: passed.name, pos: passed.pos } : null,
    };
  }), { superflex: ctx.superflex, seed: `${leagueId}:${edition?.month ?? ""}` });
  const { prospectGrade } = await import("./scouting");
  const bestScore = Math.max(0, ...order.map((r) => (ctx.superflex ? r.scoreSf : r.score)));
  const picks = rows.map(({ p, r, label }, i) => ({
    pickId: p.id, round: p.round, slot: p.slot, label, final: p.final, teamId: p.teamId, teamName: name(p.teamId), originalTeamName: name(p.originalTeamId),
    traded: p.originalTeamId !== p.teamId, mine: p.teamId === ctx.myTeamId,
    rookie: r ? (() => {
      const mp = byId.get(r.id);
      const b = boardById.get(r.id);
      const at = mp ? (byPos.get(mp.prospect.pos) ?? []).findIndex((x) => x.id === r.id) : -1;
      return {
        id: String(r.id), name: r.name, pos: r.pos, team: r.team, grade: r.grade, label: r.label,
        prospectGrade: prospectGrade(ctx.superflex ? r.scoreSf : r.score, bestScore),
        school: r.school || b?.school || "", headshot: mp?.prospect.headshot ?? b?.headshot ?? null, size: mp?.prospect.size ?? b?.size ?? "",
        boardRank: mp?.prospect.rank ?? b?.rank ?? null, posRank: at >= 0 ? at + 1 : null,
        nflPick: mp?.overall ?? null, nflTeam: mp?.team.name ?? null,
        landing: mp?.read.lines[0] ?? "",
      };
    })() : null,
    needs: needsByTeam.get(p.teamId) ?? [],
    fillsNeed: Boolean(r && (needsByTeam.get(p.teamId) ?? []).includes(r.pos)),
    record: record.get(p.originalTeamId) ?? null,
    why: [
      ...(r && beyond.has(r.id) ? [`${r.name} (${r.pos}, ${r.school}) is No. ${beyond.get(r.id)} on the board and goes after this week's mock ends, so he has no landing spot yet.`] : []),
      ...(notes[i] ?? []),
      ...(!r && p.slot != null && !same ? [`The ${ctx.nextClass ?? "next"} class doesn't have a mock yet, so no player is attached.`] : []),
    ],
  }));
  const why = same || !isScoutSport(ctx.sport) ? undefined
    : edition ? `This week's mock is for the ${edition.year} class and your league's next rookie class is ${ctx.nextClass ?? "not set"}.`
    : (await mockWhyNot(ctx.sport)) ?? "No reason recorded yet.";
  // What the new edition changed for this league: the same picks and rosters, run with the
  // players as the edition before had them. Only the mock differs, so every change is the mock's.
  const since = same ? edition!.prev ?? null : null;
  const changes: LeagueMockChange[] = [];
  const before = since && isScoutSport(ctx.sport) ? await readEdition(ctx.sport, since).catch(() => null) : null;
  if (before && before.year === edition!.year) {
    const prevOrder = [...before.rookies].sort((a, b) => (ctx.superflex ? b.scoreSf - a.scoreSf : b.score - a.score));
    const prevSim = simulateRookieDraft(prevOrder, slotted.map((p) => ({ needs: needsByTeam.get(p.teamId) ?? [] })), (r) => (ctx.superflex ? r.scoreSf : r.score));
    const nowAt = new Map(slotted.flatMap((p, i) => (sim[i]?.chosen ? [[sim[i]!.chosen!.id, `${p.round}.${String(p.slot).padStart(2, "0")}`] as const] : [])));
    slotted.forEach((p, i) => {
      const now = sim[i]?.chosen, was = prevSim[i]?.chosen;
      if (p.round > 2 || !now || !was || now.id === was.id) return;
      changes.push({ label: `${p.round}.${String(p.slot).padStart(2, "0")}`, teamName: name(p.teamId), mine: p.teamId === ctx.myTeamId, now: { name: now.name, pos: now.pos }, was: { name: was.name, pos: was.pos }, wasNow: nowAt.get(was.id) ?? null });
    });
  }
  const digest = same ? leagueMockDigest(picks, changes, before ? since : null) : [];
  return { leagueId, nextClass: ctx.nextClass, month: same ? edition!.month : null, rule, picks, since: before ? since : null, changes, digest, ...(why ? { why } : {}) };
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
 * Called from the nightly cleanup. Two jobs:
 * 1. Keep the boards fresh. Boards that came from the import (never one the site admin
 *    pasted) are refreshed once they are over four days old, stalest first. An import is
 *    resumable and reads 60 prospects a call, so a night gives one sport two calls; a big
 *    board finishes over two or three nights and stays the stalest (so it is picked again)
 *    until it is saved. A sport whose list won't load is skipped so it can't hold up the rest.
 * 2. Make sure this week's editions exist (the week turns over Tuesday, Eastern).
 */
export async function scoutingNightly(): Promise<string> {
  const { SCOUT_SPORTS } = await import("./scouting");
  const { draftYear } = await import("./real-mock");
  const conn = await db();
  const heads = await Promise.all(SCOUT_SPORTS.map(async (sport) => {
    const year = draftYear(sport);
    const { data } = await conn.from("draft_prospects").select("source, updated_at").eq("sport", sport).eq("draft_year", year).order("rank").limit(1).maybeSingle();
    const age = data?.updated_at ? Date.now() - new Date(data.updated_at as string).getTime() : Infinity;
    const ours = !data || data.source === "espn" || data.source === "espn-v2";
    return { sport, year, age, due: ours && (!data || data.source === "espn" || age > 4 * 86_400_000) };
  }));
  let imported = "boards kept";
  for (const h of heads.filter((x) => x.due).sort((a, b) => b.age - a.age)) {
    const real = await import("./real-mock.server");
    const first = await real.importFromEspn(h.sport, h.year).catch(() => ({ imported: 0, listed: 0, read: 0 }));
    if (!first.listed) continue;
    const last = first.imported ? first : await real.importFromEspn(h.sport, h.year).catch(() => first);
    imported = last.imported ? `${h.sport} board refreshed (${last.imported})` : `${h.sport} board ${last.read} of ${last.listed} read`;
    break;
  }
  let built = 0;
  for (const s of SCOUT_SPORTS) if (await getMockEdition(s).catch(() => null)) built++;
  return `${imported}; ${built} editions ready for ${weekKey()}`;
}

/**
 * Site admin: build this week's mock now and say what happened. With `force` an edition
 * that is already out is built again from today's order, board and rosters and replaced
 * (the build is deterministic, so it only changes if those did).
 */
export async function retryMock(sport: ScoutSport, force = false): Promise<{ ok: boolean; message: string }> {
  const key = editionKey(sport, weekKey());
  building.delete(key);
  if (force) memory.delete(key);
  const edition = force
    ? await buildEdition(sport, weekKey()).catch(async (e: unknown) => { await saveWhy(sport, `The build stopped with an error: ${e instanceof Error ? e.message : String(e)}`).catch(() => undefined); return null; })
    : await getMockEdition(sport);
  if (edition) return { ok: true, message: `Built: ${edition.picks.length} picks for the ${edition.year} class${edition.summary ? `. ${edition.summary.headline}.` : "."}` };
  return { ok: false, message: (await mockWhyNot(sport)) ?? "It didn't build and no reason was recorded." };
}
