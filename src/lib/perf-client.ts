/**
 * Phone stopwatch for Site Admin → Health → Speed (docs/fantasy-speed-plan.md,
 * Phase 0): time from the tap that opened a screen to the moment it shows
 * numbers fetched after that tap. Sent in small batches, never on the
 * screen's critical path.
 */
import { useEffect, useRef } from "react";

let navAt = 0;
const pending: { screen: string; ms: number; path: string; leagueId: string | null }[] = [];
let flushTimer: number | undefined;

/** Called on every navigation (see PerfNavStamp). */
export function markNavigation() {
  navAt = typeof performance === "undefined" ? 0 : performance.now();
}

function flush() {
  flushTimer = undefined;
  if (!pending.length) return;
  const samples = pending.splice(0, pending.length);
  void import("./perf.functions").then(({ reportTimings }) => reportTimings({ data: { samples } })).catch(() => null);
}

function queue(sample: { screen: string; ms: number; path: string; leagueId: string | null }) {
  pending.push(sample);
  if (pending.length >= 20) return flush();
  if (flushTimer === undefined) flushTimer = window.setTimeout(flush, 10_000);
}

if (typeof document !== "undefined") {
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush();
  });
}

/**
 * Times one screen open: from the navigation that mounted it until `freshAt`
 * (a query's dataUpdatedAt) is later than the mount, i.e. numbers fetched
 * after the tap are on screen. Recorded once per mount.
 */
export function useTapTiming(screen: string, freshAt: number | undefined, leagueId: string | null | undefined) {
  const mountedWall = useRef(Date.now());
  const started = useRef(navAt || (typeof performance === "undefined" ? 0 : performance.now()));
  const sent = useRef(false);
  useEffect(() => {
    if (sent.current || !freshAt || freshAt < mountedWall.current) return;
    sent.current = true;
    const ms = performance.now() - started.current;
    if (ms >= 0 && ms < 60_000) queue({ screen, ms, path: "fresh", leagueId: leagueId ?? null });
  }, [freshAt, screen, leagueId]);
}
