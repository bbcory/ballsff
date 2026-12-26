// A patient thumb, for the counting scripts.
/** With the ball and a man in front of him: a step one way to get him moving, and the crossover when his feet go with it (seen a quarter of a second late, as a person would). Everything else is the good thumb's. */
const WAIT = Number(process.env["WAIT"] ?? 110);
export class Waits {
  private film: number[] = []; private lean = 1; private since = 0; private did = 0;
  constructor(readonly s: any, readonly team: number, readonly inner: any, readonly rng: any) {}
  press() {
    const s = this.s, me = s.me?.() ?? s.ents[s.ctrl[0]]; if (!me || me.side !== 0 || s.phase !== "live" || s.ball.state !== "held" || s.ball.holder !== me.i || me.act !== "idle") { this.film = []; this.since = 0; return this.inner.press(); }
    const d = s.ents[me.man], r = Math.hypot(25 - me.x, 5.25 - me.y), near = d ? Math.hypot(d.x - me.x, d.y - me.y) : 99, [ux, uy] = [(25 - me.x) / r, (5.25 - me.y) / r]; this.film.push(d ? d.vx * -uy + d.vy * ux : 0); this.since++;
    if (!d || r < 10 || r > 27 || near > 5.5 || d.stun > 4 || this.since > WAIT || me.mv > 0) return this.inner.press();
    const saw = this.film[this.film.length - 17]; if (saw !== undefined && Math.abs(saw) > 3 && me.cd === 0) { const k = -Math.sign(saw); s.stick(this.team, -uy * k * 0.95 + ux * 0.2, ux * k * 0.95 + uy * 0.2); s.dribble(this.team, (["cross", "behind", "between"] as const)[this.did++ % 3]); this.film = []; this.since = Math.max(this.since, WAIT - 40); return; }
    if (this.since % 34 === 1) this.lean = -this.lean; s.stick(this.team, -uy * this.lean * 0.9 + ux * 0.25, ux * this.lean * 0.9 + uy * 0.25);
  }
}
