/**
 * The City, friends: the numbers for "send a leg, not a place". Pretend phones, no app, no pictures.
 *   bun scripts/city/legs-run.ts [minutes=10]
 * Two to four people walk, turn, curve, stop and go through doors on a street of 80 x 40 m, at 75 and 150 ms each way
 * with 5 in 100 messages lost. Counted: how far each is drawn from where he really is, how often he has to be pulled,
 * messages a second.
 */
import { makeRng, type Rng } from "../../src/lib/games/rng";
import { PretendLine } from "../../src/lib/park/net/line";
import { LEGS, LegPhone, type Truth } from "./legs";

const MIN = Number(process.argv[2] ?? 10);
const DOORS: [number, number][] = [
  [5, 0],
  [40, 40],
  [78, 12],
];

/** A person on the street: walks somewhere, turns, drifts in a curve, stops, now and then goes through a door. */
class Person {
  me: Truth;
  /** The thumb: which way and which pace (0 stand, 1 walk, 2 run). */
  private th = 0;
  private tp = 0;
  private wall = 0;
  private until = 0;
  private curve = 0;
  private goal: number | null = null;
  private out = 0;
  doors = 0;
  constructor(
    private readonly rng: Rng,
    x: number,
    z: number,
  ) {
    this.th = rng.next() * 6.283;
    this.me = { x, z, h: this.th, p: 0, door: -1 };
  }
  step(now: number, dt: number) {
    const m = this.me;
    const r = this.rng;
    if (m.door >= 0) {
      if (now < this.out) return;
      // Out again at the same gate, standing.
      m.door = -1;
      this.tp = 0;
      m.p = 0;
      this.until = now + 600 + r.next() * 1500;
      return;
    }
    if (this.goal !== null) {
      const [gx, gz] = DOORS[this.goal]!;
      if (Math.hypot(gx - m.x, gz - m.z) < 0.4) {
        m.door = this.goal;
        m.p = 0;
        this.goal = null;
        this.doors++;
        this.out = now + 5000 + r.next() * 10000;
        return;
      }
      this.th = Math.atan2(gz - m.z, gx - m.x);
    } else if (now >= this.until) {
      const k = r.next();
      this.curve = 0;
      if (k < 0.22) this.tp = 0;
      else if (k < 0.3) {
        this.goal = Math.floor(r.next() * DOORS.length);
        this.tp = 2;
      } else {
        this.tp = k < 0.55 ? 1 : 2;
        this.th += (r.next() - 0.5) * 4.5;
        // A third of the time the thumb keeps drifting: a long curve, the hard case for a straight leg.
        if (r.next() < 0.33) this.curve = (r.next() - 0.5) * 1.6;
      }
      this.until = now + (this.tp === 0 ? 500 + r.next() * 3500 : 400 + r.next() * 2600);
    }
    this.th += this.curve * dt;
    const s = LEGS.pace[this.tp]! * dt;
    const [x0, z0] = [m.x, m.z];
    // The street's edge is a wall: he slides along it (as the plan's walking does), and after a moment turns away.
    m.x = Math.max(0, Math.min(80, m.x + Math.cos(this.th) * s));
    m.z = Math.max(0, Math.min(40, m.z + Math.sin(this.th) * s));
    const at = m.x === 0 || m.x === 80 || m.z === 0 || m.z === 40;
    this.wall = at && this.tp > 0 && this.goal === null ? this.wall + dt : 0;
    if (this.wall > 0.7) {
      this.th = Math.atan2(20 - m.z, 40 - m.x) + (r.next() - 0.5) * 1.5;
      this.curve = 0;
      this.wall = 0;
    }
    // What the walking code knows: the way he really moved and how fast.
    const d = Math.hypot(m.x - x0, m.z - z0);
    m.p = d / dt;
    if (d > 1e-6) m.h = Math.atan2(m.z - z0, m.x - x0);
  }
}

