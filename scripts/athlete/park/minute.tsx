// The Cage's first minute as somebody new has it: park/minute.html?name=min : Park's page with nothing kept, ONE ON ONE tapped, an average thumb that needs a while to
// begin (&slow=5 seconds after the court is there; 99: does nothing), until the first basket. Says what stands on the screen from when to when, and takes a picture of every moment something new is there.
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { ParkPlay } from "@/components/park/play";
import { makeRng } from "@/lib/games/rng";
import { ParkGame } from "@/lib/park/game/game";
import { ParkThumb } from "@/lib/park/game/thumbs";
const q = new URLSearchParams(location.search), name = q.get("name") ?? "min", slow = Number(q.get("slow") ?? 5), upTo = Number(q.get("for") ?? 40);
if (sessionStorage.getItem("once") !== location.search) { sessionStorage.setItem("once", location.search); for (const k of Object.keys(localStorage)) localStorage.removeItem(k); localStorage.setItem("bb-arcade", "1"); location.reload(); await new Promise(() => undefined); }
let sim: ParkGame["sim"] | null = null, live = 0, paused = 0, before = 0; const step0 = ParkGame.prototype.step, thumbs = new WeakMap<ParkGame, ParkThumb>();
ParkGame.prototype.step = function (this: ParkGame) { sim = this.sim; if (!/Loading the court/.test(document.body.textContent ?? "")) (live || (before = paused)), live ||= performance.now(); if (live && performance.now() - live > slow * 1000 + (paused - before)) { if (!thumbs.has(this)) thumbs.set(this, new ParkThumb(this, makeRng(3), "average")); thumbs.get(this)!.press(); } step0.call(this); };
// (&ball=1: he begins with the ball, 0: the other one; by chance otherwise, from the seed.)
if (q.has("ball")) { const r = Math.random; Math.random = () => { const v = r(), k = Math.floor(v * 1e6); return (k & 1) === (q.get("ball") === "1" ? 0 : 1) ? v : (k ^ 1) / 1e6 + 1e-7; }; }
// (&person=1: real touches: a moment after a line is there he does what it says, and otherwise nothing.)
if (q.has("person")) {
  Element.prototype.setPointerCapture = () => undefined; let busy = false, did2 = false;
  const send = (el: Element, type: string, x: number, y: number, id: number) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: id, clientX: x, clientY: y, pointerType: "touch", isPrimary: true })), nap = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
  setInterval(() => void (async () => {
    const k = document.querySelector<HTMLElement>("[data-lesson]")?.dataset["lesson"]; if (busy || !k) return; busy = true; await nap(1500);
    if (k === "walk") { const el = document.elementFromPoint(140, 250)!; send(el, "pointerdown", 140, 250, 5); for (let i = 1; i <= 8; i++) (send(el, "pointermove", 140 + i * 6, 250 - i * 3, 5), await nap(40)); await nap(500); send(el, "pointerup", 188, 226, 5); }
    if (k === "shoot") { const el = [...document.querySelectorAll("button")].find((b) => b.getAttribute("aria-label") === "Shoot" && b.getBoundingClientRect().width > 60)!; const r = el.getBoundingClientRect(); send(el, "pointerdown", r.x + 40, r.y + 40, 6); await nap(400); if (!did2) (did2 = true), await snap("he holds SHOOT"); await nap(220); send(el, "pointerup", r.x + 40, r.y + 40, 6); }
    console.log("DID", k); await nap(300); busy = false;
  })(), 100);
}
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms)); let n = 0;
const snap = async (why: string) => { const t = performance.now(); document.title = `snap:${name}-${String(++n).padStart(2, "0")}`; while (document.title !== "snapped") await wait(20); paused += performance.now() - t; console.log(`PIC ${n} at ${sec()} s: ${why}`); };
const root = createRootRoute({ component: () => <ParkPlay onClose={() => undefined} /> }), router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(<div className="rebuild gmd"><RouterProvider router={router as never} /></div>);
const card = () => [...document.querySelectorAll("button")].find((b) => /^One on one/i.test(b.getAttribute("aria-label") ?? "")); while (!card()) await wait(50); await wait(1500);
let t0 = performance.now(); const sec = () => ((performance.now() - t0 - paused) / 1000).toFixed(1);
await snap("Park's page, never played"); paused = 0; t0 = performance.now(); card()!.click();
// (What can be read, piece by piece: leaves with text that are really on the screen.)
const read = () => new Set([...document.querySelectorAll<HTMLElement>("#root *, body > div *")].filter((e) => e.children.length === 0 && e.textContent?.trim() && !e.closest("style,script")).filter((e) => { const r = e.getBoundingClientRect(), x = r.x + r.width / 2, y = r.y + r.height / 2; if (r.width < 2 || x < 0 || y < 0 || x > innerWidth || y > innerHeight) return false; for (let p: HTMLElement | null = e; p; p = p.parentElement) { const c = getComputedStyle(p); if (c.visibility === "hidden" || c.display === "none" || Number(c.opacity) < 0.15) return false; } return true; }).map((e) => e.textContent!.trim().replace(/\s+/g, " ").slice(0, 60)));
const since = new Map<string, string>(), seen = new Set<string>(); let last = 0, scored = false;
while (Number(sec()) < upTo && !scored) {
  const now = read(), fresh = [...now].filter((w) => !since.has(w)); for (const w of fresh) since.set(w, sec());
  for (const [w, at] of since) if (!now.has(w)) { if (!/^\d+(\.\d)?$/.test(w)) console.log(`READ ${at} to ${sec()} s: ${w}`); since.delete(w); }
  const fresh2 = fresh.filter((w) => !/^\d+(\.\d)?$/.test(w) && !seen.has(w)); fresh2.forEach((w) => seen.add(w));
  if (fresh2.length || Number(sec()) - last > 4) { await wait(120); last = Number(sec()); await snap(fresh2.join(" | ").slice(0, 160) || "as before"); }
  scored = !!sim && sim.score[0] + sim.score[1] > 0; await wait(60);
}
await wait(600); await snap(`first basket ${sim?.score.join(" to ")}`); for (const [w, at] of since) console.log(`READ ${at} on: ${w}`);
console.log(`MINUTE: moving after ${((live - t0) / 1000).toFixed(1)} s (its pictures' time in it), first basket at ${sec()} s, ${n} pictures`); document.title = "done";
