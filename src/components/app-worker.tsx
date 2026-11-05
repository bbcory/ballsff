import { useEffect, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { APP_CACHE_ENABLED, appWorkerUrl, loadedAssetUrls, shouldRegisterAppWorker } from "@/lib/app-worker";
import { firebaseConfig } from "@/lib/push";

/**
 * Registers the app worker (public/sw.js) once the first screen is up, then hands
 * it the code files this visit loaded so the next launch reads them from the phone.
 * Also records launch and screen timings for the admin speed readout.
 */
/** Main tabs: their code is fetched in the background so the first tap on each doesn't wait. */
const WARM_ROUTES = ["/", "/scores", "/roster", "/trades", "/players", "/live", "/live/", "/lab", "/lab/"];

type ChunkRouter = { routesByPath?: Record<string, unknown>; loadRouteChunk?: (route: unknown) => Promise<unknown> };

export function AppWorker() {
  const router = useRouter();
  useEffect(() => {
    if (import.meta.env.DEV) return;
    const r = router as unknown as ChunkRouter;
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback;
    const warm = () => {
      for (const path of WARM_ROUTES) {
        const route = r.routesByPath?.[path];
        if (route && r.loadRouteChunk) void r.loadRouteChunk(route).catch(() => null);
      }
    };
    const t = setTimeout(() => (idle ? idle(warm, { timeout: 6000 }) : warm()), 3500);
    return () => clearTimeout(t);
  }, [router]);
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
        if (!APP_CACHE_ENABLED) { send({ type: "off" }); return; }
        send({ type: "on" });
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

export const SPEED_READOUT_KEY = "bb-speed-readout";
const SPEED_EVENT = "bb:speed";

type Speed = { launchMs: number | null; screens: Array<{ path: string; ms: number }>; codeFromPhone: number; codeTotal: number; worker: boolean };
const speed: Speed = { launchMs: null, screens: [], codeFromPhone: 0, codeTotal: 0, worker: false };

function measureCode() {
  const files = (performance.getEntriesByType("resource") as PerformanceResourceTiming[]).filter((e) => {
    try { return new URL(e.name).pathname.startsWith("/assets/"); } catch { return false; }
  });
  speed.codeTotal = files.length;
  // transferSize 0 with a body means it came from the phone (worker or browser cache), not the network.
  speed.codeFromPhone = files.filter((e) => e.transferSize === 0 && e.decodedBodySize > 0).length;
  speed.worker = Boolean(navigator.serviceWorker?.controller);
}

function emit() { window.dispatchEvent(new Event(SPEED_EVENT)); }

function SpeedTracker() {
  const router = useRouter();
  const [on, setOn] = useState(false);
  useEffect(() => {
    const read = () => { try { setOn(localStorage.getItem(SPEED_READOUT_KEY) === "1"); } catch { /* ignore */ } };
    read();
    // Mounted = the app is hydrated and the first screen is usable.
    if (speed.launchMs === null) { speed.launchMs = Math.round(performance.now()); measureCode(); }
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
  }, [router]);
  return on ? <SpeedReadout /> : null;
}

const secs = (ms: number | null) => (ms === null ? "—" : `${(ms / 1000).toFixed(2)}s`);

function SpeedReadout() {
  const [, tick] = useState(0);
  useEffect(() => {
    measureCode();
    const on = () => tick((n) => n + 1);
    window.addEventListener(SPEED_EVENT, on);
    const id = setInterval(() => { measureCode(); on(); }, 3000);
    return () => { window.removeEventListener(SPEED_EVENT, on); clearInterval(id); };
  }, []);
  const last = speed.screens[0];
  return (
    <div
      aria-hidden
      className="pointer-events-none fixed left-2 z-[90] rounded-md border border-border bg-background/90 px-2 py-1 font-mono text-[10px] leading-tight text-muted-foreground shadow-md backdrop-blur"
      style={{ bottom: "calc(env(safe-area-inset-bottom) + 84px)" }}
    >
      <div>launch {secs(speed.launchMs)} · worker {speed.worker ? "on" : "off"}</div>
      <div>code on phone {speed.codeFromPhone}/{speed.codeTotal}</div>
      {last ? <div>last screen {secs(last.ms)} {last.path.length > 22 ? `${last.path.slice(0, 22)}…` : last.path}</div> : null}
    </div>
  );
}

/** Site Admin toggle; device-only, nobody else sees it. */
export function setSpeedReadout(on: boolean) {
  try { localStorage.setItem(SPEED_READOUT_KEY, on ? "1" : "0"); } catch { /* ignore */ }
  emit();
}
