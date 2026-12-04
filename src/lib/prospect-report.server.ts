/**
 * Written reads on prospects. Facts come from prospect-profile.ts (our stored stats, career,
 * game log, and charting as tier words); Claude writes from those facts only, checkReport
 * verifies every number and the voice rules, one rewrite is allowed, and a read that still
 * fails is not saved (the page then shows the no-AI quick read). Spend goes through the
 * Big Baller monthly cap and its own smaller limit (REPORTS_MONTHLY_USD).
 */
import { buildFacts, CHARTING_KEYS, checkReport, factsHash, quickRead, type Facts, type ProfileInput, type Read } from "./prospect-profile";
import { poolGroup, type StatLine } from "./prospects";

/* eslint-disable @typescript-eslint/no-explicit-any */
async function db() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin as any;
}

const MODEL = "claude-sonnet-5-5";
/** Reports get their own ceiling inside the shared cap. */
export const REPORTS_MONTHLY_USD = 20;
const REPORT_TOP = 150;
const REWRITE_AFTER_MS = 30 * 86_400_000;
const spendKey = () => `prospect-reports:spend:${new Date().toISOString().slice(0, 7)}`;

const SYSTEM = `You write the scouting read on a draft prospect for BB Sports. A reader should finish it knowing who this player is, what he does that matters, what could hold him back, and what he likely becomes.

Voice:
- Write like a sharp scout talking to a friend who knows football. Plain words, short sentences, a point of view.
- Open with the thing that defines him, not with his name and school. Make a claim, then back it with one fact.
- Connect facts into meaning. "1,204 yards" is a number; "he was the offense: no receiver in this class produced more" is a read. Say what a fact tells you about the player.
- Be honest about the worry. If the facts show a weak spot, a quiet stretch or a step back, say it plainly.
- No filler, no hype words, no hedging stacks, no "prospect who", no lists of adjectives. Never start two lines the same way.

Hard rules:
- Use ONLY the facts given. Every number you write must appear in the facts exactly. If a fact isn't there, you don't know it.
- Never describe film, technique, character, injuries, scheme or coaching unless the facts say so. Never name a comparison player.
- The "how he is used" lines are our own read of his usage. State them as things he does. Never mention grades, charting, percentiles or where they came from.
- "projection" says what kind of pro role the facts point to and how sure the facts let you be. "watch" is the one thing that would change the read.
- headline: under 60 characters, a statement about him, no name. summary: 2 to 4 sentences. wins: 2 to 4 lines, each one thing he does well with its proof. concerns: 0 to 3 lines, only real ones from the facts.`;

const TOOL = {
  name: "publish_read",
  description: "Publish the scouting read.",
  input_schema: {
    type: "object",
    properties: {
      headline: { type: "string" }, summary: { type: "string" },
      wins: { type: "array", items: { type: "string" } }, concerns: { type: "array", items: { type: "string" } },
      projection: { type: "string" }, watch: { type: "string" },
    },
    required: ["headline", "summary", "wins", "concerns", "projection", "watch"],
  },
};

async function underOwnLimit(conn: any) {
  const { data } = await conn.from("lab_cache").select("payload").eq("key", spendKey()).maybeSingle();
  return Number((data?.payload as { micros?: number } | null)?.micros ?? 0) < REPORTS_MONTHLY_USD * 1_000_000;
}
async function addOwnSpend(conn: any, micros: number) {
  const { data } = await conn.from("lab_cache").select("payload").eq("key", spendKey()).maybeSingle();
  const cur = Number((data?.payload as { micros?: number } | null)?.micros ?? 0);
  await conn.from("lab_cache").upsert({ key: spendKey(), payload: { micros: cur + micros }, built_at: new Date().toISOString() }, { onConflict: "key" });
}

