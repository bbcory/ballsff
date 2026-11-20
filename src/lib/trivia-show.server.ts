/**
 * The nightly trivia show: storage, question writing, the live state a phone
 * polls, answers, and payouts. Rules and the clock are pure in trivia-show.ts.
 *
 * Answers stay on the server: a question's text goes out only once its round
 * has started, and the right answer only once its ten seconds are up.
 * Questions are written by Claude (ANTHROPIC_API_KEY, under the Big Baller
 * monthly cap), checked by a second pass, and shown to the site admin first;
 * an unapproved set still runs (Cory's call, Nov 20, 2026).
 */
import {
  ROUND_MS,
  SHOW_MS,
  TRIVIA,
  addDays,
  aliveAt,
  answerOpen,
  buildSet,
  cleanQuestion,
  easternDay,
  payFor,
  payoutPlan,
  phaseAt,
  publicQuestion,
  revealedThrough,
  showStartMs,
  survived,
  type TriviaAdminDay,
  type TriviaPhase,
  type TriviaQuestion,
} from "./trivia-show";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Db = any;

const REF = "trivia_show";

export async function triviaDb(): Promise<Db> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as Db;
}

interface ShowRow {
  day: string;
  status: "draft" | "approved";
  questions: TriviaQuestion[];
  spares: TriviaQuestion[];
  startMs: number;
  voided: number[];
  settledAt: string | null;
  result: any;
}

function toShow(r: any): ShowRow {
  return {
    day: String(r.day),
    status: r.status === "approved" ? "approved" : "draft",
    questions: Array.isArray(r.questions) ? r.questions : [],
    spares: Array.isArray(r.spares) ? r.spares : [],
    startMs: new Date(r.starts_at).getTime(),
    voided: Array.isArray(r.voided) ? r.voided.map(Number) : [],
    settledAt: r.settled_at ?? null,
    result: r.result ?? null,
  };
}

// The show row barely changes during a show; share one read for a moment per instance.
let showMemo: { day: string; at: number; row: ShowRow | null } | null = null;

async function loadShow(db: Db, day: string, fresh = false): Promise<ShowRow | null> {
  if (!fresh && showMemo && showMemo.day === day && Date.now() - showMemo.at < 3_000) return showMemo.row;
  const { data, error } = await db.from("trivia_shows").select("*").eq("day", day).maybeSingle();
  if (error) return null;
  const row = data ? toShow(data) : null;
  showMemo = { day, at: Date.now(), row };
  return row;
}

const playable = (s: ShowRow | null): s is ShowRow => Boolean(s && s.questions.length >= TRIVIA.rounds);
const keyOf = (s: ShowRow) => s.questions.slice(0, TRIVIA.rounds).map((q) => q.answer);

interface EntryRow { user_id: string; answers: Array<number | null>; paid: number }

let entriesMemo: { day: string; at: number; rows: EntryRow[] } | null = null;

async function loadEntries(db: Db, day: string, fresh = false): Promise<EntryRow[]> {
  if (!fresh && entriesMemo && entriesMemo.day === day && Date.now() - entriesMemo.at < 1_500) return entriesMemo.rows;
  const { data } = await db.from("trivia_entries").select("user_id, answers, paid").eq("day", day).limit(20_000);
  const rows = ((data ?? []) as any[]).map((r) => ({ user_id: String(r.user_id), answers: Array.isArray(r.answers) ? r.answers : [], paid: Number(r.paid ?? 0) }));
  entriesMemo = { day, at: Date.now(), rows };
  return rows;
}

export interface TriviaState {
  day: string;
  /** No show tonight (questions couldn't be written). */
  off: boolean;
  now: number;
  startMs: number;
  phase: TriviaPhase;
  rounds: number;
  pool: number;
  perRound: number;
  /** People in the lobby / who started. */
  entered: number;
  /** Still in as of the current round. */
  alive: number;
  me: { joined: boolean; alive: boolean; got: number; answers: Array<number | null>; paid: number; watching: boolean };
  /** The open question (no answer), or the one being revealed (with it). */
  question: { round: number; q: string; options: string[]; answer?: number; source?: string; picks?: number[]; voided?: boolean } | null;
  /** Finished rounds: the right answer and how many got it. */
  history: Array<{ round: number; q: string; answerText: string; right: number; wrong: number; mine: number | null; correct: boolean; voided: boolean }>;
  result: { finishers: number; share: number; finisherPay: number; settled: boolean } | null;
  next: { day: string; startMs: number };
}

