/** Football career's own screen from the last snap he plays to the card, for shoot.ts: career.html?pos=QB&seed=1&mode=full&big=1. Never shipped. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import CareerGame from "@/components/career/nfl/engine/game";
import { Stage } from "@/components/rebuild/gameday/stage3d";
import { autoStep } from "@/lib/career/nfl/engine/auto";
import { CareerDown } from "@/lib/career/nfl/engine/down";
import { CareerSession } from "@/lib/career/nfl/engine/session";
import { makeRng } from "@/lib/games/rng";
import { footAsk } from "./ask";

const q = new URLSearchParams(location.search), W = window as any, seed = Number(q.get("seed") ?? 1), pos = q.get("pos") ?? "QB";
localStorage.setItem("bb-arcade", "1");
const log = (W.__log = [] as any[]), note = (k: string, o: object = {}) => log.push({ f: W.__pic ?? 0, k, ...o });
const pack = await (await fetch("/rebuild-data/nfl.v7.json")).json(), ask = footAsk(pack, pos, seed, (q.get("mode") ?? "moments") as "full", q.has("big"));
const play = (g: any, rng: any, n: number) => { let k = 0; for (let b = g.next(); b && k < n; b = k < n ? g.next() : null) { const d = b.down; for (let i = 0; i < 2400 && !d.sim.result; i++) { if (d.sim.phase === "pre") d.sim.snap(); else autoStep(d, 0.7, rng); step0.call(d); } g.done(d.report()), k++; } return k; };
const step0 = CareerDown.prototype.step, next0 = CareerSession.prototype.next;
const probe = new CareerSession(ask, { rotate: true }); probe.arcade = [0, 0];
const all = play(probe, makeRng(seed + 1), 999);
note("game", { all, score: probe.score, there: probe.outThere });
// The one on the screen: everything but his last down is played before he sees it.
const rng = makeRng(seed + 1); let been = false;
(CareerSession.prototype as any).next = function (this: any) { if (!been) (been = true), play(this, rng, all - 1), note("at", { score: this.score }); return next0.call(this); };
(CareerDown.prototype as any).step = function (this: any) { const s = this.sim; if (!s.result) { if (s.phase === "pre") { if (pos === "QB" && W.__on) s.snap(); } else autoStep(this, 0.7, rng); } step0.call(this); };
const frame0 = Stage.prototype.frame, seen = new Map<string, string>();
(Stage.prototype as any).frame = function (this: any, sim: any, kit: any, o: any, dt: number) {
  frame0.call(this, sim, kit, o, dt);
  W.__stage = this, W.__drawn = (W.__drawn ?? 0) + 1;
  if (!o.last) return;
  if (W.__last !== o.last) (W.__last = o.last), note("end", { ...o.last });
  let close = 99, who = "";
  const up = sim.ents.filter((e: any) => !this.rigs.get(e.id)?.lying);
  for (const a of up) for (const b of up) if (a.id < b.id && !this.twos.some((t: any) => [t.a, t.b].includes(a.id) && [t.a, t.b].includes(b.id))) { const [p, r] = [this.rigs.get(a.id).spot, this.rigs.get(b.id).spot], d = Math.hypot(p[0] - r[0], p[1] - r[1]); if (d < close) (close = d), (who = `${a.id}/${b.id}`); }
  note("near", { d: +close.toFixed(2), who });
  for (const [id, r] of this.rigs) if (r.doing && seen.get(id) !== r.doing) seen.set(id, r.doing), note("do", { id, d: r.doing });
};
W.__tick = () => { const b = [...document.querySelectorAll("button")].find((x) => /^(kick off|ready|break|go on|next snap|continue|back in)/i.test(x.innerText.trim())); if (b && !/next snap/i.test(b.innerText) && W.__pic % 20 === 0) b.click(); };
// (&tap=6 : a tap so many pictures into the end; the log says when the card is there.)
const tick0 = W.__tick, tapAt = Number(q.get("tap") ?? 0); let endAt = 0, card = false;
W.__tick = () => { tick0(); const b = document.querySelector<HTMLElement>('[aria-label="Go on"]'); if (b && !endAt) endAt = W.__pic; if (b && tapAt && W.__pic === endAt + tapAt) b.click(); if (endAt && !card && /Your grade/i.test(document.body.innerText) && /Done/.test(document.body.innerText)) (card = true), note("card", { after: ((W.__pic - endAt) / 30).toFixed(2) }); };
createRoot(document.getElementById("root")!).render(<RouterProvider router={createRouter({ routeTree: createRootRoute({ component: () => <CareerGame ask={ask} onDone={() => undefined} onQuit={() => undefined} /> }), history: createMemoryHistory({ initialEntries: ["/"] }) }) as never} />);
