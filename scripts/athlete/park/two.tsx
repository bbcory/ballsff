// TWO ON TWO on its real screen at the Lot: park/two.html (he plays) or park/two.html?go=1 (a script plays him; `window.go.stop` = "set" | "drop" | "open" | "winds" | "air" | "touch" | "runs" | "low" | "over him" | "juke" | "over" | "none" holds the
// picture there, `window.go.for` = "me" | "mate" waits for a ball to that one; `window.log` what happened). Never shipped.
import "@/styles.css";
import { createRoot } from "react-dom/client";
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from "@tanstack/react-router";
import { LotFootball } from "@/components/park/football/game";
import { TwoOnTwo } from "@/lib/rebuild/play/two-on-two";
import { YouCover } from "@/lib/rebuild/play/you-cover";
import { YouThrow } from "@/lib/rebuild/play/you-throw";
localStorage.setItem("bb-arcade", "1"); if (!sessionStorage.getItem("once")) { sessionStorage.setItem("once", "1"); location.reload(); }
const q = new URLSearchParams(location.search);
type W = Window & { go: { stop: string; for: string; frozen: boolean }; log: string[]; sim: TwoOnTwo | null };
const w = window as unknown as W; w.go = { stop: "none", for: "", frozen: false }; w.log = []; w.sim = null;
const step0 = TwoOnTwo.prototype.step; let of: TwoOnTwo | null = null, leg = 0, up = false, told = false, till = 0, wild: [number, number] = [0, 0], n = 0, cut = -9, over = 99;
// (?go=1&cover=1: the script covers. Stops: "read" just as it is thrown, "jump" as it gets there, "chase" after the catch.)
if (q.get("go") && q.get("cover")) { const st = YouCover.prototype.step; let of9: unknown = null, up9 = false, seen9: { t: number; x: number; y: number; vx: number; vy: number }[] = []; YouCover.prototype.step = function (this: YouCover) {
  w.sim = this; if (w.go.frozen) return; if (of9 !== this) (of9 = this), (up9 = false), (seen9 = []);
  const m = this.me, r = this.carry ? this.wr : this.his, b = this.free.ball; seen9.push({ t: this.t, x: r.x, y: r.y, vx: r.vx, vy: r.vy }); const o = seen9.find((s) => s.t >= this.t - 0.24)!;
  // (The picture is turned round: right on it is left on the field.)
  const to = (x: number, y: number) => { const d = Math.hypot(x - m.x, y - m.y) || 1; this.thumb(d < 0.25 ? 0 : -(x - m.x) / d, d < 0.25 ? 0 : -(y - m.y) / d); };
  if (this.carry && !this.carry.over) { const d = Math.hypot(r.x - m.x, r.y - m.y), l = 0.24 + Math.min(0.8, d / 11); to(o.x + o.vx * l, o.y + o.vy * l); if (d < 1.8 && !m.leap) this.press("dive"); if (w.go.stop === "chase" && this.t - this.carry.at > 0.5) w.go.frozen = true; }
  else if (this.flying && b && !b.loose && (this.wr === this.his || Math.hypot(b.aim.x - m.x, b.aim.y - m.y) / m.top < b.aim.t - this.free.t + 0.35)) { if (w.go.stop === "read") w.go.frozen = true; const left = b.aim.t - this.free.t; if (!m.leap) to(b.aim.x, b.aim.y - 0.6); if (!up9 && left < 0.25) (up9 = true), this.press("jump"); if (w.go.stop === "jump" && left < 0.08) w.go.frozen = true; }
  else if (!this.end) to(o.x + o.vx * 0.34, o.y + o.vy * 0.34 + 0.7); else this.thumb(0, 0);
  if (w.go.stop === "drop" && this.gone0 && this.t > 1) w.go.frozen = true;
  st.call(this); if (this.end && w.log.at(-1) !== String(this.gone0) && !(this as unknown as { t9?: boolean }).t9) { (this as unknown as { t9?: boolean }).t9 = true; w.log.push(`${this.wr === this.his ? "his man" : "the other"} on ${this.onHim} ${this.end.kind}`); }
}; }
// (?go=1&qb=me: the script is the quarterback until the ball is gone.)
if (q.get("go") && q.get("qb") === "me") { const st = YouThrow.prototype.step; let y0: unknown = null, d = -9, n0 = 0; YouThrow.prototype.step = function (this: YouThrow) {
  if (!w.go.frozen && this.gone0) { if (y0 !== this) (y0 = this), (d = -9), (n0 = 0); const n = this.free.events.filter((e) => e === `lunge:${this.rushMan.id}`).length; if (n > n0) (n0 = n), (d = this.t + 0.14); const c = this.t >= d && this.t < d + 0.4;
    this.thumb(c ? (this.rushMan.x > this.you.x ? -1 : 1) : 0, c ? -0.2 : this.t < 1 ? -0.5 : 0); const l = this.freeBy(this.man("left")), r = this.freeBy(this.man("right")), g = Math.max(l, r); if (this.t > (Number(q.get("wait")) || 0.8) && (g > 2.6 || this.t > 4.5)) this.throwTo2(l > r ? "left" : "right", g < 3.4); if (w.go.stop === "rush" && this.rushTells && this.rushTells.t > 0.1) w.go.frozen = true; if (w.go.stop === "slip" && this.passer.slips && this.t - this.passer.slips.at > 0.1) w.go.frozen = true; }
  st.call(this); }; }
