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

/**
 * How long an open fantasy screen waits after "new numbers are ready" before re-reading
 * (Dec 14, 2026, speed pass Phase 9; `fastLive` switch).
 *
 * The wait folds a burst of signals into one read. It was 1.5 s because the server signalled as
 * soon as the FIRST of a league's copies was rebuilt, and the rest (the other team, the board)
 * needed a moment. With fastLive the wait is 0.4 s; when fastLive is on for everyone the server
 * signals once per league after ALL of that league's copies are rebuilt
 * (fantasy-prebuild.server.ts), so nothing is read half-updated and nothing is read twice.
 */
export const SIGNAL_WAIT_MS = 1_500;
export const SIGNAL_WAIT_FAST_MS = 400;
export function signalWaitMs(fast: boolean): number {
  return fast ? SIGNAL_WAIT_FAST_MS : SIGNAL_WAIT_MS;
}

/**
 * How often the app pings the server so live points keep updating (components/fantasy-pulse.tsx).
 * 8 s everywhere (plus up to 1 s of jitter). With fastLive, 6 s while you are ON a fantasy screen.
 *
 * Why 6 and not lower: the server starts at most one stats pull per 6 s for the whole app
 * (fantasy-pulse.server.ts PULSE_MS). A ping that arrives inside that window does nothing, so a
 * lone viewer pinging every 5 s would get a pull only every OTHER ping (every 10-11 s, slower
 * than before). Pinging just after the window reopens gets a pull on every ping: about every
 * 6.5 s instead of every 8.5 s. Never set this below PULSE_MS. The upstream feed is asked no more
 * often than the server's own floor allows, whatever this is.
 */
export const PULSE_PING_MS = 8_000;
export const PULSE_PING_FAST_MS = 6_000;
export function pulsePingMs(fast: boolean, inFantasy: boolean): number {
  return fast && inFantasy ? PULSE_PING_FAST_MS : PULSE_PING_MS;
}
