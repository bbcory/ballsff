/**
 * Ratings Asker (Agent HQ): asks members having a good moment to rate the app on the App Store.
 * Pure rules (tested in tests/rate-prompt.test.ts) plus a tiny trigger: screens call `maybeAskRating`
 * at a good moment and the RatePromptHost (mounted once in __root) shows the sheet.
 *
 * Only in the iPhone app, never in the first 3 days, at most once every 90 days, at most 3 times ever,
 * and never again after "Rate it" or "Don't ask again".
 */
export interface RateState { firstSeen: number; last: number | null; count: number; done: boolean }
export type RateMoment = "win" | "big_pull" | "trivia_win";

export const RATE_RULES = { settleDays: 3, gapDays: 90, maxAsks: 3 } as const;
const DAY = 86_400_000;

export function shouldAsk(s: RateState, now: number): boolean {
  if (s.done || s.count >= RATE_RULES.maxAsks) return false;
  if (now - s.firstSeen < RATE_RULES.settleDays * DAY) return false;
  return s.last === null || now - s.last >= RATE_RULES.gapDays * DAY;
}

const KEY = "bb-rate-ask";
export function readRateState(now = Date.now()): RateState {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<RateState> | null;
    if (raw && typeof raw.firstSeen === "number") return { firstSeen: raw.firstSeen, last: typeof raw.last === "number" ? raw.last : null, count: Number(raw.count) || 0, done: raw.done === true };
    const fresh: RateState = { firstSeen: now, last: null, count: 0, done: false };
    localStorage.setItem(KEY, JSON.stringify(fresh));
    return fresh;
  } catch {
    return { firstSeen: now, last: null, count: RATE_RULES.maxAsks, done: true };
  }
}
export function writeRateState(s: RateState) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage unavailable: never asks */ }
}

/** iPhone app only: the App Store review sheet is what the rating is for. */
function onIphoneApp(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPhone|iPad/i.test(navigator.userAgent) && /median|gonative/i.test(navigator.userAgent);
}

export const RATE_EVENT = "bb:rate-ask";

/** Call at a good moment. Shows the prompt only when the rules allow it. */
export function maybeAskRating(moment: RateMoment) {
  if (typeof window === "undefined" || !onIphoneApp()) return;
  const now = Date.now();
  const s = readRateState(now);
  if (!shouldAsk(s, now)) return;
  writeRateState({ ...s, last: now, count: s.count + 1 });
  // A beat after the moment lands, so it never covers the thing they're celebrating.
  window.setTimeout(() => window.dispatchEvent(new CustomEvent(RATE_EVENT, { detail: { moment } })), 1800);
}
