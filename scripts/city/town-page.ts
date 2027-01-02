// The town so far, one page: http://127.0.0.1:5396/town.html?hour=day|night, place=field: straight to the football part (bun scripts/city/hoops-serve.ts serves it). A thumb on the left, or the arrow keys.
// A cover with a bar until the street he starts on stands, people and all (cover.ts); Coral Street, where he starts elsewhere, is put up behind play. The title says "walk" when it lifts, "done" right after. window.TOWN has the times.
import { comesOut, town, type Part } from "./town";
import { beginsAt, lastLeft } from "./town-clock";
import { clock, lookAt, takeHour } from "./town-day";
import { COVER_MOST, cover } from "./cover";
import { at as ladder, FINE, fresh, pacer, sharpen, type Sharp } from "./pace";
import { weather } from "./rain";
import { watchSize } from "./watch-size";
import { watchScreen } from "../../src/lib/rebuild/phone-report";

// (The phone report, only for the site admin and only on the phone: how long until one can walk, and how it runs. This page's own clock began with his tap.)
const report = watchScreen("The City", () => ({ level: (window as unknown as { SHARP?: { level: number } }).SHARP?.level ?? 0, sharp: town.r?.getPixelRatio() ?? 0, paint: town.paint }), undefined, 0);
// (Back takes the whole frame away: that is leaving, not falling over.)
window.addEventListener("pagehide", () => report.close());
// (And its graphics go with it, now. Left to be collected, a City that was closed stayed on the chip: a second one beside a game's or another City's took
// the phone past what a page may hold, and it was thrown out.)
window.addEventListener("pagehide", (e) => {
  // (Put away whole, to be brought back by the browser's own Back: it must still have its graphics then.)
  if (e.persisted) return;
  town.r?.forceContextLoss();
  town.r?.dispose();
});

const q = new URLSearchParams(location.search);
for (const k of ["walk", "fit"]) if (!q.has(k)) q.set(k, "1");
// One hour for the whole town. Asked for by day or by night it stands; else it runs, from the phone's own hour, or where he left it, or `clock=7` (a scene that needs a morning).
if (!q.has("hour") || q.get("runs") === "1") {
  town.hour = q.has("clock") ? Number(q.get("clock")) || 0 : beginsAt(lastLeft(), new Date());
  town.wants = (h) => void (clock.next = h);
  q.set("runs", "1");
  q.set("hour", lookAt(town.hour).n > 0.5 ? "night" : "day");
}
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
    takeHour();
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
town.elsewhere = straight;
// (On Hoops Street and the Field, made first their way, the screen stood still after the cover on the Macs: they start as live does.)
town.asLive = straight && q.get("place") !== "gym";
if (straight) dark.style.opacity = "1";
const over = cover();
// (The street he starts on, if it isn't Coral Street: its files are asked for now, beside Coral's, and not after them.)
if (field) void Promise.all([import("./soft").then((m) => m.softFile("field")), import("./football-scene")]).catch(() => undefined);
// (Turned while the street loads: it has its size from before, so it is told again when it is in. watch-size.ts)
const size = watchSize(window, (w, h) => town.size?.(w, h));
await import("./corner");
size();
/**
 * The street is seen only when the chip has done its first picture: asked for, that picture takes it some seconds (every shader is put together for
 * the chip the first time it draws), and a cover lifted before that lifts on a page that stands still (3 s on the Macs). So the street draws under the
 * cover, and a fence behind what it drew is looked at until the chip is past it: the page stays free and the bar keeps moving. Five seconds at most.
 */
async function drawn(most = 5000): Promise<void> {
  const later = (ms: number) => new Promise<void>((ok) => void setTimeout(ok, ms));
  const look = async () => {
    // (Two pictures: the street that stands now has then drawn itself once.)
    for (let i = 0; i < 2; i++) await new Promise((ok) => requestAnimationFrame(ok));
    const gl = town.r!.getContext() as WebGL2RenderingContext;
    const fence = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!fence) return;
    gl.flush();
    const until = performance.now() + most;
    while (!gl.isContextLost() && performance.now() < until && gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED) await later(50);
    gl.deleteSync(fence);
  };
  // (A page that is put away gets no pictures: the five seconds stand for that too.)
  await Promise.race([look(), later(most)]);
}
// From here: the eight in full one at a time, a picture between two, whether a thumb is down or not; the other streets when he walks up
// toward them; how sharp it is drawn goes by how the walking goes.
const pace = pacer(), held = new Set<number>();
window.addEventListener("pointerdown", (e) => void held.add(e.pointerId), true);
for (const k of ["pointerup", "pointercancel"] as const) window.addEventListener(k, (e) => void held.delete(e.pointerId), true);
window.addEventListener("blur", () => held.clear());
let sharp: Sharp = fresh(town.r!.getPixelRatio()), last = 0;
const tick = (at: number) => {
  requestAnimationFrame(tick);
  report.frame(at);
  const ms = pace.frame(last ? at - last : 0, held.size > 0);
  last = at;
  if (ms === null || q.has("pr")) return;
  const next = sharpen(sharp, ms);
  const what = ladder(next.level, next.from);
  [FINE.sunLive, FINE.sun, FINE.beams, FINE.glitter.value] = [what.sunLive, what.sun, what.beams, what.glitter ? 1 : 0];
  // (Between two pictures, never in one: the street has already drawn this one, and a canvas that is resized is empty until it is drawn again.)
  if (next.ratio !== sharp.ratio) setTimeout(() => (town.r!.setPixelRatio(next.ratio), town.picture?.resize(town.r!)), 0);
  if (town.picture) town.picture.glow = next.glow;
  sharp = next;
  // (Two steps down the ladder: this phone has enough to do without a shower.)
  weather.weak = next.level >= 2;
  Object.assign(window, { SHARP: { ...next, ms } });
};
requestAnimationFrame(tick);
// (level=N: every step of the ladder down to N taken at once, to look at it.)
if (q.has("level")) {
  const what = ladder(Number(q.get("level")), sharp.from);
  [FINE.sunLive, FINE.sun, FINE.beams, FINE.glitter.value] = [what.sunLive, what.sun, what.beams, what.glitter ? 1 : 0];
  town.r!.setPixelRatio(what.ratio);
  town.picture?.resize(town.r!);
}
let hoops: Promise<unknown> | null = null, foot: Promise<unknown> | null = null;
const getHoops = () =>
  (hoops ??= import("./hoops").then(
    () => (town.mark("Hoops Street"), (times["hoops"] = Math.round(performance.now() - t0))),
    (e) => ((hoops = null), Promise.reject(e)),
  ));
