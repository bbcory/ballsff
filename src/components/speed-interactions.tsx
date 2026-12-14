import { useEffect } from "react";
import { useRouter } from "@tanstack/react-router";
import { useQueryClient, type QueryClient } from "@tanstack/react-query";

import { addInteraction, addLiveLag, contentShown, INTERACTIONS_KEY, LIVE_LAG_KEY, readLiveLag, navKind, readInteractions, screenLabel, SETTLE_CAP_MS, type Interaction, type InteractionKind } from "@/lib/interaction-speed";
import { LIVE_LAG_EVENT, SAVE_TIMED_EVENT, type LiveLag, type SaveTimed } from "@/lib/speed-marks";

/**
 * Whole-app speed watcher (speed pass, Phase 7). Loaded and mounted only while the Site Admin
 * speed readout is on, so it costs everyone else nothing. Renders nothing; it writes to a
 * device-only log (localStorage) that the readout shows.
 *
 * What it times:
 *  - every screen change, from the moment the navigation starts until the screen's content is
 *    showing: no mounted query still on its first load and no loading line/bar on screen, for two
 *    frames in a row. Back, bottom-tab and section switches are labelled as such.
 *  - sheets, dialogs, drawers and menus: from the tap to the sheet being on screen with content.
 *  - saves: every useMutation in the app (tap → server answered), plus the actions wrapped in
 *    timeSave() by name (lineup save, add/drop, trade offer, waiver claim, chat send, pack open).
 */
export const INTERACTION_EVENT = "bb:speed-interaction";
const LOADING_MARKS = ".bb-loading-line, .bb-load-bar-fill, .bb-splash-premium";
const SHEET_MARKS = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"], [data-vaul-drawer]';

function save(rec: Interaction) {
  try {
    const log = addInteraction(readInteractions(localStorage.getItem(INTERACTIONS_KEY)), rec);
    localStorage.setItem(INTERACTIONS_KEY, JSON.stringify(log));
  } catch { /* storage full or blocked: skip */ }
  window.dispatchEvent(new Event(INTERACTION_EVENT));
}

function showing(qc: QueryClient, root: ParentNode = document): boolean {
  const queries = qc.getQueryCache().getAll().map((q) => ({ status: q.state.status, fetchStatus: q.state.fetchStatus, observers: q.getObserversCount() }));
  return contentShown(queries) && root.querySelector(LOADING_MARKS) === null;
}

