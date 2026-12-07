/**
 * Written reads on prospects. Facts come from prospect-profile.ts (our stored stats, career,
 * game log, and charting as tier words); Claude writes from those facts only, checkReport
 * verifies every number and the voice rules, one rewrite is allowed, and a read that still
 * fails is not saved (the page then shows the no-AI quick read). Spend goes through the
 * Big Baller monthly cap and its own smaller limit (REPORTS_MONTHLY_USD).
 */
import { buildFacts, CHARTING_KEYS, checkReport, cleanResearch, factsHash, quickRead, type Facts, type ProfileInput, type Read, type Research, type Tier, TIERS } from "./prospect-profile";
import { poolGroup, type StatLine } from "./prospects";
import { GRADE_CHARTING_KEYS, GRADE_VERSION, gradeClass, type Grade, type GradeInput } from "./prospect-grade";

/* eslint-disable @typescript-eslint/no-explicit-any */
async function db() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin as any;
}

/* ---------------- Where reads and research are kept ---------------- */

// Their own tables (0290, 0291) when those exist; until then the shared cache table, under
// `prospect-report:<id>` / `prospect-research:<id>`, so reads work before the database
// updates are applied (Cory, Dec 4, 2026: no Lovable credits to apply them yet). Rows saved
// in the cache are still read after the tables arrive, so nothing is written twice.
const noTable = (e: { message?: string; code?: string } | null | undefined) => Boolean(e && (e.code === "42P01" || e.code === "PGRST205" || /does not exist|schema cache/i.test(String(e.message ?? ""))));
interface StoredReport { prospect_id: string; body: any; facts_hash: string; written_at: string }

async function listReports(conn: any): Promise<Map<string, { facts_hash: string; written_at: string; headline: string }>> {
  const out = new Map<string, { facts_hash: string; written_at: string; headline: string }>();
  const cached = await conn.from("lab_cache").select("key, built_at, hash:payload->>facts_hash, headline:payload->body->>headline").like("key", "prospect-report:%").limit(2000);
  for (const r of (cached.data ?? []) as any[]) out.set(String(r.key).slice("prospect-report:".length), { facts_hash: String(r.hash ?? ""), written_at: r.built_at, headline: String(r.headline ?? "") });
  const t = await conn.from("prospect_reports").select("prospect_id, facts_hash, written_at, headline:body->>headline").limit(2000);
  for (const r of (t.data ?? []) as any[]) out.set(r.prospect_id, { facts_hash: r.facts_hash, written_at: r.written_at, headline: String(r.headline ?? "") });
  return out;
}
async function getReport(conn: any, id: string): Promise<StoredReport | null> {
  const t = await conn.from("prospect_reports").select("prospect_id, body, facts_hash, written_at").eq("prospect_id", id).maybeSingle();
  if (t.data?.body) return t.data as StoredReport;
  const c = await conn.from("lab_cache").select("payload, built_at").eq("key", `prospect-report:${id}`).maybeSingle();
  return c.data?.payload?.body ? { prospect_id: id, body: c.data.payload.body, facts_hash: String(c.data.payload.facts_hash ?? ""), written_at: c.data.built_at } : null;
}
async function saveReport(conn: any, id: string, body: unknown, hash: string): Promise<boolean> {
  const now = new Date().toISOString();
  const t = await conn.from("prospect_reports").upsert({ prospect_id: id, body, facts_hash: hash, model: MODEL, written_at: now }, { onConflict: "prospect_id" });
  if (!t.error) return true;
  if (!noTable(t.error)) return false;
  const c = await conn.from("lab_cache").upsert({ key: `prospect-report:${id}`, payload: { body, facts_hash: hash }, built_at: now }, { onConflict: "key" });
  return !c.error;
}
async function getResearch(conn: any, id: string): Promise<{ body: unknown; researched_at: string } | null> {
  const t = await conn.from("prospect_research").select("body, researched_at").eq("prospect_id", id).maybeSingle();
  if (t.data?.body) return t.data;
  const c = await conn.from("lab_cache").select("payload, built_at").eq("key", `prospect-research:${id}`).maybeSingle();
  return c.data?.payload ? { body: c.data.payload, researched_at: c.data.built_at } : null;
}
async function saveResearch(conn: any, id: string, body: unknown) {
  const now = new Date().toISOString();
  const t = await conn.from("prospect_research").upsert({ prospect_id: id, body, researched_at: now }, { onConflict: "prospect_id" });
  if (t.error && noTable(t.error)) await conn.from("lab_cache").upsert({ key: `prospect-research:${id}`, payload: body, built_at: now }, { onConflict: "key" }).then(() => null, () => null);
}

