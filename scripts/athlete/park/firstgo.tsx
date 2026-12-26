// ONE ON ONE on its real screen at the Lot, a first go played by a script: park/firstgo.html?stop=run|jump|take|none&best=0 (stopped a moment after that word is
// there; none: plays the whole go and says which word stood how long. best=9: somebody who has played: no word may come.)
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { LotFootball } from "@/components/park/football/game";
import { LEAP } from "@/lib/rebuild/play/air";
import { AirPractice } from "@/lib/rebuild/play/air-practice";
localStorage.setItem("bb-arcade", "1"); if (!sessionStorage.getItem("once")) { sessionStorage.setItem("once", "1"); location.reload(); }
const q = new URLSearchParams(location.search), stop = q.get("stop") ?? "none"; for (const k of ["bb.park.one.best", "bb.park.one.first"]) localStorage.removeItem(k); if (q.get("best")) localStorage.setItem("bb.park.one.best", q.get("best")!);
let frozen = false, balls = 0, was: unknown = null; const step0 = AirPractice.prototype.step, stood: Record<string, number> = {}, order: string[] = [];
const text = () => document.querySelector("[role=status].font-display.rounded-2xl")?.textContent ?? "";
AirPractice.prototype.step = function (this: AirPractice) {
  if (frozen) return; const m = this.me, b = this.free.ball as { aim: { x: number; y: number; t: number } } | null; if (was !== this) (was = this), balls++;
  const w = text(); if (w) { stood[w] = (stood[w] ?? 0) + 1 / 60; if (order.at(-1) !== `${balls} ${w}`) order.push(`${balls} ${w}`); }
  // (A person: gets going 0.3 s after the throw, presses JUMP when it is time, runs up the field with it.)
  if (this.carry) this.thumb(0, 1); else if (this.flying && b && !m.leap) { const [dx, dy] = [b.aim.x - m.x, b.aim.y - m.y], d = Math.hypot(dx, dy), left = b.aim.t - this.free.t; this.thumb(...(d > 0.5 ? [dx / d, dy / d] : [0, 0]) as [number, number]); if (left <= LEAP.jump.peak + 0.02 && stop !== "jump") this.press("jump"); } else this.thumb(0, 0);
  step0.call(this);
};
const root = createRootRoute({ component: () => <LotFootball team="night" seed={7} practice onLeave={() => undefined} /> }), router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(<div className="rebuild gmd"><RouterProvider router={router as never} /></div>);
const names: Record<string, string> = { run: "Run under it", jump: "JUMP", take: "Take it in" }, t0 = performance.now();
for (;;) { await new Promise((ok) => setTimeout(ok, 16)); const over = [...document.querySelectorAll("button")].some((x) => x.getAttribute("aria-label") === "Again"); if ((stop !== "none" && text() === names[stop]) || over || performance.now() - t0 > 80000) break; }
await new Promise((ok) => setTimeout(ok, stop === "jump" ? 90 : 220)); frozen = true; await new Promise((ok) => setTimeout(ok, 200));
console.log(`FIRST ${stop}: ball ${balls}; words in order: ${order.join(", ") || "none"}; seconds: ${Object.entries(stood).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(", ")}; kept ${localStorage.getItem("bb.park.one.first")}; buttons: ${[...document.querySelectorAll("button")].map((x) => (x.textContent || x.getAttribute("aria-label") || "").trim()).join(" | ")}`); document.title = "done";
