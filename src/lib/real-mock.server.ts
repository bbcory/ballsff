/**
 * Real-draft mocks I/O: the order from current standings, the prospect board
 * from draft_prospects (ESPN's draft board import, or a board the site admin
 * pastes in). Nothing about a user's mock is stored on the server.
 */
import { draftYear, parseBoard, type MockSport, type MockTeam, type Prospect } from "./real-mock";

/* eslint-disable @typescript-eslint/no-explicit-any */
async function db() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin as any;
}

const lastImport = new Map<string, number>();

export async function getMockSetup(sport: MockSport) {
  const year = draftYear(sport);
  const { listStandings } = await import("./sports-scores.server");
  const { groups } = await listStandings(sport as never).catch(() => ({ groups: [] as any[] }));
  const seen = new Map<string, MockTeam>();
  for (const g of groups as any[]) for (const t of g.teams ?? []) {
    if (!t.code || seen.has(t.code)) continue;
    seen.set(t.code, { code: t.code, name: t.name, logo: t.logo, winPct: Number(t.winPct ?? 0), diff: Number(t.pointsFor ?? 0) - Number(t.pointsAgainst ?? 0) });
  }
  let prospects = await readBoard(sport, year);
  const key = `${sport}:${year}`;
  if (prospects.length < 20 && Date.now() - (lastImport.get(key) ?? 0) > 12 * 3_600_000) {
    lastImport.set(key, Date.now());
    await importFromEspn(sport, year).catch((e) => console.error("prospect import", e));
    prospects = await readBoard(sport, year);
  }
  return { sport, year, teams: [...seen.values()], prospects };
}

async function readBoard(sport: MockSport, year: number): Promise<Prospect[]> {
  const { data } = await (await db()).from("draft_prospects").select("rank, name, position, school, espn_id").eq("sport", sport).eq("draft_year", year).order("rank").limit(600);
  return ((data ?? []) as any[]).map((r) => ({ id: String(r.espn_id ?? `r${r.rank}`), rank: r.rank, name: r.name, position: r.position, school: r.school }));
}

const LEAGUE_PATH: Record<MockSport, [string, string]> = { nfl: ["football", "nfl"], nba: ["basketball", "nba"], nhl: ["hockey", "nhl"], mlb: ["baseball", "mlb"] };

type ImportRow = { name: string; position: string; school: string; espnId: string; rank: number | null; info: Record<string, unknown> };

/**
 * ESPN's draft board for the year: the athletes list, each resolved for name,
 * position, school and rank.
 *
 * Every prospect is its own read, and the provider throttles bursts from data
 * centres, so this works in small groups and REMEMBERS what it has read
 * (lab_cache `prospect-import:v1:<sport>:<year>`): a run that gets cut short
 * is picked up by the next one instead of starting over. The board is saved
 * once nine in ten of the listed prospects are in hand.
 */
