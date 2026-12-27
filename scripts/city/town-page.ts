// The town so far, one page: http://127.0.0.1:5396/town.html?hour=day|night, place=field: straight to the football part (bun scripts/city/hoops-serve.ts serves it). A thumb on the left, or the arrow keys.
// The title says "walk" once Coral Street can be walked, "done" right after (the rest waits for him: pace.ts). window.TOWN has the times.
import { comesOut, town, type Part } from "./town";
import { nightAt } from "./hour";
import { pacer, sharpen, type Sharp } from "./pace";
import { watchScreen } from "../../src/lib/rebuild/phone-report";

// (The phone report, only for the site admin and only on the phone: how long until one can walk, and how it runs. This page's own clock began with his tap.)
const report = watchScreen("The City", () => ({ level: town.picture && !town.picture.glow ? 1 : 0, sharp: town.r?.getPixelRatio() ?? 0, paint: town.paint }), undefined, 0);
// (Back takes the whole frame away: that is leaving, not falling over.)
window.addEventListener("pagehide", () => report.close());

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
report.up();
const size = () => window.innerWidth > 50 && window.innerHeight > 50 && town.size?.(window.innerWidth, window.innerHeight);
window.addEventListener("resize", size);
window.addEventListener("orientationchange", () => setTimeout(size, 300));
// From here nothing heavy happens by itself (a phone never got a picture free, and nobody could move): the eight in full one at a time when
// there is a picture to spare, the other streets when he walks up toward them, and how sharp it is drawn goes by how the walking goes.
const pace = pacer(), held = new Set<number>(), waiting: (() => void)[] = [];
window.addEventListener("pointerdown", (e) => void held.add(e.pointerId), true);
for (const k of ["pointerup", "pointercancel"] as const) window.addEventListener(k, (e) => void held.delete(e.pointerId), true);
window.addEventListener("blur", () => held.clear());
town.calm = () => new Promise<void>((ok) => void waiting.push(ok));
let sharp: Sharp = { ratio: town.r!.getPixelRatio(), glow: true }, first = true, last = 0;
const tick = (at: number) => {
  requestAnimationFrame(tick);
  report.frame(at);
  const ms = pace.frame(last ? at - last : 0, held.size > 0);
  last = at;
  if (pace.calm() && waiting.length) pace.took(), waiting.shift()!();
  if (ms === null || q.has("pr")) return;
  const next = sharpen(sharp, ms, first, window.devicePixelRatio);
  first = false;
  if (next.ratio !== sharp.ratio) {
    town.r!.setPixelRatio(next.ratio);
    town.picture?.resize(town.r!);
  }
  if (town.picture) town.picture.glow = next.glow;
  sharp = next;
  Object.assign(window, { SHARP: { ...next, ms } });
};
requestAnimationFrame(tick);
let hoops: Promise<unknown> | null = null, foot: Promise<unknown> | null = null;
const getHoops = () =>
  (hoops ??= import("./hoops").then(
    () => (town.mark("Hoops Street"), (times["hoops"] = Math.round(performance.now() - t0))),
    (e) => ((hoops = null), Promise.reject(e)),
  ));
// (Hoops Street first: it says when the football side stands.)
const getFoot = () => (foot ??= getHoops().then(() => import("./football")).catch((e) => ((foot = null), Promise.reject(e))));
town.fetch = (to) => void (to === "field" ? getFoot() : to === "hoops" ? getHoops() : null)?.catch(() => undefined);
void town.later?.().then(() => town.mark("the eight in full"));
if (field) {
  await getFoot();
  await town.beside?.("field");
  town.at = "field";
  town.come.field?.(NaN, null);
  dark.style.opacity = "0";
} else if (straight) {
  await getHoops();
  town.at = "hoops";
  town.come.hoops?.(NaN, null);
  dark.style.opacity = "0";
}
document.title = "done";
