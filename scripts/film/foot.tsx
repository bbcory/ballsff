/** Football's own screens played by a modeled good thumb, one picture at a time, for shoot.ts: foot.html?game=two|five&seed=1&row=0. Never shipped. */
/* eslint-disable @typescript-eslint/no-explicit-any */
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { LotFootball } from "@/components/park/football/game";
import { Stage } from "@/components/rebuild/gameday/stage3d";
import { makeRng } from "@/lib/games/rng";
import { LotDoor } from "@/lib/park/football/lot/door";
import { lotThumb } from "@/lib/park/football/lot/thumb";
import { Person } from "@/lib/rebuild/play/people";
import { TwoOnTwo } from "@/lib/rebuild/play/two-on-two";

const q = new URLSearchParams(location.search), W = window as any, seed = Number(q.get("seed") ?? 1);
localStorage.setItem("bb-arcade", "1");
localStorage.setItem("bb.park.two", JSON.stringify({ row: Number(q.get("row") ?? 0), best: 6, played: true }));
localStorage.setItem("bb.park.two.qb", q.get("qb") ?? "calm");
const T = { sd: 0.05, off: 0.25, at: 0.28, sees: 0.25, cuts: 0.75 };
const log = (W.__log = [] as any[]);
const note = (k: string, o: object = {}) => log.push({ f: W.__pic ?? 0, k, ...o });
const minds = new WeakMap<object, ReturnType<typeof mind>>();
let downs = 0;
const mind = (n: number) => { const r = makeRng(seed * 131 + n * 41 + 5); return { n, r, press: 0.27 + r.normal() * T.sd, ox: r.normal() * T.off, oy: r.normal() * T.off, leg: 0, up: false, till: 0, wild: [0, 0] as [number, number], cut: -9, to: 1, lunges: 0, over: 99, last: -9, juke: 0, jukeT: 0, was: "" }; };
/** The good receiver of the counts (scripts/air/two.ts), one step at a time. */
function thumb(s: any) {
  let q = minds.get(s);
  if (!q) minds.set(s, (q = mind(++downs))), note("down", { n: q.n, x: s.me.x });
  const { r } = q, m = s.me, c = s.cb1, b = s.free.ball;
  if (s.phase === "pre") return;
  if (s.carry && !s.carry.over && s.wr === m) {
    const l = s.free.events.filter((e: string) => e.startsWith("lunge:")), low = l.at(-1)?.endsWith(":low");
    if (l.length > q.lunges) (q.lunges = l.length), r.next() < T.cuts && (low && r.next() < T.cuts + 0.15 ? (q.over = s.t + T.at + r.normal() * 0.04) : (q.cut = s.t + T.at + r.normal() * 0.04), (q.to = m.x < 9 ? 1 : m.x > 44 ? -1 : s.cb!.x > m.x ? -1 : 1));
    if (s.t >= q.over) (q.over = 99), s.press("jump");
    const z = s.cb2;
    if (z.y > m.y - 0.5 && Math.hypot(z.x - m.x, z.y - m.y) < 3.1 && s.t > q.last + 1 && z.down <= 0) (q.last = s.t), r.next() < T.cuts && ((q.cut = s.t + 0.02 + Math.abs(r.normal()) * 0.05), (q.to = m.x < 9 ? 1 : m.x > 44 ? -1 : z.x > m.x ? -1 : 1));
    const now = s.t >= q.cut && s.t < q.cut + 0.24;
    s.run(now ? q.to : m.x < 3 ? 0.3 : m.x > 50 ? -0.3 : 0, now ? 0.2 : 1);
  } else if (s.flying && b && s.wr === m) {
    const left = b.aim.t - s.free.t;
    if (s.t - s.gone > T.sees && !m.leap) { const dx = b.aim.x + q.ox - m.x, dy = b.aim.y + q.oy - 0.3 - m.y, d = Math.hypot(dx, dy), go = Math.min(1, d / Math.max(0.1, left) / m.top + 0.03); s.run(d < 0.12 ? 0 : (dx / d) * go, d < 0.12 ? 0 : (dy / d) * go); }
    if (!q.up && left <= q.press && b.aim.z > m.tall * 0.86) (q.up = true), s.press("jump");
  } else if (!s.end && s.wr !== m && s.flying) s.run(0, 0.4);
  else if (!s.end) {
    const way = s.ways.you, p = way[Math.min(q.leg + 1, way.length - 1)]!, d = Math.hypot(p[0] - m.x, p[1] - m.y);
    if (q.leg < way.length - 1) {
      if (q.leg === 0 && d < 2.6 && q.juke === 0 && way[2]) (q.juke = -Math.sign(way[2][0] - p[0]) || 1), (q.jukeT = s.t);
      if (d < 1) q.leg++;
      const j = q.juke && s.t - q.jukeT < 0.22 ? q.juke : 0;
      s.run(j ? j * 0.8 : (p[0] - m.x) / (d || 1), j ? 0.6 : (p[1] - m.y) / (d || 1));
    } else {
      if (s.t > q.till) (q.till = s.t + 0.8 + r.next() * 0.3), (q.wild = [m.x < 6 ? 1 : m.x > 47 ? -1 : (c.x > m.x ? -1 : 1) * (r.next() < 0.85 ? 1 : -1), m.y > 10 ? -0.5 : 0.3]);
      s.run(...q.wild);
    }
  } else s.run(0, 0);
}
// (Until the film begins nobody moves: so every run of a seed is the same one.)
const snap0 = TwoOnTwo.prototype.snap;
(TwoOnTwo.prototype as any).snap = function (this: any) { if (W.__on) snap0.call(this); };
const step0 = TwoOnTwo.prototype.step;
(TwoOnTwo.prototype as any).step = function (this: any) {
  if (!W.__on) return;
  thumb(this);
  const n = this.free.events.length;
  step0.call(this);
  if (!W.__on) return;
  const a = minds.get(this)!, st = this.end ? this.end.kind : this.carry ? "carry" : this.flying ? (this.wr === this.me ? "ball:me" : "ball:mate") : this.phase;
  const say = `${st}|${this.carry?.over ?? ""}`;
  if (say !== a.was) (a.was = say), note("is", { say, n: a.n, end: this.end ? { ...this.end, by: undefined } : undefined });
  for (const e of this.free.events.slice(n)) if (/^(lunge|tackle|cut|ran|snap|bump|hands|fly|hurdle|touch)/.test(e)) note("ev", { e });
};
// Five on five.
const rng = makeRng(seed * 7 + 3), person = new Person("good", makeRng(seed + 11)), door0 = LotDoor.prototype.step;
let calls = 0, wait = 0, told: any = null;
(LotDoor.prototype as any).step = function (this: any) {
  W.door = this;
  if (!W.__on) return;
  const g = this.game;
  if (this.stage === "call" && g.ours) { if (++wait > 60) (wait = 0), this.call(0, (["deep", "flood", "cross", "deep"] as const)[calls++ % 4], false), note("down", { five: calls }); }
  else if (this.stage === "try" && ++wait > 60) (wait = 0), this.tryFor?.(0, 1);
  const s = g.now?.down.sim;
  if (s) {
    if (told !== s) (told = s), person.newDown(), (wait = 0);
    if (s.phase === "pre" && !g.now.theirs && ++wait > 75) (wait = 0), s.snap();
    lotThumb(g, person, rng);
  }
  const was = s?.result, ph = s?.phase;
  door0.call(this);
  if (s && s.phase !== ph) note("is", { say: `five ${s.phase} ${s.ball.held ?? s.ball.air?.to ?? ""}`, me: g.me.id });
  if (s && !was && s.result) note("is", { say: `five over ${s.result.kind} ${s.result.yards} ${s.result.target ?? ""} td ${s.result.td}`, theirs: g.now?.theirs });
};
const seen = new Map<string, string>(), frame0 = Stage.prototype.frame;
(Stage.prototype as any).frame = function (this: any, ...a: any[]) {
  (frame0 as any).apply(this, a);
  W.__drawn = (W.__drawn ?? 0) + 1;
  if (W.__on && q.get("turn") && !W.__turned) (W.__turned = true), (this.tackles = Number(q.get("turn")));
  if (!W.__on) return;
  // (The end card: he looks at it, and goes on.)
  if (W.__pic % 15 === 0) {
    const all = [...document.querySelectorAll("button")], b = all.find((x) => x.clientWidth > 600), c = document.querySelector('[aria-label="Celebrate"]');
    if (!b) W.__card = 0; else if (++W.__card > 4) (W.__card = 0), note("down", { n: "again" }), b.click();
    if (!c) W.__dance = 0; else if (++W.__dance === 2) ((c.querySelectorAll("button")[(downs + seed) % 5] ?? c.querySelector("button")) as HTMLElement).click();
  }
  for (const [id, r] of this.rigs) { const d = r?.doing; if (d && seen.get(id) !== d) { seen.set(id, d); if (/^(ly|tk|ls|ko|cl|up|ca|hi|mo|di|le|st|hu|ju)/i.test(d)) note("do", { id, d }); } }
};
const Page = () => <LotFootball team={q.get("team") ?? "night"} seed={7} {...(q.get("game") === "five" ? {} : { practice: true, two: true })} onLeave={() => undefined} />;
createRoot(document.getElementById("root")!).render(<RouterProvider router={createRouter({ routeTree: createRootRoute({ component: Page }), history: createMemoryHistory({ initialEntries: ["/"] }) }) as never} />);