// (hoops.ts first: it says when the football side stands. Where he starts there, it leaves Hoops Street unbuilt.)
const getFoot = () => (foot ??= getHoops().then(() => import("./football")).catch((e) => ((foot = null), Promise.reject(e))));
town.fetch = (to) => void (to === "field" ? getFoot() : to === "hoops" ? getHoops() : null)?.catch(() => undefined);
// (Waited for under the cover. A download that hangs must not shut the town for good: cover.ts says when.)
await Promise.race([town.later?.().then(() => town.mark("the eight in full")), new Promise((ok) => setTimeout(ok, Math.max(0, COVER_MOST - (performance.now() - t0))))]);
times["coral"] = Math.round(performance.now() - t0);
document.title = "walk";
report.up();
// (A career comes straight to another street: the cover stays until that one stands, never a black screen with only the thumb's pad.)
// (Not drawn meanwhile, so the light on the bar is what is seen to move.)
if (field || straight) {
  town.covered = true;
  over.busy();
}
// (Coral Street's people used to move the figure along here; they come later now, so a step is counted each second or so.)
const creep = field || straight ? window.setInterval(() => town.mark("waiting"), 1100) : 0;
if (field) {
  await getFoot();
  await town.beside?.("field");
  town.at = "field";
  town.come.field?.(NaN, null);
  // (Coral Street stands on this start: its people and their shaders are made now, undrawn. Made after the cover, they held the picture over a second.)
  await town.folk?.();
} else if (straight) {
  await getHoops();
  town.at = "hoops";
  town.come.hoops?.(NaN, null);
}
// (Not where he starts on the Lot: the stand-still there was under a second, and the wait made the whole opening longer. It opens as it did.)
clearInterval(creep);
town.covered = false;
if (!field) {
  if (!straight) over.busy();
  // (For the timing round only: ?chip=off goes on without the wait, ?chip=1 waits a second at most.)
  if (q.get("chip") !== "off") await drawn(q.get("chip") === "1" ? 1000 : undefined);
  town.mark("the chip is done");
}
dark.style.opacity = "0";
over.lift();
// (Coral Street's people, where he started on Hoops Street; on Gym Street, Coral Street itself.)
void town.folk?.();
town.behind?.();
// The streets past both ends are fetched and Hoops Street put up a few seconds after he stands here, a few milliseconds at a time: his first look
// around is not shared with a street being built. One who sets off toward it sooner has it begun then (town.fetch), and its way is shut until it stands.
if (!field && !straight) window.setTimeout(() => void getFoot().catch(() => undefined), 5000);
// (He is where he will stand: the screen around the page may take its cover off.)
try {
  if (window.parent !== window) (window.parent as unknown as { BB_TOWN?: { walking?: () => void } }).BB_TOWN?.walking?.();
} catch {
  // (Somebody else's page around it.)
}
document.title = "done";
window.setTimeout(() => void import("./today-chip").then((m) => m.todayChip()).catch(() => undefined), 1500);
// Somebody is walking with a friend (components/park/city-friends.tsx puts it on the window around this page): only then is any of it fetched.
if (window.parent !== window) {
  const told = () => (window.parent as unknown as { BB_TOWN?: { friends?: import("@/lib/park/net/city-friends").Walking } } | null)?.BB_TOWN?.friends;
  const wait = window.setInterval(() => {
    try {
      if (!told()) return;
    } catch {
      return window.clearInterval(wait);
    }
    window.clearInterval(wait);
    void import("./friends-town").then((m) => m.friendsIn(told)).catch(() => undefined);
  }, 500);
}
