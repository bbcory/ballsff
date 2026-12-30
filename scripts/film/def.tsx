/** A defender's takeover on the career's own screen, for shoot.ts (PAGE=def): def.html?pos=LB&take=hot.mind&g=1&k=12. Everything before that down is played unseen. Never shipped. */
// (def.html switches the arcade look on, before any file is read.)
/* eslint-disable @typescript-eslint/no-explicit-any */
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import CareerGame from "@/components/career/nfl/engine/game";
import { Stage } from "@/components/rebuild/gameday/stage3d";
import { CareerDown } from "@/lib/career/nfl/engine/down";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { defStep, handOf, lit, madeAsk } from "./def-step";
const q = new URLSearchParams(location.search), W = window as any, g = Number(q.get("g") ?? 1), k = Number(q.get("k") ?? 0), take = q.get("take") ?? "hot.mind";
const log = (W.__log = [] as any[]), note = (w: string, o: object = {}) => log.push({ f: W.__pic ?? 0, k: w, ...o });
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json(), ask = madeAsk(pack, q.get("pos") ?? "LB", g, take);
const step0 = CareerDown.prototype.step, next0 = CareerSession.prototype.next, hands = new WeakMap<object, any>();
let been = false, n = 0;
(CareerSession.prototype as any).next = function (this: any) {
  let b = next0.call(this) as any;
  if (!been) {
    been = true;
    for (; n < k && b; n++) {
      const d = lit(this, b).down, h = handOf(d, g, n, take);
      for (let i = 0; i < 2400 && !d.sim.result; i++) defStep(d, h), step0.call(d);
      this.done(d.report());
      b = next0.call(this);
    }
  }
  if (b) (b = lit(this, b)), hands.set(b.down, handOf(b.down, g, n, take)), note("down", { n: n++ });
  return b;
};
(CareerDown.prototype as any).step = function (this: any) {
  const h = hands.get(this), sim = this.sim;
  if (h && !sim.result && (sim.phase !== "pre" || W.__on)) defStep(this, h);
  step0.call(this);
  if (h && sim.result && !this.__said) (this.__said = true), note("end", { y: sim.result.yards, kind: sim.result.kind, t: sim.t });
};
let up = false;
const frame0 = Stage.prototype.frame;
(Stage.prototype as any).frame = function (this: any, ...a: any[]) {
  (frame0 as any).apply(this, a);
  W.__stage = this;
  W.__drawn = (W.__drawn ?? 0) + 1;
  const now = !!this.marks?.showing;
  if (now && !up) note("mark", { t: +a[0].t.toFixed(2) });
  up = now;
};
W.__tick = () => { const b = [...document.querySelectorAll("button")].find((x) => /^(kick off|ready|break|go on|continue|back in)/i.test(x.innerText.trim())); if (b && W.__pic % 20 === 0) (note("tap", { t: b.innerText.slice(0, 12) }), b.click()); };
createRoot(document.getElementById("root")!).render(<RouterProvider router={createRouter({ routeTree: createRootRoute({ component: () => <CareerGame ask={ask} onDone={() => undefined} onQuit={() => undefined} /> }), history: createMemoryHistory({ initialEntries: ["/"] }) }) as never} />);
