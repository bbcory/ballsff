/**
 * City · the cover over the town while Coral Street is put together, with how far that has come: houses, ground, props and every person
 * are there when it lifts, so nothing pops in front of him (Cory, Dec 27: "assets dont fully load"). Moved along by the town's own marks.
 */
import { town } from "./town";

/** How many marks the way in makes, counted in a day and a night (town.steps). More than this: the bar waits, full. */
const STEPS = 42;

export function cover(): { lift(): void } {
  // (In the app the page already stands there with its words: public/park-town.html.)
  const el = document.getElementById("wait") ?? document.body.appendChild(Object.assign(document.createElement("div"), { id: "wait", textContent: "Loading Banner Bay" }));
  el.style.cssText = "position:fixed;inset:0;z-index:40;display:flex;flex-direction:column;gap:14px;align-items:center;justify-content:center;background:#0d1320;color:#f3e6cc;font:700 18px system-ui,sans-serif;letter-spacing:.08em;animation:none;touch-action:none";
  const bar = document.createElement("div"), fill = document.createElement("div");
  bar.style.cssText = "width:min(240px,60vw);height:6px;border-radius:3px;background:rgba(243,230,204,.18);overflow:hidden";
  fill.style.cssText = "height:100%;width:0;background:#f0b84a;transition:width .3s";
  bar.append(fill);
  el.append(bar);
  const move = () => void (fill.style.width = `${Math.min(100, Math.round((town.steps.length / STEPS) * 100))}%`);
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