const MODEL = "claude-sonnet-5-5";
/** Reports get their own ceiling inside the shared cap. */
/** The most prospect reads may spend in a month. Lowered from $30 on Dec 7, 2026 after they emptied the AI balance. */
export const REPORTS_MONTHLY_USD = 10;
/** A player whose research or read failed isn't tried again for this long: a retry costs the same as the first try. */
const RETRY_AFTER_MS = 7 * 86_400_000;
const failKey = (id: string) => `prospect-report-failed:${id}`;
const REPORT_TOP = 150;
const REWRITE_AFTER_MS = 30 * 86_400_000;
const spendKey = () => `prospect-reports:spend:${new Date().toISOString().slice(0, 7)}`;

const SYSTEM = `You write the scouting read on a draft prospect for BB Sports. The reader should finish it knowing who this player IS: how good, what kind of player, why people believe it, what could go wrong, what he becomes.

You get two things: RESEARCH (how the people who cover the draft see him, with context) and FACTS (our own numbers and usage reads). The research tells you who he is. The facts are your evidence. Do not narrate the stat table; the reader can see it.

Start from the verdict. Decide what the true, simple thing about this player is, and say it first, flat.
- If he is the best player in the class or a generational talent, say exactly that and don't bury it under qualifiers. A read on that kind of player is short and sure. Don't invent a worry to look balanced; if the only real question is health or how high he goes, say that.
- If he is a good player with one defining trait, lead with the trait.
- If he is a projection, a one-year wonder, undersized, raw or a specialist, say which and what it hinges on.
- If opinions on him split, say what the split is about and where our numbers come down.
Every player's read should have its own shape. Two reads should never feel like the same template.

Voice:
- A sharp scout talking to a friend who knows football. Plain words, short sentences, a point of view, some life in it.
- One fact per claim, picked because it proves the claim. Turn numbers into meaning: not "1,572 yards and 20 touchdowns" but what that says about him.
- State things as true. No "according to", "scouts say", "is considered", "reportedly". No hype words, no hedging stacks, no adjective lists. Never start two lines the same way.

Hard rules:
- Every number you write must appear in the FACTS or the RESEARCH. Nothing about him that is in neither.
- Write in your own words. Never quote or closely follow the wording of the research.
- Never mention PFF, charting, percentiles, or where any information came from. Never name a comparison player unless the research does.
- headline: under 60 characters, the verdict, no name. summary: 2 to 4 sentences. wins: 2 to 4 lines, each one thing he does with its proof. concerns: 0 to 3 real ones (an empty list is right for some players). projection: the pro role and how sure. watch: the one thing that would change the read.`;

const RESEARCH_SYSTEM = `You research one NFL draft prospect so a writer can say who he really is. Search the web for how evaluators and reporters see him right now, then call save_research once.

Find: where he stands in his draft class and why; what he is known for as a player; real concerns (injuries, size, level of competition, one-year production, off-field only if widely reported); context that frames him (awards, records, titles, transfers, role changes, recruiting pedigree).

Rules:
- Use at most three searches. Prefer established outlets and school or league sites.
- Report only what the pages you read support. If coverage is thin, say less; never fill gaps from guesswork. If you can't find him, use tier "unknown".
- Paraphrase everything in your own words. No quotations.
- tier: "generational" only for a player widely described as one of the best prospects at his position in many years; "blue_chip" for a consensus top-10 type; "first_round"; "day_two"; "day_three"; "unknown".
- sources: the pages you actually used, title and url.`;