/** Calls done(ms, instant, ok) once content has been showing for two frames in a row (or the cap passes). */
function whenShown(qc: QueryClient, t0: number, root: () => ParentNode | null, done: (ms: number, instant: boolean, ok: boolean) => void): () => void {
  let stopped = false;
  let quiet = 0;
  let checks = 0;
  let firstQuietAt = 0;
  const step = () => {
    if (stopped) return;
    const now = performance.now();
    const node = root();
    checks += 1;
    if (node && showing(qc, node)) {
      if (quiet === 0) firstQuietAt = now;
      quiet += 1;
      // Content counted from the first of the two quiet frames; "instant" = it never had to wait.
      if (quiet >= 2) { done(Math.round(firstQuietAt - t0), checks <= 3, true); return; }
    } else {
      quiet = 0;
    }
    if (now - t0 > SETTLE_CAP_MS) { done(Math.round(now - t0), false, false); return; }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
  return () => { stopped = true; };
}

export default function SpeedInteractions() {
  const router = useRouter();
  const qc = useQueryClient();
  useEffect(() => {
    const here = () => screenLabel(location.pathname);
    let lastDown = 0;
    let downInTabBar = false;
    let lastPop = 0;
    const onDown = (e: PointerEvent) => {
      lastDown = performance.now();
      downInTabBar = Boolean((e.target as Element | null)?.closest?.("[data-app-nav]"));
    };
    const onPop = () => { lastPop = performance.now(); };
    document.addEventListener("pointerdown", onDown, { passive: true, capture: true });
    window.addEventListener("popstate", onPop);

    /* ---- Screens ---- */
    let cancelScreen: (() => void) | null = null;
    let nav: { t0: number; kind: InteractionKind; to: string; routeMs: number | null } | null = null;
    const stopBefore = router.subscribe("onBeforeNavigate", (e) => {
      // Same screen, different search (a filter or tab inside the screen): not a screen change.
      if (e.fromLocation && e.fromLocation.pathname === e.toLocation.pathname) return;
      cancelScreen?.();
      const now = performance.now();
      // Start the clock at the tap when there was one just before (covers work done before the router heard about it).
      const t0 = lastDown && now - lastDown < 400 ? lastDown : now;
      nav = {
        t0,
        kind: navKind({ back: now - lastPop < 250, fromTabBar: downInTabBar && now - lastDown < 800, fromPath: e.fromLocation?.pathname ?? "", toPath: e.toLocation.pathname }),
        to: screenLabel(e.toLocation.pathname),
        routeMs: null,
      };
    });
    const stopResolved = router.subscribe("onResolved", () => {
      const cur = nav;
      if (!cur || cur.routeMs !== null) return;
      cur.routeMs = Math.round(performance.now() - cur.t0);
      cancelScreen = whenShown(qc, cur.t0, () => document, (ms, instant, ok) => {
        if (nav === cur) nav = null;
        save({ kind: cur.kind, label: cur.to, ms: Math.max(ms, cur.routeMs ?? 0), ...(cur.routeMs != null ? { routeMs: cur.routeMs } : {}), instant, ok, at: new Date().toISOString() });
      });
    });

    /* ---- Sheets, dialogs, menus ---- */
    const cancels = new Set<() => void>();
    const seen = new WeakSet<Element>();
    const sheetIn = (el: Element) => {
      const sheet = el.matches?.(SHEET_MARKS) ? el : el.querySelector?.(SHEET_MARKS);
      if (!sheet || seen.has(sheet)) return;
      seen.add(sheet);
      const now = performance.now();
      // Only count sheets that follow a tap; ones the app opens by itself have no "wait" to time.
      if (!lastDown || now - lastDown > 3000) return;
      const t0 = lastDown;
      const title = (sheet.getAttribute("aria-label") || sheet.querySelector("h2, h3, [data-slot='sheet-title']")?.textContent || sheet.getAttribute("role") || "sheet").trim().slice(0, 32);
      const cancel = whenShown(qc, t0, () => (sheet.isConnected ? sheet : null), (ms, instant, ok) => {
        cancels.delete(cancel);
        save({ kind: "sheet", label: title, ms, instant, ok, on: here(), at: new Date().toISOString() });
      });
      cancels.add(cancel);
    };
    // Radix and vaul mount sheets in a portal directly under <body>, so the top level is enough.
    const mo = new MutationObserver((list) => {
      for (const m of list) m.addedNodes.forEach((n) => { if (n.nodeType === 1) sheetIn(n as Element); });
    });
    mo.observe(document.body, { childList: true });

    /* ---- Saves ---- */
    const onSave = (e: Event) => {
      const d = (e as CustomEvent<SaveTimed>).detail;
      if (!d) return;
      save({ kind: "save", label: d.label, ms: d.ms, ok: d.ok, on: here(), at: new Date().toISOString() });
    };
    window.addEventListener(SAVE_TIMED_EVENT, onSave);
    /* ---- Live delay ---- */
    const onLag = (e: Event) => {
      const d = (e as CustomEvent<LiveLag>).detail;
      if (!d) return;
      try {
        const log = addLiveLag(readLiveLag(localStorage.getItem(LIVE_LAG_KEY)), d.kind, { sourceMs: d.sourceMs, deliveryMs: d.deliveryMs, at: new Date().toISOString() });
        localStorage.setItem(LIVE_LAG_KEY, JSON.stringify(log));
      } catch { /* ignore */ }
      window.dispatchEvent(new Event(INTERACTION_EVENT));
    };
    window.addEventListener(LIVE_LAG_EVENT, onLag);
    const started = new Map<number, number>();
    const stopMut = qc.getMutationCache().subscribe((ev) => {
      if (ev.type !== "updated") return;
      const m = ev.mutation;
      const id = m.mutationId;
      if (ev.action.type === "pending") { started.set(id, performance.now()); return; }
      if (ev.action.type !== "success" && ev.action.type !== "error") return;
      const t0 = started.get(id);
      started.delete(id);
      if (t0 === undefined) return;
      const meta = m.options.meta as { speedLabel?: string; timed?: boolean } | undefined;
      // Already timed by name through timeSave(): don't log it twice.
      if (meta?.timed) return;
      const key = m.options.mutationKey;
      const label = meta?.speedLabel ?? (Array.isArray(key) && key.length ? key.filter((k) => typeof k === "string").join(" ") : "save");
      save({ kind: "save", label: label || "save", ms: Math.round(performance.now() - t0), ok: ev.action.type === "success", on: here(), at: new Date().toISOString() });
    });

    return () => {
      cancelScreen?.();
      cancels.forEach((c) => c());
      stopBefore(); stopResolved(); stopMut();
      mo.disconnect();
      document.removeEventListener("pointerdown", onDown, { capture: true });
      window.removeEventListener("popstate", onPop);
      window.removeEventListener(SAVE_TIMED_EVENT, onSave);
      window.removeEventListener(LIVE_LAG_EVENT, onLag);
    };
  }, [router, qc]);
  return null;
}
