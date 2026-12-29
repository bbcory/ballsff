/**
 * Where the first-time welcome stands on this phone (components/walkthrough/app-intro.tsx).
 * "new": ask him what he wants to do. "tip": he picked; one more line about getting around. "done": over.
 * "old": this phone already used the app before the welcome existed, so it is never shown here unless a
 * brand new account is made on it. Kept on the phone only.
 */
import { useSyncExternalStore } from "react";

export type Intro = "new" | "tip" | "done" | "old";

const KEY = "bb-app-intro";
const HELLO = "bb-app-intro-hello";
const subs = new Set<() => void>();
/** Picked a franchise from the welcome: Gameday doesn't say hello a second time. Lasts this visit. */
export function skipHello(): void {
  try {
    sessionStorage.setItem(HELLO, "1");
  } catch {
    /* private mode: it says hello */
  }
}
export function helloSkipped(): boolean {
  try {
    return sessionStorage.getItem(HELLO) === "1";
  } catch {
    return false;
  }
}

export function intro(): Intro {
  try {
    return (localStorage.getItem(KEY) as Intro | null) ?? "old";
  } catch {
    return "old";
  }
}

export function setIntro(v: Intro): void {
  try {
    localStorage.setItem(KEY, v);
  } catch {
    return;
  }
  subs.forEach((f) => f());
}

// Decided once, before the first screen draws: nothing of ours on the phone means a new phone.
if (typeof window !== "undefined") {
  try {
    if (localStorage.getItem(KEY) === null) localStorage.setItem(KEY, Object.keys(localStorage).some((k) => /^(bb[-_.:]|sb-)/.test(k)) ? "old" : "new");
  } catch {
    /* private mode: never shown */
  }
}

const watch = (f: () => void) => (subs.add(f), () => void subs.delete(f));
export const useIntro = () => useSyncExternalStore(watch, intro, () => "old" as Intro);
/** While it is up, other pop-ups wait. */
export const introRunning = (v: Intro) => v === "new" || v === "tip";
