/**
 * Post Agent I/O (Dec 16, 2026). Rules in post-agent.ts (pure, tested). Buffer in buffer.server.ts.
 *
 * Flow for every post (table post_queue, 0294):
 *   planned  — ensurePlan lays out today + tomorrow (4 X, 5 TikTok a day).
 *   ready    — writeDue builds it a few hours before it goes out (post-agent-timing.ts: what a post may say
 *              depends on whose games are over, on, or still to come) from the public PPR Lab snapshot, Claude writes it (claudeWrite,
 *              Sonnet, Big Baller monthly cap), checkPost fact-checks every number; one rewrite,
 *              then the post is dropped (never posted with a problem).
 *   rendering/rendered — the GitHub "Post render" job claims ready posts (claimRenders), renders the
 *              still or video, uploads it with a signed URL and reports back (finishRender).
 *   queued   — queueDue hands rendered posts to Buffer a couple of hours ahead at their exact time, after one
 *              more check that the players in them are still healthy.
 *   posted   — syncQueued reads Buffer back after the time and saves the link.
 * A post that misses its window is dropped, never posted stale. Nothing here posts while the
 * agent is off (site_settings post_agent.enabled) — planning and writing still run so Cory can see
 * what it would do.
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import type { LabIntel } from "./lab-boards";
import { isRelevant } from "./post-agent-sense";
import type { LabPlayer, LabPool } from "./lab";
import type { Forecast } from "./prediction-engine";
import {
  addDays, blindSlots, BUFFER_QUEUE_CAP, checkPost, daySeed, easternDay, easternToUtc, initials, LATE_ALERT_MS, LIST_TOPIC, lateWindowFor, LIMITS,
  BRACKET_GAMES, bracketEight, bracketWeeks, drawBracket, INFO_TEMPLATES, normalizeSettings, ordinal, planDay, postCast, QUEUE_AHEAD_MS, REWRITE_MS, round1, seeded, spoils, summaryLine, teamAccent, teamColor, tradeStamp, VOICE, WRITE_AHEAD_MS, writeFrom,
  type PostAgentSettings, type PostPlatform, type PostTemplate, allowedNumbers, numbersIn,
} from "./post-agent";
import { spareSpot } from "./post-agent-spare";
import { fillCaption, FILMS, freshFilms, type FilmUse } from "./post-agent-films";
import { hourValues, trialVerdict, videosOn, type Trial, type TrialPost } from "./post-agent-schedule";
import { gapTo, isFun, LOOK_BACK_DAYS, tryOrder, type Use } from "./post-agent-rotation";
import { addReading, chooseWording, MAIN_DAYS, mainIds, scorePosts, tasteFrom, unknownIds, type Readings, type Scored, type Taste } from "./post-agent-learn";
import type { VideoExtra } from "./post-agent-videos/shared";
import { finishedWeek, fullRecapWeek, gameState, recapWeek, seasonCohort, settledAt, upcomingAt, type Timing } from "./post-agent-timing";

/** Private (0201). Buffer and the admin page get short signed links; nothing here is public. */
export const MEDIA_BUCKET = "social-posts";

export interface QueueRow {
  id: string; day: string; slot: number; platform: PostPlatform; format: "image" | "video"; template: PostTemplate; kind: string; sport: string;
  post_at: string; status: string; data: Record<string, unknown> | null; facts: Record<string, unknown> | null; caption: string;
  checks: Record<string, unknown> | null; media_path: string | null; media_url: string | null; buffer_post_id: string | null;
  post_url: string | null; error: string | null; attempts: number; claimed_at: string | null; posted_at: string | null; updated_at: string;
}

async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // post_queue is newer than the generated types.
  return supabaseAdmin as unknown as SupabaseClient;
}

const nowIso = () => new Date().toISOString();

/** Image description for Buffer (required on every image): the caption's first line, hashtags and links dropped. */
export function altFor(caption: string) {
  const line = (caption.split("\n").find((l) => l.trim()) ?? "").replace(/#\w+/g, "").replace(/https?:\/\/\S+/g, "").replace(/\s+/g, " ").trim();
  return line ? `BB Sports graphic: ${line}`.slice(0, 400) : "BB Sports graphic";
}

export async function readSettings(): Promise<PostAgentSettings> {
  const conn = await db();
  const { data } = await conn.from("site_settings").select("value").eq("key", "post_agent").maybeSingle();
  return normalizeSettings(data?.value);
}

export async function saveSettings(next: PostAgentSettings) {
  const conn = await db();
  const { error } = await conn.from("site_settings").upsert({ key: "post_agent", value: next as never, updated_at: nowIso() });
  if (error) throw new Error(`Couldn't save: ${error.message}`);
  return next;
}

/* --------------------------------------------------------------- planning */

/** TikToks of the last three weeks, today and tomorrow: made (or on their way out), or only planned. Dropped ones don't count. */
async function videoUses(today: string): Promise<Array<Use & { made: boolean }>> {
  const conn = await db();
  const { data, error } = await conn.from("post_queue").select("day, slot, template, status").eq("platform", "tiktok")
    .in("status", ["planned", "ready", "rendering", "rendered", "queued", "posted"]).gte("day", addDays(today, -LOOK_BACK_DAYS)).limit(500);
  if (error) throw new Error(`post history: ${error.message}`);
  return ((data ?? []) as Array<Use & { status: string }>).map((r) => ({ day: r.day, slot: r.slot, template: r.template, made: r.status !== "planned" }));
}

/* --------------------------------------------------------------- what the numbers say */

/** Templates a slot has already given up on because their video failed its check. */
const failedOf = (r: { checks?: Record<string, unknown> | null }) => (Array.isArray(r.checks?.["failed"]) ? (r.checks["failed"] as unknown[]).map(String) : []);
/** A video that fails its check is replaced by another template at most this many times per slot. */
const MAX_STAND_INS = 2;
/** A slot stops trying other templates after this many that were built and then couldn't be written. */
const MAX_MISSES = 3;
/** How far back results count for what gets picked, and when. */
const TASTE_DAYS = 28;
/** The 5-or-7 trial reads further back: its four weeks and the days its last videos take to be read. */
const TRIAL_READ_DAYS = 35;

interface Learned { scored: Scored[]; taste: Taste; hours: Record<string, number>; trial: Trial }

const easternTime = (iso: string) => new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(iso));

/** Scores from the readings kept on sent rows. Any trouble = nothing learned, and everything runs as before. */
async function learned(now: number, settings?: PostAgentSettings): Promise<Learned> {
  try {
    const conn = await db();
    const s = settings ?? await readSettings();
    const { data } = await conn.from("post_queue").select("day, post_at, posted_at, template, caption, checks, data").eq("platform", "tiktok").eq("status", "posted")
      .gte("posted_at", new Date(now - TRIAL_READ_DAYS * 86_400_000).toISOString()).limit(500);
    const posted = (data ?? []) as Array<Pick<QueueRow, "day" | "post_at" | "posted_at" | "template" | "caption" | "checks" | "data">>;
    const readings = (r: Pick<QueueRow, "checks">) => (r.checks?.["result"] ?? {}) as Readings;
    const sunday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay() === 0;
    const scored = scorePosts(posted.filter((r) => Date.parse(r.posted_at ?? "") >= now - TASTE_DAYS * 86_400_000).map((r) => ({ template: r.template, text: `${r.caption} ${String(r.data?.["hook"] ?? "")}`, readings: readings(r), ...(sunday(r.day) ? {} : { time: easternTime(r.post_at) }) })));
    const trial = trialVerdict(posted.map((r): TrialPost => ({ day: r.day, readings: readings(r) })), s.trialFrom, easternDay(now));
    const recent = await conn.from("post_queue").select("checks").eq("platform", "tiktok").gte("day", addDays(easternDay(now), -3)).limit(100);
    const broken = new Set(((recent.data ?? []) as Array<Pick<QueueRow, "checks">>).flatMap(failedOf));
    return { scored, taste: tasteFrom(scored, broken), hours: hourValues(scored.filter((p) => isFun(p.template))), trial };
  } catch {
    return { scored: [], taste: tasteFrom([]), hours: {}, trial: { state: "off" } };
  }
}

/** Which film went out on which day, and how many film slots are planned but not yet filled. */
async function filmUses(): Promise<{ used: FilmUse[]; waiting: number }> {
  const conn = await db();
  const { data } = await conn.from("post_queue").select("day, status, facts").eq("platform", "tiktok").eq("template", "promo-film")
    .in("status", ["planned", "ready", "rendering", "rendered", "queued", "posted"]).limit(1000);
  const rows = (data ?? []) as Array<Pick<QueueRow, "day" | "status" | "facts">>;
  return { used: rows.flatMap((r) => (r.status !== "planned" && r.facts?.["film"] ? [{ film: String(r.facts["film"]), day: r.day }] : [])), waiting: rows.filter((r) => r.status === "planned").length };
}

/**
 * Once a day: each sent TikTok's views and average seconds watched, from Buffer onto its own row (checks.result).
 * After 11 AM ET, when Buffer has done its daily refresh. A failed read is simply tried again tomorrow.
 */
export async function readResults(now = Date.now(), settings?: PostAgentSettings) {
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).format(new Date(now)));
  if (hour < 11) return { results: 0 };
  const { once } = await import("./notify.server");
  if (!(await once(`post-agent-results:${easternDay(now)}`))) return { results: 0 };
  const s = settings ?? await readSettings();
  const { bufferChannels, pickChannel, bufferNumbers } = await import("./buffer.server");
  const ch = await bufferChannels();
  const channel = ch.ok ? pickChannel(ch.data, "tiktok", s.tiktokChannel) : null;
  if (!channel) return { results: 0, resultsError: ch.ok ? "no TikTok channel" : ch.error };
  const numbers = await bufferNumbers(channel.organizationId, channel.id);
  if (!numbers.ok) return { results: 0, resultsError: numbers.error };
  const of = new Map(numbers.data.map((n) => [n.id, n]));
  const conn = await db();
  const { data } = await conn.from("post_queue").select("id, buffer_post_id, posted_at, checks").eq("platform", "tiktok").eq("status", "posted")
    .gte("posted_at", new Date(now - 21 * 86_400_000).toISOString()).order("posted_at", { ascending: false }).limit(100);
  const writes = ((data ?? []) as Array<Pick<QueueRow, "id" | "buffer_post_id" | "checks"> & { posted_at: string }>).flatMap((r) => {
    const n = of.get(r.buffer_post_id ?? "");
    const result = n ? addReading(r.checks?.["result"] as Readings | undefined, r.posted_at, now, n.views, n.watch) : null;
    return result ? [{ id: r.id, checks: { ...r.checks, result } }] : [];
  }).slice(0, 100);
  for (let i = 0; i < writes.length; i += 8) {
    await Promise.all(writes.slice(i, i + 8).map((w) => conn.from("post_queue").update({ checks: w.checks as never }).eq("id", w.id).eq("status", "posted")));
  }
  return { results: writes.length };
}

/** Lay out today and tomorrow. Existing rows are never touched. */
export async function ensurePlan(now = Date.now()) {
  const conn = await db();
  const today = easternDay(now);
  // Kickoffs for the two days, so the Game Day Breakdown lands three hours before the day's last game.
  const { data: games } = await conn.from("nfl_games").select("kickoff")
    .gte("kickoff", new Date(now - 36 * 3_600_000).toISOString()).lte("kickoff", new Date(now + 72 * 3_600_000).toISOString());
  const kickoffs = ((games ?? []) as Array<{ kickoff: string | null }>).map((g) => g.kickoff).filter((k): k is string => Boolean(k));
  // Today first, then tomorrow around it: each day sees what went out before it and what is already laid out.
  const uses = await videoUses(today);
  const settings = await readSettings();
  const { taste, hours, trial } = await learned(now, settings);
  const films = await filmUses();
  let waiting = films.waiting;
  const rows = [today, addDays(today, 1)].flatMap((day) => {
    const film = freshFilms(FILMS, films.used, day, settings.gameOpen).length > waiting;
    const plan = planDay(day, kickoffs, uses, taste, { videos: videosOn(day, settings, trial.state), hours, film });
    if (plan.some((p) => p.template === "promo-film" && !uses.some((u) => u.day === day && u.slot === p.slot))) waiting++;
    for (const p of plan) if (p.platform === "tiktok" && !uses.some((u) => u.day === day && u.slot === p.slot)) uses.push({ day, slot: p.slot, template: p.template, made: false });
    return plan.map((p) => ({ day, slot: p.slot, platform: p.platform, format: p.format, template: p.template, kind: p.kind, post_at: easternToUtc(day, p.time) }));
  }
  // A slot added after its time has passed (a new slot planned mid-day) would only be dropped as late.
  ).filter((r) => Date.parse(r.post_at) > now);
  const { error } = await conn.from("post_queue").upsert(rows, { onConflict: "day,platform,slot", ignoreDuplicates: true });
  if (error) throw new Error(`post plan: ${error.message}`);
  return rows.length;
}

