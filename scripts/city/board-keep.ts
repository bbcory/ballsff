/**
 * City · the skateboard's round button by the right thumb, and his board remembered on this phone: had it with him, he has it under his arm
 * the next time. How it rides: board-ride.ts and board-street.ts (there or not: board-on.ts).
 */
import { didToday } from "@/lib/city/coins";
import { beat } from "./best";
import type { Skate } from "./board-street";

const KEY = "bb.city.board";
type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** (A phone that keeps nothing, or says no, leaves him without it: never an error.) */
export const hadBoard = (store: () => Store = () => localStorage): boolean => {
  try {
    return store().getItem(KEY) === "1";
  } catch {
    return false;
  }
};
export const keepBoard = (has: Skate["has"], store: () => Store = () => localStorage): void => {
  try {
    if (has === "none") store().removeItem(KEY);
    else store().setItem(KEY, "1");
  } catch {
    /* kept for this visit only */
  }
};

/** A line of this many or more is worth a word, when nobody on this phone has done better. */
const WORTH = 3;
/** Follows the line he is stringing together (board-ride.ts); when it ends as the best yet, a few words say so for a moment. */
export function bestLine(say: (words: string) => void = pill, keep: (n: number) => boolean = (n) => beat("board", n)): (line: number) => void {
  let top = 0;
  return (line) => {
    if (line > 0) {
      if (line >= WORTH && top < WORTH) didToday("rode:line");
      return void (top = Math.max(top, line));
    }
    if (top >= WORTH && keep(top)) say(`Your best line: ${top}`);
    top = 0;
  };
}
function pill(words: string): void {
  const d = document.body.appendChild(document.createElement("div"));
  d.style.cssText = "position:fixed;z-index:8;top:calc(env(safe-area-inset-top) + 96px);left:50%;transform:translateX(-50%);padding:8px 16px;border-radius:999px;background:rgba(16,18,26,.82);color:#fff;font:800 16px system-ui,sans-serif;white-space:nowrap;pointer-events:none";
  d.textContent = words;
  setTimeout(() => d.remove(), 2200);
}

const BOARD = '<svg width="40" height="22" viewBox="0 0 40 22" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"><path d="M3 4c2 5 5 6 8 6h18c3 0 6-1 8-6"/><circle cx="12" cy="16.5" r="2.5"/><circle cx="28" cy="16.5" r="2.5"/></svg>';

const HOP = '<svg width="34" height="34" viewBox="0 0 34 34" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M17 20V5M10 11l7-7 7 7M5 27c5 3 19 3 24 0"/></svg>';

export function boardButton(skate: Skate): void {
  if (hadBoard()) skate.carry(true);
  // (Above where "Go in" stands, under the same thumb; the hop to the left of it.)
  const round = (svg: string, more: string) => {
    const b = document.body.appendChild(document.createElement("button"));
    b.style.cssText = `position:fixed;z-index:8;bottom:calc(max(22px,env(safe-area-inset-bottom)) + 84px);width:68px;height:68px;padding:0;border:2px solid rgba(255,255,255,.55);border-radius:50%;display:none;flex-direction:column;align-items:center;justify-content:center;gap:2px;font:700 11px system-ui,sans-serif;touch-action:none;-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;background:rgba(16,18,26,.72);color:#fff;${more}`;
    b.innerHTML = `${svg}<span></span>`;
    return b;
  };
  const button = round(BOARD, "right:max(16px,env(safe-area-inset-right))");
  const up = round(HOP, "right:calc(max(16px,env(safe-area-inset-right)) + 80px)");
  const word = button.lastElementChild!;
  up.setAttribute("aria-label", "Hop");
  button.addEventListener("pointerdown", (e) => (e.preventDefault(), e.stopPropagation(), skate.press()));
  up.addEventListener("pointerdown", (e) => (e.preventDefault(), e.stopPropagation(), up.setPointerCapture(e.pointerId), skate.hop(true)));
  for (const k of ["pointerup", "pointercancel"] as const) up.addEventListener(k, () => skate.hop(false));
  let [was, kept] = ["", ""];
  // (A room or a game has the screen: no street asks for the buttons then.)
  setInterval(() => {
    if (skate.has !== kept) keepBoard((kept = skate.has) as Skate["has"]);
    const now = !skate.shown ? "gone" : skate.on ? "on" : "off";
    if (now === was) return;
    was = now;
    const on = now === "on";
    button.style.display = now === "gone" ? "none" : "flex";
    up.style.display = on ? "flex" : "none";
    button.style.background = on ? "rgba(240,184,74,.94)" : "rgba(16,18,26,.72)";
    button.style.color = on ? "#20242c" : "#fff";
    word.textContent = on ? "Hop off" : "Ride";
    button.setAttribute("aria-label", on ? "Hop off the skateboard" : "Ride the skateboard");
  }, 100);
}