if (q.get("go") && !q.get("cover")) TwoOnTwo.prototype.step = function (this: TwoOnTwo) {
  w.sim = this; if (w.go.frozen) return; if (of !== this) (of = this), (leg = 0), (up = told = false), (till = 0), (n = 0), (cut = -9), (over = 99);
  const m = this.me, b = this.free.ball, mine = () => !w.go.for || (this.forWhom === m) === (w.go.for === "me"), stop = (at: string, is: boolean) => is && w.go.stop === at && mine() && (w.go.frozen = true);
  if (this.carry && !this.carry.over && this.wr === m) { const l = this.free.events.filter((e) => e.startsWith("lunge:")).length; if (l > n) (n = l), this.lowLunge ? (over = this.t + 0.28) : (cut = this.t + 0.28); if (this.t >= over) (over = 99), this.press("jump"); stop("low", this.lowLunge && this.t > over - 0.12); stop("over him", this.move?.kind === "hurdle" && this.move.won === true); stop("juke", this.move?.kind === "juke" && this.move.won === true && this.t - this.move.at > 0.12); const c = this.t >= cut && this.t < cut + 0.24; this.thumb(c ? (this.cb!.x > m.x ? -1 : 1) : 0, c ? 0.2 : 1); stop("runs", this.carry.yards > 3); }
  else if (this.flying && b && this.wr === m) { const left = b.aim.t - this.free.t, dx = b.aim.x - m.x, dy = b.aim.y - 0.3 - m.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / Math.max(0.1, left) / m.top + 0.03); if (!m.leap) this.thumb(d < 0.12 ? 0 : (dx / d) * k, d < 0.12 ? 0 : (dy / d) * k); if (!up && left < 0.27 && b.aim.z > m.tall * 0.86) (up = true), this.press("jump"); stop("air", left < 0.5); }
  else if (!this.end && this.gone0 && !(this instanceof YouThrow)) { const y = this.ways.you, p = y[Math.min(leg + 1, y.length - 1)]!, d = Math.hypot(p[0] - m.x, p[1] - m.y) || 1; if (leg < y.length - 1) { if (d < 1) leg++; this.thumb((p[0] - m.x) / d, (p[1] - m.y) / d); } else { if (this.t > till) (till = this.t + 0.8), (wild = [m.x < 6 ? 1 : m.x > 47 ? -1 : this.cb1.x > m.x ? -1 : 1, m.y > 10 ? -0.5 : 0.3]); this.thumb(...wild); } }
  else if (!(this instanceof YouThrow && this.gone0)) this.thumb(0, this.flying && !(this instanceof YouThrow) ? 0.5 : 0);
  step0.call(this);
  stop("set", this.t < 0.06); stop("drop", this.t > 1); stop("open", this.seesMe); stop("winds", this.passer.does === "winds" && this.t - this.passer.since > 0.35); if (this.wr !== m && this.flying && b) stop("air", b.aim.t - this.free.t < 0.5);
  if (this.end && !told) (told = true), w.log.push(`to ${this.wr === m ? "me" : "mate"} ${this.end.kind} y ${this.wr.y.toFixed(0)}`), stop("touch", true);
  if (this.carry?.over && !w.log.at(-1)?.startsWith("ran")) w.log.push(`ran ${this.carry.over} ${this.carry.yards.toFixed(0)}`);
  stop("runs", this.wr !== m && !!this.carry && this.carry.yards > 3); stop("over", !!this.carry?.over && this.t - this.carry.overAt > 0.6);
};
const root = createRootRoute({ component: () => <LotFootball team="night" seed={7} practice two onLeave={() => location.reload()} /> }), router = createRouter({ routeTree: root, history: createMemoryHistory({ initialEntries: ["/"] }) });
createRoot(document.getElementById("root")!).render(<div className="rebuild gmd"><RouterProvider router={router as never} /></div>);