/* --------------------------------------------------------------- data */

interface Snapshot { pool: LabPool; intel: LabIntel; /** Every player, hurt ones included (pool.players is the healthy post pool). */ all?: LabPlayer[] }

async function snapshot(): Promise<Snapshot | null> {
  const conn = await db();
  const { data } = await conn.from("public_lab_snapshots").select("pool,intel").eq("preset", "ppr").maybeSingle();
  return data ? { pool: data.pool as LabPool, intel: data.intel as LabIntel } : null;
}

const SKILL = new Set(["QB", "RB", "WR", "TE"]);
const healthy = (p: LabPlayer) => !/^(out|ir|o|pup|sus|doubtful|d)$/i.test((p.injury ?? "").trim());

/** A player's recorded PPR weeks (from the snapshot's usage), week → points. */
function weekPoints(intel: LabIntel, id: string) {
  const m = new Map<number, number>();
  for (const w of intel.usage?.[id] ?? []) if (typeof w.ppr === "number") m.set(w.w, w.ppr);
  return m;
}

function lastN(intel: LabIntel, id: string, n: number) {
  const pts = [...weekPoints(intel, id).entries()].sort((a, b) => a[0] - b[0]).slice(-n).map((x) => x[1]);
  return pts.length ? round1(pts.reduce((a, b) => a + b, 0) / pts.length) : null;
}

/** Everything the writer may say about a player. Numbers only from here. */
function playerFacts(p: LabPlayer, intel: LabIntel, played = false) {
  return {
    name: p.name, team: p.team, pos: p.pos, posRank: p.posRank ?? null, ppg: round1(p.ppg), games: p.games,
    // Once his game this week is over, there is no "this week" left to talk about (post-agent-timing.ts).
    last3: lastN(intel, p.id, 3), thisWeekProj: played ? null : round1(p.week), opponent: played ? null : p.opp, valueGrade: p.value,
    seasonPoints: round1(p.ppg * p.games), injury: p.injury || "healthy", ...(played ? { playedThisWeek: true } : {}),
  };
}

/** Team badge image path; the render job draws team-color badges for these (social/templates/lib/placeholders.py). */
const badge = (p: { team: string; name: string }) => `assets/team/${(p.team || "FA").toUpperCase()}-${initials(p.name) || "X"}.png`;

/** Players featured in posts written in the last three days (nobody repeats). */
async function recentIds(now: number) {
  const conn = await db();
  const { data } = await conn.from("post_queue").select("facts").gte("day", addDays(easternDay(now), -3)).not("facts", "is", null);
  const out = new Set<string>();
  for (const r of (data ?? []) as Array<{ facts: { ids?: unknown } | null }>) for (const id of Array.isArray(r.facts?.ids) ? r.facts!.ids : []) out.add(String(id));
  return out;
}

interface Built { data: Record<string, unknown>; facts: Record<string, unknown>; ask: string; template: PostTemplate; /** Names the caption must not give away (Guess the Player). */ forbid?: string[]; /** Why a different TikTok went out than planned. */ swap?: string }
type BuildFail = { fail: string };

function buildTake(row: QueueRow, snap: Snapshot, forecasts: Forecast[], recent: Set<string>, sense: typeof import("./post-agent-sense"), timing: Timing): Built | BuildFail {
  // Evening take leans sell-high (contrarian), lunch take leans breakout; buy-low fills in. In the fantasy
  // playoffs most leagues can't trade any more, so both lead with the breakout and trade calls only fill in.
  const playoffs = (snap.pool.playoffWeeks ?? []).includes(snap.pool.week);
  const order: Array<Forecast["call"]> = row.slot === 4 && !playoffs ? ["sell_high", "breakout", "buy_low"] : ["breakout", "buy_low", "sell_high"];
  for (const call of order) {
    const pick = forecasts
      .filter((f) => f.call === call && f.confidence >= 45 && SKILL.has(f.pos) && healthy(f.player) && !recent.has(f.id) && f.player.games >= 4
        // Nobody whose game is on, or kicks off before this goes out: his numbers would be old by then.
        && gameState(f.player, timing) !== "unsettled"
        // A breakout the projection doesn't believe this week isn't one to shout about (Dec 20, 2026: "the name
        // to grab", printed next to a 9.5 projection, the week his quarterback was ruled out).
        && !(call === "breakout" && gameState(f.player, timing) === "upcoming" && f.player.week < (sense.STARTER_PPG[f.pos] ?? 11) * 0.9)
        // The call has to make sense to a fantasy player right now (no "breakouts" scoring 4 a game).
        && sense.callProblem(call, f.player, snap.intel) === null)
      .sort((a, b) => b.strength * b.confidence - a.strength * a.confidence)[0];
    if (!pick) continue;
    const p = pick.player;
    const facts = {
      ids: [p.id], call,
      player: playerFacts(p, snap.intel, gameState(p, timing) === "done"),
      week: snap.pool.week,
      signals: pick.support.slice(0, 4).map((e) => ({ what: e.label, value: e.value, meaning: e.detail })),
      against: pick.against.slice(0, 2).map((e) => ({ what: e.label, value: e.value })),
    };
    const stats = [
      { label: "PPG", value: String(round1(p.ppg)) },
      { label: "Last 3", value: facts.player.last3 === null ? "—" : String(facts.player.last3) },
      { label: `${p.pos} rank`, value: p.posRank ? `#${p.posRank}` : "—" },
    ];
    const kicker = call === "breakout" ? "BREAKOUT WATCH" : call === "sell_high" ? "SELL HIGH" : "BUY LOW";
    return {
      template: "take",
      facts,
      data: { kicker, name: p.name, team: p.team, pos: p.pos, color: teamColor(p.team), stats, week: snap.pool.week },
      ask: `Write a ${kicker.toLowerCase()} take on ${p.name}. The call is "${call.replace("_", " ")}". Pick a side hard and make people want to argue.
hook: the headline on the image, max 60 characters, no player name needed (it's printed big).
take: one or two sentences on the image under the stats, max 140 characters, the real reason with one number.
stamp: 1 to 2 words stamped on the image (like FRAUD WATCH, SELL NOW, BUY THE DIP, HE'S HIM), max 14 characters.
caption: the X post, max 270 characters, ends with a question that starts an argument and at most one hashtag.`,
    };
  }
  return { fail: "No take cleared the bar today (no confident breakout, sell-high or buy-low call)." };
}

async function buildList(row: QueueRow, snap: Snapshot, forecasts: Forecast[], recent: Set<string>, timing: Timing, sense: typeof import("./post-agent-sense")): Promise<Built | BuildFail> {
  const picks = await import("./content-picks");
  const topic = LIST_TOPIC[new Date(`${row.day}T12:00:00Z`).getUTCDay()]!;
  const kind = row.kind as import("@/components/creator/graphic-model").GraphicTemplate;
  const recap = kind === "booms";
  // A recap is about the weekend that just happened (Monday: this week's games, once most are over), and only
  // players whose game is over. Every other list prints this week's projection, so only players still to play.
  const rw = recap ? recapWeek(snap.pool, snap.intel) : snap.pool.week;
  if (rw === null) return { fail: "This week's games aren't far enough along for a weekend recap, and last week's is old news." };
  const from = recap
    ? (rw === snap.pool.week ? snap.pool.players.filter((p) => gameState(p, timing) === "done") : snap.pool.players)
    : upcomingAt(snap.pool.players, timing);
  const ctx = { now: timing.postAt, recent, week: rw, format: "portrait" };
  const fromIds = new Set(from.map((p) => p.id));
  const slate = picks.pickSlate(kind, from, snap.intel, ctx, forecasts.filter((f) => fromIds.has(f.id)));
  const byId = new Map(from.map((p) => [p.id, p]));
  // Start/sit, smash and buy-low lists are about startable players; waiver and sneaky lists are allowed deeper,
  // but still need a real role (a starter's projection this week or starter production lately).
  const deep = kind === "waiver" || kind === "plays", recapList = recap;
  // Nobody sits a top scorer (Dec 20, 2026: DeVonta Smith, 19.6 a game, led a "Sit them this week" list).
  const studs = kind === "tough" ? (await import("./post-agent-videos/info")).seasonStuds(snap.all ?? snap.pool.players) : new Set<string>();
  const fits = (p: LabPlayer) => recapList || (deep
    ? p.week >= (sense.STARTER_PPG[p.pos] ?? 99) * 0.8 || (sense.recentPpg(snap.intel, p.id) ?? 0) >= (sense.STARTER_PPG[p.pos] ?? 99) * 0.8
    : sense.isRelevant(p, snap.intel) && !(kind === "tough" && (sense.isElite(p) || studs.has(p.id))));
  const players = slate.ids.map((id) => byId.get(id)).filter((p): p is LabPlayer => Boolean(p) && fits(p!)).slice(0, 4);
  if (players.length < 3) return { fail: `Only ${players.length} players cleared the bar for "${topic.label}" today.` };
  const facts = {
    ids: players.map((p) => p.id), topic: topic.label, week: ctx.week,
    players: players.map((p) => ({ ...playerFacts(p, snap.intel), lastWeekPoints: recap ? round1(weekPoints(snap.intel, p.id).get(ctx.week) ?? 0) : undefined, note: slate.calls[p.id] ?? slate.whys?.[p.id] ?? null })),
  };
  const statFor = (p: LabPlayer) => recap
    ? { label: `Wk ${ctx.week}`, value: String(round1(weekPoints(snap.intel, p.id).get(ctx.week) ?? 0)) }
    : { label: "Proj", value: String(round1(p.week)) };
  return {
    template: "list",
    facts,
    data: { kicker: topic.label.toUpperCase(), week: ctx.week, rows: players.map((p) => ({ name: p.name, team: p.team, pos: p.pos, color: teamAccent(p.team), stat: statFor(p) })) },
    ask: `Write a "${topic.label}" list post for Week ${ctx.week} featuring these ${players.length} players, in this order.
hook: headline on the image, max 60 characters.
lines: exactly ${players.length} lines, one per player in the same order, max 70 characters each, each with a real reason (a number from the facts when there is one). Don't start a line with the player's name (it's printed next to it).
caption: the X post, max 270 characters, names the players, ends with a question, at most one hashtag.`,
  };
}

/** Trades are about players people actually roster and start (post-agent-sense.ts). */
const isRelevantNow = (p: LabPlayer, snap: Snapshot) => isRelevant(p, snap.intel);