const RESEARCH_TOOL = {
  name: "save_research",
  description: "Save what you found about the prospect.",
  input_schema: {
    type: "object",
    properties: {
      tier: { type: "string", enum: ["generational", "blue_chip", "first_round", "day_two", "day_three", "unknown"] },
      standing: { type: "string" }, strengths: { type: "array", items: { type: "string" } }, concerns: { type: "array", items: { type: "string" } },
      context: { type: "array", items: { type: "string" } },
      sources: { type: "array", items: { type: "object", properties: { title: { type: "string" }, url: { type: "string" } }, required: ["title", "url"] } },
    },
    required: ["tier", "standing", "strengths", "concerns", "context", "sources"],
  },
};
const RESEARCH_MODEL = "claude-haiku-5-5";
const RESEARCH_AFTER_MS = 45 * 86_400_000;
/** The search tool's own fee per search, on top of tokens. */
const SEARCH_MICROS = 10_000;

/**
 * Look a prospect up in public coverage. Returns null when the key is missing, the budget
 * is spent, web search isn't enabled on the account, or nothing usable came back; the read
 * is then written from our own facts alone.
 */
/** Plain reasons the last run's AI steps didn't produce something, for the admin button's message. Never holds a key. */
let why: string[] = [];
const noteWhy = (t: string) => { if (why.length < 6 && !why.includes(t)) why.push(t.replace(/sk-[A-Za-z0-9_-]+/g, "[key]").slice(0, 220)); };

const KNOWLEDGE_RULES = `

You have NO web access for this one. Use only what you already know about this exact player, and only if you clearly know who he is: his recruiting pedigree, awards, records, how he has been talked about as a prospect. If you are not sure you know him, or you might be mixing him up with someone else, use tier "unknown" and leave the lists empty. Never invent a detail. Leave sources empty.`;

async function research(r: { name: string; position: string; school: string; draft_year: number; board_rank: number | null }): Promise<Research | null> {
  const key = process.env["ANTHROPIC_API_KEY"];
  if (!key) return null;
  const { canSpend, recordSpend, admin: ballerDb } = await import("./baller.server");
  const { costMicros } = await import("./baller");
  const bdb = await ballerDb();
  const conn = await db();
  if (!(await canSpend(bdb, "deep"))) { noteWhy("The AI spend cap for the month (shared with Big Baller) is reached."); return null; }
  if (!(await underOwnLimit(conn))) { noteWhy(`Prospect reads hit their own $${REPORTS_MONTHLY_USD} monthly limit.`); return null; }
  const ask = async (search: boolean): Promise<Research | null> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), search ? 75_000 : 40_000);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({
          model: search ? RESEARCH_MODEL : MODEL, max_tokens: search ? 3000 : 1200,
          system: [{ type: "text", text: search ? RESEARCH_SYSTEM : RESEARCH_SYSTEM + KNOWLEDGE_RULES, cache_control: { type: "ephemeral" } }],
          tools: search ? [{ type: "web_search_20250305", name: "web_search", max_uses: 3 }, RESEARCH_TOOL] : [RESEARCH_TOOL],
          ...(search ? {} : { tool_choice: { type: "tool", name: RESEARCH_TOOL.name } }),
          messages: [{ role: "user", content: `Prospect: ${r.name}, ${r.position}, ${r.school || "college unknown"}. Draft class: ${r.draft_year} NFL Draft. ${search ? "Research him, then call save_research." : "Call save_research with what you know."}` }],
        }),
        signal: controller.signal,
      });
      if (!res.ok) {
        const body = (await res.text().catch(() => "")).replace(/\s+/g, " ");
        const msg = /"message"\s*:\s*"([^"]{0,160})/.exec(body)?.[1] ?? body.slice(0, 160);
        console.error("[prospect-research] failed", res.status, body.slice(0, 200));
        noteWhy(`${search ? "Web research" : "Research from memory"} was refused by the AI service (${res.status}): ${msg}`);
        return null;
      }
      const j = (await res.json()) as { stop_reason?: string; usage?: Record<string, unknown>; content?: { type: string; name?: string; input?: unknown }[] };
      const searches = Number((j.usage?.["server_tool_use"] as { web_search_requests?: number } | undefined)?.web_search_requests ?? 0);
      const kind = search ? "quick" : "deep";
      const micros = costMicros(kind, (j.usage ?? {}) as Record<string, number>) + searches * SEARCH_MICROS;
      await Promise.all([recordSpend(bdb, kind, micros).catch(() => {}), addOwnSpend(conn, micros).catch(() => {})]);
      const input = j.content?.find((c) => c.type === "tool_use" && c.name === RESEARCH_TOOL.name)?.input;
      if (!input) { noteWhy(`${search ? "Web research" : "Research from memory"} came back without a result (stopped: ${j.stop_reason ?? "unknown"}${search ? `, ${searches} searches` : ""}).`); return null; }
      const out = cleanResearch(input, r.board_rank, !search);
      if (!out && search) noteWhy(`Web research for ${r.name} found too little to use (${searches} searches).`);
      return out;
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      console.error("[prospect-research] error", m);
      noteWhy(/abort/i.test(m) ? `${search ? "Web research" : "Research from memory"} took too long and was stopped.` : `${search ? "Web research" : "Research from memory"} failed: ${m}`);
      return null;
    } finally {
      clearTimeout(timer);
    }
  };
  // Public coverage first. Without it (web search off for the account, or nothing usable),
  // fall back to what the stronger model already knows about him, under stricter rules.
  return (await ask(true)) ?? (await ask(false));
}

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

