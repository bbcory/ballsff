/**
 * When is it safe to send a save again by itself? (speed pass, Phase 8)
 *
 * Only when the request never got an answer: the phone lost signal, the connection dropped, or
 * the server was briefly unreachable. Then the same save is sent again, quietly, a couple of
 * times. A save the server ANSWERED with a reason ("Players cannot move after their NFL game
 * starts.") is never retried: it would fail the same way, and the person needs to see why.
 *
 * Only use this for saves that are safe to repeat (the lineup save writes the whole lineup, so
 * sending it twice ends in the same place). Never for adds, claims, trades or anything that
 * spends or creates something.
 */
const NETWORK = [/failed to fetch/i, /load failed/i, /networkerror/i, /network request failed/i, /network connection was lost/i, /internet connection appears to be offline/i, /timed? ?out/i, /fetch failed/i, /connection (reset|refused|closed)/i];

export function isNetworkFailure(error: unknown): boolean {
  if (!error) return false;
  const e = error as { name?: unknown; message?: unknown; status?: unknown };
  const status = typeof e.status === "number" ? e.status : 0;
  // The server (or something in front of it) was briefly unavailable: no decision was made.
  if (status === 502 || status === 503 || status === 504) return true;
  if (status >= 400) return false;
  const text = `${typeof e.name === "string" ? e.name : ""} ${typeof e.message === "string" ? e.message : String(error)}`;
  if (/abort/i.test(text)) return false;
  return NETWORK.some((re) => re.test(text));
}

/** Retry rule for a repeat-safe save: up to `max` more tries, only after a network failure. */
export function retrySafeSave(failures: number, error: unknown, max = 2): boolean {
  return failures < max && isNetworkFailure(error);
}

/** 0.6 s, then 1.5 s: long enough for a signal blip, short enough that the person is still on the screen. */
export function saveRetryDelay(attempt: number): number {
  return attempt <= 0 ? 600 : 1500;
}
