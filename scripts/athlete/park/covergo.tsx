// ONE ON ONE, he covers, on its real screen at the Lot: park/covergo.html?first=1 (first=1: somebody's very first go, with the words). A script plays him; `window.go` holds what it does and
// where it stops: stop = "read" | "jump" | "touch" | "back" | "lunge" | "td" | "tackle" | "none"; `window.log` what happened. Never shipped.
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { LotFootball } from "@/components/park/football/game";
import { AirPractice } from "@/lib/rebuild/play/air-practice";
import { CoverOne } from "@/lib/rebuild/play/cover-one";
localStorage.setItem("bb-arcade", "1"); if (!sessionStorage.getItem("once")) { sessionStorage.setItem("once", "1"); location.reload(); }
const q = new URLSearchParams(location.search); for (const k of ["bb.park.one.cover", "bb.park.one.first.cover"]) localStorage.removeItem(k); if (!q.get("first")) localStorage.setItem("bb.park.one.first.cover", "1"), localStorage.setItem("bb.park.one.cover", "6");
type W = Window & { go: { stop: string; frozen: boolean; miss: boolean }; log: string[]; sim: AirPractice | null };
const w = window as unknown as W; w.go = { stop: "none", frozen: false, miss: false }; w.log = []; w.sim = null;
const step0 = CoverOne.prototype.step; let of: CoverOne | null = null, up = false, told = false, cut = -9, seen: { t: number; x: number; y: number; vx: number; vy: number }[] = [];
CoverOne.prototype.step = function (this: CoverOne) {
  w.sim = this; if (w.go.frozen) return; if (of !== this) (of = this), (up = told = false), (cut = -9), (seen = []);
  const m = this.me, r = this.wr, b = this.free.ball, W = this.way, stop = (at: string) => w.go.stop === at && (w.go.frozen = true);
  seen.push({ t: this.t, x: r.x, y: r.y, vx: r.vx, vy: r.vy }); const o = seen.find((s) => s.t >= this.t - 0.26)!, to = (x: number, y: number) => { const d = Math.hypot(x - m.x, y - m.y) || 1; this.thumb(d < 0.25 ? 0 : (x - m.x) / d, d < 0.25 ? 0 : (y - m.y) / d); };
  if (this.carry && !this.carry.over) {
    if (this.free.held === m.id) { if (this.free.events.slice(-3).some((e) => e.startsWith("lunge:"))) { if (this.t - cut > 0.8) cut = this.t; stop("lunge"); } const s = this.t - cut; this.thumb(s > 0.25 && s < 0.5 ? (m.x < 27 ? 1 : -1) : 0, s > 0.25 && s < 0.5 ? 0.2 : 1); if (this.t - this.carry.at > 0.7) stop("back"); }
    else to(o.x + o.vx * 0.5, o.y + o.vy * 0.5);
  } else if (this.flying && b && !b.loose) { const left = b.aim.t - this.free.t; stop("read"); if (!m.leap) to(b.aim.x, b.aim.y - 0.7 * W); if (!up && left <= 0.25 && !w.go.miss) (up = true), this.press("jump"); if (left < 0.1) stop("jump"); }
  else if (!this.end) { const y = o.y + o.vy * 0.31 + 2.4 * W, came = this.t < 1 || (o.vy * W > 4 && Math.abs(o.vx) < 3); came ? to(o.x, (m.y - y) * W > 0 ? m.y : y) : to(o.x + o.vx * 0.31, o.y + o.vy * 0.31 + 0.9 * W); }
  else this.thumb(0, 0);
  step0.call(this);
  if (this.end && !told) (told = true), w.log.push(`${this.breaks}${this.jabs ? " (jab)" : ""} ${this.end.kind} on ${this.on} perfect ${this.end.perfect}`), stop("touch");
  if (this.carry?.over && !w.log.at(-1)?.includes("ran")) w.log.push(`ran ${this.carry.over} ${this.carry.yards.toFixed(0)}`);
  if (this.carry?.over && this.t - this.carry.overAt > 0.75) stop(this.carry.over === "touchdown" ? "td" : "tackle");
};
const root = createRootRoute({ component: () => <LotFootball team="night" seed={7} practice onLeave={() => undefined} /> }), router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(<div className="rebuild gmd"><RouterProvider router={router as never} /></div>);