async function write(facts: Facts, found: Research | null, retry?: { previous: Read; problems: string[] }): Promise<Read | null> {
  const key = process.env["ANTHROPIC_API_KEY"];
  if (!key) return null;
  const { canSpend, recordSpend, admin: ballerDb } = await import("./baller.server");
  const { costMicros } = await import("./baller");
  const bdb = await ballerDb();
  const conn = await db();
  if (!(await canSpend(bdb, "deep"))) { noteWhy("The AI spend cap for the month (shared with Big Baller) is reached."); return null; }
  if (!(await underOwnLimit(conn))) { noteWhy(`Prospect reads hit their own $${REPORTS_MONTHLY_USD} monthly limit.`); return null; }
  const messages: { role: "user" | "assistant"; content: unknown }[] = [{ role: "user", content: `RESEARCH (how he is seen):\n${found ? JSON.stringify({ tier: found.tier, standing: found.standing, strengths: found.strengths, concerns: found.concerns, context: found.context }, null, 1) : "None found. Write from the facts alone, and don't claim a reputation you weren't given."}\n\nFACTS (our numbers and usage):\n${JSON.stringify(facts, null, 1)}\n\nCall publish_read.` }];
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
    if (!res.ok) {
      const body = (await res.text().catch(() => "")).replace(/\s+/g, " ");
      console.error("[prospect-report] claude failed", res.status, body.slice(0, 200));
      noteWhy(`Writing was refused by the AI service (${res.status}): ${/"message"\s*:\s*"([^"]{0,160})/.exec(body)?.[1] ?? body.slice(0, 160)}`);
      return null;
    }
    const j = (await res.json()) as { usage?: Record<string, number>; content?: { type: string; name?: string; input?: unknown }[] };
    const micros = costMicros("deep", j.usage ?? {});
    await Promise.all([recordSpend(bdb, "deep", micros).catch(() => {}), addOwnSpend(conn, micros).catch(() => {})]);
    return clean(j.content?.find((c) => c.type === "tool_use" && c.name === TOOL.name)?.input);
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e);
    console.error("[prospect-report] claude error", m);
    noteWhy(/abort/i.test(m) ? "Writing took too long and was stopped." : `Writing failed: ${m}`);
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
export async function writeReports(limit = 1): Promise<{ wrote: number; failed: number; due: number; researched?: number; note?: string; why?: string[] }> {
  why = [];
  if (!process.env["ANTHROPIC_API_KEY"]) return { wrote: 0, failed: 0, due: 0, note: "No AI key is set." };
  const conn = await db();
  const { draftYear } = await import("./real-mock");
  const year = draftYear("nfl");
  const ctx = await peerContext("nfl", year);
  const { data: rows } = await conn.from("prospects").select("id, espn_id, name, position, school, board_rank, info, bio, stats, game_log, stats_at").eq("sport", "nfl").eq("draft_year", year).eq("on_board", true).not("stats_at", "is", null).limit(1000);
  const all = (rows ?? []) as any[];
  const reports = await listReports(conn);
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
  let wrote = 0, failed = 0, researched = 0;
  // Leave out anyone who failed in the last week, so the same player can't be paid for over and over.
  const { data: failedRows } = await conn.from("lab_cache").select("key").like("key", "prospect-report-failed:%").gte("built_at", new Date(Date.now() - RETRY_AFTER_MS).toISOString()).limit(1000);
  const recentlyFailed = new Set(((failedRows ?? []) as { key: string }[]).map((f) => f.key.slice("prospect-report-failed:".length)));
  const tryNow = due.filter((x) => !recentlyFailed.has(x.r.id));
  const markFailed = (id: string, reason: string) => conn.from("lab_cache").upsert({ key: failKey(id), payload: { reason: reason.slice(0, 200) }, built_at: new Date().toISOString() }, { onConflict: "key" });
  for (const x of tryNow.slice(0, limit)) {
    // Who he is, from public coverage: looked up once, then again after 45 days.
    const saved = await getResearch(conn, x.r.id);
    let found = saved?.body && Date.now() - Date.parse(saved.researched_at as string) < RESEARCH_AFTER_MS ? cleanResearch(saved.body, x.r.board_rank ?? null) : null;
    if (!found) {
      found = await research({ name: x.r.name, position: x.r.position, school: x.r.school, draft_year: year, board_rank: x.r.board_rank ?? null });
      if (found) { researched++; await saveResearch(conn, x.r.id, found); }
      else if (saved?.body) found = cleanResearch(saved.body, x.r.board_rank ?? null);
    }
    let read = await write(x.facts, found);
    let problems = read ? checkReport(read, x.facts, found) : ["nothing came back"];
    if (read && problems.length) { const again = await write(x.facts, found, { previous: read, problems }); if (again) { read = again; problems = checkReport(again, x.facts, found); } }
    if (!read || problems.length) { failed++; await markFailed(x.r.id, problems.slice(0, 2).join("; ")).then(() => null, () => null); console.error("[prospect-report] not saved", x.r.name, problems.slice(0, 3).join(" | ")); if (read) noteWhy(`${x.r.name}'s read broke our writing rules twice: ${problems.slice(0, 2).join("; ")}`); continue; }
    if (await saveReport(conn, x.r.id, { ...read, tier: found?.tier ?? "unknown", sources: found?.sources ?? [] }, x.hash)) wrote++; else failed++;
  }
  if (due.length && !tryNow.length) noteWhy(`${due.length} players are waiting, but each failed in the last week and won't be retried yet.`);
  if (due.length) return { wrote, failed, due: due.length, researched, ...(why.length ? { why: [...why] } : {}) };
  return { wrote, failed, due: due.length };
}

