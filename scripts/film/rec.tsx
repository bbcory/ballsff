/** A receiver's takeover on the career's own screen, for shoot.ts (PAGE=rec): rec.html?take=hot.route&g=11&k=32. Everything before that down is played unseen. Never shipped. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import CareerGame from "@/components/career/nfl/engine/game";
import { Stage } from "@/components/rebuild/gameday/stage3d";
import { CareerDown } from "@/lib/career/nfl/engine/down";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { makeRng } from "@/lib/games/rng";
import { recAsk, recStep } from "./rec-ask";
const q = new URLSearchParams(location.search), W = window as any, g = Number(q.get("g") ?? 11), k = Number(q.get("k") ?? 32);
localStorage.setItem("bb-arcade", "1");
const log = (W.__log = [] as any[]), note = (w: string, o: object = {}) => log.push({ f: W.__pic ?? 0, k: w, ...o });
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json(), ask = recAsk(pack, q.get("pos") ?? "WR", g, q.get("take") ?? "hot.route");
const step0 = CareerDown.prototype.step, next0 = CareerSession.prototype.next, thumbs = new WeakMap<object, { w: any; rng: any }>();
let been = false, n = -1;
const lit = (s: any, b: any) => ((s.heat = 1), (s.hotLeft = 0), s.takeOver() ? s.beat : b);
(CareerSession.prototype as any).next = function (this: any) {
  if (!been) {
    been = true;
    for (n = 0; n < k; n++) {
      const b = lit(this, next0.call(this)), d = b.down, w = { faked: -9 }, rng = makeRng(g * 100 + n);
      for (let i = 0; i < 2400 && !d.sim.result; i++) { if (d.sim.phase === "pre" && i > 5) d.sim.snap(); recStep(d, rng, w as any); step0.call(d); }
      this.done(d.report());
    }
  }
  const b = lit(this, next0.call(this));
  if (b) thumbs.set(b.down, { w: { faked: -9 }, rng: makeRng(g * 100 + n++) }), note("down", { n: n - 1 });
  return b;
};
(CareerDown.prototype as any).step = function (this: any) {
  const t = thumbs.get(this), sim = this.sim, was = sim.events.length;
  if (t && !sim.result) recStep(this, t.rng, t.w);
  step0.call(this);
  if (t) for (const e of sim.events.slice(was)) if (/^(lean:me|take:|drag:|snap|throw|catch|cut|spin|drop|broken|tackle)/.test(e)) note("ev", { e });
  if (t && sim.result && !this.__said) (this.__said = true), note("end", { y: sim.result.yards, kind: sim.result.kind });
};
const frame0 = Stage.prototype.frame;
(Stage.prototype as any).frame = function (this: any, ...a: any[]) { (frame0 as any).apply(this, a); W.__stage = this; W.__drawn = (W.__drawn ?? 0) + 1; };
W.__tick = () => { const b = [...document.querySelectorAll("button")].find((x) => /^(kick off|ready|break|go on|continue|back in)/i.test(x.innerText.trim())); if (b && W.__pic % 20 === 0) (note("tap", { t: b.innerText.slice(0, 12) }), b.click()); };
createRoot(document.getElementById("root")!).render(<RouterProvider router={createRouter({ routeTree: createRootRoute({ component: () => <CareerGame ask={ask} onDone={() => undefined} onQuit={() => undefined} /> }), history: createMemoryHistory({ initialEntries: ["/"] }) }) as never} />);
