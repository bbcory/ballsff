/**
 * Lightweight in-app activity capture.
 *
 * Buffers screen views and explicit actions for the signed-in user and flushes
 * them in small batches. Never blocks the UI and never runs for signed-out
 * visitors.
 */
import { useEffect } from "react";
import { useRouterState } from "@tanstack/react-router";

import { useAuth } from "./auth";
import { recordActivity, type ActivityEventInput, type Meta } from "./activity.functions";

const SESSION_KEY = "bb-activity-session";
const FLUSH_MS = 10_000;

let buffer: ActivityEventInput[] = [];
let enabled = false;
let timer: ReturnType<typeof setTimeout> | null = null;

function sessionId() {
  if (typeof window === "undefined") return "";
  let id = window.sessionStorage.getItem(SESSION_KEY);
  if (!id) {
    id = crypto.randomUUID();
    window.sessionStorage.setItem(SESSION_KEY, id);
  }
  return id;
}

function platform() {
  if (typeof window === "undefined") return "web";
  const w = window as unknown as { median?: unknown; gonative?: unknown };
  return w.median || w.gonative ? "native" : "web";
}

function activeLeagueId() {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem("bb-active-league");
  return raw && /^[0-9a-f-]{36}$/i.test(raw) ? raw : null;
}

async function flush() {
  if (!enabled || buffer.length === 0) return;
  const events = buffer;
  buffer = [];
  try {
    await recordActivity({
      data: {
        sessionId: sessionId(),
        platform: platform(),
        userAgent: typeof navigator === "undefined" ? null : navigator.userAgent,
        events,
      },
    });
  } catch {
    /* activity capture must never disturb the app */
  }
}

function schedule() {
  if (timer) return;
  timer = setTimeout(() => {
    timer = null;
    void flush();
  }, FLUSH_MS);
}

function push(event: ActivityEventInput) {
  if (!enabled) return;
  buffer.push({ ...event, at: new Date().toISOString() });
  if (buffer.length >= 25) void flush();
  else schedule();
}

/** Record a meaningful user action (lineup set, trade proposed, pick made…). */
export function logAction(name: string, meta?: Meta) {
  push({
    kind: "action",
    name,
    route: typeof window === "undefined" ? null : window.location.pathname,
    leagueId: activeLeagueId(),
    ...(meta ? { meta } : {}),
  });
}

/** Friendly screen label from a pathname. */
function screenName(path: string) {
  const clean = path.replace(/\/+$/, "") || "/";
  if (clean === "/") return "Home";
  return clean
    .split("/")
    .filter(Boolean)
    .map((part) => (part.startsWith("$") || /^[0-9a-f-]{8,}$/i.test(part) || /^\d+$/.test(part) ? "…" : part))
    .join(" › ")
    .replace(/-/g, " ");
}

/** Mounted once near the app root. */
export function ActivityTracker() {
  const { user } = useAuth();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  useEffect(() => {
    enabled = Boolean(user);
    if (!user) buffer = [];
  }, [user]);

  useEffect(() => {
    if (!user) return undefined;
    push({ kind: "screen", name: screenName(pathname), route: pathname, leagueId: activeLeagueId() });
    return undefined;
  }, [user, pathname]);

  useEffect(() => {
    if (!user || typeof document === "undefined") return undefined;
    const onHide = () => {
      if (document.visibilityState === "hidden") void flush();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", onHide);
    };
  }, [user]);

  return null;
}
