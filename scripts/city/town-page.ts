// The town so far, one page: http://127.0.0.1:5396/town.html?hour=day|night, place=field: straight to the football part (bun scripts/city/hoops-serve.ts serves it). A thumb on the left, or the arrow keys.
// The title says "walk" once Coral Street can be walked, "done" once all of it stands. window.TOWN has the times.
import { comesOut, town, type Part } from "./town";
import { nightAt } from "./hour";

const q = new URLSearchParams(location.search);
for (const k of ["walk", "fit"]) if (!q.has(k)) q.set(k, "1");
// One hour for the whole town: what was asked for, and else what the phone's clock says (every street reads it here).
if (!q.has("hour")) q.set("hour", nightAt(null) ? "night" : "day");
history.replaceState(null, "", `${location.pathname}?${q}`);
const dark = document.createElement("div");
dark.style.cssText = "position:fixed;inset:0;z-index:7;background:#0b0d14;opacity:0;transition:opacity .14s;pointer-events:none";
document.body.append(dark);
let crossing = false;
town.on = true;
town.cross = (to: Part, x, push) => {
  const come = town.come[to];
  if (crossing || !come) return;
  crossing = true;
  dark.style.opacity = "1";
  setTimeout(async () => {
    const from = town.at;
    // (Not standing yet, for somebody who ran: it stays dark until it does.)
    while (town.there[to]?.() === false) (void town.beside?.(to), await new Promise((ok) => setTimeout(ok, 30)));
    town.at = to;
    come(comesOut(from, to, x), push);
    dark.style.opacity = "0";
    crossing = false;
  }, 150);
};
const t0 = performance.now(), times: Record<string, number> = {};
Object.assign(window, { TOWN: { town, times } });
// (Out of the Cage again, or a place asked for: the dark stays until that part stands.)
// (place=field: straight to the football part.)
const straight = q.has("at") || q.has("place"), field = q.get("place") === "field";
if (straight) dark.style.opacity = "1";
await import("./corner");
times["coral"] = Math.round(performance.now() - t0);
document.title = "walk";
const size = () => window.innerWidth > 50 && window.innerHeight > 50 && town.size?.(window.innerWidth, window.innerHeight);
window.addEventListener("resize", size);
window.addEventListener("orientationchange", () => setTimeout(size, 300));
await town.later?.();
town.mark("the eight in full");
const parts = [import("./hoops"), import("./football")];
await parts[0];
town.mark("Hoops Street");
times["hoops"] = Math.round(performance.now() - t0);
if (straight && !field) {
  town.at = "hoops";
  town.come.hoops?.(NaN, null);
  dark.style.opacity = "0";
}
await parts[1];
times["all"] = Math.round(performance.now() - t0);
if (field) {
  await town.beside?.("field");
  town.at = "field";
  town.come.field?.(NaN, null);
  dark.style.opacity = "0";
}
document.title = "done";