const clean = (r: any): Read | null => {
  const s = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const list = (v: unknown) => (Array.isArray(v) ? v.map(s).filter(Boolean).slice(0, 4) : []);
  const out = { headline: s(r?.headline), summary: s(r?.summary), wins: list(r?.wins), concerns: list(r?.concerns).slice(0, 3), projection: s(r?.projection), watch: s(r?.watch) };
  return out.headline && out.summary ? out : null;
};

async function write(facts: Facts, retry?: { previous: Read; problems: string[] }): Promise<Read | null> {
  const key = process.env["ANTHROPIC_API_KEY"];
  if (!key) return null;
  const { canSpend, recordSpend, admin: ballerDb } = await import("./baller.server");
  const { costMicros } = await import("./baller");
  const bdb = await ballerDb();
  const conn = await db();
  if (!(await canSpend(bdb, "deep")) || !(await underOwnLimit(conn))) return null;
  const messages: { role: "user" | "assistant"; content: unknown }[] = [{ role: "user", content: `Facts about the player:\n${JSON.stringify(facts, null, 1)}\n\nCall publish_read.` }];
  if (retry) {
    messages.push({ role: "assistant", content: [{ type: "tool_use", id: "prev", name: TOOL.name, input: retry.previous }] });
    messages.push({ role: "user", content: [{ type: "tool_result", tool_use_id: "prev", content: `That read broke the rules. Fix these and publish again:\n${retry.problems.join("\n")}` }] });
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45_000);
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: MODEL, max_tokens: 900, system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }], tools: [TOOL], tool_choice: { type: "tool", name: TOOL.name }, messages }),
      signal: controller.signal,
    });
    if (!res.ok) { console.error("[prospect-report] claude failed", res.status, (await res.text().catch(() => "")).slice(0, 200)); return null; }
    const j = (await res.json()) as { usage?: Record<string, number>; content?: { type: string; name?: string; input?: unknown }[] };
    const micros = costMicros("deep", j.usage ?? {});
    await Promise.all([recordSpend(bdb, "deep", micros).catch(() => {}), addOwnSpend(conn, micros).catch(() => {})]);
    return clean(j.content?.find((c) => c.type === "tool_use" && c.name === TOOL.name)?.input);
  } catch (e) {
    console.error("[prospect-report] claude error", e instanceof Error ? e.message : e);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

type Ctx = { chart: Map<string, Record<string, number>>; peers: Map<string, StatLine[]>; peerChart: Map<string, Record<string, number>[]> };

/**
 * What every profile in a class is measured against: each position group's season lines and
 * (reduced to the columns the profile reads) charting seasons. Saved copy, 15 min, so a page
 * view never reads the whole class.
 */
export async function peerContext(sport: string, year: number, prime = false): Promise<Ctx> {
  const { durableLab, primeLab } = await import("./lab-cache.server");
  const KEY = `prospects:peers:v1:${sport}:${year}`;
  const build = async () => {
    const conn = await db();
    const [{ data: rows }, { data: pff }] = await Promise.all([
      conn.from("prospects").select("id, position, season:stats->season").eq("sport", sport).eq("draft_year", year).eq("on_board", true).limit(1000),
      conn.from("prospect_pff").select("prospect_id, stats").eq("season", year - 1).limit(1000),
    ]);
    const chart: Record<string, Record<string, number>> = {};
    for (const r of (pff ?? []) as { prospect_id: string; stats: Record<string, number> }[]) {
      const keep: Record<string, number> = {};
      for (const k of CHARTING_KEYS) if (typeof r.stats?.[k] === "number") keep[k] = r.stats[k]!;
      chart[r.prospect_id] = keep;
    }
    const peers: Record<string, StatLine[]> = {}, peerChart: Record<string, Record<string, number>[]> = {};
    for (const r of (rows ?? []) as { id: string; position: string; season: { title?: string; seasonLabel?: string; labels?: string[]; values?: string[] } | null }[]) {
      const g = poolGroup(r.position) ?? String(r.position).toUpperCase();
      if (r.season?.labels?.length) (peers[g] ??= []).push({ title: String(r.season.title ?? ""), seasonLabel: String(r.season.seasonLabel ?? ""), labels: r.season.labels, values: r.season.values ?? [] });
      if (chart[r.id]) (peerChart[g] ??= []).push(chart[r.id]!);
    }
    return { chart, peers, peerChart };
  };
  if (prime) await primeLab(KEY, build).catch(() => undefined);
  const plain = await durableLab(KEY, 15 * 60_000, 6 * 3_600_000, build);
  return { chart: new Map(Object.entries(plain.chart)), peers: new Map(Object.entries(plain.peers)), peerChart: new Map(Object.entries(plain.peerChart)) };
}

const str = (v: unknown) => (typeof v === "string" ? v : v == null ? "" : String(v));
/** One stored row into the profile input. Mock slot and trend are added by the caller when it has them. */
export function profileInput(r: any, ctx: Ctx, extra?: { mockPick?: number | null; mockTeam?: string | null; trend?: number | null }): ProfileInput {
  const info = (r.info ?? {}) as Record<string, unknown>, bio = (r.bio ?? {}) as Record<string, unknown>;
  const g = poolGroup(r.position) ?? String(r.position).toUpperCase();
  const s = r.stats?.season, log = (r.game_log ?? {}) as { labels?: string[]; rows?: any[] };
  return {
    name: r.name, pos: r.position, school: r.school, size: str(info["size"]) || [str(bio["height"]), str(bio["weight"])].filter(Boolean).join(" · "), age: str(bio["age"]), classYear: str(bio["classYear"]) || str(info["classYear"]),
    rank: r.board_rank ?? null, posRank: Number(info["posRank"]) > 0 ? Number(info["posRank"]) : null,
    mockPick: extra?.mockPick ?? null, mockTeam: extra?.mockTeam ?? null, trend: extra?.trend ?? null,
    season: s?.labels?.length ? { title: str(s.title), seasonLabel: str(s.seasonLabel), labels: s.labels, values: s.values ?? [] } : null,
    career: r.stats?.career?.labels?.length ? { labels: r.stats.career.labels, rows: r.stats.career.rows ?? [] } : null,
    gameLog: { labels: log.labels ?? [], rows: (log.rows ?? []).map((x) => ({ date: str(x.date), opponent: str(x.opponent), values: (x.values ?? []) as string[] })) },
    peers: ctx.peers.get(g) ?? [], charting: ctx.chart.get(r.id) ?? null, peerCharting: ctx.peerChart.get(g) ?? [],
  };
}

/**
 * Write the next few reports due: the top of the class by list order, players whose stats are
 * saved, with no report, a report over a month old, or facts that changed (and a report over a
 * week old, so a weekly stat line doesn't trigger a rewrite every Saturday).
 */
export async function writeReports(limit = 2): Promise<{ wrote: number; failed: number; due: number; note?: string }> {
  if (!process.env["ANTHROPIC_API_KEY"]) return { wrote: 0, failed: 0, due: 0, note: "No AI key is set." };
  const conn = await db();
  const { draftYear } = await import("./real-mock");
  const year = draftYear("nfl");
  const ctx = await peerContext("nfl", year);
  const { data: rows } = await conn.from("prospects").select("id, espn_id, name, position, school, board_rank, info, bio, stats, game_log, stats_at").eq("sport", "nfl").eq("draft_year", year).eq("on_board", true).not("stats_at", "is", null).limit(1000);
  const all = (rows ?? []) as any[];
  const { data: have, error } = await conn.from("prospect_reports").select("prospect_id, facts_hash, written_at").limit(2000);
  if (error) return { wrote: 0, failed: 0, due: 0, note: "The database update (0290) isn't applied yet." };
  const reports = new Map(((have ?? []) as { prospect_id: string; facts_hash: string; written_at: string }[]).map((r) => [r.prospect_id, r]));
  const order = (r: any) => r.board_rank ?? 1000 + (Number(r.info?.poolOrder) || 999);
  const top = all.filter((r) => r.stats?.season?.labels?.length).sort((a, b) => order(a) - order(b)).slice(0, REPORT_TOP);
  const mock = await import("./scouting.server").then((m) => m.latestStoredEdition("nfl")).catch(() => null);
  const picks = new Map((mock && mock.year === year ? mock.picks : []).map((p) => [p.prospect.id, { mockPick: p.overall, mockTeam: p.team.name }]));
  const due = top.map((r) => {
    const facts = buildFacts(profileInput(r, ctx, picks.get(String(r.espn_id))));
    const cur = reports.get(r.id), hash = factsHash(facts);
    const age = cur ? Date.now() - Date.parse(cur.written_at) : Infinity;
    return { r, facts, hash, need: !cur || age > REWRITE_AFTER_MS || (cur.facts_hash !== hash && age > 7 * 86_400_000) };
  }).filter((x) => x.need);
  let wrote = 0, failed = 0;
  for (const x of due.slice(0, limit)) {
    let read = await write(x.facts);
    let problems = read ? checkReport(read, x.facts) : ["nothing came back"];
    if (read && problems.length) { const again = await write(x.facts, { previous: read, problems }); if (again) { read = again; problems = checkReport(again, x.facts); } }
    if (!read || problems.length) { failed++; console.error("[prospect-report] not saved", x.r.name, problems.slice(0, 3).join(" | ")); continue; }
    const { error: e } = await conn.from("prospect_reports").upsert({ prospect_id: x.r.id, body: read, facts_hash: x.hash, model: MODEL, written_at: new Date().toISOString() }, { onConflict: "prospect_id" });
    if (e) failed++; else wrote++;
  }
  return { wrote, failed, due: due.length };
}

/** The read shown on a prospect's page: the saved report, or the quick read from the same facts. */
export async function readFor(r: any, extra?: { mockPick?: number | null; mockTeam?: string | null; trend?: number | null }): Promise<{ read: Read; ai: boolean; writtenAt: string | null; facts: Facts }> {
  const conn = await db();
  const ctx = await peerContext(r.sport, r.draft_year);
  const facts = buildFacts(profileInput(r, ctx, extra));
  const { data } = await conn.from("prospect_reports").select("body, written_at").eq("prospect_id", r.id).maybeSingle();
  const saved = data?.body ? clean(data.body) : null;
  if (saved) return { read: saved, ai: true, writtenAt: data.written_at as string, facts };
  return { read: quickRead(facts, poolGroup(r.position) ?? String(r.position).toUpperCase()), ai: false, writtenAt: null, facts };
}

/** One line per prospect for the board: the saved report's headline, else the quick read's. */
export async function boardTags(sport: string, year: number, rows: any[]): Promise<Map<string, string>> {
  const conn = await db();
  const ctx = await peerContext(sport, year);
  const { data } = await conn.from("prospect_reports").select("prospect_id, headline:body->>headline").limit(2000);
  const ai = new Map(((data ?? []) as { prospect_id: string; headline: string | null }[]).filter((r) => r.headline).map((r) => [r.prospect_id, r.headline!]));
  const out = new Map<string, string>();
  for (const r of rows) {
    const tag = ai.get(r.id) ?? quickRead(buildFacts(profileInput(r, ctx)), poolGroup(r.position) ?? String(r.position).toUpperCase()).headline;
    if (tag && !/^Not on the outside/.test(tag)) out.set(r.id, tag);
  }
  return out;
}

/** Reports saved and this month's spend on them, for the admin check. */
export async function reportStatus() {
  const conn = await db();
  const [{ count }, { data }] = await Promise.all([
    conn.from("prospect_reports").select("prospect_id", { count: "exact", head: true }),
    conn.from("lab_cache").select("payload").eq("key", spendKey()).maybeSingle(),
  ]);
  return { reports: Number(count ?? 0), spentUsd: Math.round(Number((data?.payload as { micros?: number } | null)?.micros ?? 0) / 10_000) / 100, limitUsd: REPORTS_MONTHLY_USD };
}
