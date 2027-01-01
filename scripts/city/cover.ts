/**
 * City · the cover over the town while Coral Street is put together, with how far that has come: houses, ground, props and every person
 * are there when it lifts, so nothing pops in front of him (Cory, Dec 27: "assets dont fully load"). Moved along by the town's own marks.
 */
import { town } from "./town";

/** How many marks the way in makes, counted in a day and a night (town.steps). More than this: the bar waits, full. */
const STEPS = 19;
/** And on a start elsewhere, where Coral Street is not made under the cover. */
const STEPS_ELSEWHERE = 10;
/** The longest it waits for people, in thousandths of a second from the start: nobody sits before a bar. They are made nearest first, and one made after
 * that is kept out of sight until he is far off or looks away (corner.ts). */
export const COVER_MOST = 15000;

export function cover(): { lift(): void; busy(): void } {
  // (In the app the page already stands there with its words: public/park-town.html.)
  const el = document.getElementById("wait") ?? document.body.appendChild(Object.assign(document.createElement("div"), { id: "wait", textContent: "Loading Banner Bay" }));
  // (A picture of the town behind the words, so what is coming is seen; how far it has come is said in figures under the bar.)
  el.style.cssText = "position:fixed;inset:0;z-index:40;display:flex;flex-direction:column;gap:12px;align-items:center;justify-content:flex-end;padding-bottom:calc(env(safe-area-inset-bottom) + 72px);box-sizing:border-box;text-shadow:0 1px 4px #000;background:linear-gradient(rgba(13,19,32,.1) 45%,rgba(13,19,32,.92) 82%),url(/town-cover.webp) center/cover #0d1320;color:#f3e6cc;font:700 18px system-ui,sans-serif;letter-spacing:.08em;animation:none;touch-action:none";
  const bar = document.createElement("div"), fill = document.createElement("div");
  bar.style.cssText = "width:min(240px,60vw);height:6px;border-radius:3px;background:rgba(243,230,204,.18);overflow:hidden";
  fill.style.cssText = "height:100%;width:100%;background:#f0b84a;transform-origin:left;transform:scaleX(0);transition:transform 3s cubic-bezier(.1,.6,.3,1)";
  bar.append(fill);
  const far = document.createElement("div");
  far.style.cssText = "font-size:14px;opacity:.9";
  el.append(bar, far);
  // (Toward the step that is coming, slowly: the longest wait, the shaders, is one step, and a bar that stands still looks stuck.
  // A transform keeps moving while the page is busy.)
  const move = () => {
    const part = Math.min(1, (town.steps.length + 1) / (town.elsewhere && !town.asLive ? STEPS_ELSEWHERE : STEPS));
    fill.style.transform = `scaleX(${part})`;
    // (The last of it is the shaders: it never says 100 while it still waits.)
    far.textContent = `${Math.min(99, Math.round(part * 100))}%`;
  };
  const mark = town.mark;
  town.mark = (what) => (mark(what), move());
  move();
  return {
    // (The last wait holds the page busy for some seconds, and no figure changes in it: a light runs along the bar, moved by the phone's picture
    // chip itself, so the bar is seen to go on.)
    busy() {
      const light = document.createElement("div");
      light.style.cssText = "position:absolute;top:0;bottom:0;left:0;width:35%;background:linear-gradient(90deg,transparent,rgba(255,255,255,.85),transparent)";
      bar.style.position = "relative";
      bar.append(light);
      light.animate?.([{ transform: "translateX(-100%)" }, { transform: "translateX(290%)" }], { duration: 1100, iterations: Infinity });
    },
    lift() {
      town.mark = mark;
      el.remove();
    },
  };
}