export async function triviaState(userId: string | null): Promise<TriviaState> {
  const db = await triviaDb();
  const now = Date.now();
  let day = easternDay(now);
  // After tonight's show has been over for 6 hours the screen points at tomorrow.
  let show = await loadShow(db, day);
  let startMs = show?.startMs ?? showStartMs(day);
  if (now > startMs + SHOW_MS + 6 * 3_600_000) {
    day = addDays(day, 1);
    show = await loadShow(db, day);
    startMs = show?.startMs ?? showStartMs(day);
  }
  const phase = phaseAt(now, startMs);
  const live = phase.state !== "upcoming";
  const base = { day, now, startMs, phase, rounds: TRIVIA.rounds, pool: TRIVIA.pool, perRound: TRIVIA.perRound, next: { day: addDays(day, 1), startMs: showStartMs(addDays(day, 1)) } };
  const blankMe = { joined: false, alive: false, got: 0, answers: [] as Array<number | null>, paid: 0, watching: false };
  if (!playable(show)) {
    // Within the lobby window with nothing to run means tonight is off.
    return { ...base, off: live, entered: 0, alive: 0, me: blankMe, question: null, history: [], result: null };
  }
  const entries = live ? await loadEntries(db, day) : [];
  const key = keyOf(show);
  const voided = show.voided;
  const shown = revealedThrough(now, startMs);
  const round = phase.state === "question" || phase.state === "reveal" ? phase.round : phase.state === "done" ? TRIVIA.rounds : 0;
  const mineRow = userId ? entries.find((e) => e.user_id === userId) : undefined;
  // Only answers to rounds already revealed decide who is in: nobody learns from the count mid-question.
  const got = (e: EntryRow) => survived(e.answers, key.slice(0, shown), voided);
  const alive = entries.filter((e) => got(e) >= shown).length;
  const myGot = mineRow ? got(mineRow) : 0;
  const me = {
    joined: Boolean(mineRow),
    alive: Boolean(mineRow) && myGot >= shown,
    got: myGot,
    answers: mineRow ? mineRow.answers.slice(0, Math.max(shown, round + 1)) : [],
    paid: mineRow?.paid ?? 0,
    watching: !mineRow && (phase.state === "question" || phase.state === "reveal") && round > 0,
  };
  let question: TriviaState["question"] = null;
  if (phase.state === "question" || phase.state === "reveal") {
    const q = show.questions[phase.round]!;
    question = { round: phase.round, ...publicQuestion(q) };
    if (phase.state === "reveal") {
      const picks = q.options.map((_, i) => entries.filter((e) => aliveAt(e.answers, key, phase.round, voided) && e.answers[phase.round] === i).length);
      question = { ...question, answer: q.answer, source: q.source, picks, voided: voided.includes(phase.round) };
    }
  }
  const history: TriviaState["history"] = [];
  for (let r = 0; r < shown; r++) {
    const q = show.questions[r]!;
    const inRound = entries.filter((e) => aliveAt(e.answers, key, r, voided));
    const right = inRound.filter((e) => voided.includes(r) || e.answers[r] === q.answer).length;
    const mine = mineRow && aliveAt(mineRow.answers, key, r, voided) ? (mineRow.answers[r] ?? null) : null;
    history.push({ round: r, q: q.q, answerText: q.options[q.answer] ?? "", right, wrong: inRound.length - right, mine, correct: mine === q.answer, voided: voided.includes(r) });
  }
  let result: TriviaState["result"] = null;
  if (phase.state === "done") {
    const finishers = entries.filter((e) => survived(e.answers, key, voided) >= TRIVIA.rounds).length;
    result = { ...payoutPlan(finishers), settled: Boolean(show.settledAt) };
    if (!show.settledAt) {
      const { runInBackground } = await import("./background.server");
      const work = () => settleShow(day).catch(() => undefined);
      if (!runInBackground(work)) await work();
    }
  }
  return { ...base, off: false, entered: entries.length, alive, me, question, history, result };
}