function buildTrade(row: QueueRow, snap: Snapshot, forecasts: Forecast[], recent: Set<string>, timing: Timing, picks: typeof import("./content-picks"), packageValue: (v: number[]) => number): Built | BuildFail {
  const kinds = ["trade_fair", "trade_idea", "trade_trap"] as const;
  const seed = daySeed(row.day, row.slot);
  for (let i = 0; i < kinds.length; i++) {
    const kind = kinds[(seed + i) % kinds.length]!;
    const t = picks.pickTrade(kind, snap.pool.players.filter((p) => isRelevantNow(p, snap)), snap.intel, { now: timing.postAt, recent, week: snap.pool.week }, seed, forecasts);
    if (!t) continue;
    const byId = new Map(snap.pool.players.map((p) => [p.id, p]));
    const give = t.a.map((id) => byId.get(id)).filter((p): p is LabPlayer => Boolean(p));
    const get = t.b.map((id) => byId.get(id)).filter((p): p is LabPlayer => Boolean(p));
    if (!give.length || !get.length) continue;
    const gv = Math.round(packageValue(give.map((p) => p.value))), rv = Math.round(packageValue(get.map((p) => p.value)));
    const stamp = tradeStamp(rv, gv);
    const pf = (p: LabPlayer) => playerFacts(p, snap.intel, gameState(p, timing) === "done");
    const facts = { ids: [...t.a, ...t.b], youGive: give.map(pf), youGet: get.map(pf), giveValue: gv, getValue: rv, verdict: stamp, week: snap.pool.week };
    const side = (ps: LabPlayer[], value: number) => ({ value, players: ps.map((p) => ({ name: p.name, team: p.team, pos: p.pos, color: teamAccent(p.team), ppg: round1(p.ppg) })) });
    return {
      template: "trade",
      facts,
      data: { stamp, give: side(give, gv), get: side(get, rv), week: snap.pool.week },
      ask: `Write a trade verdict post. Values are the BB Sports Trade Calculator's (higher = more valuable). The verdict for the person receiving "youGet" is ${stamp} (FLEECE = they got robbed, STEAL = they won, FAIR = close).
call: the verdict line on the image, max 70 characters (like "Hit accept before he changes his mind.").
why: one line on the image, max 110 characters, the reason with a number.
caption: the X post, max 270 characters, lays out the deal and asks people if they'd do it, at most one hashtag.`,
    };
  }
  return { fail: "No trade cleared the bar today." };
}

/** The last completely played NFL week in this data (post-agent-timing finishedWeek). */
const doneWeek = (snap: Snapshot) => finishedWeek(snap.pool, snap.intel);

/**
 * Big moment: a huge individual night in any sport (app-post-builders bigMoment rules, the same ones the
 * old "Big moment" posts used) from the last 20 hours, not posted in the last 3 days. It takes the
 * evening X slot; with no moment, the evening take runs.
 */
const MOMENT_SPORTS = ["nfl", "nba", "nhl", "mlb"] as const;

async function buildMoment(now: number): Promise<Built | null> {
  const conn = await db();
  const today = easternDay(now), yesterday = addDays(today, -1);
  const { data } = await conn.from("player_game_scores")
    .select("athlete_id, athlete_name, team_code, sport, bb_score, headline, stat_line, external_game_id, game_date")
    .eq("is_final", true).in("game_date", [yesterday, today]).gte("bb_score", 60)
    // Only sports BB Sports has fantasy for (Dec 18, 2026: a Finnish soccer hat trick got picked).
    .in("sport", [...MOMENT_SPORTS])
    .gte("updated_at", new Date(now - 20 * 3_600_000).toISOString()).order("bb_score", { ascending: false }).limit(60);
  const rows = (data ?? []) as Array<{ athlete_id: string; athlete_name: string; team_code: string; sport: string; bb_score: number; headline: string; stat_line: Record<string, number> | null; external_game_id: string }>;
  if (!rows.length) return null;
  const { data: used } = await conn.from("post_queue").select("facts").eq("template", "moment").gte("day", addDays(today, -3));
  const usedKeys = new Set(((used ?? []) as Array<{ facts: { key?: string } | null }>).map((u) => u.facts?.key).filter(Boolean));
  const B = await import("./app-post-builders");
  for (const r of rows) {
    const key = `${r.sport}:${r.external_game_id}:${r.athlete_id}`;
    if (usedKeys.has(key)) continue;
    const moment = B.bigMoment(r.sport, r.stat_line ?? {}, Number(r.bb_score));
    if (!moment) continue;
    const { data: g } = await conn.from("sport_games").select("away_code, home_code, away_score, home_score").eq("sport", r.sport).eq("external_id", r.external_game_id).maybeSingle();
    const result = g ? `Final: ${g.away_code} ${g.away_score}, ${g.home_code} ${g.home_score}` : "Final";
    const hero = B.momentHero({ name: r.athlete_name, team: r.team_code, headline: r.headline, bb: Number(r.bb_score) }, moment, result);
    const { SPORT_LABEL } = await import("./app-post-kinds");
    const sport = SPORT_LABEL[r.sport] ?? r.sport.toUpperCase();
    return {
      template: "moment",
      facts: { ids: [r.athlete_id], key, sport, player: r.athlete_name, team: r.team_code, statLine: r.stat_line ?? {}, headline: r.headline, why: moment.reason, bbScore: Math.round(Number(r.bb_score)), result },
      data: { kicker: `${hero.heat} · ${sport}`.toUpperCase(), name: hero.name, team: hero.team, stat: hero.stat, unit: hero.unit, chips: hero.chips, score: hero.score, result: hero.result, color: r.sport === "nfl" ? teamAccent(r.team_code) : "#f5c542" },
      ask: `Write a "big moment" post about ${r.athlete_name}'s night (${moment.reason}). BB Score is the app's 0-100 game grade; ${Math.round(Number(r.bb_score))} is rare. Hype it like the whole group chat is losing it.
hook: the headline on the image, max 60 characters (his huge stat is printed separately, so the hook can be the reaction).
caption: the X post, max 270 characters, says what he did with the real numbers, asks where this ranks, at most one hashtag.`,
    };
  }
  return null;
}

/* ----- TikTok episodes (shapes match social/templates/<id>/template.json) ----- */

const POS_ROTATION = ["WR", "RB", "QB", "TE"] as const;

function buildFleece(row: QueueRow, snap: Snapshot, forecasts: Forecast[], recent: Set<string>, timing: Timing, picks: typeof import("./content-picks"), episode: number): Built | BuildFail {
  // A few starting points, not one: the picker returns a single trade per seed, and a two-for-one is no use here.
  for (const n of [0, 1, 2, 3, 4, 5]) for (const kind of ["trade_trap", "trade_fair", "trade_idea"] as const) {
    const seed = daySeed(row.day, 41) + n * 7;
    const t = picks.pickTrade(kind, snap.pool.players.filter((p) => !recent.has(p.id) && isRelevantNow(p, snap)), snap.intel, { now: timing.postAt, recent, week: snap.pool.week }, seed, forecasts);
    if (!t || t.a.length !== 1 || t.b.length !== 1) continue;
    const byId = new Map(snap.pool.players.map((p) => [p.id, p]));
    const give = byId.get(t.a[0]!), get = byId.get(t.b[0]!);
    if (!give || !get) continue;
    const verdict = tradeStamp(get.value, give.value);
    const meta = (p: LabPlayer) => `${p.pos} · ${p.team} · ${round1(p.ppg)} PPG`;
    const facts = { ids: [give.id, get.id], youGet: playerFacts(get, snap.intel, gameState(get, timing) === "done"), youGive: playerFacts(give, snap.intel, gameState(give, timing) === "done"), getValue: get.value, giveValue: give.value, verdict, episode };
    return {
      template: "fleece-or-fair",
      facts,
      data: {
        case: episode,
        get: [get.name, meta(get), badge(get), teamAccent(get.team), get.value],
        give: [give.name, meta(give), badge(give), teamAccent(give.team), give.value],
        verdict, call: "", why: "", math_label: "BB Sports Trade Calculator value", plus: false,
      },
      ask: `This is "Fleece or Fair" episode ${episode}, a TikTok. Someone is offered ${get.name} (you get) for ${give.name} (you give). Trade Calculator values: get ${get.value}, give ${give.value}. Verdict: ${verdict} (FLEECE = decline, STEAL = smash accept, FAIR = coin flip).
call: the decision line shown big, max 44 characters, starts with ACCEPT, DECLINE or YOUR CALL then a short punch (like "DECLINE. Gibbs is worth way more.").
why: one line, max 60 characters, the math reason with a number from the facts.
caption: the TikTok caption, max 300 characters, asks viewers if they'd take it, up to three hashtags at the end.`,
    };
  }
  return { fail: "No clean one-for-one trade cleared the bar today." };
}

function buildBlindRank(row: QueueRow, snap: Snapshot, recent: Set<string>, episode: number, through: number): Built | BuildFail {
  // The position moves on with each episode; if everyone good at it was just in a post, the next position goes.
  let why = "";
  for (let i = 0; i < POS_ROTATION.length; i++) {
    const b = blindRankAt(POS_ROTATION[(episode + i) % POS_ROTATION.length]!, row, snap, recent, episode, through);
    if (!("fail" in b)) return b;
    why ||= b.fail;
  }
  return { fail: why };
}

function blindRankAt(pos: string, row: QueueRow, snap: Snapshot, recent: Set<string>, episode: number, through: number): Built | BuildFail {
  const pool = snap.pool.players.filter((p) => p.pos === pos && p.games >= 5 && p.ppg > 0).sort((a, b) => b.ppg - a.ppg).slice(0, pos === "QB" || pos === "TE" ? 18 : 36);
  if (pool.length < 10) return { fail: `Not enough ${pos}s with 5+ games for Blind Rank.` };
  const rand = seeded(daySeed(row.day, 77));
  // One from each fifth of the top group, so the five are spread out and the order isn't obvious.
  const bands = 5, size = Math.floor(pool.length / bands);
  const chosen: LabPlayer[] = [];
  for (let b = 0; b < bands; b++) {
    const band = pool.slice(b * size, (b + 1) * size).filter((p) => !recent.has(p.id));
    const p = band[Math.floor(rand() * band.length)];
    if (p) chosen.push(p);
  }
  if (chosen.length < 5) return { fail: "Couldn't find five fresh players for Blind Rank." };
  for (let i = chosen.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [chosen[i], chosen[j]] = [chosen[j]!, chosen[i]!]; }
  const slots = blindSlots(chosen.map((p) => p.value), pool.map((p) => p.value));
  const truth = [...chosen].sort((a, b) => b.ppg - a.ppg).map((p) => p.name);
  const facts = { ids: chosen.map((p) => p.id), position: pos, players: chosen.map((p) => playerFacts(p, snap.intel)), placed: chosen.map((p, i) => ({ name: p.name, slot: slots[i] })), trueOrderByPpg: truth };
  return {
    template: "blind-rank",
    facts,
    data: {
      position: pos, season: snap.pool.season, episode, through,
      players: Object.fromEntries(chosen.map((p) => [p.name, { team: p.team, img: badge(p), ppg: round1(p.ppg), pts: round1(p.ppg * p.games), gp: p.games, ok: true }])),
      order: chosen.map((p, i) => [p.name, slots[i], ""]),
    },
    ask: `This is a "Blind Rank" TikTok: ${pos}s appear one at a time and the host locks each into a slot 1-5 before seeing the next. The placements are already decided (in "placed", in order). Then the real order by points per game is revealed.
reactions: exactly 5 short reactions, one per placement in order, max 28 characters each, in the host's voice as he places them (like "Easy. He's my #1.", "Rookie. #4 feels right."). For the last one, if only one slot was left, say "ONLY #N LEFT" with that slot.
caption: the TikTok caption, max 300 characters, dares viewers to rank them blind themselves, up to three hashtags at the end.`,
  };
}

/** The jersey numbers, where they are known: the video draws every player's jersey. */
async function bracketNumbers(built: Built | BuildFail, snap: Snapshot): Promise<Built | BuildFail> {
  const bios = "fail" in built ? null : await playerBios().catch(() => null);
  if ("fail" in built || !bios) return built;
  const ids = built.facts["ids"] as string[];
  (built.data as { players: Array<{ number?: string }> }).players.forEach((p, i) => {
    const espn = (snap.all ?? snap.pool.players).find((x) => x.id === ids[i])?.espnId, jersey = espn ? bios[espn]?.jersey : "";
    if (jersey) p.number = jersey;
  });
  return built;
}