function run(n: number, ms: number, lost: number, seed: number) {
  const rng = makeRng(seed);
  const line = new PretendLine(makeRng(seed + 1), { ms, lost });
  const people = Array.from({ length: n }, (_, k) => new Person(makeRng(seed + 10 + k), 20 + k * 12, 20));
  const phones = people.map(
    (_, k) => new LegPhone(k, line.wire(k), "city-test-1", Math.round((rng.next() - 0.5) * 8000)),
  );
  const errs: number[] = [];
  const lag: number[] = [];
  /** Where each really was, a frame at a time, to tell being behind from being wrong. */
  const past: Truth[][] = people.map(() => []);
  let doorLate = 0;
  let doorSeen = 0;
  const wentIn = new Map<string, number>();
  const dt = 1 / 60;
  const frames = Math.round(MIN * 60 * 60);
  for (let f = 0; f < frames; f++) {
    const now = f * dt * 1000;
    line.advance(now);
    people.forEach((p, k) => {
      const was = p.me.door;
      p.step(now, dt);
      if (was < 0 && p.me.door >= 0) for (let o = 0; o < n; o++) if (o !== k) wentIn.set(`${o}:${k}`, now);
      past[k]!.push({ ...p.me });
      // (A phone says nothing before it is joined; the app waits for the line the same way.)
      if (now > 400) phones[k]!.say(now, p.me);
    });
    phones.forEach((ph, o) => {
      ph.walk(now, dt);
      if (now < 3000) return;
      for (const [k, s] of ph.seen) {
        const t = people[k]!.me;
        const key = `${o}:${k}`;
        if (s.in >= 0 && wentIn.has(key)) {
          doorLate += now - wentIn.get(key)!;
          doorSeen++;
          wentIn.delete(key);
        }
        if (t.door >= 0 || s.in >= 0) continue;
        errs.push(Math.hypot(s.x - t.x, s.z - t.z));
        // The same against where he was one delay ago: what is left is being wrong, not being behind.
        const then = past[k]![Math.max(0, f - Math.round(ms / (dt * 1000)))]!;
        if (then.door < 0) lag.push(Math.hypot(s.x - then.x, s.z - then.z));
      }
    });
  }
  const pct = (a: number[], p: number) => a.sort((x, y) => x - y)[Math.floor(a.length * p)] ?? 0;
  const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length);
  const secs = MIN * 60;
  const seen = phones.flatMap((p) => [...p.seen.values()]);
  return {
    n,
    ms,
    "off mean m": mean(errs).toFixed(2),
    "off 95% m": pct(errs, 0.95).toFixed(2),
    "off worst m": Math.max(...errs).toFixed(2),
    "wrong mean m": mean(lag).toFixed(2),
    "wrong 95% m": pct(lag, 0.95).toFixed(2),
    "pulls /min each": (seen.reduce((a, s) => a + s.pulls, 0) / seen.length / MIN).toFixed(1),
    "dashes /10 min each": ((seen.reduce((a, s) => a + s.dashes, 0) / seen.length / MIN) * 10).toFixed(1),
    jumps: seen.reduce((a, s) => a + s.jumps, 0),
    "sent /s each": (phones.reduce((a, p) => a + p.sent, 0) / n / secs).toFixed(2),
    "counted /s all": (line.counted / secs).toFixed(1),
    "bytes each": Math.round(line.bytes / Math.max(1, line.counted - line.sent)),
    doors: people.reduce((a, p) => a + p.doors, 0),
    "door seen after ms": Math.round(doorLate / Math.max(1, doorSeen)),
  };
}

const rows = [];
for (const ms of [75, 150]) for (const n of [2, 3, 4]) rows.push(run(n, ms, 0.05, 100 + n + ms));
console.table(rows);
console.log(`${MIN} minutes each, 5 in 100 lost. "off": drawn against where he really is now. "wrong": against where he was one delay ago.`);