/** Sit down in the lobby (or during question 1). After that you can only watch. */
export async function joinTrivia(userId: string): Promise<{ ok: boolean; reason?: string }> {
  const db = await triviaDb();
  const now = Date.now();
  const day = easternDay(now);
  const show = await loadShow(db, day);
  if (!playable(show)) return { ok: false, reason: "No show tonight." };
  const phase = phaseAt(now, show.startMs);
  const open = phase.state === "lobby" || (phase.state === "question" && phase.round === 0);
  if (!open) return { ok: false, reason: phase.state === "upcoming" ? "The lobby opens 10 minutes before the show." : "The show already started. You can watch this one." };
  const { error } = await db.from("trivia_entries").upsert({ day, user_id: userId, answers: [] }, { onConflict: "day,user_id", ignoreDuplicates: true });
  if (error) return { ok: false, reason: "Couldn't join. Try again." };
  entriesMemo = null;
  return { ok: true };
}

/** Lock in an answer for the open question. One answer a round, only while you're still in. */
export async function answerTrivia(userId: string, round: number, choice: number): Promise<{ ok: boolean; reason?: string }> {
  const db = await triviaDb();
  const now = Date.now();
  const day = easternDay(now);
  const show = await loadShow(db, day);
  if (!playable(show)) return { ok: false, reason: "No show tonight." };
  if (!answerOpen(now, show.startMs, round)) return { ok: false, reason: "Time's up on that one." };
  if (!Number.isInteger(choice) || choice < 0 || choice >= TRIVIA.options) return { ok: false, reason: "Pick one of the four." };
  const { data: row } = await db.from("trivia_entries").select("answers").eq("day", day).eq("user_id", userId).maybeSingle();
  let answers: Array<number | null> = Array.isArray(row?.answers) ? row.answers : [];
  if (!row) {
    if (round !== 0) return { ok: false, reason: "You're watching this one. Join before question 1 tomorrow." };
    answers = [];
  }
  if (!aliveAt(answers, keyOf(show), round, show.voided)) return { ok: false, reason: "You're out for tonight." };
  if (answers[round] !== undefined && answers[round] !== null) return { ok: false, reason: "Your answer is locked." };
  const next = Array.from({ length: round + 1 }, (_, i) => (i === round ? choice : (answers[i] ?? null)));
  const { error } = await db.from("trivia_entries").upsert({ day, user_id: userId, answers: next, updated_at: new Date().toISOString() }, { onConflict: "day,user_id" });
  if (error) return { ok: false, reason: "That didn't save. Tap again." };
  return { ok: true };
}

/** Pay everyone once the show is over. Claimed with settled_at so two callers can't both pay. */
export async function settleShow(day: string): Promise<{ paid: number; finishers: number } | null> {
  const db = await triviaDb();
  const show = await loadShow(db, day, true);
  if (!playable(show) || show.settledAt) return null;
  if (Date.now() < show.startMs + SHOW_MS + 2_000) return null;
  const entries = await loadEntries(db, day, true);
  const key = keyOf(show);
  const scored = entries.map((e) => ({ id: e.user_id, got: survived(e.answers, key, show.voided) }));
  const plan = payoutPlan(scored.filter((s) => s.got >= TRIVIA.rounds).length);
  const { data: claimed } = await db.from("trivia_shows").update({ settled_at: new Date().toISOString(), result: { ...plan, entered: entries.length }, updated_at: new Date().toISOString() }).eq("day", day).is("settled_at", null).select("day");
  if (!claimed?.length) return null;
  showMemo = null;
  const { awardOnce } = await import("./points.server");
  const { notify } = await import("./notify.server");
  let paid = 0;
  for (const s of scored) {
    const amount = payFor(s.got, plan);
    if (amount <= 0) continue;
    const got = await awardOnce(db, s.id, amount, "trivia_show", REF, day, false).catch(() => 0);
    if (got > 0) {
      paid += got;
      await db.from("trivia_entries").update({ paid: got }).eq("day", day).eq("user_id", s.id);
    }
  }
  const winners = scored.filter((s) => s.got >= TRIVIA.rounds).map((s) => s.id);
  if (winners.length) await notify(winners, "games", { title: "You finished tonight's trivia", body: `${winners.length === 1 ? "You were the only one left" : `${winners.length} finished`}: +${plan.finisherPay.toLocaleString("en-US")} BB Points.`, path: "/games/trivia" }).catch(() => undefined);
  entriesMemo = null;
  return { paid, finishers: plan.finishers };
}