function buildBracket(row: QueueRow, snap: Snapshot, episode: number, through: number): Built | BuildFail {
  // A new position and new weeks every episode, so no two brackets are the same.
  const pos = (["RB", "WR", "QB", "TE"] as const)[episode % 4]!;
  const eight = bracketEight(snap.all ?? snap.pool.players, snap.intel, pos, through), players = eight.map((x) => x.p);
  if (players.length < 8) return { fail: `Not enough ${pos}s with ${BRACKET_GAMES}+ games for the bracket.` };
  const playedWeeks = Array.from({ length: Math.max(0, through) }, (_, i) => i + 1), men = players.map((p) => bracketWeeks(p, snap.intel, through));
  // Seven matchups, seven different weeks.
  const r = playedWeeks.length < 7 ? null : drawBracket(men.map((m) => m.points), playedWeeks, seeded(daySeed(row.day, 9 + episode * 101)));
  if (!r) return { fail: "Too few weeks played for a random-week bracket." };
  const { log, champ } = r, off = r.off.map((who, k) => (who === null ? null : { who, why: men[who]!.why(log[k]![2]) }));
  const facts = {
    ids: players.map((p) => p.id), position: pos, seeds: players.map((p, i) => ({ seed: i + 1, ...playerFacts(p, snap.intel), ppg: round1(eight[i]!.ppg), games: eight[i]!.games })),
    games: log.map(([a, b, week, pa, pb, w], k) => ({ week, a: players[a]!.name, aPoints: pa, b: players[b]!.name, bPoints: pb, winner: players[w]!.name, ...(off[k] ? { didNotPlay: players[off[k]!.who]!.name, because: { bye: "bye week", out: "out that week", none: "no stats that week" }[off[k]!.why] } : {}) })),
    champion: players[champ]!.name,
  };
  return {
    template: "random-week-bracket",
    facts,
    data: { position: pos, season: snap.pool.season, episode, through, players: players.map((p, i) => ({ name: p.name, team: p.team, ppg: round1(eight[i]!.ppg), img: badge(p) })), log, champ, off },
    ask: `This is a "Random Week Bracket" TikTok: the top 8 ${pos}s by PPG, and each matchup is decided by a random real week of this season, nearly always one both of them played. Where one didn't, "didNotPlay" and "because" say who and why. The results are in "games"; ${players[champ]!.name} won it.
caption: the TikTok caption, max 300 characters, never names the champion or the final score (the bracket is the reveal), asks viewers to call the winner before the final, up to three hashtags at the end.`,
  };
}

/** Draft, college and jersey number by ESPN id, from nflverse's players file (same source as nfl-advanced). Saved for a week. */
interface Bio { college: string; year: number | null; round: number | null; pick: number | null; jersey: string }
async function playerBios(): Promise<Record<string, Bio>> {
  const { durableFeed } = await import("./lab-cache.server");
  return durableFeed("post-agent:bios:v1", 7 * 86_400_000, 30 * 86_400_000, async () => {
    const res = await fetch("https://github.com/nflverse/nflverse-data/releases/download/players/players.csv", { headers: { "user-agent": "Mozilla/5.0 BBSports" }, signal: AbortSignal.timeout(45_000) });
    if (!res.ok) throw new Error(`nflverse players ${res.status}`);
    const { parseCsv } = await import("./nfl-advanced.server");
    const n = (v: string | undefined) => (v && v !== "NA" && Number.isFinite(Number(v)) ? Number(v) : null);
    const out: Record<string, Bio> = {};
    for (const p of parseCsv(await res.text())) {
      const espn = p["espn_id"];
      if (!espn || !["QB", "RB", "WR", "TE"].includes(p["position"] ?? "")) continue;
      out[espn] = { college: (p["college_name"] || p["college"] || "").replace(/^NA$/, ""), year: n(p["draft_year"]) ?? n(p["rookie_season"]), round: n(p["draft_round"]), pick: n(p["draft_pick"]), jersey: (p["jersey_number"] || "").replace(/^NA$/, "") };
    }
    if (Object.keys(out).length < 500) throw new Error("nflverse players file looked empty");
    return out;
  });
}

async function buildGuess(row: QueueRow, snap: Snapshot, recent: Set<string>, episode: number): Promise<Built | BuildFail> {
  const bios = await playerBios().catch(() => null);
  if (!bios) return { fail: "Couldn't load draft and college data for Guess the Player." };
  const season = (p: LabPlayer) => p.ppg * p.games;
  const pool = snap.pool.players.filter((p) => SKILL.has(p.pos) && p.games >= 6 && p.espnId && bios[p.espnId]?.college).sort((a, b) => season(b) - season(a));
  // Recognizable but not the first name everyone shouts: seasons ranked 4th–45th overall.
  const band = pool.slice(3, 45).filter((p) => !recent.has(p.id));
  if (!band.length) return { fail: "No fresh player for Guess the Player today." };
  const p = band[Math.floor(seeded(daySeed(row.day, 13))() * band.length)]!;
  const bio = bios[p.espnId!]!;
  // His rank among EVERY player at the position, hurt ones included (the pool above is healthy players with a
  // known college: ranking inside it called a player "3rd among RBs" while an injured back sat ahead of him).
  const posRank = (snap.all ?? snap.pool.players).filter((x) => x.pos === p.pos && season(x) > season(p)).length + 1;
  const weeks = snap.intel.usage?.[p.id] ?? [];
  const sum = (f: (w: (typeof weeks)[number]) => number | null | undefined) => Math.round(weeks.reduce((a, w) => a + (f(w) ?? 0), 0));
  const rush = sum((w) => w.rushYd), recYd = sum((w) => w.recYd), rec = sum((w) => w.rec);
  const fmt = (n: number) => n.toLocaleString("en-US");
  const line = p.pos === "QB" ? `${round1(p.ppg)} PPG · ${fmt(rush)} rush yds` : p.pos === "RB" ? `${fmt(rush)} rush yds · ${rec} rec · ${fmt(recYd)} rec yds` : `${rec} rec · ${fmt(recYd)} yds · ${round1(p.ppg)} PPG`;
  const draft = bio.round && bio.pick ? `${ordinal(bio.round)} round, pick #${bio.pick}${bio.year ? `, ${bio.year}` : ""}` : `Undrafted${bio.year ? `, ${bio.year}` : ""}`;
  const giveaway = `${bio.college}.${bio.jersey ? ` Wears #${bio.jersey}.` : ""}`;
  const pts = round1(season(p));
  const facts = { ids: [p.id], name: p.name, team: p.team, pos: p.pos, seasonPoints: pts, positionRank: posRank, ppg: round1(p.ppg), games: p.games, rushYards: rush, receptions: rec, receivingYards: recYd, college: bio.college, draft };
  return {
    template: "guess-the-player",
    facts,
    forbid: [p.name],
    data: {
      day: episode,
      img: `assets/jersey/${p.team.toUpperCase()}-${(bio.jersey || "").replace(/\D/g, "").slice(0, 2)}.png`,
      name: p.name.toUpperCase(), meta: `${p.team} · ${p.pos} · ${pts} PPR pts, ${ordinal(posRank)} among ${p.pos}s`, color: teamAccent(p.team),
      clues: [[`${snap.intel.season} so far`, line], ["Draft", draft], ["Giveaway", giveaway]],
    },
    ask: `This is "Guess the Player", a TikTok: three clues, then the reveal. The answer is ${p.name}; NEVER write his name or any part of it, his team or his college in the caption.
caption: the TikTok caption, max 300 characters, dares viewers to guess before clue 3 and comment their answer, up to three hashtags at the end.`,
  };
}

/** The Games pack: every NFL season since 1999. */
async function nflPack() {
  const { serverPack } = await import("./games.server");
  // The job's own address has refused this file before (403); the public site is the backup.
  return serverPack("nfl").catch(async () => {
    const { indexPack, PACK_VERSION } = await import("./games/pack");
    const r = await fetch(`https://bbsports.app/games-data/nfl.v${PACK_VERSION}.json`, { signal: AbortSignal.timeout(30_000) }).catch(() => null);
    return r?.ok ? indexPack(await r.json()) : null;
  });
}

async function buildYears(row: QueueRow, episode: number): Promise<Built | BuildFail> {
  const index = await nflPack();
  if (!index) return { fail: "The Games data didn't load for the Random Year Bracket." };
  const { yearEpisode } = await import("./post-agent-years");
  const pos = (["WR", "RB", "QB", "TE"] as const)[(episode + 3) % 4]!;   // the first one is the receivers
  const ep = yearEpisode(index, pos, seeded(daySeed(row.day, 1900 + episode * 101)));
  if (!ep) return { fail: `Not enough long ${pos} careers for the Random Year Bracket.` };
  const name = (i: number) => ep.players[i]!.name;
  return {
    template: "random-year-bracket",
    facts: {
      ids: [], position: pos, since: ep.since, seeds: ep.players.map((p, i) => ({ seed: i + 1, name: p.name })), champion: name(ep.champ),
      games: ep.log.map(([a, b, [ya, yb], pa, pb, w]) => ({ a: name(a), aYear: ya, aSeasonPoints: pa, b: name(b), bYear: yb, bSeasonPoints: pb, winner: name(w) })),
    },
    data: { ...ep, episode },
    ask: `This is a "Random Year Bracket" TikTok: eight all-time ${pos}s, and each matchup spins a random real season of each man's own career; more PPR points in that whole season wins. The results are in "games"; ${name(ep.champ)} won it.
caption: the TikTok caption, max 300 characters, never names the champion or the final score (the bracket is the reveal), asks viewers to call the winner before the final, up to three hashtags at the end.`,
  };
}

async function buildPerfect(row: QueueRow, episode: number): Promise<Built | BuildFail> {
  const index = await nflPack();
  if (!index) return { fail: "The Games data didn't load for Perfect Season." };
  const { perfectEpisode } = await import("./post-agent-perfect");
  const ep = perfectEpisode(index, daySeed(row.day, 1700), episode);
  if (!ep) return { fail: "The Perfect Season bot couldn't finish a run today." };
  const losses = ep.games.filter((g) => !g.win).length;
  const facts = {
    ids: [], goal: "17-0", games: 17, record: ep.record, projected: ep.projected, perfect: ep.perfect, losses, result: ep.endLine,
    picks: ep.picks.map((p) => ({ slot: p.slot, player: p.name, from: `${p.season} ${p.team}`, line: p.line })),
  };
  return {
    template: "perfect-season",
    facts,
    data: { ...ep },
    ask: `This is "Perfect Season", a TikTok: a roster drafted one pick at a time from random real NFL team-seasons (the in-app Perfect Season game), then a simulated 17-game season. The ending is the hook, so the caption must NEVER give the final record, the number of losses or whether it went perfect.
caption: the TikTok caption, max 300 characters, sets up the question (can this roster go 17-0?) and names one or two of the picks, asks viewers to guess the record, dares viewers to draft a better roster in the free BB Sports Games app, up to three hashtags at the end.`,
  };
}

/* ----- TikTok batch 2 (src/lib/post-agent-videos, branch tiktok-templates-2) ----- */

/** Data the batch-2 builders need that isn't in the Lab snapshot. Loaded once per run, only what's asked for. */
async function videoExtra(snap: Snapshot, needPlays: Timing | null): Promise<VideoExtra> {
  const extra: VideoExtra = {};
  const bios = await playerBios().catch(() => null);
  if (bios) {
    extra.jerseys = {};
    extra.bios = {};
    for (const p of snap.pool.players) {
      const b = p.espnId ? bios[p.espnId] : undefined;
      if (!b) continue;
      if (/^\d{1,2}$/.test(b.jersey)) extra.jerseys[p.id] = b.jersey;
      extra.bios[p.id] = { college: b.college, year: b.year, round: b.round, pick: b.pick };
    }
  }
  if (needPlays) {
    const plays = await replayPlays(snap, needPlays).catch(() => null);
    if (plays) extra.plays = plays;
  }
  return extra;
}

