import { describe, expect, it } from "vitest";
import { ROUND_MS, SHOW_MS, TRIVIA, addDays, aliveAt, answerOpen, buildSet, cleanQuestion, easternDay, payFor, payoutPlan, phaseAt, publicQuestion, revealedThrough, showStartMs, survived, type TriviaQuestion } from "@/lib/trivia-show";

describe("show clock", () => {
  it("starts at 8 PM Eastern in winter and summer", () => {
    expect(new Date(showStartMs("2026-11-20")).toISOString()).toBe("2026-11-21T01:00:00.000Z");
    expect(new Date(showStartMs("2026-07-04")).toISOString()).toBe("2026-07-05T00:00:00.000Z");
    expect(easternDay(Date.parse("2026-11-21T01:00:00Z"))).toBe("2026-11-20");
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
  });
  it("walks lobby, ten questions with reveals, then done", () => {
    const s = showStartMs("2026-11-20");
    expect(phaseAt(s - 11 * 60_000, s).state).toBe("upcoming");
    expect(phaseAt(s - 60_000, s)).toEqual({ state: "lobby", msToStart: 60_000 });
    expect(phaseAt(s, s)).toEqual({ state: "question", round: 0, msLeft: 10_000 });
    expect(phaseAt(s + 9_999, s).state).toBe("question");
    expect(phaseAt(s + 10_000, s)).toEqual({ state: "reveal", round: 0, msLeft: 6_000 });
    expect(phaseAt(s + ROUND_MS * 9 + 3_000, s)).toEqual({ state: "question", round: 9, msLeft: 7_000 });
    expect(phaseAt(s + SHOW_MS, s)).toEqual({ state: "done", msSinceEnd: 0 });
    expect(SHOW_MS).toBe(160_000);
  });
  it("takes an answer only inside its window (plus a little slack)", () => {
    const s = 1_000_000;
    expect(answerOpen(s - 1, s, 0)).toBe(false);
    expect(answerOpen(s + 5_000, s, 0)).toBe(true);
    expect(answerOpen(s + 10_000 + TRIVIA.graceMs, s, 0)).toBe(true);
    expect(answerOpen(s + 10_000 + TRIVIA.graceMs + 1, s, 0)).toBe(false);
    expect(answerOpen(s + 5_000, s, 1)).toBe(false);
    expect(answerOpen(s + ROUND_MS + 1, s, 1)).toBe(true);
  });
  it("never reveals an answer while its question is open", () => {
    const s = 0;
    expect(revealedThrough(9_999, s)).toBe(0);
    expect(revealedThrough(10_000, s)).toBe(1);
    expect(revealedThrough(ROUND_MS + 9_999, s)).toBe(1);
    expect(revealedThrough(ROUND_MS + 10_000, s)).toBe(2);
    expect(revealedThrough(SHOW_MS * 2, s)).toBe(10);
  });
});

describe("elimination", () => {
  const key = [0, 1, 2, 3, 0, 1, 2, 3, 0, 1];
  it("counts right answers in a row; a miss or no answer ends the run", () => {
    expect(survived(key, key)).toBe(10);
    expect(survived([0, 1, 9], key)).toBe(2);
    expect(survived([0, 1, null, 3], key)).toBe(2);
    expect(survived([], key)).toBe(0);
  });
  it("alive at a round means every earlier one was right", () => {
    expect(aliveAt([], key, 0)).toBe(true);
    expect(aliveAt([0], key, 1)).toBe(true);
    expect(aliveAt([3], key, 1)).toBe(false);
    expect(aliveAt([0, 1, 2], key, 3)).toBe(true);
  });
  it("a voided question counts as passed", () => {
    expect(survived([0, 1, 9, 3], key, [2])).toBe(4);
    expect(survived([0, 1, 9, 3, 0, 1, 2, 3, 0, 1], key, [2])).toBe(10);
  });
});

describe("payouts", () => {
  it("finishers get 1,000 plus an even share of 10,000", () => {
    expect(payoutPlan(1)).toEqual({ finishers: 1, share: 10_000, finisherPay: 11_000 });
    expect(payoutPlan(10).finisherPay).toBe(2_000);
    expect(payoutPlan(50).finisherPay).toBe(1_200);
    expect(payoutPlan(3).share).toBe(3_333);
  });
  it("knocked-out players keep 100 a question, so a finisher always gets more than a near miss", () => {
    const plan = payoutPlan(5000);
    expect(payFor(9, plan)).toBe(900);
    expect(payFor(0, plan)).toBe(0);
    expect(payFor(10, plan)).toBeGreaterThan(900);
    expect(payFor(4, payoutPlan(0))).toBe(400);
  });
});

describe("question sets", () => {
  const raw = (i: number, d: number) => ({ q: `Question number ${i}?`, options: ["A", "B", "C", "D"], answer: 0, source: "Record book", difficulty: d });
  it("cleans a question and keeps the right answer after shuffling", () => {
    const q = cleanQuestion({ q: "Who won Super Bowl XLII?", options: ["Giants", "Patriots", "Colts", "Steelers"], answer: 0, source: "Super Bowl XLII", difficulty: 1 }, "2026-11-20")!;
    expect(q.options[q.answer]).toBe("Giants");
    expect([...q.options].sort()).toEqual(["Colts", "Giants", "Patriots", "Steelers"]);
    const again = cleanQuestion({ q: "Who won Super Bowl XLII?", options: ["Giants", "Patriots", "Colts", "Steelers"], answer: 0 }, "2026-11-20")!;
    expect(again.options).toEqual(q.options);
    expect(again.difficulty).toBe(2);
  });
  it("rejects broken questions", () => {
    expect(cleanQuestion({ q: "Short?", options: ["A", "B", "C", "D"], answer: 0 }, "x")).toBeNull();
    expect(cleanQuestion({ q: "Long enough question?", options: ["A", "B", "C"], answer: 0 }, "x")).toBeNull();
    expect(cleanQuestion({ q: "Long enough question?", options: ["A", "a", "C", "D"], answer: 0 }, "x")).toBeNull();
    expect(cleanQuestion({ q: "Long enough question?", options: ["A", "B", "C", "D"], answer: 4 }, "x")).toBeNull();
    expect(cleanQuestion(null, "x")).toBeNull();
  });
  it("orders a night easy to hard and keeps three spares", () => {
    const pool = [1, 2, 3, 1, 2, 3, 1, 2, 3, 1, 2, 3, 2].map((d, i) => cleanQuestion(raw(i, d), "s")!) as TriviaQuestion[];
    const set = buildSet(pool)!;
    expect(set.questions).toHaveLength(10);
    expect(set.questions.map((q) => q.difficulty)).toEqual([1, 1, 1, 2, 2, 2, 2, 3, 3, 3]);
    expect(set.spares).toHaveLength(3);
    expect(buildSet(pool.slice(0, 9))).toBeNull();
  });
  it("a phone never gets the answer with the question", () => {
    const q = cleanQuestion(raw(1, 1), "s")!;
    expect(Object.keys(publicQuestion(q))).toEqual(["q", "options"]);
  });
});
