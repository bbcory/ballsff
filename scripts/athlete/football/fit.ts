// Do his hands suit the ball? /fit.html?arcade=1&n=200&from=60&who=person : the downs of passes.ts, and at every catch, pick and swat the moment the game
// chooses one: where the ball will come down from him (heights, the way he faces; the game has no height for it), how far that is from
// the hands of the one it chose, and from the one football-moves2.ts would choose by where the ball will be. Answer: window.fit.
import { Stage } from "@/components/rebuild/gameday/stage3d";
import { catchFor, HANDS_AT, SWAT_AT, swatFor } from "@/components/rebuild/gameday/football-moves2";
type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any
interface Row { what: "catch" | "pick" | "swat"; look: string; id: string; ahead: number; right: number; speed: number; left: number; off: number; for: string; forOff: number; late: number; forLate: number }
const rows: Row[] = [];
const P = Stage.prototype as Any;
/** The ball from a man at (x, y) who faces F, in his heights. */
const from = (r: Any, dx: number, dy: number) => {
  const F = r.facing ?? r.bound ?? r.heading;
  return { ahead: (dx * Math.sin(F) + dy * Math.cos(F)) / r.tall, right: (dx * Math.cos(F) - dy * Math.sin(F)) / r.tall };
};
const far = (h: readonly number[] | undefined, flip: boolean, b: { ahead: number; right: number }) => (h ? Math.hypot(b.ahead - h[0]!, b.right - (flip ? -h[1]! : h[1]!)) : NaN);
{
  const was = P.reach;
  P.reach = function (sim: Any, e: Any, r: Any, look: string, left: number, sure = false) {
    const had = r.taking;
    was.call(this, sim, e, r, look, left, sure);
    const f = this.fate?.is;
    if (!r.taking || r.taking === had || !f) return;
    const at = f.who === e.id && f.whoAt ? f.whoAt : f.toAt;
    const ball = from(r, f.x - at[0], f.y - at[1]);
    const steal = e.side === "d";
    const line = (e.x > 20) === Math.cos(r.heading) >= 0 ? 1 : -1;
    const c = catchFor(look, r.about(e), this.when(sim, r), undefined, { line, hands: e.p.a.cth ?? 65, ball, steal });
    rows.push({ what: steal ? "pick" : "catch", look, id: r.taking.id, ...ball, speed: Math.hypot(e.vx, e.vy), left, off: far(HANDS_AT[r.taking.id], !!r.own?.flip, ball), for: c?.id ?? "", forOff: c ? Math.hypot(c.off.ahead, c.off.right) : NaN, late: 0, forLate: 0 });
  };
}
{
  const was = P.atBall;
  P.atBall = function (sim: Any, f: Any) {
    const r = f.who ? this.rigs.get(f.who) : null;
    const had = r?.doing;
    was.call(this, sim, f);
    if (f.end !== "broken" || !r || !/^sw/.test(r.doing) || /^sw/.test(had ?? "")) return;
    const d = sim.byId.get(f.who);
    const at = f.whoAt ?? [d.x, d.y];
    // (After the step he takes to it: an arm's length, or what is left.)
    const [gx, gy] = [f.x - at[0], f.y - at[1]];
    const g = Math.hypot(gx, gy);
    const k = g > 0.01 ? (g - Math.max(0, Math.min(1.5, g - 0.75))) / g : 0;
    const ball = from(r, gx * k, gy * k);
    const s = SWAT_AT[r.doing];
    const c = swatFor(r.about(d), this.when(sim, r), undefined, { ball, left: 0.45 });
    rows.push({ what: "swat", look: "", id: r.doing, ...ball, speed: Math.hypot(d.vx, d.vy), left: f.left, off: far(s, !!r.own?.flip, ball), for: c?.id ?? "", forOff: c ? Math.hypot(c.off.ahead, c.off.right) : NaN, late: s ? s[3] / 30 - f.left : NaN, forLate: c ? c.at - 0.45 : NaN });
  };
}
await import("./passes");
const mid = (l: number[], u: number) => +([...l].filter(Number.isFinite).sort((a, b) => a - b)[Math.floor(l.length * u)] ?? 0).toFixed(2);
const sum = (l: Row[]) => ({
  n: l.length,
  "off now (middle, 9 in 10)": [mid(l.map((r) => r.off), 0.5), mid(l.map((r) => r.off), 0.9)],
  "off with the picker": [mid(l.map((r) => r.forOff), 0.5), mid(l.map((r) => r.forOff), 0.9)],
  "within 0.15 now / picker": [l.filter((r) => r.off <= 0.15).length, l.filter((r) => r.forOff <= 0.15).length],
  "over 0.4 now / picker": [l.filter((r) => r.off > 0.4).length, l.filter((r) => r.forOff > 0.4).length],
});
(window as Any).fit = {
  catch: sum(rows.filter((r) => r.what === "catch")), behind: sum(rows.filter((r) => r.what === "catch" && r.ahead < -0.15)), ahead: sum(rows.filter((r) => r.what === "catch" && r.ahead > 0.4 && r.look !== "dive")), pick: sum(rows.filter((r) => r.what === "pick")), swat: sum(rows.filter((r) => r.what === "swat")),
  "swats whose hand gets there late by more than 0.05 s, now / picker": [rows.filter((r) => r.late > 0.05).length, rows.filter((r) => r.forLate > 0.05).length], rows,
};
document.title = "fit done";