/** The recap week's touches for its top 10 non-QB scorers (game_plays, matched by ESPN athlete id). */
async function replayPlays(snap: Snapshot, timing: Timing): Promise<NonNullable<VideoExtra["plays"]>> {
  const W = recapWeek(snap.pool, snap.intel);
  if (W === null) return {};
  const top = snap.pool.players
    // This week's games only once they're over: a game still on has half a line.
    .filter((p) => ["RB", "WR", "TE"].includes(p.pos) && p.espnId && (W !== snap.pool.week || gameState(p, timing) === "done"))
    .map((p) => ({ p, pts: weekPoints(snap.intel, p.id).get(W) ?? 0 }))
    .filter((x) => x.pts >= 25).sort((a, b) => b.pts - a.pts).slice(0, 10);
  if (!top.length) return {};
  const conn = await db();
  const ids = top.map((x) => x.p.espnId!);
  const { data, error } = await conn.from("game_plays")
    .select("external_game_id,athlete_id,sequence,period,clock,team,play_type,text,athlete_role,yard_line")
    .eq("sport", "nfl").eq("season", snap.pool.season).eq("week", W).in("athlete_id", ids).in("athlete_role", ["rushing", "receiving"]).limit(1000);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as Array<import("./post-agent-replay").PlayRow & { external_game_id: string; athlete_id: string }>;
  const { data: games } = await conn.from("nfl_games").select("external_id,home_team,away_team").eq("season", snap.pool.season).eq("week", W);
  const { replayFromRows } = await import("./post-agent-replay");
  const out: NonNullable<VideoExtra["plays"]> = {};
  for (const { p } of top) {
    const mine = rows.filter((r) => r.athlete_id === p.espnId);
    if (!mine.length) continue;
    const team = mine[0]!.team || p.team;
    const g = (games ?? []).find((x) => x.external_id === mine[0]!.external_game_id);
    const home = g ? g.home_team === team : false;
    const opp = g ? (home ? g.away_team : g.home_team) : "";
    out[p.id] = { opp, home, plays: replayFromRows(mine, team) };
  }
  return out;
}

const WEEKLY_RECAPS = new Set<string>(["perfect-lineup", "points-replay"]);

/** Players already in this week's posts of one informative format (Game Day is one game a post, so it never repeats). */
async function sameFormatIds(template: string, week: number, selfId: string): Promise<Set<string>> {
  const out = new Set<string>();
  if (template === "game-day") return out;
  const conn = await db();
  const { data } = await conn.from("post_queue").select("id, facts").eq("template", template).in("status", ["ready", "rendering", "rendered", "queued", "posted"]).gte("day", addDays(easternDay(Date.now()), -6));
  for (const r of (data ?? []) as Array<{ id: string; facts: { ids?: unknown; week?: unknown } | null }>) {
    if (r.id === selfId || Number(r.facts?.week) !== week) continue;
    for (const id of Array.isArray(r.facts?.ids) ? r.facts!.ids : []) out.add(String(id));
  }
  return out;
}

/**
 * How each format treats players by where their game stands when the post goes out (post-agent-timing.ts).
 *  upcoming: talks about this week's game, so only players still to play.
 *  settled:  current form or trade value, so nobody whose game is on or about to be.
 *  cohort:   season numbers under a "through Week N" label, so one group: played this week, or not yet.
 * Formats not listed read finished weeks only (the week bracket counts its points a game up to there itself), are recaps with their own rule, or check players themselves.
 */
const TIME_CLASS: Partial<Record<PostTemplate, "upcoming" | "settled" | "cohort">> = {
  // (Would You Rather compares rest-of-season numbers, which count this week's game: only players still to play it.)
  "go-nuclear": "upcoming", "sim-10000": "upcoming", "would-you-rather": "upcoming",
  take: "settled", trade: "settled", "fleece-or-fair": "settled", "birthday-picks": "settled", "guess-the-player": "settled",
  "blind-rank": "cohort", "stat-shock": "cohort",
};

/** The snapshot a format may pick from at this post's time, and the week its season numbers run through. */
function viewFor(template: PostTemplate, snap: Snapshot, timing: Timing): { snap: Snapshot; through: number } {
  const cls = TIME_CLASS[template];
  const through = finishedWeek(snap.pool, snap.intel);
  if (!cls) return { snap, through };
  const c = cls === "cohort" ? seasonCohort(snap.pool.players, snap.pool, snap.intel, timing) : { players: cls === "upcoming" ? upcomingAt(snap.pool.players, timing) : settledAt(snap.pool.players, timing), through };
  return { snap: { ...snap, pool: { ...snap.pool, players: c.players } }, through: c.through };
}

async function buildVideo(row: QueueRow, template: PostTemplate, snap: Snapshot, recent: Set<string>, extra: VideoExtra, episode: number, timing: Timing, through: number, choose?: Choose): Promise<Built | BuildFail> {
  const { videoBuilder } = await import("./post-agent-videos");
  const mod = videoBuilder(template);
  if (!mod) return { fail: `No builder for ${template}` };
  // Weekly recaps are about one fixed week and run once a week: the week's stars will have been in other posts,
  // so the three-day no-repeat rule would stop them almost every time.
  // Informative posts name whoever the week calls for, whatever other posts used. What they must not do is
  // repeat themselves: Start/Sit runs four days running, so each one skips players an earlier one this week called.
  const info = (INFO_TEMPLATES as readonly string[]).includes(template);
  const fresh = WEEKLY_RECAPS.has(template) ? new Set<string>() : info ? await sameFormatIds(template, snap.pool.week, row.id) : recent;
  const r = mod.build({ day: row.day, seed: daySeed(row.day, row.slot * 97), episode, pool: snap.pool, intel: snap.intel, recent: fresh, extra, postAt: row.post_at, timing, through, ...(snap.all ? { league: snap.all } : {}), ...(choose ? { choose } : {}) });
  if ("fail" in r) return r;
  // Same number check the tests run: anything printed on the video has to come from the facts.
  const ok = allowedNumbers(r.facts);
  const bad = mod.onScreen(r.data).flatMap((t) => numbersIn(t).filter((n) => !ok.has(String(n))));
  if (bad.length) return { fail: `The video would show numbers that aren't in the facts: ${[...new Set(bad)].slice(0, 5).join(", ")}` };
  return { template, data: r.data, facts: r.facts, ask: r.ask, ...(r.forbid ? { forbid: r.forbid } : {}) };
}

type Choose = (options: readonly string[]) => string | undefined;
/** Leans a template's openings toward the ones that were watched more. */
const chooser = (scored: readonly Scored[], template: string, seed: number): Choose => {
  const mine = scored.filter((s) => s.template === template), rand = seeded(seed);
  return (options) => chooseWording(options, mine, rand);
};

/** The next finished film, with one of its captions. */
export function buildFilm(row: QueueRow, used: readonly FilmUse[], s: PostAgentSettings, choose: Choose): Built | BuildFail {
  const film = freshFilms(FILMS, used, row.day, s.gameOpen)[0];
  if (!film) return { fail: "No fresh film." };
  const filled = film.captions.map((c) => fillCaption(c, s.gameOpen));
  const caption = choose(filled) ?? filled[Math.floor(seeded(daySeed(row.day, row.slot))() * filled.length)]!;
  return {
    template: "promo-film", ask: "",
    data: { file: film.file, ...(film.fileOpen ? { fileOpen: film.fileOpen } : {}), caption },
    // `say` keeps the placeholders, so a caption written before the game opened is still right when it goes out.
    facts: { film: film.id, ids: [], say: film.captions[filled.indexOf(caption)] },
  };
}

/** An informative slot that can't be made tries these, the one that has waited longest first (Game Day only on its own slot: it needs the timing). */
const INFO_BACKUPS: PostTemplate[] = ["intel-report", "start-sit", "waiver-wire"];


/* --------------------------------------------------------------- writing */

const FIELD_HELP: Record<string, string> = {
  hook: "Headline printed on the image.", take: "One or two sentences printed on the image.", stamp: "1–2 word stamp on the image.",
  caption: "The post text.", lines: "One line per player, same order.", call: "The verdict line.", why: "The reason line.", reactions: "One reaction per placement, in order.",
  punch: "One short reaction line shown big under the bars (no new numbers).",
};

function toolFor(template: PostTemplate) {
  const fields = Object.keys(LIMITS[template]);
  const properties: Record<string, unknown> = {};
  for (const f of fields) properties[f] = f === "lines" || f === "reactions" ? { type: "array", items: { type: "string" }, description: FIELD_HELP[f] } : { type: "string", description: FIELD_HELP[f] };
  return { name: "post", description: "The finished post.", input_schema: { type: "object", properties, required: fields } };
}

/**
 * Claude writes it when it can; otherwise (no credit, cap reached, request failed, or a draft that fails the
 * fact check twice) the no-AI writer (post-agent-writer.ts) does. Either way the result passes checkPost
 * or the post is dropped. `ai.off` is shared across one run: after a hard AI failure the rest of the run
 * skips straight to the no-AI writer instead of waiting on calls that will fail the same way.
 */
async function writePost(built: Built, platform: PostPlatform, seed: number, ai: { off: boolean; why?: string }, choose?: Choose) {
  const maxTags = platform === "tiktok" ? 3 : 1;
  const problemsOf = (out: Record<string, unknown>) => {
    const problems = checkPost(built.template, out, built.facts, maxTags);
    for (const name of built.forbid ?? []) if (spoils(String(out["caption"] ?? ""), name)) problems.push("the caption gives the player's name away");
    // Perfect Season: the caption is read before the video ends, so the final record would spoil it.
    if (built.template === "perfect-season") {
      const rec = String((built.facts as { record?: unknown }).record ?? "");
      if (rec && new RegExp(`(^|\\D)${rec.replace("-", "\\s*-\\s*")}(\\D|$)`).test(String(out["caption"] ?? ""))) problems.push("the caption gives the final record away");
    }
    return problems;
  };
  let aiNote = ai.off ? `AI off for this run (${ai.why ?? "unavailable"})` : "";
  if (!ai.off) {
    const { claudeWrite } = await import("./claude-write.server");
    const factsText = JSON.stringify(built.facts);
    let problems: string[] = [];
    let last: Record<string, unknown> | null = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      const fix: string = attempt && last ? `\n\nYour last version had these problems, fix every one:\n- ${problems.join("\n- ")}\nLast version: ${JSON.stringify(last)}` : "";
      const r: import("./claude-write.server").ClaudeWrite<Record<string, unknown>> = await claudeWrite<Record<string, unknown>>({
        mode: "deep", label: `post-agent:${built.template}`, maxTokens: 900, system: VOICE, tool: toolFor(built.template),
        prompt: `FACTS (the only numbers you may use):\n${factsText}\n\n${built.ask}${fix}`,
      });
      if (!r.ok) {
        const why = r.why === "cap" ? "Big Baller monthly AI cap reached" : r.why === "key" ? "ANTHROPIC_API_KEY isn't set" : `AI failed: ${r.detail ?? "no reason given"}`;
        // Out of credit, no key or cap reached won't fix itself this run.
        if (r.why !== "failed" || /credit|billing|api key|authentication|permission/i.test(r.detail ?? "")) { ai.off = true; ai.why = why; }
        aiNote = why;
        break;
      }
      last = r.out;
      problems = problemsOf(r.out);
      if (!problems.length) return { ok: true as const, out: r.out, attempts: attempt + 1, writer: "ai" as const };
      aiNote = `AI draft failed the fact check: ${problems.slice(0, 3).join("; ")}`;
    }
  }
  const { writeWithoutAi } = await import("./post-agent-writer");
  let out = writeWithoutAi(built.template, built.facts, seed, choose);
  // A wording that fails the check never costs the post: the plain draw gets its turn.
  if (choose && problemsOf(out).length) out = writeWithoutAi(built.template, built.facts, seed);
  const problems = problemsOf(out);
  if (!problems.length) return { ok: true as const, out, attempts: 0, writer: "no-ai" as const, note: aiNote };
  return { ok: false as const, error: `Couldn't write it (${aiNote || "AI skipped"}; no-AI writer: ${problems.slice(0, 3).join("; ")})`, out };
}

