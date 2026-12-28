/**
 * City · the cover over the town while Coral Street is put together, with how far that has come: houses, ground, props and every person
 * are there when it lifts, so nothing pops in front of him (Cory, Dec 27: "assets dont fully load"). Moved along by the town's own marks.
 */
import { town } from "./town";

/** How many marks the way in makes, counted in a day and a night (town.steps). More than this: the bar waits, full. */
const STEPS = 19;
/** The longest it ever stays, in thousandths of a second from the start: only for a download that hangs. Everybody stands there first (at 12 s a busy phone
 * walked into an empty night street, and they turned up half a minute later beside him). */
export const COVER_MOST = 45000;

export function cover(): { lift(): void } {
  // (In the app the page already stands there with its words: public/park-town.html.)
  const el = document.getElementById("wait") ?? document.body.appendChild(Object.assign(document.createElement("div"), { id: "wait", textContent: "Loading Banner Bay" }));
  el.style.cssText = "position:fixed;inset:0;z-index:40;display:flex;flex-direction:column;gap:14px;align-items:center;justify-content:center;background:#0d1320;color:#f3e6cc;font:700 18px system-ui,sans-serif;letter-spacing:.08em;animation:none;touch-action:none";
  const bar = document.createElement("div"), fill = document.createElement("div");
  bar.style.cssText = "width:min(240px,60vw);height:6px;border-radius:3px;background:rgba(243,230,204,.18);overflow:hidden";
  fill.style.cssText = "height:100%;width:100%;background:#f0b84a;transform-origin:left;transform:scaleX(0);transition:transform 3s cubic-bezier(.1,.6,.3,1)";
  bar.append(fill);
  el.append(bar);
  // (Toward the step that is coming, slowly: the longest wait, the shaders, is one step, and a bar that stands still looks stuck.
  // A transform keeps moving while the page is busy.)
  const move = () => void (fill.style.transform = `scaleX(${Math.min(1, (town.steps.length + 1) / STEPS)})`);
  const mark = town.mark;
  town.mark = (what) => (mark(what), move());
  move();
  return {
    lift() {
      town.mark = mark;
      el.remove();
    },
  };
}