/**
 * Admin: throw out a bad question after the show. Everyone it knocked out is
 * paid up to what a finisher got that night (their earlier payout is topped up).
 */
export async function voidQuestion(day: string, round: number): Promise<{ toppedUp: number }> {
  const db = await triviaDb();
  const show = await loadShow(db, day, true);
  if (!playable(show)) throw new Error("No show that day.");
  if (round < 0 || round >= TRIVIA.rounds) throw new Error("No such question.");
  if (show.voided.includes(round)) return { toppedUp: 0 };
  if (!show.settledAt) throw new Error("Void a question after the show has finished and paid.");
  const entries = await loadEntries(db, day, true);
  const key = keyOf(show);
  const hit = entries.filter((e) => survived(e.answers, key, show.voided) === round);
  const finisherPay = Number(show.result?.finisherPay ?? 0) || TRIVIA.rounds * TRIVIA.perRound + TRIVIA.pool;
  const { data: saved } = await db.from("trivia_shows").update({ voided: [...show.voided, round], updated_at: new Date().toISOString() }).eq("day", day).select("day");
  if (!saved?.length) throw new Error("Couldn't save that.");
  showMemo = null;
  const { awardOnce } = await import("./points.server");
  const { notify } = await import("./notify.server");
  let toppedUp = 0;
  for (const e of hit) {
    const extra = finisherPay - e.paid;
    if (extra <= 0) continue;
    const got = await awardOnce(db, e.user_id, extra, "trivia_show", REF, `${day}:void:${round}`, false).catch(() => 0);
    if (got > 0) {
      toppedUp++;
      await db.from("trivia_entries").update({ paid: e.paid + got }).eq("day", day).eq("user_id", e.user_id);
      await notify([e.user_id], "games", { title: "A trivia question was thrown out", body: `Question ${round + 1} on ${day} had a mistake. You've been paid as a finisher: +${got.toLocaleString("en-US")} BB Points.`, path: "/games/trivia" }).catch(() => undefined);
    }
  }
  entriesMemo = null;
  return { toppedUp };
}

// ---------------------------------------------------------------- writing questions

const WRITER_MODEL = "claude-sonnet-5-5";
const CHECK_MODEL = "claude-haiku-5-5";

async function callModel(model: string, system: string, user: string, tool: { name: string; schema: any }, maxTokens: number): Promise<{ input: any; usage: any } | null> {
  const key = process.env["ANTHROPIC_API_KEY"];
  if (!key) return null;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90_000);
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        system,
        messages: [{ role: "user", content: user }],
        tools: [{ name: tool.name, description: "Return the result.", input_schema: tool.schema }],
        tool_choice: { type: "tool", name: tool.name },
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      console.error("[trivia] model call failed", res.status);
      return null;
    }
    const json: any = await res.json();
    const block = (json.content ?? []).find((b: any) => b.type === "tool_use");
    return block ? { input: block.input, usage: json.usage ?? {} } : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