export async function importFromEspn(sport: MockSport, year: number): Promise<{ imported: number; listed: number; read: number; note?: string }> {
  const { espnJsonAny } = await import("./espn-http.server");
  const [group, league] = LEAGUE_PATH[sport];
  const base = `https://sports.core.api.espn.com/v2/sports/${group}/leagues/${league}/seasons/${year}/draft`;
  const list = await espnJsonAny<any>([`${base}/athletes?limit=500`]).catch(() => null);
  if (!list) return { imported: 0, listed: 0, read: 0, note: "the prospect list didn't load" };
  const refs: string[] = ((list?.items ?? []) as any[]).map((i) => String(i.$ref ?? "").replace(/^http:/, "https:")).filter(Boolean).slice(0, 400);
  if (!refs.length) return { imported: 0, listed: 0, read: 0, note: "the provider lists no prospects for this class yet" };
  const conn = await db();
  const key = `prospect-import:v1:${sport}:${year}`;
  const have = new Map<string, ImportRow>();
  try {
    const { data } = await conn.from("lab_cache").select("payload, built_at").eq("key", key).maybeSingle();
    const fresh = data?.built_at && Date.now() - new Date(data.built_at as string).getTime() < 4 * 86_400_000;
    if (fresh) for (const [ref, row] of Object.entries((data!.payload ?? {}) as Record<string, ImportRow>)) have.set(ref, row);
  } catch {
    /* no saved progress: start from nothing */
  }
  const missing = refs.filter((r) => !have.has(r)).slice(0, 60);
  let failed = 0;
  for (let i = 0; i < missing.length; i += 6) {
    const group6 = missing.slice(i, i + 6);
    const part = await Promise.all(group6.map(async (url) => (await espnJsonAny<any>([url], { timeoutMs: 7_000 }).catch(() => null)) ?? (await espnJsonAny<any>([url], { timeoutMs: 7_000 }).catch(() => null))));
    part.forEach((a, k) => {
      const name = String(a?.displayName ?? a?.fullName ?? "").trim();
      if (!a || !name) { failed++; return; }
      const attrs = (a.attributes ?? []) as { name?: string; value?: unknown; displayValue?: string }[];
      const rank = overallRank(a, attrs);
      have.set(group6[k]!, {
        name, position: String(a.position?.abbreviation ?? a.position?.name ?? "").toUpperCase().slice(0, 6),
        school: String(a.college?.shortName ?? a.college?.name ?? a.team?.shortDisplayName ?? a.team?.location ?? ""),
        espnId: String(a.id ?? ""), rank: Number.isFinite(rank) && rank > 0 ? rank : null,
        info: prospectInfo(a, attrs),
      });
    });
    // A whole group refused means the provider is pushing back: stop and let the next run carry on.
    if (part.every((a) => !a)) break;
  }
  if (missing.length) await conn.from("lab_cache").upsert({ key, payload: Object.fromEntries(have), built_at: new Date().toISOString() }, { onConflict: "key" }).then(() => null, () => null);
  const rows = refs.flatMap((r, order) => { const row = have.get(r); return row ? [{ ...row, order }] : []; });
  const need = Math.max(20, Math.ceil(refs.length * 0.9));
  if (rows.length < Math.min(need, refs.length)) return { imported: 0, listed: refs.length, read: rows.length, note: `${rows.length} of ${refs.length} prospects read so far${failed ? ` (${failed} reads refused this time)` : ""}; the next try carries on from here` };
  rows.sort((a, b) => (a.rank ?? 9999) - (b.rank ?? 9999) || a.order - b.order);
  await saveBoard(sport, year, rows.map((r, i) => ({ rank: i + 1, name: r.name, position: r.position, school: r.school, espn_id: r.espnId || null, info: r.info })), BOARD_SOURCE);
  return { imported: rows.length, listed: refs.length, read: rows.length };
}

/** Marks boards imported with the overall-rank fix (older "espn" boards were ordered by position rank). */
export const BOARD_SOURCE = "espn-v2";

/**
 * A prospect's rank on the whole board. The feed's attribute named "rank" is his rank
 * at his POSITION (abbreviation "POS RK"); the board rank is the one named "overall".
 * Reading "rank" put every position's No. 1 at the top of the board (kickers included).
 */
export function overallRank(a: any, attrs: { name?: string; abbreviation?: string; displayName?: string; value?: unknown; displayValue?: string }[]): number {
  const num = (x: { value?: unknown; displayValue?: string } | undefined) => Number(x?.value ?? x?.displayValue ?? NaN);
  const named = attrs.find((x) => /^overall/i.test(String(x.name ?? ""))) ?? attrs.find((x) => /overall/i.test(`${x.displayName ?? ""} ${x.abbreviation ?? ""}`));
  const loose = attrs.find((x) => /rank/i.test(String(x.name ?? "")) && !/pos/i.test(`${x.name ?? ""} ${x.abbreviation ?? ""} ${x.displayName ?? ""}`));
  for (const v of [num(named), Number(a.overallRank ?? NaN), num(loose)]) if (Number.isFinite(v) && v > 0) return v;
  return NaN;
}

/**
 * Scouting details the board import can carry (Scouting screens read them):
 * the athlete id his college stats live under, the scouting grade, size and
 * photo. Every field is optional: the feed doesn't have all of them for everyone.
 */
