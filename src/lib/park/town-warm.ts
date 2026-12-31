/**
 * Park · the City's data files, fetched quietly while the screen with its button stands open, so a start on a phone finds them already there.
 * Only the big files with fixed names under public/ (what a start was seen to ask for, Dec 30, 2026); its code is not fetched ahead (it runs
 * as soon as it is loaded). Behind a word until it has been timed: ?cityfetch=1. Never with data saver on, or on a 2G line.
 */
import { STREET_FILES } from "@/components/park/clothes/street-data";

const ARCADE = "/rebuild-data/arcade/";

/** Everything fetched ahead, the biggest first. (town-warm.test.ts: each is really there, so a file made anew can't be forgotten.) */
export const CITY_FILES: readonly string[] = [
  "/rebuild-data/athlete/arcade-moves-22379dca.bin",
  `${ARCADE}man1-0714e351.bin`,
  "/rebuild-data/city/soft-hoops-street.bin",
  "/rebuild-data/city/soft-coral.bin",
  `${ARCADE}ink-14703d14.webp`,
  "/rebuild-data/athlete/nba-c879a957.bin",
  `${ARCADE}man2-031669e3.bin`,
  `${ARCADE}cloth-704e4a20.webp`,
  "/town-cover.webp",
  "/rebuild-data/city/soft-drip.bin",
  // (The clothes people stand in: the two lighter shapes of each; the finest is not asked for by a start.)
  ...[1, 2].flatMap((n) => Object.values(STREET_FILES[n] ?? {}).map((f) => ARCADE + f)),
];

type Line = { saveData?: boolean; effectiveType?: string };
/** Whether the phone's owner would mind: data saver on, or a line so slow that fetching ahead takes it from the screen he is on. */
export const sparing = (line: Line | undefined): boolean => !!line && (!!line.saveData || /2g/.test(line.effectiveType ?? ""));

const WORD = "bb-cityfetch";
/** Whether it was asked for: the word in the address, remembered for as long as the tab stays open (the app drops it on its way around). */
export function fetchAsked(): boolean {
  try {
    if (new URLSearchParams(window.location.search).get("cityfetch") === "1") sessionStorage.setItem(WORD, "1");
    return sessionStorage.getItem(WORD) === "1";
  } catch {
    return false;
  }
}

/** Fetches them one at a time, at the lowest rank, into the browser's own cache; the returned call stops it (he left, or opened the City). */
export function warmCity(): () => void {
  if (!fetchAsked() || sparing((navigator as { connection?: Line }).connection)) return () => undefined;
  const stop = new AbortController();
  const go = async () => {
    for (const url of CITY_FILES) {
      if (stop.signal.aborted) return;
      try {
        // (Read to the end: a body left unread is not kept.)
        await (await fetch(url, { signal: stop.signal, priority: "low" } as RequestInit)).arrayBuffer();
      } catch {
        return;
      }
    }
  };
  // (Only once the screen has come to rest. Safari has no such call: two seconds then.)
  const idle = typeof window.requestIdleCallback === "function";
  const waiting = idle ? window.requestIdleCallback(() => void go(), { timeout: 4000 }) : window.setTimeout(() => void go(), 2000);
  return () => {
    stop.abort();
    if (idle) window.cancelIdleCallback(waiting);
    else window.clearTimeout(waiting);
  };
}