/** Put the written words into the template's data. */
function merge(template: PostTemplate, data: Record<string, unknown>, w: Record<string, unknown>) {
  const d = { ...data };
  if (template === "take") Object.assign(d, { hook: w["hook"], take: w["take"], stamp: w["stamp"] });
  if (template === "list") {
    const lines = (w["lines"] as string[]) ?? [];
    Object.assign(d, { hook: w["hook"], rows: (d["rows"] as Array<Record<string, unknown>>).map((r, i) => ({ ...r, line: lines[i] ?? "" })) });
  }
  if (template === "trade") Object.assign(d, { call: w["call"], why: w["why"] });
  if (template === "moment") Object.assign(d, { hook: w["hook"] });
  if (template === "fleece-or-fair") Object.assign(d, { call: w["call"], why: w["why"] });
  if (template === "stat-shock") Object.assign(d, { punch: w["punch"] });
  if (template === "blind-rank") {
    const reactions = (w["reactions"] as string[]) ?? [];
    d["order"] = (d["order"] as Array<[string, number, string]>).map(([n, s], i) => [n, s, reactions[i] ?? ""]);
  }
  return d;
}

/** Build and write every planned post that's due within WRITE_AHEAD_MS. A few per run (each is one or two model calls). */
export async function writeDue(now = Date.now(), max = 4) {
  const conn = await db();
  const { data } = await conn.from("post_queue").select("*").eq("status", "planned")
    .gte("post_at", new Date(now - LATEST_MS).toISOString()).lte("post_at", new Date(now + WRITE_AHEAD_MS).toISOString())
    .order("post_at").limit(20);
  // A stand-in for a video that failed its check is still written after its time, while it can go out.
  const rows = ((data ?? []) as QueueRow[]).filter((r) => writeFrom(r.post_at) <= now && (Date.parse(r.post_at) >= now || (failedOf(r).length > 0 && worthMaking(r, now)))).slice(0, max);
  if (!rows.length) return { written: 0, dropped: 0 };
  const full = await snapshot();
  if (!full) return { written: 0, dropped: 0, error: "no Lab snapshot" };
  const recent = await recentIds(now);
  const uses = await videoUses(easternDay(now));
  const { scored, taste } = await learned(now);
  const settings = await readSettings();
  const films = (await filmUses()).used;
  // Who has led a video in the last few days, and the players most viewers wouldn't know.
  const { data: led } = await conn.from("post_queue").select("id, day, template, facts").eq("platform", "tiktok")
    .in("status", ["ready", "rendering", "rendered", "queued", "posted"]).gte("day", addDays(easternDay(now), -MAIN_DAYS)).limit(100);
  const leads = ((led ?? []) as Array<Pick<QueueRow, "id" | "day" | "template" | "facts">>).map((r) => ({ id: r.id, day: r.day, ids: mainIds(r.template, r.facts?.["ids"]) }));
  const picks = await import("./content-picks");
  const { buildForecasts } = await import("./prediction-engine");
  const { packageValue } = await import("./trade-engine");
  const sense = await import("./post-agent-sense");
  const { postPool } = sense;
  // Every post picks only from healthy players who are actually playing (post-agent-sense.ts). The forecasts
  // still see the whole league (teammate returns and the like), then lose anyone who isn't in the pool.
  const snap: Snapshot = { ...full, pool: { ...full.pool, players: postPool(full.pool.players as LabPlayer[], full.intel) }, all: full.pool.players as LabPlayer[] };
  const inPool = new Set(snap.pool.players.map((p) => p.id));
  const forecasts = buildForecasts(full.pool.players as LabPlayer[], full.intel).filter((f) => inPool.has(f.id));
  // Episode numbers: how many of each template have been written before.
  const done = new Map<string, number>();
  const episode = async (template: string) => {
    if (!done.has(template)) {
      const { count } = await conn.from("post_queue").select("id", { count: "exact", head: true }).eq("template", template).in("status", ["ready", "rendering", "rendered", "queued", "posted"]);
      done.set(template, count ?? 0);
    }
    return done.get(template)! + 1;
  };
  const { videoBuilder } = await import("./post-agent-videos");
  let extra: VideoExtra | null = null;
  // The replay's plays are loaded once for the run, against the earliest Points Replay's time.
  const replayRow = rows.find((r) => r.template === "points-replay");
  const dataAt = Date.parse(full.pool.builtAt) || now;
  const extraFor = async () => (extra ??= await videoExtra(snap, replayRow ? { dataAt, postAt: Date.parse(replayRow.post_at) } : null));
  let written = 0, dropped = 0;
  const ai: { off: boolean; why?: string } = { off: false };
  const unknown = unknownIds(snap.pool.players as LabPlayer[]);
  for (const row of rows) {
    let built: Built | BuildFail;
    let words: Awaited<ReturnType<typeof writePost>> | null = null;
    const failed = failedOf(row);
    const write = (b: Built) => writePost(b, row.platform, daySeed(row.day, row.slot), ai, row.platform === "tiktok" ? chooser(scored, b.template, daySeed(row.day, row.slot * 131)) : undefined);
    try {
      const moment = row.platform === "x" && row.slot === 4 ? await buildMoment(now).catch(() => null) : null;
      // What may be said depends on when this goes out: whose games are over, on, or still to come.
      const timing: Timing = { dataAt, postAt: Date.parse(row.post_at) };
      const near = new Set(leads.filter((l) => l.id !== row.id && Math.abs(Date.parse(l.day) - Date.parse(row.day)) < MAIN_DAYS * 86_400_000).flatMap((l) => l.ids));
      const avoid = row.platform === "tiktok" ? new Set([...recent, ...near]) : recent;
      const one = async (template: PostTemplate, recent: Set<string>): Promise<Built | BuildFail> => {
        const { snap: v, through } = viewFor(template, snap, timing);
        const ids = new Set(v.pool.players.map((p) => p.id));
        const fc = v === snap ? forecasts : forecasts.filter((f) => ids.has(f.id));
        return template === "promo-film" ? buildFilm(row, films, settings, chooser(scored, template, daySeed(row.day, row.slot * 131)))
          : template === "take" ? buildTake(row, v, fc, recent, sense, timing)
          : template === "list" ? await buildList(row, v, fc, recent, timing, sense)
          : template === "trade" ? buildTrade(row, v, fc, recent, timing, picks, packageValue)
          : template === "fleece-or-fair" ? buildFleece(row, v, fc, recent, timing, picks, await episode(template))
          : template === "blind-rank" ? buildBlindRank(row, v, recent, await episode(template), through)
          : template === "random-week-bracket" ? await bracketNumbers(buildBracket(row, v, await episode(template), through), v)
          : template === "random-year-bracket" ? await buildYears(row, await episode(template))
          : template === "guess-the-player" ? await buildGuess(row, v, recent, await episode(template))
          : template === "perfect-season" ? await buildPerfect(row, await episode(template))
          : videoBuilder(template) ? await buildVideo(row, template, v, recent, await extraFor(), await episode(template), timing, through, chooser(scored, template, daySeed(row.day, row.slot * 131)))
          : { fail: `Unknown template ${template}` };
      };
      // Fun slots go through the rotation (post-agent-rotation.ts): what the numbers favour among the templates that
      // are due. An informative slot stays informative (another of the four, or nothing).
      const others = uses.filter((u) => !(u.day === row.day && u.slot === row.slot));
      const order: PostTemplate[] = (row.platform !== "tiktok" ? [row.template]
        // A film slot with no film to give gets a normal video.
        : row.template === "promo-film" ? ["promo-film" as const, ...tryOrder(row.template, row.day, row.slot, others.filter((u) => u.made), others.filter((u) => !u.made), taste)]
        : isFun(row.template) ? tryOrder(row.template, row.day, row.slot, others.filter((u) => u.made), others.filter((u) => !u.made), taste)
        : (INFO_TEMPLATES as readonly string[]).includes(row.template) ? [row.template, ...INFO_BACKUPS.filter((t) => t !== row.template).sort((a, b) => Math.min(99, gapTo(b, row.day, others)) - Math.min(99, gapTo(a, row.day, others)))]
        : [row.template]).filter((t) => !failed.includes(t));
      // The first reason is kept for the admin page.
      let why = order[0] === row.template ? "" : failed.length ? "Its video failed the check." : "It went out too recently.";
      // The informative posts and the week's recaps are the news: they name whoever the week calls for.
      const news = (t: PostTemplate) => (INFO_TEMPLATES as readonly string[]).includes(t) || WEEKLY_RECAPS.has(t);
      const build = async (t: PostTemplate) => {
        // People viewers know first; anyone healthy if that can't be made.
        if (row.platform === "tiktok" && isFun(t) && !news(t)) {
          const known = await one(t, new Set([...avoid, ...unknown])).catch(() => null);
          if (known && !("fail" in known)) return known;
        }
        return one(t, news(t) ? recent : avoid).catch((e): BuildFail => ({ fail: `Couldn't build it: ${e instanceof Error ? e.message : String(e)}` }));
      };
      built = moment ?? { fail: why || "Nothing could be made for this slot." };
      if (moment) {
        words = await write(moment);
        if (!words.ok) built = { fail: words.error };
      } else {
        // One whose main player led a video a few days ago is kept back, in case nothing else can be made.
        let again: Built | null = null;
        // Each wording that can't be written has already used its AI tries: after MAX_MISSES the slot is given up, not the whole list walked.
        let misses = 0;
        const take = async (t: PostTemplate, b: Built) => {
          // A film's caption is written by hand in the list: nothing to write or fact-check.
          const w = b.template === "promo-film" ? { ok: true as const, out: { caption: String(b.data["caption"]) }, attempts: 0, writer: "no-ai" as const, note: "" } : await write(b);
          if (!w.ok) { misses++; why ||= w.error; return false; }
          built = t === row.template ? b : { ...b, swap: `Swapped from ${row.template}: ${why}` };
          words = w;
          return true;
        };
        for (const t of order) {
          if (misses >= MAX_MISSES) break;
          const b = await build(t);
          if ("fail" in b) { built = { fail: (why ||= b.fail) }; continue; }
          if (row.platform === "tiktok" && !news(t) && mainIds(b.template, b.facts["ids"]).some((id) => near.has(id))) {
            again ??= b;
            why ||= "Its main player was in a video a few days ago.";
            continue;
          }
          if (await take(t, b)) break;
          built = { fail: why };
        }
        if (!words && again) await take(again.template, again);
      }
    } catch (e) {
      built = { fail: `Couldn't build it: ${e instanceof Error ? e.message : String(e)}` };
      words = null;
    }
    if ("fail" in built) {
      await conn.from("post_queue").update({ status: "dropped", error: built.fail, updated_at: nowIso() }).eq("id", row.id).eq("status", "planned");
      const use = uses.find((u) => row.platform === "tiktok" && u.day === row.day && u.slot === row.slot);
      if (use) use.template = "";
      dropped++;
      continue;
    }
    const w = words;
    if (!w?.ok) continue;
    for (const id of (built.facts["ids"] as string[]) ?? []) recent.add(id);
    if (row.platform === "tiktok") leads.push({ id: row.id, day: row.day, ids: mainIds(built.template, built.facts["ids"]) });
    const use = uses.find((u) => row.platform === "tiktok" && u.day === row.day && u.slot === row.slot);
    if (use) Object.assign(use, { template: built.template, made: true });
    if (built.template === "promo-film") films.push({ film: String(built.facts["film"]), day: row.day });
    await conn.from("post_queue").update({
      status: "ready", template: built.template, data: merge(built.template, built.data, w.out), facts: built.facts,
      caption: String(w.out["caption"] ?? ""), checks: { writer: w.writer, attempts: w.attempts, passed: true, at: nowIso(), ...(row.checks?.["rewrites"] ? { rewrites: row.checks["rewrites"] } : {}), ...(w.writer === "no-ai" && w.note ? { why: w.note } : {}), ...(built.swap ? { swap: built.swap } : {}), ...(failed.length ? { failed } : {}) }, error: null, updated_at: nowIso(),
    }).eq("id", row.id).eq("status", "planned");
    written++;
  }
  return { written, dropped };
}

/* --------------------------------------------------------------- rendering (GitHub job) */

