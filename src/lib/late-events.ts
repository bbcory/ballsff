/**
 * Open-requests that arrive before the late part of the app has loaded (Dec 14, 2026 speed pass).
 *
 * The share sheet, celebration screen, launch pop-up, cards intro and admin search are opened by
 * window events and now load after the first screen (components/root-late.tsx). A request fired in
 * that first moment would find nobody listening, so this holds such events and replays them once
 * the late part is mounted. After that it steps out of the way entirely.
 *
 * The names are repeated here (not imported) on purpose: importing them would pull those screens
 * back into the startup code. tests/late-events.test.ts checks each name still matches its file.
 */
export const LATE_EVENTS = ["bb:celebrate", "bb:share-to-chat", "bb-launch-open", "bb:cards-intro", "bb-admin-intent"] as const;

let held: Array<{ type: string; detail: unknown }> = [];
let state: "idle" | "holding" | "released" = "idle";
const hold = (e: Event) => { held.push({ type: e.type, detail: (e as CustomEvent).detail }); };

/** Start holding. Safe to call more than once and on the server. */
export function holdLateEvents() {
  if (typeof window === "undefined" || state !== "idle") return;
  state = "holding";
  for (const name of LATE_EVENTS) window.addEventListener(name, hold);
}

/** The late part is mounted and listening: replay what was held, in order, and stop holding. */
export function releaseLateEvents() {
  if (typeof window === "undefined" || state === "released") return;
  for (const name of LATE_EVENTS) window.removeEventListener(name, hold);
  state = "released";
  const replay = held;
  held = [];
  for (const e of replay) window.dispatchEvent(new CustomEvent(e.type, { detail: e.detail }));
}
