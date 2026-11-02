/**
 * Smart back navigation.
 *
 * Raw history.back() walks every page one-by-one, so a session like
 * scores → game → player → team → player forces five swipes to escape.
 * We track the "pattern" of each visited path (IDs replaced with *) and
 * skip consecutive entries that are the same kind of page as the one we
 * are leaving, so back always lands on the previous *different* screen —
 * or the section home when the whole history is that same page type.
 */

type RouterLike = {
  state: { location: { pathname: string; state: unknown } };
  history: { go: (n: number) => void; back: () => void; canGoBack: () => boolean };
  subscribe: (event: "onResolved", cb: () => void) => () => void;
};

/** Segments that look like IDs (long numbers, UUIDs, opaque slugs). */
const IDISH = /^(?:\d{3,}|[0-9a-f]{8}-[0-9a-f-]{27,}|[A-Za-z0-9_-]{10,})$/;

export function routePattern(pathname: string): string {
  return pathname
    .split("/")
    .map((s) => (IDISH.test(s) ? "*" : s))
    .join("/");
}

/** Patterns aligned with the history index: stack[i] = pattern at __TSR_index i. */
let stack: string[] = [];
let wired = false;

/** Test-only: clear the tracked stack so each test starts fresh. */
export function __resetNavHistoryForTests() {
  stack = [];
  wired = false;
}

export function trackNavigation(router: RouterLike) {
  if (wired) return;
  wired = true;
  const record = () => {
    const loc = router.state.location;
    const idx = (loc.state as { __TSR_index?: number }).__TSR_index ?? 0;
    if (idx < stack.length) stack = stack.slice(0, idx);
    stack[idx] = routePattern(loc.pathname);
  };
  record();
  router.subscribe("onResolved", record);
}

/**
 * Go back to the previous meaningfully different screen. Skips consecutive
 * same-pattern entries (player → player → player) and calls `fallback`
 * when there is nowhere different to go.
 */
export function smartBack(router: RouterLike, fallback: () => void) {
  const idx = (router.state.location.state as { __TSR_index?: number }).__TSR_index ?? 0;
  if (idx <= 0 || !router.history.canGoBack()) {
    fallback();
    return;
  }
  const current = stack[idx] ?? routePattern(router.state.location.pathname);
  let steps = 1;
  while (steps <= idx && stack[idx - steps] === current) steps++;
  if (steps > idx) {
    fallback();
    return;
  }
  router.history.go(-steps);
}