const WRITER_SYSTEM = `You write questions for a nightly live sports trivia show in a sports app. Ten questions, four choices each, ten seconds to answer, one wrong answer and the player is out.

Rules for every question:
- General sports: NFL, NBA, MLB, NHL, college football and basketball, soccer, golf, tennis, Olympics, boxing/UFC, racing. Mix them.
- Only settled facts you are certain of: champions and finals results by year, awards by year, career and single-game records, draft facts, team history, rules. When a record could have changed, put the year in the question ("Through the 2023 season, ...").
- Nothing about the current season, current rosters, standings, injuries, contracts or anything that changes week to week.
- Exactly one choice is right and it is not arguable. The three wrong choices are plausible (same era, same kind of thing), never jokes.
- A fan must be able to read the question and all four choices in about four seconds. Keep the question under 120 characters and each choice under 28.
- No "which of these is NOT", no trick wording, no questions whose answer depends on how a stat is counted.
- No betting, odds, lines or wagering topics.
- difficulty 1 = most fans know it, 2 = a real fan knows it, 3 = only a serious fan knows it.
- source = a short name of the record that proves it (for example "Super Bowl XLII final score", "NBA MVP award list"). Never a URL.`;

const CHECK_SYSTEM = `You fact-check sports trivia. For each question decide if the marked answer is definitely correct, the only correct choice, and still true no matter what happened this season. Be strict: if you are not sure, or two choices could be defended, or the fact could have changed recently, fail it.`;

/**
 * Write and check a night's questions. Returns null when the key is missing,
 * the monthly cap is reached, or not enough questions survive the check.
 */
export async function writeQuestions(day: string): Promise<{ questions: TriviaQuestion[]; spares: TriviaQuestion[] } | null> {
  const baller = await import("./baller.server");
  const { costMicros } = await import("./baller");
  const db = await triviaDb();
  if (!(await baller.canSpend(db, "deep").catch(() => false))) return null;
  // Don't repeat the last two weeks.
  const { data: past } = await db.from("trivia_shows").select("questions").lt("day", day).order("day", { ascending: false }).limit(14);
  const used = ((past ?? []) as any[]).flatMap((r) => (Array.isArray(r.questions) ? r.questions : [])).map((q: any) => String(q.q)).slice(0, 140);
  const written = await callModel(
    WRITER_MODEL,
    WRITER_SYSTEM,
    `Write 20 questions for the show on ${day}: 6 at difficulty 1, 8 at difficulty 2, 6 at difficulty 3.${used.length ? `\n\nAlready used recently, do not repeat these or ask the same fact another way:\n- ${used.join("\n- ")}` : ""}`,
    {
      name: "questions",
      schema: {
        type: "object",
        properties: {
          questions: {
            type: "array",
            items: {
              type: "object",
              properties: { q: { type: "string" }, options: { type: "array", items: { type: "string" }, minItems: 4, maxItems: 4 }, answer: { type: "integer", minimum: 0, maximum: 3 }, difficulty: { type: "integer", minimum: 1, maximum: 3 }, source: { type: "string" } },
              required: ["q", "options", "answer", "difficulty", "source"],
            },
          },
        },
        required: ["questions"],
      },
    },
    6_000,
  );
  if (!written) return null;
  await baller.recordSpend(db, "deep", costMicros("deep", written.usage)).catch(() => undefined);
  const cleaned = (Array.isArray(written.input?.questions) ? written.input.questions : []).map((q: unknown) => cleanQuestion(q, day)).filter(Boolean) as TriviaQuestion[];
  if (cleaned.length < TRIVIA.rounds) return null;

  // Second pass: a different model re-checks each answer. A failed check drops the question.
  let kept = cleaned;
  const checked = await callModel(
    CHECK_MODEL,
    CHECK_SYSTEM,
    cleaned.map((q, i) => `${i}. ${q.q}\n${q.options.map((o, k) => `   ${k === q.answer ? "[marked]" : "        "} ${o}`).join("\n")}`).join("\n\n"),
    { name: "verdicts", schema: { type: "object", properties: { pass: { type: "array", items: { type: "integer" }, description: "Numbers of the questions that pass." } }, required: ["pass"] } },
    1_000,
  );
  if (checked) {
    await baller.recordSpend(db, "quick", costMicros("quick", checked.usage)).catch(() => undefined);
    const pass = new Set((Array.isArray(checked.input?.pass) ? checked.input.pass : []).map(Number));
    const passed = cleaned.filter((_, i) => pass.has(i));
    if (passed.length >= TRIVIA.rounds) kept = passed;
    else return null;
  }
  return buildSet(kept);
}

