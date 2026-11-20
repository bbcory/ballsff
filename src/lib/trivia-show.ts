/**
 * The nightly trivia show (pure rules). One live show a day at 8:00 PM Eastern:
 * ten multiple-choice questions, ten seconds each, out on the first miss.
 * Everyone who gets all ten splits a fixed BB Points pool and keeps 1,000 for
 * the ten right answers; anyone knocked out keeps 100 for each question they
 * got right. Free to enter, nothing is ever put up by a player.
 *
 * The show runs off the clock: which question is open is worked out from the
 * start time, so no job has to "advance" it. I/O lives in trivia-show.server.ts.
 */

export const TRIVIA = {
  rounds: 10,
  options: 4,
  answerMs: 10_000,
  revealMs: 6_000,
  /** The lobby opens this long before the first question. */
  lobbyMs: 10 * 60_000,
  /** Slack for a tap that left the phone in time but landed late. */
  graceMs: 1_200,
  startHourEt: 20,
  pool: 10_000,
  perRound: 100,
  spares: 3,
} as const;

export const ROUND_MS = TRIVIA.answerMs + TRIVIA.revealMs;
export const SHOW_MS = TRIVIA.rounds * ROUND_MS;

export interface TriviaQuestion {
  q: string;
  options: string[];
  /** Index of the right option. Never sent to a phone while the question is open. */
  answer: number;
  /** Where the writer says the fact comes from (shown to the admin, and to players after the answer). */
  source: string;
  difficulty: 1 | 2 | 3;
}

/** Eastern calendar day, "2026-11-20". */
export function easternDay(now = Date.now()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(now));
}

export function addDays(day: string, n: number): string {
  return new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

/** The moment an Eastern day reaches `hour`:00 (handles daylight time). */
export function easternHourMs(day: string, hour: number): number {
  for (const offset of [5, 4]) {
    const ms = Date.parse(`${day}T${String(hour).padStart(2, "0")}:00:00Z`) + offset * 3_600_000;
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hour12: false, day: "2-digit" }).formatToParts(new Date(ms));
    const h = Number(parts.find((p) => p.type === "hour")?.value ?? -1) % 24;
    const d = parts.find((p) => p.type === "day")?.value;
    if (h === hour && d === day.slice(8, 10)) return ms;
  }
  return Date.parse(`${day}T${String(hour).padStart(2, "0")}:00:00Z`) + 5 * 3_600_000;
}

export const showStartMs = (day: string) => easternHourMs(day, TRIVIA.startHourEt);

export type TriviaPhase =
  | { state: "upcoming"; msToLobby: number; msToStart: number }
  | { state: "lobby"; msToStart: number }
  | { state: "question"; round: number; msLeft: number }
  | { state: "reveal"; round: number; msLeft: number }
  | { state: "done"; msSinceEnd: number };

export function phaseAt(now: number, startMs: number, rounds: number = TRIVIA.rounds): TriviaPhase {
  const t = now - startMs;
  if (t < -TRIVIA.lobbyMs) return { state: "upcoming", msToLobby: -TRIVIA.lobbyMs - t, msToStart: -t };
  if (t < 0) return { state: "lobby", msToStart: -t };
  const round = Math.floor(t / ROUND_MS);
  if (round >= rounds) return { state: "done", msSinceEnd: t - rounds * ROUND_MS };
  const into = t - round * ROUND_MS;
  if (into < TRIVIA.answerMs) return { state: "question", round, msLeft: TRIVIA.answerMs - into };
  return { state: "reveal", round, msLeft: ROUND_MS - into };
}

/** Can an answer for `round` be taken right now? */
export function answerOpen(now: number, startMs: number, round: number): boolean {
  const from = startMs + round * ROUND_MS;
  return now >= from && now <= from + TRIVIA.answerMs + TRIVIA.graceMs;
}

/** Rounds whose answer may be shown at `now` (the reveal has started). */
export function revealedThrough(now: number, startMs: number, rounds: number = TRIVIA.rounds): number {
  const t = now - startMs;
  if (t < TRIVIA.answerMs) return 0;
  return Math.min(rounds, Math.floor((t - TRIVIA.answerMs) / ROUND_MS) + 1);
}

/**
 * How far a player got: right answers in a row from the first question.
 * A voided question counts as passed for everyone who was still in.
 */
