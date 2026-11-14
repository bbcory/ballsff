/**
 * Admin search hand-off: what to open (a section, a sheet, a tab) and which text to
 * highlight once the page is there. A search result writes the intent, navigates, and
 * the page's own components pick it up — on mount, or right away when the page is
 * already open (via the window event). Intents expire after 20 s so a stale one never
 * pops a sheet later. Client only; nothing here grants anything (every admin call
 * re-checks the role on the server).
 */
import { useEffect, useRef } from "react";

const KEY = "bb-admin-intent";
const EVENT = "bb-admin-intent";
const MAX_AGE_MS = 20_000;

export interface AdminIntent {
  /** A component key to open, e.g. "pack-settings", "admin-section:sync", "creator-tab:calendar". */
  open?: string | undefined;
  /** Visible text to scroll to and highlight once it's on screen. */
  find?: string | undefined;
  at: number;
}

function read(): AdminIntent | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as AdminIntent;
    if (!v || typeof v.at !== "number" || Date.now() - v.at > MAX_AGE_MS) {
      window.sessionStorage.removeItem(KEY);
      return null;
    }
    return v;
  } catch {
    return null;
  }
}

function write(v: AdminIntent | null) {
  try {
    if (!v || (!v.open && !v.find)) window.sessionStorage.removeItem(KEY);
    else window.sessionStorage.setItem(KEY, JSON.stringify(v));
  } catch { /* private mode: the page still opens, just without the jump */ }
}

export function setAdminIntent(i: { open?: string | undefined; find?: string | undefined }) {
  if (typeof window === "undefined") return;
  write({ ...i, at: Date.now() });
  // Pages that are already open react straight away.
  window.setTimeout(() => window.dispatchEvent(new Event(EVENT)), 0);
}

/** Takes the "open" part if it matches; the "find" part stays for the highlighter. */
function takeOpen(match: (open: string) => boolean): string | null {
  const v = read();
  if (!v?.open || !match(v.open)) return null;
  const open = v.open;
  write({ ...v, open: undefined });
  return open;
}

/** Takes the text to highlight. */
export function takeFind(): string | null {
  const v = read();
  if (!v?.find || v.open) return null; // wait until whatever opens first has opened
  write({ ...v, find: undefined });
  return v.find;
}

/** Peeks at the text to highlight without taking it (used when nothing claims the "open" part). */
export function pendingIntent(): AdminIntent | null {
  return read();
}

/** Drops an "open" nobody on this page handles, so the highlight can still run. */
export function dropOpen() {
  const v = read();
  if (v?.open) write({ ...v, open: undefined });
}

/**
 * Runs `cb` when an intent for `key` arrives (exact key, or a "prefix:" key — the part
 * after the colon is passed to the callback).
 */
export function useAdminIntent(key: string, cb: (arg: string) => void) {
  const ref = useRef(cb);
  ref.current = cb;
  useEffect(() => {
    const prefix = key.endsWith(":");
    const match = (open: string) => (prefix ? open.startsWith(key) : open === key);
    const run = () => {
      const open = takeOpen(match);
      if (open) ref.current(prefix ? open.slice(key.length) : open);
    };
    run();
    window.addEventListener(EVENT, run);
    return () => window.removeEventListener(EVENT, run);
  }, [key]);
}

export const ADMIN_INTENT_EVENT = EVENT;