/** The read shown on a prospect's page: the saved report, or the quick read from the same facts. */
export async function readFor(r: any, extra?: { mockPick?: number | null; mockTeam?: string | null; trend?: number | null }): Promise<{ read: Read; ai: boolean; writtenAt: string | null; facts: Facts; tier: Tier; sources: { title: string; url: string }[] }> {
  const conn = await db();
  const ctx = await peerContext(r.sport, r.draft_year);
  const facts = buildFacts(profileInput(r, ctx, extra));
  const data = await getReport(conn, r.id);
  const saved = data?.body ? clean(data.body) : null;
  const body = (data?.body ?? {}) as { tier?: string; sources?: { title: string; url: string }[] };
  const tier = (TIERS as readonly string[]).includes(String(body.tier)) ? (body.tier as Tier) : "unknown";
  const sources = (Array.isArray(body.sources) ? body.sources : []).filter((x) => /^https:\/\//.test(String(x?.url)) && x?.title).slice(0, 5);
  if (saved) return { read: saved, ai: true, writtenAt: data!.written_at, facts, tier, sources };
  return { read: quickRead(facts, poolGroup(r.position) ?? String(r.position).toUpperCase()), ai: false, writtenAt: null, facts, tier: "unknown", sources: [] };
}

/** One line per prospect for the board: the saved report's headline, else the quick read's. */
export async function boardTags(sport: string, year: number, rows: any[]): Promise<Map<string, string>> {
  const conn = await db();
  const ctx = await peerContext(sport, year);
  const ai = new Map([...(await listReports(conn)).entries()].filter(([, r]) => r.headline).map(([id, r]) => [id, r.headline]));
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
  const [all, { data }] = await Promise.all([
    listReports(conn),
    conn.from("lab_cache").select("payload").eq("key", spendKey()).maybeSingle(),
  ]);
  return { reports: all.size, spentUsd: Math.round(Number((data?.payload as { micros?: number } | null)?.micros ?? 0) / 10_000) / 100, limitUsd: REPORTS_MONTHLY_USD };
}

/** Every researched prospect's tier (tables or cache), for the grade. */
export async function researchTiers(): Promise<Map<string, Tier>> {
  const conn = await db();
  const out = new Map<string, Tier>();
  const ok = (v: unknown): v is Tier => (TIERS as readonly string[]).includes(String(v));
  const c = await conn.from("lab_cache").select("key, tier:payload->>tier").like("key", "prospect-research:%").limit(2000);
  for (const r of (c.data ?? []) as { key: string; tier: string | null }[]) if (ok(r.tier)) out.set(r.key.slice("prospect-research:".length), r.tier);
  const t = await conn.from("prospect_research").select("prospect_id, tier:body->>tier").limit(2000);
  for (const r of (t.data ?? []) as { prospect_id: string; tier: string | null }[]) if (ok(r.tier)) out.set(r.prospect_id, r.tier);
  return out;
}

/**
 * The class graded (prospect-grade.ts): one read of the class and its charting, saved 15 min.
 * Only the grade leaves here: score, letter, ranks and the four part scores.
 */
export async function classGrades(sport: string, year: number, prime = false): Promise<Map<string, Grade>> {
  const { durableLab, primeLab } = await import("./lab-cache.server");
  const KEY = `prospects:grades:v${GRADE_VERSION}:${sport}:${year}`;
  const build = async () => {
    const conn = await db();
    const [{ data: rows }, { data: pff }, tiers] = await Promise.all([
      conn.from("prospects").select("id, position, board_rank, info, age:bio->>age, cls:bio->>classYear, season:stats->season").eq("sport", sport).eq("draft_year", year).eq("on_board", true).limit(1000),
      conn.from("prospect_pff").select("prospect_id, stats").eq("season", year - 1).limit(1000),
      researchTiers().catch(() => new Map<string, Tier>()),
    ]);
    const chart = new Map<string, Record<string, number>>();
    for (const r of (pff ?? []) as { prospect_id: string; stats: Record<string, number> }[]) {
      const keep: Record<string, number> = {};
      for (const k of GRADE_CHARTING_KEYS) if (typeof r.stats?.[k] === "number") keep[k] = r.stats[k]!;
      chart.set(r.prospect_id, keep);
    }
    const inputs: GradeInput[] = ((rows ?? []) as any[]).flatMap((r) => {
      const group = poolGroup(r.position);
      if (!group) return [];
      const s = r.season;
      return [{
        id: r.id, group, season: s?.labels?.length ? { title: "", seasonLabel: "", labels: s.labels, values: s.values ?? [] } : null,
        charting: chart.get(r.id) ?? null, classYear: String(r.cls ?? "") || String(r.info?.classYear ?? ""), age: String(r.age ?? ""),
        boardRank: r.board_rank ?? null, tier: tiers.get(r.id) ?? null,
      }];
    });
    return Object.fromEntries(gradeClass(inputs));
  };
  if (prime) await primeLab(KEY, build).catch(() => undefined);
  return new Map(Object.entries(await durableLab(KEY, 15 * 60_000, 6 * 3_600_000, build)));
}