export function survived(answers: ReadonlyArray<number | null | undefined>, key: readonly number[], voided: readonly number[] = []): number {
  let n = 0;
  for (let r = 0; r < key.length; r++) {
    if (voided.includes(r) || answers[r] === key[r]) n++;
    else break;
  }
  return n;
}

/** Still in at the start of `round` (answered every earlier question right). */
export function aliveAt(answers: ReadonlyArray<number | null | undefined>, key: readonly number[], round: number, voided: readonly number[] = []): boolean {
  return survived(answers, key.slice(0, round), voided) >= round;
}

export interface TriviaPayout {
  finishers: number;
  /** Each finisher's share of the pool. */
  share: number;
  /** What a finisher gets in total. */
  finisherPay: number;
}

export function payoutPlan(finishers: number, rounds: number = TRIVIA.rounds): TriviaPayout {
  const share = finishers > 0 ? Math.floor(TRIVIA.pool / finishers) : 0;
  return { finishers, share, finisherPay: finishers > 0 ? rounds * TRIVIA.perRound + share : 0 };
}

/** What one player is paid: finishers get 100 a question plus their share; everyone else 100 a question they got right. */
export function payFor(got: number, plan: TriviaPayout, rounds: number = TRIVIA.rounds): number {
  return got >= rounds ? plan.finisherPay : got * TRIVIA.perRound;
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/**
 * Clean one written question: four different options, a valid answer, and the
 * options put in a fixed shuffled order (seeded) so the right one isn't always first.
 * Returns null when it can't be used.
 */
export function cleanQuestion(raw: unknown, seed: string): TriviaQuestion | null {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const q = String(r["q"] ?? r["question"] ?? "").trim().slice(0, 240);
  const opts = Array.isArray(r["options"]) ? r["options"].map((o) => String(o ?? "").trim().slice(0, 80)) : [];
  const answer = Number(r["answer"]);
  if (q.length < 8 || opts.length !== TRIVIA.options || opts.some((o) => !o)) return null;
  if (new Set(opts.map((o) => o.toLowerCase())).size !== TRIVIA.options) return null;
  if (!Number.isInteger(answer) || answer < 0 || answer >= TRIVIA.options) return null;
  const d = Number(r["difficulty"]);
  const order = opts.map((_, i) => i).sort((a, b) => hash(`${seed}:${q}:${a}`) - hash(`${seed}:${q}:${b}`));
  return {
    q,
    options: order.map((i) => opts[i]!),
    answer: order.indexOf(answer),
    source: String(r["source"] ?? "").trim().slice(0, 200),
    difficulty: d === 1 || d === 3 ? d : 2,
  };
}

/**
 * Line up a night: easy first, hard last (3 easy, 4 medium, 3 hard when the
 * set allows), the rest kept as spares. Null when there aren't enough questions.
 */
export function buildSet(pool: TriviaQuestion[]): { questions: TriviaQuestion[]; spares: TriviaQuestion[] } | null {
  const seen = new Set<string>();
  const uniq = pool.filter((q) => { const k = q.q.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; });
  if (uniq.length < TRIVIA.rounds) return null;
  const by = (d: number) => uniq.filter((q) => q.difficulty === d);
  const want: Array<[number, number]> = [[1, 3], [2, 4], [3, 3]];
  const picked: TriviaQuestion[] = [];
  for (const [d, n] of want) picked.push(...by(d).slice(0, n));
  for (const q of uniq) { if (picked.length >= TRIVIA.rounds) break; if (!picked.includes(q)) picked.push(q); }
  const questions = picked.slice(0, TRIVIA.rounds).sort((a, b) => a.difficulty - b.difficulty);
  return { questions, spares: uniq.filter((q) => !questions.includes(q)).slice(0, TRIVIA.spares) };
}

/** What a phone may see of a question while it's open. */
export function publicQuestion(q: TriviaQuestion): { q: string; options: string[] } {
  return { q: q.q, options: [...q.options] };
}

export function fmtPoints(n: number): string {
  return n.toLocaleString("en-US");
}

/** One day in the admin screen. */
export interface TriviaAdminDay {
  day: string;
  exists: boolean;
  status: "draft" | "approved";
  startMs: number;
  locked: boolean;
  questions: TriviaQuestion[];
  spares: TriviaQuestion[];
  voided: number[];
  settled: boolean;
  result: { finishers?: number; finisherPay?: number; share?: number; entered?: number } | null;
  entered: number;
}