/** Making one takes a few minutes: a post is only worth making if it can still go out after that. */
const RENDER_MS = 6 * 60_000;
const worthMaking = (r: Pick<QueueRow, "platform" | "template" | "post_at">, now: number) => now + RENDER_MS - Date.parse(r.post_at) < lateWindowFor(r.platform, r.template);
/** Longest any post may still go out late (the app spotlight): how far back to look for one worth making. */
const LATEST_MS = 4 * 3_600_000;

/** How many posts the render job would find (ready, or stuck rendering). Cheap: the job skips its setup on 0. */
export async function waitingRenders(now = Date.now()) {
  const conn = await db();
  const { data } = await conn.from("post_queue").select("platform, template, post_at")
    .in("status", ["ready", "rendering"]).gte("post_at", new Date(now - LATEST_MS).toISOString());
  return { waiting: ((data ?? []) as Array<Pick<QueueRow, "platform" | "template" | "post_at">>).filter((r) => worthMaking(r, now)).length };
}

/** The game is open and this film ends "coming soon": it doesn't go out. Its slot is written again, and gets a normal video. */
async function holdFilm(id: string, from: "ready" | "rendered") {
  const conn = await db();
  await conn.from("post_queue").update({ status: "planned", attempts: 0, error: "The game is open, and this film still ends \"coming soon\". Another video is being made.", updated_at: nowIso() }).eq("id", id).eq("status", from);
}

/** Ready posts for the render job, each with a one-time upload link. Stuck claims (30 min) go back to ready, at most 3 tries. `skip`: posts this run already failed at. */
export async function claimRenders(limit = 4, skip: readonly string[] = [], now = Date.now()) {
  const conn = await db();
  const { gameOpen } = await readSettings();
  const { data: stuck } = await conn.from("post_queue").select("id, attempts").eq("status", "rendering").lt("claimed_at", new Date(now - 30 * 60_000).toISOString());
  for (const r of (stuck ?? []) as Array<{ id: string; attempts: number }>) {
    await conn.from("post_queue").update(r.attempts >= 3 ? { status: "failed", error: "The render job didn't finish it three times.", updated_at: nowIso() } : { status: "ready", updated_at: nowIso() }).eq("id", r.id).eq("status", "rendering");
  }
  const { data } = await conn.from("post_queue").select("*").eq("status", "ready").gte("post_at", new Date(now - LATEST_MS).toISOString()).order("post_at").limit(30);
  const jobs = [];
  for (const row of ((data ?? []) as QueueRow[]).filter((r) => worthMaking(r, now) && !skip.includes(r.id)).slice(0, limit)) {
    const film = row.template === "promo-film";
    if (film && gameOpen && !row.data?.["fileOpen"]) { await holdFilm(row.id, "ready"); continue; }
    const { data: claimed } = await conn.from("post_queue").update({ status: "rendering", claimed_at: nowIso(), attempts: row.attempts + 1, updated_at: nowIso(),
      // (Which cut of a film is being fetched, so one fetched before the game opened is never sent after it.)
      ...(film ? { checks: { ...row.checks, openCut: gameOpen } } : {}) })
      .eq("id", row.id).eq("status", "ready").select("id").maybeSingle();
    if (!claimed) continue;
    const ext = row.format === "video" ? "mp4" : "png";
    const path = `${row.day}/${row.platform}-${row.slot}-${row.id.slice(0, 8)}-${row.attempts + 1}.${ext}`;
    // upsert: a post that was reset and written again reuses its file name (found Dec 17, 2026).
    const { data: up, error } = await conn.storage.from(MEDIA_BUCKET).createSignedUploadUrl(path, { upsert: true });
    if (error || !up) {
      await conn.from("post_queue").update({ status: "ready", error: `Upload link failed: ${error?.message ?? "unknown"}`, updated_at: nowIso() }).eq("id", row.id);
      continue;
    }
    jobs.push({ id: row.id, platform: row.platform, format: row.format, template: row.template, data: row.format === "video" ? { ...row.data, gameOpen, ...(gameOpen && row.data?.["fileOpen"] ? { file: row.data["fileOpen"] } : {}) } : row.data, path, uploadUrl: up.signedUrl, token: up.token });
  }
  return { jobs };
}

/** The render job's report for one post. */
export async function finishRender(id: string, ok: boolean, path: string, error?: string) {
  const conn = await db();
  const { data: row } = await conn.from("post_queue").select("*").eq("id", id).maybeSingle();
  if (!row || (row as QueueRow).status !== "rendering") return { ok: false, error: "not rendering" };
  if (!ok) {
    const r = row as QueueRow;
    // The video check found it broken: the same data would fail the same way again, so something else is made now.
    const check = /(video|layout) check/i.test(error ?? "");
    const failed = failedOf(r);
    if (check && r.platform === "tiktok" && r.template !== "app-spotlight" && failed.length < MAX_STAND_INS) {
      await conn.from("post_queue").update({ status: "planned", attempts: 0, checks: { ...r.checks, failed: [...failed, r.template] }, error: `Another one is being made. Render failed: ${(error ?? "").slice(0, 240)}`, updated_at: nowIso() }).eq("id", id);
      // Written straight away, so this same render run can make it. If that fails, the half-hourly run writes it.
      await writeDue(Date.now()).catch(() => null);
      return { ok: true, again: true };
    }
    // An app screen changed and can't be recorded any more: after two tries the day's spare feature goes instead.
    // A film that can't be fetched gives its slot to a normal video.
    if (r.template === "promo-film" && r.attempts >= 2) {
      await conn.from("post_queue").update({ status: "planned", attempts: 0, checks: { ...r.checks, failed: [...failed, r.template] }, error: `Another one is being made. The film: ${(error ?? "").slice(0, 240)}`, updated_at: nowIso() }).eq("id", id);
      await writeDue(Date.now()).catch(() => null);
      return { ok: true, again: true };
    }
    const spare = r.template === "app-spotlight" && (check || r.attempts >= 2) ? spareSpot(r.data ?? {}) : null;
    if (spare) {
      await conn.from("post_queue").update({ status: "ready", attempts: 0, data: spare.data, facts: spare.facts, caption: spare.caption, error: `Used the spare: ${(error ?? "").slice(0, 280)}`, updated_at: nowIso() }).eq("id", id);
      return { ok: true, again: true };
    }
    await conn.from("post_queue").update({ status: r.attempts >= 3 ? "failed" : "ready", error: `Render failed: ${(error ?? "").slice(0, 300)}`, updated_at: nowIso() }).eq("id", id);
    return { ok: true };
  }
  const folder = path.split("/").slice(0, -1).join("/"), file = path.split("/").at(-1)!;
  const { data: listed } = await conn.storage.from(MEDIA_BUCKET).list(folder, { search: file });
  if (!listed?.some((f) => f.name === file)) {
    await conn.from("post_queue").update({ status: "ready", error: "The rendered file never arrived.", updated_at: nowIso() }).eq("id", id);
    return { ok: false, error: "file missing" };
  }
  await conn.from("post_queue").update({ status: "rendered", media_path: path, error: null, updated_at: nowIso() }).eq("id", id);
  return { ok: true };
}

/* --------------------------------------------------------------- Buffer */

/** Posts about this week's game need their players playing; recaps and season rankings stay true either way. */
const mustPlay = (r: QueueRow) => (INFO_TEMPLATES as readonly string[]).includes(r.template) || r.template === "go-nuclear" || r.template === "sim-10000" || (r.template === "list" && r.kind !== "booms");
const mustBeHealthy = (r: QueueRow) => mustPlay(r) || ["take", "trade", "fleece-or-fair", "would-you-rather"].includes(r.template);

/**
 * The posts whose players are all still healthy (news between writing and posting). One that isn't goes back to
 * be written again around someone else when there's an hour or more left (twice at most), otherwise it's dropped.
 */
async function stillHealthy(rows: QueueRow[], now: number): Promise<QueueRow[]> {
  if (!rows.some(mustBeHealthy)) return rows;
  const snapNow = await snapshot();
  if (!snapNow) return rows;
  const conn = await db();
  const { playingThisWeek } = await import("./post-agent-videos/info");
  const { cleanTag } = await import("./post-agent-sense");
  const byId = new Map((snapNow.pool.players as LabPlayer[]).map((p) => [p.id, p]));
  const keep: QueueRow[] = [];
  for (const r of rows) {
    if (!mustBeHealthy(r)) { keep.push(r); continue; }
    const ids = ((r.facts as { ids?: unknown } | null)?.ids as string[] | undefined) ?? [];
    // Kickoff already passed is fine here (a Game Day star's own game is the one about to start); status is what changed.
    const gone = ids.map((id) => byId.get(id)).filter((p): p is LabPlayer => Boolean(p) && (mustPlay(r) ? !playingThisWeek(p!) : !cleanTag(p!.injury)));
    if (!gone.length) { keep.push(r); continue; }
    const why = `${gone.map((p) => `${p.name} (${p.injury || "not expected to play"})`).join(", ")} ${mustPlay(r) ? "no longer playing" : "picked up an injury tag"}.`;
    const rewrites = Number(r.checks?.["rewrites"] ?? 0);
    const again = rewrites < 2 && Date.parse(r.post_at) - now >= REWRITE_MS;
    await conn.from("post_queue").update(again
      ? { status: "planned", template: r.kind in LIMITS ? (r.kind as PostTemplate) : r.template, checks: { rewrites: rewrites + 1, ...(failedOf(r).length ? { failed: failedOf(r) } : {}) }, error: `Being written again: ${why}`, updated_at: nowIso() }
      : { status: "dropped", error: `Dropped before posting: ${why}`, updated_at: nowIso() }).eq("id", r.id).eq("status", r.status);
  }
  return keep;
}

/** Every 30 minutes: posts written but not sent yet, checked against the latest injury news while there's still time to redo them. */
export async function recheckWritten(now = Date.now()) {
  const conn = await db();
  const { data } = await conn.from("post_queue").select("*").in("status", ["ready", "rendered"]).gte("post_at", new Date(now + REWRITE_MS).toISOString()).order("post_at").limit(20);
  const rows = (data ?? []) as QueueRow[];
  return { rechecked: rows.length - (await stillHealthy(rows, now)).length };
}

/** Written, close to its time, and still not made: GitHub hasn't started the render job. The admin is told once per post. */
export async function warnUnmade(now = Date.now()) {
  const conn = await db();
  const { data } = await conn.from("post_queue").select("id, platform, post_at").in("status", ["ready", "rendering"])
    .gte("post_at", new Date(now).toISOString()).lte("post_at", new Date(now + LATE_ALERT_MS).toISOString());
  const { once, notify } = await import("./notify.server");
  const fresh = [];
  for (const r of (data ?? []) as Array<{ id: string; platform: PostPlatform; post_at: string }>) if (await once(`post-unmade:${r.id}`)) fresh.push(r);
  if (!fresh.length) return { warned: 0 };
  const at = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" }).format(new Date(fresh[0]!.post_at));
  const where = fresh[0]!.platform === "x" ? "X post" : "TikTok";
  await notify(await adminIds(), "league_announcements", {
    title: "Post Agent: running late",
    body: `The ${at} ${where}${fresh.length > 1 ? ` and ${fresh.length - 1} more` : ""} is written but the picture or video isn't made yet. To hurry it: GitHub, Actions, Post render, Run workflow.`,
    path: "/admin/posts",
  }).catch(() => null);
  return { warned: fresh.length };
}

