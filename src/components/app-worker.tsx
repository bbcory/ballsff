import { lazy, Suspense, useEffect, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { codeLabel, countCode, launchKind, medianLaunch, pushLaunch, readHistory, secs, slowestStep, stepsFrom, type CodeCount, type LaunchKind, type LaunchRecord, type LaunchSteps, type NavTiming, type TimingEntry } from "@/lib/launch-speed";
import { APP_CACHE_ENABLED, appCacheMessage, appWorkerUrl, workerStatus, loadedAssetUrls, shouldRegisterAppWorker } from "@/lib/app-worker";
import { speedOn } from "@/lib/speed-switches";
import { INTERACTIONS_KEY, interactionLine, KIND_LABEL, LIVE_LAG_KEY, liveLagLine, liveLagSummary, middleByKind, readInteractions, readLiveLag } from "@/lib/interaction-speed";

/** The whole-app watcher only loads while the readout is on (site admin, this device). */
const SpeedInteractions = lazy(() => import("@/components/speed-interactions"));
const INTERACTION_EVENT = "bb:speed-interaction";
import { firebaseConfig } from "@/lib/push";

/**
 * Registers the app worker (public/sw.js) once the first screen is up, then hands
 * it the code files this visit loaded so the next launch reads them from the phone.
 * Also records launch and screen timings for the admin speed readout.
 */
export function AppWorker() {
  useEffect(() => {
    const ok = shouldRegisterAppWorker({
      dev: import.meta.env.DEV,
      inFrame: window.top !== window.self,
      hostname: location.hostname,
      supported: "serviceWorker" in navigator,
    });
    if (!ok) return;
    let cancelled = false;
    const start = async () => {
      if (cancelled) return;
      try {
        const reg = await navigator.serviceWorker.register(appWorkerUrl(firebaseConfig), { updateViaCache: "none" });
        const worker = reg.active ?? reg.waiting ?? reg.installing;
        const send = (msg: unknown) => (navigator.serviceWorker.controller ?? worker)?.postMessage(msg);
        // The admin speed switch decides (read from this phone's copy, so it takes effect next launch).
        const mode = appCacheMessage({ enabled: APP_CACHE_ENABLED, switchOn: speedOn("appCache") });
        send({ type: mode });
        if (mode === "off") return;
        const warm = () => send({ type: "warm", urls: loadedAssetUrls(performance.getEntriesByType("resource"), location.origin) });
        if (navigator.serviceWorker.controller) warm();
        else navigator.serviceWorker.addEventListener("controllerchange", warm, { once: true });
        // Screens opened later load more code files; keep those too.
        window.addEventListener("pagehide", warm);
        document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") warm(); });
      } catch {
        /* Unsupported here (e.g. iOS app without app-bound domains): the app works as before. */
      }
    };
    // Off the critical path: after the first screen has painted.
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const kick = () => (idle ? idle(() => void start(), { timeout: 4000 }) : setTimeout(() => void start(), 2500));
    if (document.readyState === "complete") kick();
    else window.addEventListener("load", kick, { once: true });
    return () => { cancelled = true; };
  }, []);
  return <SpeedTracker />;
}

/* ---------------- Speed readout (Site Admin toggle) ---------------- */
/*
 * Rules are pure in lib/launch-speed.ts (tested). What the box shows (Dec 14, 2026 speed pass):
 *  - how the app was opened: cold (fully closed before), reload (app was alive), back
 *  - when each step of the launch finished, counted from the start of the page load:
 *    server → code → paint → app → signed in → data
 *  - how many code files came from the phone ("~" = worked out from timing, "unknown" = can't tell)
 *  - the middle launch of the last 10 on this device; tap the box for the list
 * Device-only and admin-only: nothing here is sent anywhere.
 */

export const SPEED_READOUT_KEY = "bb-speed-readout";
export const SPEED_HISTORY_KEY = "bb-speed-history";
/** Set for the life of the app process, so a reload of a live app isn't read as a real launch. */
const SESSION_KEY = "bb-launched";
/** auth.tsx marks this when the saved login has been restored and the splash can go. */
export const AUTH_READY_MARK = "bb:auth-ready";
const SPEED_EVENT = "bb:speed";

type Speed = { steps: LaunchSteps | null; kind: LaunchKind; screens: Array<{ path: string; ms: number }>; code: CodeCount; launchCode: string; worker: boolean; saved: boolean };
const speed: Speed = { steps: null, kind: "cold", screens: [], code: { total: 0, phone: 0, network: 0, unknown: 0, estimated: false }, launchCode: "—", worker: false, saved: false };

/**
 * "n/a" = this app can't run a worker at all (the iPhone app: iOS only allows it for apps set up
 * with App-Bound Domains). "idle" = a worker is there but only carries notifications.
 * "on" = it is keeping code files on this device.
 */
function workerWord(): string {
  return workerStatus({ supported: typeof navigator !== "undefined" && "serviceWorker" in navigator, controlled: speed.worker, caching: APP_CACHE_ENABLED && speedOn("appCache") });
}

function assetEntries(): TimingEntry[] {
  return (performance.getEntriesByType("resource") as PerformanceResourceTiming[]).filter((e) => {
    try { return new URL(e.name).pathname.startsWith("/assets/"); } catch { return false; }
  }) as unknown as TimingEntry[];
}

function measureCode() {
  speed.code = countCode(assetEntries());
  speed.worker = Boolean(navigator.serviceWorker?.controller);
}

function emit() { window.dispatchEvent(new Event(SPEED_EVENT)); }

function readoutOn() {
  try { return localStorage.getItem(SPEED_READOUT_KEY) === "1"; } catch { return false; }
}

function firstPaintMs(): number | null {
  const paints = performance.getEntriesByType("paint");
  const fcp = paints.find((p) => p.name === "first-contentful-paint") ?? paints.find((p) => p.name === "first-paint");
  return fcp ? fcp.startTime : null;
}

/** Called once, when the app is hydrated: records what is known now, then watches for sign-in and first data. */
function startLaunchWatch(qc: QueryClient) {
  const readyMs = performance.now();
  const nav = performance.getEntriesByType("navigation")[0] as unknown as NavTiming | undefined;
  let seen = false;
  try { seen = sessionStorage.getItem(SESSION_KEY) === "1"; sessionStorage.setItem(SESSION_KEY, "1"); } catch { /* ignore */ }
  speed.kind = launchKind(nav?.type, seen);
  const atLaunch = assetEntries();
  speed.steps = stepsFrom(nav, atLaunch, firstPaintMs(), readyMs);
  speed.launchCode = codeLabel(countCode(atLaunch.filter((e) => (e.responseEnd ?? 0) <= readyMs)));
  measureCode();

  let quiet = 0;
  const started = performance.now();
  const finish = () => {
    clearInterval(id);
    if (speed.saved || !speed.steps) return;
    speed.saved = true;
    if (!readoutOn()) return;
    const conn = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection;
    const rec: LaunchRecord = { ...speed.steps, at: new Date().toISOString(), kind: speed.kind, code: speed.launchCode, worker: speed.worker, net: conn?.effectiveType ?? "", path: location.pathname };
    try { localStorage.setItem(SPEED_HISTORY_KEY, JSON.stringify(pushLaunch(readHistory(localStorage.getItem(SPEED_HISTORY_KEY)), rec))); } catch { /* ignore */ }
    emit();
  };
  const id = setInterval(() => {
    const s = speed.steps!;
    if (s.paint === null) { const p = firstPaintMs(); if (p !== null) s.paint = Math.round(p); }
    if (s.signedIn === null) {
      const mark = performance.getEntriesByName(AUTH_READY_MARK)[0];
      if (mark) { s.signedIn = Math.round(Math.max(mark.startTime, readyMs)); emit(); }
    }
    // First data: sign-in is back and nothing has been loading for two checks in a row.
    if (s.signedIn !== null && s.data === null) {
      if (qc.isFetching() === 0) { quiet += 1; if (quiet >= 2) { s.data = Math.round(performance.now() - 250); emit(); finish(); } }
      else quiet = 0;
    }
    if (performance.now() - started > 25_000) finish();
  }, 250);
}

function SpeedTracker() {
  const router = useRouter();
  const qc = useQueryClient();
  const [on, setOn] = useState(false);
  useEffect(() => {
    const read = () => setOn(readoutOn());
    read();
    // Mounted = the app is hydrated and running.
    if (speed.steps === null) startLaunchWatch(qc);
    window.addEventListener("storage", read);
    window.addEventListener(SPEED_EVENT, read);
    let t0 = 0;
    let path = "";
    const stopBefore = router.subscribe("onBeforeNavigate", (e) => { t0 = performance.now(); path = e.toLocation.pathname; });
    const stopResolved = router.subscribe("onResolved", () => {
      if (t0) {
        speed.screens = [{ path, ms: Math.round(performance.now() - t0) }, ...speed.screens].slice(0, 5);
        t0 = 0;
      }
      measureCode();
      emit();
    });
    return () => {
      stopBefore(); stopResolved();
      window.removeEventListener("storage", read);
      window.removeEventListener(SPEED_EVENT, read);
    };
  }, [router, qc]);
  return on ? <><Suspense fallback={null}><SpeedInteractions /></Suspense><SpeedReadout /></> : null;
}

const KIND_WORD: Record<LaunchKind, string> = { cold: "cold start", reload: "reload", back: "back" };
const line = (s: LaunchSteps) => `server ${secs(s.server)} → code ${secs(s.download)} → paint ${secs(s.paint)} → app ${secs(s.ready)} → signed in ${secs(s.signedIn)} → data ${secs(s.data)}`;

function SpeedReadout() {
  const [, tick] = useState(0);
  // closed → launches → slowest 20 → recent → closed
  const [view, setView] = useState<"closed" | "launches" | "slow" | "recent">("closed");
  const open = view === "launches";
  useEffect(() => {
    measureCode();
    const on = () => tick((n) => n + 1);
    window.addEventListener(SPEED_EVENT, on);
    window.addEventListener(INTERACTION_EVENT, on);
    const id = setInterval(() => { measureCode(); on(); }, 3000);
    return () => { window.removeEventListener(SPEED_EVENT, on); window.removeEventListener(INTERACTION_EVENT, on); clearInterval(id); };
  }, []);
  let log = readInteractions(null);
  try { log = readInteractions(localStorage.getItem(INTERACTIONS_KEY)); } catch { /* ignore */ }
  let live = readLiveLag(null);
  try { live = readLiveLag(localStorage.getItem(LIVE_LAG_KEY)); } catch { /* ignore */ }
  const liveRows = liveLagSummary(live);
  const lastAct = log.recent[0];
  const mids = middleByKind(log.recent);
  const s = speed.steps;
  let history: LaunchRecord[] = [];
  try { history = readHistory(localStorage.getItem(SPEED_HISTORY_KEY)); } catch { /* ignore */ }
  const mid = medianLaunch(history);
  const slow = s ? slowestStep(s) : null;
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => setView((v) => (v === "closed" ? "launches" : v === "launches" ? "slow" : v === "slow" ? "recent" : "closed"))}
      data-no-swipe-back
      className="fixed left-2 z-[90] max-w-[calc(100vw-16px)] rounded-md border border-border bg-background/95 px-2 py-1 font-mono text-[10px] leading-tight text-muted-foreground shadow-md backdrop-blur"
      style={{ bottom: "calc(env(safe-area-inset-bottom) + 84px)" }}
    >
      <div className="text-foreground">{KIND_WORD[speed.kind]} · app {secs(s?.ready ?? null)} · data {secs(s?.data ?? null)} · worker {workerWord()}</div>
      {s ? <div>{line(s)}</div> : null}
      {s?.serverWork != null ? <div>of the server wait, {secs(s.serverWork)} was the server building the page</div> : null}
      <div>code on phone at launch {speed.launchCode} · now {codeLabel(speed.code)}</div>
      {slow ? <div>biggest wait: {slow}</div> : null}
      {mid.count ? <div className="text-foreground">middle of last {mid.count}{mid.coldOnly ? " cold" : ""}: app {secs(mid.steps.ready)} · signed in {secs(mid.steps.signedIn)} · data {secs(mid.steps.data)}</div> : null}
      {lastAct ? <div className="text-foreground">last: {interactionLine(lastAct)}</div> : <div>move around the app: every screen, sheet and save is timed</div>}
      {mids.length ? <div>middle: {mids.map((m) => `${KIND_LABEL[m.kind]} ${secs(m.ms)}`).join(" · ")}</div> : null}
      {liveRows.length ? <div className="text-foreground">live: {liveRows.map(liveLagLine).join(" · ")}</div> : null}
      {open ? (
        <div className="mt-1 max-h-[40vh] overflow-y-auto border-t border-border pt-1">
          {mid.count ? <div>middle: {line(mid.steps)}</div> : null}
          {history.length === 0 ? <div>No launches saved yet. Close the app fully and open it again.</div> : null}
          {history.map((h) => (
            <div key={h.at} className="mt-1">
              <div className="text-foreground">{new Date(h.at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })} · {KIND_WORD[h.kind]}{h.net ? ` · ${h.net}` : ""} · code {h.code}</div>
              <div>{line(h)}</div>
            </div>
          ))}
          <div className="mt-1">Times count from the moment the page starts loading (after the app's own splash).</div>
        </div>
      ) : null}
      {view === "slow" || view === "recent" ? (
        <div className="mt-1 max-h-[40vh] overflow-y-auto border-t border-border pt-1">
          <div className="text-foreground">{view === "slow" ? `Slowest ${log.slow.length} on this device (worst time per screen or action)` : `Last ${log.recent.length}, newest first`}</div>
          {(view === "slow" ? log.slow : log.recent).length === 0 ? <div>Nothing yet. Open some screens.</div> : null}
          {(view === "slow" ? log.slow : log.recent).map((r, i) => (
            <div key={`${r.at}-${i}`} className={r.ok === false ? "text-destructive" : r.ms >= 1000 ? "text-foreground" : undefined}>{i + 1}. {interactionLine(r)}</div>
          ))}
          <div className="mt-1">Screens are timed until their content is showing. "from memory" = it was there at once.</div>
          <div>Live: "behind" is from when the source says it happened to when it reached this screen; "ours" is the part after it landed in our database. Fantasy points are counted from the moment the server said new numbers were ready.</div>
          <button
            type="button"
            className="mt-1 rounded border border-border px-2 py-0.5 text-foreground"
            onClick={(e) => { e.stopPropagation(); try { localStorage.removeItem(INTERACTIONS_KEY); localStorage.removeItem(LIVE_LAG_KEY); } catch { /* ignore */ } tick((n) => n + 1); }}
          >
            Clear this list
          </button>
        </div>
      ) : null}
      {view === "closed" ? <div>tap: launches → slowest 20 → recent</div> : <div>tap for {view === "launches" ? "the slowest 20" : view === "slow" ? "the recent list" : "close"}</div>}
    </div>
  );
}

/** Site Admin toggle; device-only, nobody else sees it. */
export function setSpeedReadout(on: boolean) {
  try { localStorage.setItem(SPEED_READOUT_KEY, on ? "1" : "0"); } catch { /* ignore */ }
  emit();
}