/** Make sure a day has a drafted set. Returns what happened. */
export async function ensureDrafted(day: string): Promise<"exists" | "written" | "failed"> {
  const db = await triviaDb();
  const { data: has } = await db.from("trivia_shows").select("day").eq("day", day).maybeSingle();
  if (has) return "exists";
  const set = await writeQuestions(day);
  if (!set) return "failed";
  const { error } = await db.from("trivia_shows").insert({ day, status: "draft", questions: set.questions, spares: set.spares, starts_at: new Date(showStartMs(day)).toISOString() });
  if (error) return "exists";
  showMemo = null;
  return "written";
}

async function adminIds(db: Db): Promise<string[]> {
  const { data } = await db.from("user_roles").select("user_id").eq("role", "admin");
  return ((data ?? []) as any[]).map((a) => String(a.user_id));
}

/**
 * Slow job (refresh-reminders, every 15 minutes): write tonight's and tomorrow's
 * sets and tell the admin they're ready. Kept off the every-minute job because
 * a model call can take a minute.
 */
export async function triviaWrite(): Promise<Record<string, unknown>> {
  const db = await triviaDb();
  const { once, notify } = await import("./notify.server");
  const now = Date.now();
  const today = easternDay(now);
  const out: Record<string, unknown> = {};
  const hourEt = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hour12: false }).format(new Date(now))) % 24;
  // Tonight's set is written from 6 AM; tomorrow's from 9 PM, so there is a night and a morning to look at it.
  for (const [day, from] of [[today, 6], [addDays(today, 1), 21]] as const) {
    if (hourEt < from) continue;
    const { data: has } = await db.from("trivia_shows").select("day").eq("day", day).maybeSingle();
    if (has) continue;
    // One attempt per day per hour, so a failing model call can't run every minute.
    if (!(await once(`trivia-write:${day}:${today}:${hourEt}`))) continue;
    const made = await ensureDrafted(day);
    out[`write:${day}`] = made;
    const admins = await adminIds(db);
    if (made === "written" && admins.length) await notify(admins, "league_announcements", { title: "Trivia questions are ready to check", body: `The set for ${day} is drafted. Approve, edit or swap. It runs at 8:00 PM Eastern either way.`, path: "/admin/trivia" }).catch(() => undefined);
    if (made === "failed" && day === today && hourEt >= 17 && admins.length && (await once(`trivia-fail:${day}`))) await notify(admins, "league_announcements", { title: "No trivia set for tonight yet", body: "The questions couldn't be written. Open Trivia admin to try again or add them by hand.", path: "/admin/trivia" }).catch(() => undefined);
  }
  return out;
}

/** Every-minute tick (draft-clock job): the 7:50 PM push and payouts. Quick reads only. */
export async function triviaTick(): Promise<Record<string, unknown>> {
  const db = await triviaDb();
  const { once, notify } = await import("./notify.server");
  const now = Date.now();
  const today = easternDay(now);
  const out: Record<string, unknown> = {};
  const show = await loadShow(db, today, true);
  if (playable(show)) {
    const phase = phaseAt(now, show.startMs);
    if (phase.state === "lobby" && (await once(`trivia-lobby:${today}`))) {
      // Everyone who has played Games or trivia before, with Games alerts on (notify applies preferences).
      const { data: people } = await db.from("games_progress").select("user_id").limit(20_000);
      const ids = [...new Set(((people ?? []) as any[]).map((p) => String(p.user_id)))];
      if (ids.length) await notify(ids, "games", { title: "Trivia starts at 8:00", body: `10 questions, 10 seconds each. ${TRIVIA.pool.toLocaleString("en-US")} BB Points to split. The lobby is open.`, path: "/games/trivia" }).catch(() => undefined);
      out["lobbyPush"] = ids.length;
    }
    if (phase.state === "done" && !show.settledAt) out["settled"] = await settleShow(today).catch((e) => String(e));
  }
  // A show nobody opened after it ended (yesterday's) still gets paid.
  const yesterday = addDays(today, -1);
  const prev = await loadShow(db, yesterday, true);
  showMemo = null;
  if (playable(prev) && !prev.settledAt) out["settledPrev"] = await settleShow(yesterday).catch((e) => String(e));
  return out;
}

