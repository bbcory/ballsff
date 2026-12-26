// A patient thumb, for the counting scripts.
/** With the ball and a man in front of him: a step one way to get him moving, and the crossover when his feet go with it (seen a quarter of a second late, as a person would). Everything else is the good thumb's. */
const WAIT = Number(process.env["WAIT"] ?? 110);
/** BLIND=1: the same moves at the same moments, but to either side: what is left is not his feet. */
const BLIND = !!process.env["BLIND"];
export class Waits {
  private film: number[] = []; private lean = 1; private since = 0; private did = 0;
  constructor(readonly s: any, readonly team: number, readonly inner: any, readonly rng: any) {}
  press() {
    const s = this.s, me = s.me?.() ?? s.ents[s.ctrl[0]]; if (!me || me.side !== 0 || s.phase !== "live" || s.ball.state !== "held" || s.ball.holder !== me.i || me.act !== "idle") { this.film = []; this.since = 0; return this.inner.press(); }
    const d = s.ents[me.man], r = Math.hypot(25 - me.x, 5.25 - me.y), near = d ? Math.hypot(d.x - me.x, d.y - me.y) : 99, [ux, uy] = [(25 - me.x) / r, (5.25 - me.y) / r]; this.film.push(d ? d.vx * -uy + d.vy * ux : 0); this.since++;
    if (!d || r < 10 || r > 27 || near > 5.5 || d.stun > 4 || this.since > WAIT || me.mv > 0) return this.inner.press();
    const saw = this.film[this.film.length - 17]; if (saw !== undefined && Math.abs(saw) > 3 && me.cd === 0) { const k = BLIND ? (((s.n * 2654435761) >>> 16) % 2 ? 1 : -1) : -Math.sign(saw); s.stick(this.team, -uy * k * 0.95 + ux * FWD, ux * k * 0.95 + uy * FWD); s.dribble(this.team, (["cross", "behind", "between"] as const)[this.did++ % 3]); this.film = []; this.since = Math.max(this.since, WAIT - 40); return; }
    if (this.since % 34 === 1) this.lean = -this.lean; s.stick(this.team, -uy * this.lean * 0.9 + ux * 0.25, ux * this.lean * 0.9 + uy * 0.25);
  }
}
/**
 * A person's eyes, round any of the thumbs: he sees that his man is going the wrong way (or is frozen) only `mean` steps after it began, give or take
 * `spread`. Before that he plays on as if nothing had happened, after it he goes, whether the lane is open yet or not. PEOPLE = what each kind has.
 */
export const PEOPLE: Record<string, [number, number]> = { waits: [13.2, 3], feet: [13.2, 3], good: [15.6, 3], attack: [15.6, 3], average: [20.4, 5] };
/** (And he holds on to it after his own move until he has seen what came of it: he doesn't throw it away in the middle of it. FWD = how much of the move goes at the rim.) */
const FWD = Number(process.env["FWD"] ?? 0.2);
/** DRIVE=1: once he has seen it he always goes to the rim, past the side his man isn't on, and never pulls up. */
const DRIVE = !!process.env["DRIVE"];
export class Sees {
  private till = 0;
  private at = -1; private go = 0; private was = "";
  constructor(readonly s: any, readonly inner: any, readonly rng: any, readonly mean: number, readonly spread: number) {}
  press() {
    const s = this.s, me = s.me?.() ?? s.ents[s.ctrl[0]], d = me && me.side === 0 && s.ball.state === "held" && s.ball.holder === me.i ? s.ents[me.man] : null; if (!d || d.side === me.side) { this.at = -1; this.was = ""; return this.inner.press(); }
    const see = d.__see, step = see && see.h === me.i && see.out && s.n - see.at < 45, on = d.stun > 0 || !!d.__due || step, id = step || d.__due ? `s${see?.at}` : "f";
    if (DRIVE && s.n < this.till && s.n >= this.go && s.phase === "live" && (!s.park || s.park.clear)) {
      if (me.act !== "idle") return this.inner.press(); const [dx, dy] = [25 - me.x, 5.25 - me.y], l = Math.hypot(dx, dy) || 1, [ux, uy] = [dx / l, dy / l], [ex, ey] = [d.x - me.x, d.y - me.y], near = Math.hypot(ex, ey) < 4.4 && ex * ux + ey * uy > 0, b = near ? ((ex * uy - ey * ux > 0 ? 1 : -1) * 0.7) : 0;
      // (Somebody else has come and it isn't a dunk any more: to the man he left, if that is the better look by a good bit.)
      if (l < 13 && s.peek(me).kind !== "dunk" && s.ents.some((o: any) => o.side === 1 && o !== d && !o.down && Math.hypot(o.x - me.x, o.y - me.y) < 6)) { const own = s.peek(me).base * 2; let [best, top] = [-1, own + 0.15]; for (const m of s.side(0)) if (m !== me) { const r = s.readAt(m, s.openness(m), 0, 0), v = r.base * (r.three ? 3 : 2) - s.passRisk(me, m).p * 1.3; if (v > top) [top, best] = [v, m.i]; } if (best >= 0) { this.till = 0; return s.pass(0, best); } }
      if (l < 5 || s.peek(me).kind === "dunk") { this.till = 0; s.stick(0, ux, uy); return s.shootDown(0); } return s.stick(0, ux * Math.cos(b) - uy * Math.sin(b), ux * Math.sin(b) + uy * Math.cos(b));
    }
    if (DRIVE && me.since2 < 17 && me.act === "idle" && s.phase === "live" && (this.at < 0 || s.n < this.go || !on)) { if (on && this.at < 0) { this.at = s.n; this.was = id; this.go = s.n + Math.max(8, Math.round(this.mean + (this.rng.next() * 2 - 1) * this.spread)); this.till = this.go + 70; } return; }
    if (!on) { this.at = -1; this.was = ""; return this.inner.press(); }
    if (this.at < 0 || (id !== "f" && this.was !== "f" && id !== this.was)) { this.at = s.n; this.go = s.n + Math.max(8, Math.round(this.mean + (this.rng.next() * 2 - 1) * this.spread)); this.till = this.go + 70; } this.was = id;
    const real = d.stun; d.stun = s.n < this.go ? 0 : Math.max(real, d.__due || (step && see.at + 45 > s.n) ? 10 : 0); const shown = d.stun; this.inner.press(); if (d.stun === shown) d.stun = real;
  }
}
