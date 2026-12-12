/**
 * Is the live fantasy push working right now? (Dec 12, 2026, game-day traffic.)
 *
 * Open fantasy screens are told the moment new numbers are ready (live-realtime.ts
 * useFantasyLiveSignal, table fantasy_live_signals) and re-read at once. They were ALSO asking
 * again every 6 seconds as a fallback, so every score change was fetched twice and quiet stretches
 * were polled for nothing. The fallback now slows down while the push is proven to be working and
 * goes straight back to 6 seconds when it isn't.
 *
 * "Proven" is strict on purpose: the channel must be connected AND a push must have arrived in the
 * last two minutes. A connected channel that delivers nothing (table not in the realtime feed,
 * a dropped socket the browser hasn't noticed) never slows the fallback down. Pure state, no
 * imports, so engine-queries can read it without pulling in the realtime client.
 */
export const PUSH_PROOF_MS = 120_000;
/** Fallback re-check while live: with the push proven, and without. */
export const LIVE_POLL_PUSHED_MS = 20_000;
export const LIVE_POLL_MS = 6_000;

const state = { connected: false, lastPush: 0 };

export function notePushConnected(connected: boolean) {
  state.connected = connected;
  if (!connected) state.lastPush = 0;
}
export function notePush(now: number = Date.now()) {
  state.lastPush = now;
}
export function pushProven(now: number = Date.now()): boolean {
  return state.connected && state.lastPush > 0 && now - state.lastPush < PUSH_PROOF_MS;
}
/** How often a live fantasy screen re-checks on its own. */
export function livePollMs(now: number = Date.now()): number {
  return pushProven(now) ? LIVE_POLL_PUSHED_MS : LIVE_POLL_MS;
}

/**
 * How often the app-wide warmer (components/fantasy-pulse.tsx) may re-load your matchup in the
 * background. On fantasy screens it stays warm; anywhere else (Scores, Cards, chat) it used to
 * re-load your matchup and both rosters every 8 seconds for a screen you weren't looking at.
 */
export const WARM_FANTASY_MS = 15_000;
export const WARM_ELSEWHERE_MS = 90_000;
export function warmGapMs(inFantasy: boolean): number {
  return inFantasy ? WARM_FANTASY_MS : WARM_ELSEWHERE_MS;
}