// ---------------------------------------------------------------- admin

export async function triviaAdmin(): Promise<{ days: TriviaAdminDay[]; hasKey: boolean; today: string }> {
  const db = await triviaDb();
  const today = easternDay();
  const days = [addDays(today, -1), today, addDays(today, 1)];
  const out: TriviaAdminDay[] = [];
  for (const day of days) {
    const show = await loadShow(db, day, true);
    const startMs = show?.startMs ?? showStartMs(day);
    const { count } = show ? await db.from("trivia_entries").select("user_id", { count: "exact", head: true }).eq("day", day) : { count: 0 };
    out.push({ day, exists: Boolean(show), status: show?.status ?? "draft", startMs, locked: Date.now() >= startMs - 60_000, questions: show?.questions ?? [], spares: show?.spares ?? [], voided: show?.voided ?? [], settled: Boolean(show?.settledAt), result: show?.result ?? null, entered: Number(count ?? 0) });
  }
  showMemo = null;
  return { days: out, hasKey: Boolean(process.env["ANTHROPIC_API_KEY"]), today };
}

/** Save an edited set (admin). Refused from one minute before the show. */
export async function saveTriviaSet(day: string, adminId: string, patch: { questions?: unknown[]; spares?: unknown[]; approve?: boolean }): Promise<void> {
  const db = await triviaDb();
  const show = await loadShow(db, day, true);
  const startMs = show?.startMs ?? showStartMs(day);
  if (Date.now() >= startMs - 60_000) throw new Error("The show is about to start or already ran. Tonight's set can't change now.");
  const clean = (list: unknown[] | undefined, seed: string) => (list ?? []).map((q) => {
    // Admin edits keep the option order as typed (answer index is already final).
    const c = cleanQuestion(q, seed);
    if (!c) return null;
    const r = q as any;
    return { ...c, options: (r.options as unknown[]).map((o) => String(o).trim().slice(0, 80)), answer: Number(r.answer) } as TriviaQuestion;
  });
  const questions = patch.questions ? clean(patch.questions, day) : (show?.questions ?? []);
  if (questions.some((q) => !q)) throw new Error("Every question needs text, four different choices and a marked answer.");
  if (patch.approve && questions.length < TRIVIA.rounds) throw new Error(`A show needs ${TRIVIA.rounds} questions.`);
  const spares = patch.spares ? clean(patch.spares, day).filter(Boolean) : (show?.spares ?? []);
  const row: Record<string, unknown> = { day, questions, spares, starts_at: new Date(startMs).toISOString(), updated_at: new Date().toISOString() };
  if (patch.approve !== undefined) Object.assign(row, { status: patch.approve ? "approved" : "draft", approved_by: patch.approve ? adminId : null, approved_at: patch.approve ? new Date().toISOString() : null });
  const { error } = await db.from("trivia_shows").upsert(row, { onConflict: "day" });
  if (error) throw new Error(error.message);
  showMemo = null;
}

/** Throw away a day's unstarted set and write a new one (admin). */
export async function rewriteTriviaSet(day: string): Promise<"written" | "failed"> {
  const db = await triviaDb();
  const show = await loadShow(db, day, true);
  const startMs = show?.startMs ?? showStartMs(day);
  if (Date.now() >= startMs - 60_000) throw new Error("Too close to the show to rewrite it.");
  const set = await writeQuestions(day);
  if (!set) return "failed";
  const { error } = await db.from("trivia_shows").upsert({ day, status: "draft", questions: set.questions, spares: set.spares, starts_at: new Date(startMs).toISOString(), approved_by: null, approved_at: null, updated_at: new Date().toISOString() }, { onConflict: "day" });
  if (error) throw new Error(error.message);
  showMemo = null;
  return "written";
}

export { ROUND_MS };