/** Hand rendered posts to Buffer at their exact time (up to QUEUE_AHEAD_MS ahead). Late ones are dropped. */
export async function queueDue(now = Date.now(), settings?: PostAgentSettings) {
  const s = settings ?? (await readSettings());
  const conn = await db();
  // Anything whose window has passed without going to Buffer: dropped, never posted stale.
  const { data: late } = await conn.from("post_queue").select("id, platform, template, post_at, status").in("status", ["planned", "ready", "rendering", "rendered"]).lt("post_at", new Date(now).toISOString());
  let missed = 0;
  for (const r of (late ?? []) as Array<{ id: string; platform: PostPlatform; template: string; post_at: string; status: string }>) {
    if (now - Date.parse(r.post_at) <= lateWindowFor(r.platform, r.template)) continue;
    await conn.from("post_queue").update({ status: "dropped", error: `Missed its time (was ${r.status}).`, updated_at: nowIso() }).eq("id", r.id).eq("status", r.status);
    missed++;
  }
  if (!s.enabled) return { queued: 0, missed, off: true };
  const { data } = await conn.from("post_queue").select("*").eq("status", "rendered").lte("post_at", new Date(now + QUEUE_AHEAD_MS).toISOString()).order("post_at").limit(10);
  const rows = await stillHealthy(((data ?? []) as QueueRow[]).filter((r) => s.platforms.includes(r.platform)), now);
  if (!rows.length) return { queued: 0, missed };
  const { bufferChannels, pickChannel, bufferCreatePost } = await import("./buffer.server");
  const ch = await bufferChannels();
  if (!ch.ok) return { queued: 0, missed, error: ch.error };
  const { data: waiting } = await conn.from("post_queue").select("platform").eq("status", "queued");
  const inQueue = { x: 0, tiktok: 0 } as Record<PostPlatform, number>;
  for (const w of (waiting ?? []) as Array<{ platform: PostPlatform }>) inQueue[w.platform]++;
  let queued = 0;
  const errors: string[] = [];
  for (const r of rows) {
    const channel = pickChannel(ch.data, r.platform, r.platform === "x" ? s.xChannel : s.tiktokChannel);
    if (!channel) { errors.push(`No connected ${r.platform === "x" ? "X" : "TikTok"} channel in Buffer.`); continue; }
    if (inQueue[r.platform] >= BUFFER_QUEUE_CAP) continue;
    const due = Date.parse(r.post_at) > now + 90_000 ? r.post_at : null;
    // Buffer keeps the link and only fetches the file when it publishes (found Dec 16, 2026: a one-hour link had
    // expired by the 11:46 post). Keep it valid until two days past the post time.
    const linkSecs = Math.max(3600, Math.ceil((Date.parse(r.post_at) - now) / 1000) + 2 * 86_400);
    const { data: signed } = await conn.storage.from(MEDIA_BUCKET).createSignedUrl(r.media_path!, linkSecs);
    if (!signed?.signedUrl) { errors.push("Couldn't make a download link for the rendered file."); continue; }
    // (Unless both cuts are one file: then it is the same video either way.)
    if (r.template === "promo-film" && s.gameOpen && !r.checks?.["openCut"] && r.data?.["fileOpen"] !== r.data?.["file"]) { await holdFilm(r.id, "rendered"); continue; }
    const say = r.template === "promo-film" ? String((r.facts as { say?: unknown } | null)?.say ?? "") : "";
    const text = say ? fillCaption(say, s.gameOpen) : r.caption;
    if (text !== r.caption) await conn.from("post_queue").update({ caption: text }).eq("id", r.id);
    const res = await bufferCreatePost({
      channelId: channel.id, text, mediaUrl: signed.signedUrl, fileName: r.media_path!.split("/").at(-1)!, kind: r.format, dueAt: due, altText: altFor(text),
      ...(r.platform === "tiktok" ? { tiktokTitle: text.split("\n")[0] ?? "" } : {}),
    });
    if (!res.ok) {
      await conn.from("post_queue").update({ status: "failed", error: res.error, updated_at: nowIso() }).eq("id", r.id).eq("status", "rendered");
      errors.push(res.error);
      continue;
    }
    await conn.from("post_queue").update({ status: "queued", buffer_post_id: res.data.id, error: null, updated_at: nowIso() }).eq("id", r.id).eq("status", "rendered");
    inQueue[r.platform]++;
    queued++;
  }
  return { queued, missed, ...(errors.length ? { error: [...new Set(errors)].join(" ") } : {}) };
}

/** After a queued post's time: ask Buffer whether it went out and save the link. */
export async function syncQueued(now = Date.now()) {
  const conn = await db();
  const { data } = await conn.from("post_queue").select("id, buffer_post_id, post_at").eq("status", "queued").lt("post_at", new Date(now - 4 * 60_000).toISOString()).order("post_at").limit(10);
  const rows = (data ?? []) as Array<{ id: string; buffer_post_id: string | null; post_at: string }>;
  if (!rows.length) return { posted: 0, failed: 0 };
  const { bufferPost } = await import("./buffer.server");
  let posted = 0, failed = 0;
  for (const r of rows) {
    if (!r.buffer_post_id) continue;
    const p = await bufferPost(r.buffer_post_id);
    if (!p.ok) continue;
    if (p.data.status === "sent") {
      await conn.from("post_queue").update({ status: "posted", post_url: p.data.externalLink, posted_at: p.data.sentAt ?? nowIso(), updated_at: nowIso() }).eq("id", r.id);
      posted++;
    } else if (p.data.status === "error" || (p.data.status !== "sending" && now - Date.parse(r.post_at) > 3 * 3_600_000)) {
      await conn.from("post_queue").update({ status: "failed", error: p.data.status === "error" ? "Buffer couldn't publish it. Open Buffer to see why." : `Buffer still shows it as ${p.data.status}.`, updated_at: nowIso() }).eq("id", r.id);
      failed++;
    }
  }
  return { posted, failed };
}

/* --------------------------------------------------------------- daily summary */

async function adminIds() {
  const conn = await db();
  const { data } = await conn.from("user_roles").select("user_id").eq("role", "admin");
  return (data ?? []).map((r) => r.user_id as string);
}

/** Once a day after 10:30 PM ET: one push with what went out today. */
export async function dailySummary(now = Date.now()) {
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).format(new Date(now)));
  const minute = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", minute: "numeric" }).format(new Date(now)));
  if (hour < 22 || (hour === 22 && minute < 30)) return { summary: 0 };
  const day = easternDay(now);
  const { once, notify } = await import("./notify.server");
  const conn = await db();
  const { data } = await conn.from("post_queue").select("status, post_url").eq("day", day);
  const rows = (data ?? []) as Array<{ status: string; post_url: string | null }>;
  if (!rows.length) return { summary: 0 };
  if (!(await once(`post-agent-summary:${day}`))) return { summary: 0 };
  const c = { posted: 0, dropped: 0, failed: 0, queued: 0 };
  for (const r of rows) {
    if (r.status === "posted") c.posted++;
    else if (r.status === "dropped") c.dropped++;
    else if (r.status === "failed") c.failed++;
    else if (r.status === "queued") c.queued++;
  }
  await notify(await adminIds(), "league_announcements", { title: "Post Agent: today's posts", body: summaryLine(c, c.posted), path: "/admin/posts" }).catch(() => null);
  return { summary: 1 };
}

/* --------------------------------------------------------------- the two timers */

/** Every 30 minutes (the old content-plan schedule): plan, recheck, write, hand off, check, summarize. */
export async function runPostAgent(now = Date.now()) {
  const s = await readSettings();
  const planned = await ensurePlan(now);
  // Rechecked first, so a post sent back is rewritten in this same run.
  const recheck = await recheckWritten(now).catch(() => ({ rechecked: 0 }));
  const written = await writeDue(now);
  const queue = await queueDue(now, s);
  const sync = await syncQueued(now);
  const warn = s.enabled ? await warnUnmade(now).catch(() => ({ warned: 0 })) : { warned: 0 };
  const summary = await dailySummary(now).catch(() => ({ summary: 0 }));
  // Last: a slow Buffer must not hold up the warning or the summary.
  const results = await readResults(now, s).catch(() => ({ results: 0 }));
  return { enabled: s.enabled, planned, ...recheck, ...warn, ...written, ...queue, ...sync, ...results, ...summary };
}

/** Every 2 minutes (the old social-publish schedule): only the cheap hand-off and check. */
export async function tickPostAgent(now = Date.now()) {
  const conn = await db();
  const { count } = await conn.from("post_queue").select("id", { count: "exact", head: true }).in("status", ["rendered", "queued"]);
  if (!count) return { idle: true };
  const queue = await queueDue(now);
  const sync = await syncQueued(now);
  return { ...queue, ...sync };
}

/** Nightly cleanup step: rendered files older than 7 days leave the public bucket (Buffer keeps its own copy). */
export async function cleanOldMedia(now = Date.now()) {
  const conn = await db();
  const { data } = await conn.from("post_queue").select("id, media_path").not("media_path", "is", null).lt("post_at", new Date(now - 7 * 86_400_000).toISOString()).limit(200);
  const rows = (data ?? []) as Array<{ id: string; media_path: string }>;
  if (!rows.length) return 0;
  const { error } = await conn.storage.from(MEDIA_BUCKET).remove(rows.map((r) => r.media_path));
  if (error) throw new Error(`post media cleanup: ${error.message}`);
  await conn.from("post_queue").update({ media_path: null, media_url: null }).in("id", rows.map((r) => r.id));
  return rows.length;
}

/* --------------------------------------------------------------- admin screen */

export async function postAgentView(now = Date.now()) {
  const conn = await db();
  const today = easternDay(now);
  const { data } = await conn.from("post_queue").select("id, day, slot, platform, format, template, kind, post_at, status, caption, media_path, post_url, error, facts")
    .gte("day", addDays(today, -6)).lte("day", addDays(today, 1)).order("post_at", { ascending: false }).limit(80);
  // Previews: short signed links to the private files (the admin page re-reads every minute).
  const rowsWithMedia = ((data ?? []) as Array<{ media_path: string | null }>).filter((r) => r.media_path);
  const links = new Map<string, string>();
  if (rowsWithMedia.length) {
    const { data: signed } = await conn.storage.from(MEDIA_BUCKET).createSignedUrls(rowsWithMedia.map((r) => r.media_path!), 6 * 3600);
    for (const x of signed ?? []) if (x.path && x.signedUrl) links.set(x.path, x.signedUrl);
  }
  const settings = await readSettings();
  const { trial } = await learned(now, settings);
  const { bufferKey, bufferChannels } = await import("./buffer.server");
  const channels = bufferKey() ? await bufferChannels() : { ok: false as const, error: "BUFFER_API_KEY isn't set in Lovable Cloud secrets." };
  return {
    settings,
    trial,
    films: FILMS.length,
    today,
    posts: ((data ?? []) as Array<Pick<QueueRow, "id" | "day" | "slot" | "platform" | "format" | "template" | "kind" | "post_at" | "status" | "caption" | "media_path" | "post_url" | "error"> & { facts: unknown }>)
      .map(({ media_path, facts, ...r }) => ({ ...r, cast: postCast(facts), media_url: media_path ? links.get(media_path) ?? null : null })),
    buffer: channels.ok
      ? { ok: true as const, channels: channels.data.map((c) => ({ id: c.id, name: c.displayName || c.name, service: c.service, live: !c.isDisconnected && !c.isLocked })) }
      : { ok: false as const, error: channels.error },
    keys: { anthropic: Boolean(process.env["ANTHROPIC_API_KEY"]), buffer: Boolean(bufferKey()) },
  };
}

/** Drop one post before it goes out (admin). Pulls it from Buffer's queue too when it's already there. */
export async function dropPost(id: string) {
  const conn = await db();
  const { data: row } = await conn.from("post_queue").select("status, buffer_post_id").eq("id", id).maybeSingle();
  if (!row) throw new Error("Post not found.");
  const r = row as { status: string; buffer_post_id: string | null };
  if (r.status === "posted") throw new Error("It already went out. Delete it on X or TikTok.");
  if (r.status === "queued" && r.buffer_post_id) {
    const { bufferDeletePost } = await import("./buffer.server");
    const del = await bufferDeletePost(r.buffer_post_id);
    if (!del.ok) throw new Error(`Couldn't pull it from Buffer: ${del.error}`);
  }
  await conn.from("post_queue").update({ status: "dropped", error: "Dropped by you.", updated_at: nowIso() }).eq("id", id);
  return { ok: true };
}

/** The pure builders, for tests/post-agent-timing-builders.test.ts (nothing here touches the database). */
export const __builders = { buildTake, buildList, buildTrade, buildFleece, buildBlindRank, buildBracket, viewFor, playerFacts };