function prospectInfo(a: any, attrs: { name?: string; value?: unknown; displayValue?: string }[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const fromUid = /~a:(\d+)/.exec(String(a.uid ?? ""))?.[1];
  const fromRef = /\/athletes\/(\d+)/.exec(String(a.athlete?.$ref ?? ""))?.[1];
  const athleteId = String(a.alternativeId ?? fromUid ?? fromRef ?? "");
  if (/^\d+$/.test(athleteId)) out["athleteId"] = athleteId;
  const gradeAttr = attrs.find((x) => /grade/i.test(String(x.name ?? "")));
  const grade = Number(gradeAttr?.value ?? gradeAttr?.displayValue ?? NaN);
  if (Number.isFinite(grade) && grade > 0) out["grade"] = grade;
  const size = [a.displayHeight, a.displayWeight].map((x: unknown) => String(x ?? "").trim()).filter(Boolean).join(" · ");
  if (size) out["size"] = size;
  const headshot = String(a.headshot?.href ?? "");
  if (headshot.startsWith("https://")) out["headshot"] = headshot;
  return out;
}

async function saveBoard(sport: MockSport, year: number, rows: { rank: number; name: string; position: string; school: string; espn_id: string | null; info?: Record<string, unknown> }[], source: string) {
  const conn = await db();
  // Write over the old board rank by rank, then trim what's left past the end. The board is
  // never empty in between, and two imports running at once can't trip over each other
  // (delete-then-insert left an empty board whenever the insert failed).
  for (let i = 0; i < rows.length; i += 200) {
    const part = rows.slice(i, i + 200).map((r) => ({ ...r, sport, draft_year: year, source, updated_at: new Date().toISOString() }));
    let { error } = await conn.from("draft_prospects").upsert(part, { onConflict: "sport,draft_year,rank" });
    // Before the info column exists (0265 not applied yet), save the board without it.
    if (error && /info/i.test(error.message)) ({ error } = await conn.from("draft_prospects").upsert(part.map(({ info: _info, ...rest }) => rest), { onConflict: "sport,draft_year,rank" }));
    if (error) throw new Error(error.message);
  }
  await conn.from("draft_prospects").delete().eq("sport", sport).eq("draft_year", year).gt("rank", rows.length);
}

/**
 * Load the board that ships with the app (src/lib/prospect-data, refreshed twice a week by
 * the GitHub job, which reads the provider from outside our servers). Used when the file is
 * for this class and is newer than the stored board, or the stored board has no college ids.
 * A board the site admin pasted is never replaced.
 */
export async function importFromFile(sport: MockSport, year: number): Promise<number> {
  const file = (sport === "nfl" ? await import("./prospect-data/nfl") : sport === "nba" ? await import("./prospect-data/nba") : sport === "nhl" ? await import("./prospect-data/nhl") : await import("./prospect-data/mlb")).default;
  if (file.year !== year || file.rows.length < 20) return 0;
  const conn = await db();
  const { data: head } = await conn.from("draft_prospects").select("*").eq("sport", sport).eq("draft_year", year).order("rank").limit(1).maybeSingle();
  if (head && head.source !== "espn" && head.source !== BOARD_SOURCE) return 0;
  const hasIds = Boolean((head?.info as Record<string, unknown> | undefined)?.["athleteId"]);
  if (head && hasIds && new Date(head.updated_at as string).getTime() >= Date.parse(file.fetchedAt)) return 0;
  await saveBoard(sport, year, file.rows.map((r, i) => ({ rank: i + 1, name: r.name, position: r.position, school: r.school, espn_id: r.espnId || null, info: r.info })), BOARD_SOURCE);
  return file.rows.length;
}

/**
 * Re-order the saved board from the order kept with the app (prospect-seed.ts),
 * with no network read. For when the provider's feed can't be reached from the server.
 */
export async function reorderFromSeed(sport: MockSport, year: number): Promise<number> {
  const { seededOrder } = await import("./prospect-seed");
  const { data } = await (await db()).from("draft_prospects").select("*").eq("sport", sport).eq("draft_year", year).order("rank").limit(600);
  const rows = (data ?? []) as any[];
  const ordered = seededOrder(sport, year, rows.map((r) => ({ ...r, espn_id: r.espn_id == null ? null : String(r.espn_id), rank: Number(r.rank) })));
  if (!ordered) return 0;
  await saveBoard(sport, year, ordered.map((r: any, i) => ({ rank: i + 1, name: String(r.name), position: String(r.position ?? ""), school: String(r.school ?? ""), espn_id: r.espn_id, info: (r.info ?? {}) as Record<string, unknown> })), BOARD_SOURCE);
  return ordered.length;
}

/** Site admin pastes a board: one prospect per line, "Name, POS, School". */
export async function saveBoardText(sport: MockSport, text: string) {
  const year = draftYear(sport);
  const rows = parseBoard(text);
  if (rows.length < 5) throw new Error("Paste at least 5 prospects, one per line: Name, POS, School.");
  await saveBoard(sport, year, rows.map((r) => ({ ...r, espn_id: null })), "admin");
  return { saved: rows.length, year };
}
