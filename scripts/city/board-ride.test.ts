import { describe, expect, it } from "vitest";
import { BOARD, Board, follows, hopUp, Sees, sees, wants, type Rider, type Shot, type Street } from "./board-ride";
import { HOP, hopHeight } from "./board-body";
import { ALL_EDGES, boxOf, SITS } from "./board-edges";
import { FIELD_GROUND } from "./football-map";
import { GYM_ST, HOOPS_ST, walksOn } from "./hoops-walk";
import { BOUNDS, STREET, free, groundY, press, pressing, walk, type Post } from "./walk-map";

const OPEN: Street = { step: (x, z, dx, dz) => [x + dx, z + dz], y: () => 0 };
const dt = 1 / 60;
const on = (v = 0, me: Rider = { x: 0, z: 0, heading: 0 }) => {
  const b = new Board();
  b.geton(v);
  return { b, me };
};
/** Rides for so long with the thumb held one way; every picture is seen. */
function ride(b: Board, me: Rider, secs: number, way: number | null, s: Street = OPEN, much = 1, see: (k: Shot, t: number) => void = () => undefined, by = dt) {
  for (let t = by; t <= secs + 1e-9; t += by) see(b.step(me, by, way, much, s), t);
}
const full = () => {
  const r = on(17);
  ride(r.b, r.me, 4, 0);
  return r;
};

describe("how it goes", () => {
  it("is never more than twice his run, and at full about two seconds after the first push", () => {
    const { b, me } = on();
    let at = 0, top = 0;
    ride(b, me, 12, 0, OPEN, 1, (k, t) => ((top = Math.max(top, k.speed)), !at && k.speed > BOARD.top - BOARD.again && (at = t)));
    expect(top).toBeLessThanOrEqual(34);
    expect(at - BOARD.on).toBeGreaterThan(0.9);
    expect(at - BOARD.on).toBeLessThan(2.1);
  });
  it("pushes two or three times to get going, then one at a time with a glide between", () => {
    const { b, me } = on();
    const starts: number[] = [];
    let was = 0;
    ride(b, me, 12, 0, OPEN, 1, (k, t) => k.pushes > was && ((was = k.pushes), starts.push(t)));
    const going = starts.filter((t) => t < BOARD.on + 1.7).length;
    expect(going).toBeGreaterThanOrEqual(2);
    expect(going).toBeLessThanOrEqual(3);
    // (Eight tenths from one to the next: his leg needs them.)
    for (let i = 1; i < starts.length; i++) expect(starts[i]! - starts[i - 1]!).toBeGreaterThan(0.79);
    for (let i = 4; i < starts.length; i++) expect(starts[i]! - starts[i - 1]!).toBeGreaterThan(1.2);
    expect(starts.length).toBeGreaterThan(4);
  });
  it("the pushing foot is on the ground for a push and no more, he gathers speed without a jolt, and it never has to reach further than a leg", () => {
    const { b, me } = on();
    let before = 0, touched = 0;
    ride(b, me, 8, 0, OPEN, 1, (k) => {
      if (k.touch) touched++;
      if (k.touch) expect(k.foot).toBeLessThanOrEqual(3.4);
      if (k.speed > before + 0.01) expect(k.state === "push" || k.state === "on").toBe(true);
      expect(k.speed - before).toBeLessThan(1);
      before = k.speed;
    });
    expect(touched).toBeGreaterThan(20);
  });
  it("goes slower for a thumb hardly out", () => {
    const { b, me } = on();
    let top = 0;
    ride(b, me, 8, 0, OPEN, 0.2, (k) => (top = Math.max(top, k.speed)));
    expect(top).toBeLessThan(17);
    expect(wants(0.1)).toBeLessThan(wants(0.5));
    expect(wants(1)).toBe(BOARD.top);
  });
  it("on the tail from full speed he stands within 12 feet, and then goes back the way the thumb points", () => {
    const { b, me } = full();
    let far = me.z, tail = false;
    ride(b, me, 1.5, Math.PI, OPEN, 1, (k) => ((far = Math.max(far, me.z)), (tail ||= k.state === "brake")));
    expect(tail).toBe(true);
    const from = full();
    expect(far - from.me.z).toBeLessThan(12);
    ride(b, me, 2, Math.PI);
    expect(Math.cos(me.heading)).toBeLessThan(-0.99);
    expect(b.v).toBeGreaterThan(20);
  });
  it("rolls out with the thumb gone: further than the tail, and it ends", () => {
    const { b, me } = full(), z = me.z;
    ride(b, me, 5, null);
    expect(b.shot().state).toBe("stand");
    expect(me.z - z).toBeGreaterThan(15);
    expect(me.z - z).toBeLessThan(40);
  });
  it("curves wide at speed and round on the spot when he stands, and leans the way he goes round", () => {
    const { b, me } = full(), x = me.x;
    let lean = 0, most = 0;
    ride(b, me, 1.2, Math.PI / 2, OPEN, 1, (k) => ((lean = Math.max(lean, k.lean)), (most = Math.max(most, Math.abs(k.turn)))));
    expect(Math.abs(me.heading - Math.PI / 2)).toBeLessThan(0.15);
    expect(me.x - x).toBeGreaterThan(8);
    expect(most).toBeLessThanOrEqual(3.4);
    expect(lean).toBeGreaterThan(0.25);
    expect(lean).toBeLessThanOrEqual(BOARD.lean);
    const s = on();
    ride(s.b, s.me, 0.5, Math.PI / 2);
    expect(Math.hypot(s.me.x, s.me.z)).toBeLessThan(3);
    expect(Math.abs(s.me.heading - Math.PI / 2)).toBeLessThan(0.2);
  });
  it("turns without a jump: how fast he comes round, and his lean, change softly", () => {
    const { b, me } = full();
    let [lean, turn] = [b.shot().lean, 0];
    for (const way of [0.6, -0.6, 1.2, 0])
      ride(b, me, 0.5, way, OPEN, 1, (k) => {
        expect(Math.abs(k.lean - lean)).toBeLessThan(0.09);
        expect(Math.abs(k.turn - turn)).toBeLessThan(0.3);
        [lean, turn] = [k.lean, k.turn];
      });
  });
  it("is the same ride whether the pictures come often or seldom", () => {
    const a = on(), b = on();
    for (const w of [0, 0.8, -0.5]) (ride(a.b, a.me, 1.5, w, OPEN, 1, undefined, 1 / 60), ride(b.b, b.me, 1.5, w, OPEN, 1, undefined, 1 / 20));
    expect(Math.hypot(a.me.x - b.me.x, a.me.z - b.me.z)).toBeLessThan(4);
  });
  it("gets on at a run without losing it, and hops off within a run's speed", () => {
    const { b, me } = on(17);
    ride(b, me, BOARD.on, 0, OPEN, 1, (k) => expect(k.speed).toBeGreaterThan(15));
    ride(b, me, 3, 0);
    b.hopoff();
    // (On the tail first, then off it at a walk.)
    const from = me.z;
    let secs = 0;
    ride(b, me, 2.2, 0, OPEN, 1, (k, t) => {
      if (k.state === "leave") expect(k.speed).toBeLessThanOrEqual(BOARD.walk);
      if (k.state !== "off") secs = t;
    });
    expect(b.riding).toBe(false);
    expect(secs).toBeLessThan(2);
    expect(me.z - from).toBeLessThan(17);
    expect(b.v).toBeLessThanOrEqual(5);
    // (Changing his mind back is no matter: once he is off he can get on again.)
    b.geton(5);
    expect(b.riding).toBe(true);
  });
});

describe("a hop", () => {
  it("is over when it is drawn to be over, at the speed he had, without steering in the air", () => {
    expect({ pop: BOARD.hop.pop, lands: BOARD.hop.lands, ends: BOARD.hop.ends }).toEqual({ pop: HOP.pop, lands: HOP.lands, ends: HOP.ends });
    const { b, me } = full(), v = b.v;
    expect(b.hop()).toBe(true);
    let air = 0, [turned, was] = [0, me.heading];
    ride(b, me, BOARD.hop.ends - 0.05, 1, OPEN, 1, (k) => {
      expect(k.state).toBe("hop");
      expect(k.speed).toBeCloseTo(v, 5);
      if (b.air && k.t > BOARD.hop.pop + 0.2) (air++, (turned += Math.abs(me.heading - was)));
      was = me.heading;
    });
    expect(air).toBeGreaterThan(20);
    expect(turned).toBeLessThan(0.02);
    ride(b, me, 0.2, 1);
    expect(b.state).not.toBe("hop");
  });
  it("flips for a button still held, but not too late; and not getting on, standing or on foot", () => {
    const { b, me } = full();
    b.hop();
    ride(b, me, 0.25, 0);
    b.flips();
    expect(b.shot().trick).toBe("kickflip");
    const c = full();
    c.b.hop();
    ride(c.b, c.me, 0.5, 0);
    c.b.flips();
    expect(c.b.shot().trick).toBe("ollie");
    const n = new Board();
    expect(n.hop()).toBe(false);
    n.geton(17);
    expect(n.hop()).toBe(false);
  });
  it("over a curb it costs him nothing", () => {
    const up: Street = { ...OPEN, y: (_, z) => (z > 0 ? 0.5 : 0) }, { b, me } = full(), v = b.v;
    // (Its front over the edge in the middle of the hop.)
    me.z = -v * 0.55;
    b.over();
    b.hop();
    ride(b, me, 1.2, 0, up);
    expect(me.z).toBeGreaterThan(0);
    expect(b.v).toBeCloseTo(v, 5);
  });
});

describe("the rail and the bench", () => {
  const [rail, bench] = [ALL_EDGES[0]!, ALL_EDGES[1]!], boxes = ALL_EDGES.map(boxOf);
  const CLOSED = { ...STREET, boxes: [...STREET.boxes.filter((b) => !/^the skate/.test(b.name)), ...boxes] }, OPEN2 = { ...STREET, boxes: STREET.boxes.filter((b) => !/^the skate/.test(b.name)) };
  const inside = (x: number, z: number) => boxes.some((o) => x > o.x0 - 0.95 && x < o.x1 + 0.95 && z > o.z0 - 0.95 && z < o.z1 + 0.95);
  const coral: Street = {
    step: (x, z, dx, dz, k) => walk(x, z, dx, dz, [], k, CLOSED), over: (x, z, dx, dz, k) => walk(x, z, dx, dz, [], k, OPEN2), y: (x) => groundY(x), edges: ALL_EDGES, clear: (x, z) => !inside(x, z),
  };
  /** Rides at it down the street from so far off, presses so far before the rail, and holds the button or not. */
  const go = (v: number, off: number, before: number, held: boolean, see: (k: Shot, me: Rider, b: Board) => void = () => undefined, again?: number) => {
    const me = { x: 0, z: 0, heading: Math.PI }, b = new Board();
    b.geton(v);
    ride(b, me, BOARD.on + 0.05, Math.PI);
    // (Long on the board by now: it is only put here.)
    Object.assign(me, { x: -8 + off, z: 38, heading: Math.PI });
    b.over();
    let pressed = false, sat = 0, fell = 0;
    for (let i = 0; i < 60 * 5; i++) {
      // (At one speed till he presses: so the test says where that was, and nothing else.)
      if (!pressed && (b.state === "glide" || b.state === "push")) b.v = v;
      if (!pressed && me.z <= rail.a[2] + before) (pressed = true), b.hop(), (b.held = held);
      if (again !== undefined && b.state === "grind" && me.z < again && me.z > rail.b[2] - 1) b.hop();
      const k = b.step(me, 1 / 60, Math.PI, 1, coral);
      if (k.state === "grind") sat++;
      if (k.state === "leave") fell++;
      see(k, me, b);
    }
    return { sat, fell, me, b };
  };
  it("knows how high a hop is, as it is drawn", () => {
    for (let t = 0; t < 1.3; t += 0.01) expect(hopUp(t)).toBeCloseTo(hopHeight(t), 6);
    expect(BOARD.grind.sits).toBe(SITS);
  });
  it("he comes down on the rail, slides to its end at his speed, drops off, and never goes through the bench if he does nothing", () => {
    let [was, top] = [null as number | null, 0];
    const seen = new Set<string>();
    const r = go(20, 0.6, 9, true, (k, me) => {
      seen.add(k.state);
      const o = boxOf(bench);
      if (k.state !== "grind" && k.state !== "hop" && k.state !== "drop") expect(me.x > o.x0 && me.x < o.x1 && me.z > o.z0 && me.z < o.z1).toBe(false);
      const high = k.high ?? (k.state === "hop" ? hopUp(k.t) : 0);
      // (Never a jump in height, and on the edge right on it.)
      if (was !== null) expect(Math.abs(high - was), `${k.state} ${k.t.toFixed(2)}`).toBeLessThan(0.36);
      was = high;
      if (k.state === "grind" && k.t > BOARD.grind.draws) {
        expect(me.x).toBeCloseTo(-8, 5);
        expect([rail.a[1] - SITS, bench.a[1] - SITS].some((y) => Math.abs(high - y) < 1e-6)).toBe(true);
        expect(k.speed).toBeCloseTo(20, 1);
      }
      top = Math.max(top, k.line);
    });
    expect([...seen]).toEqual(expect.arrayContaining(["hop", "grind", "drop"]));
    expect(r.fell).toBe(0);
    expect(top).toBeGreaterThanOrEqual(2);
    expect(r.b.shot().line).toBe(0);
  });
  it("a hop off the end of the rail brings him down on the bench: one line", () => {
    let top = 0;
    const names = new Set<string>();
    go(20, 0, 9, false, (k, me) => (k.state === "grind" && names.add(me.z > -8 ? "rail" : "bench"), (top = Math.max(top, k.line))), undefined);
    expect([...names]).toEqual([]);
    const s2 = new Set<string>();
    go(20, 0, 9, true, (k, me) => (k.state === "grind" && s2.add(me.z > -8 ? "rail" : "bench"), (top = Math.max(top, k.line))), 0);
    expect([...s2]).toEqual(["rail", "bench"]);
    expect(top).toBeGreaterThanOrEqual(4);
  });
  it("a slow run-up is enough: along the rail he comes to a run's speed, softly, and the hop off its end reaches the bench", () => {
    let [was, bent] = [12, false];
    go(12, 0, 6, true, (k, me) => {
      if (k.state === "grind") {
        expect(k.speed - was).toBeLessThan(0.6);
        if (k.t > 0.35) expect(k.speed).toBeGreaterThanOrEqual(BOARD.grind.least - 0.01);
        if (me.z < bench.a[2] + 0.5) bent = true;
      }
      was = k.speed;
    }, rail.b[2] + 1.5);
    expect(bent).toBe(true);
  });
  it("is easy with a thumb: a wide window to press in, at every speed, up to five feet off its line", () => {
    for (const v of [14, 17, 20, 25, 30]) for (const off of [-2.4, 0, 2.4, 5]) {
      let [first, last] = [NaN, NaN];
      for (let before = 1; before < 25.5; before += 0.5) if (go(v, off, before, true).sat > 8) ((first = Number.isNaN(first) ? before : first), (last = before));
      // (In seconds: how early or late he may press.)
      expect((last - first) / v, `at ${v}, ${off} off: from ${first} to ${last} ft before it`).toBeGreaterThan(0.3);
    }
  }, 60000);
  it("somebody stands right at the end of the rail: he comes down between the two and still gets away, riding and on foot", () => {
    const kid: Post[] = [{ name: "a kid", x: -7.6, z: rail.b[2] - 2.2, r: 0.9 }];
    const loose: Street["step"] = (x, z, dx, dz, k) => walk(x, z, dx, dz, kid.filter((o) => Math.hypot(o.x - x, o.z - z) > o.r + 0.95), k, OPEN2);
    const s: Street = { ...coral, step: (x, z, dx, dz, k) => walk(x, z, dx, dz, kid, k, CLOSED), over: loose, out: loose, clear: (x, z) => free(x, z, kid, CLOSED), soft: (x, z) => Math.hypot(kid[0]!.x - x, kid[0]!.z - z) < 3.9 };
    let away = 0;
    for (const back of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const me = { x: 0, z: 0, heading: Math.PI }, b = new Board();
      b.geton(20);
      ride(b, me, BOARD.on + 0.05, Math.PI);
      Object.assign(me, { x: -8, z: rail.a[2] + 9 });
      b.over();
      b.hop();
      b.held = true;
      ride(b, me, 1.75, Math.PI, s);
      b.held = false;
      const [ax, az] = [me.x, me.z], k = pressing();
      expect(az).toBeLessThan(2);
      let far = 0;
      for (let i = 0; i < 60 * 4; i++) {
        if (b.riding) b.step(me, 1 / 60, back, 1, s);
        else [me.x, me.z] = press(k, me.x, me.z, back, 17, 1 / 60, (x, z, dx, dz, q) => (free(x, z, kid, CLOSED) ? s.step : loose)(x, z, dx, dz, q));
        far = Math.max(far, Math.hypot(me.x - ax, me.z - az));
      }
      if (far > 6) away++;
    }
    // (Two of the four may be square into the rail and the parked scooter: there he only stands.)
    expect(away).toBeGreaterThanOrEqual(2);
  });
  it("pressed early at a run he is still carried onto it", () => {
    for (const before of [8, 12, 15]) expect(go(15, 1.5, before, true).sat, `${before} ft before it`).toBeGreaterThan(8);
  });
  it("a crooked run-up is good enough: twenty degrees off and four feet beside it he still lands on it, and never with a jolt sideways", () => {
    for (const [off, crooked] of [[4, 0.35], [-3, 0.35], [4, -0.35], [2, -0.35]] as const) {
      const me = { x: 0, z: 0, heading: Math.PI }, b = new Board();
      b.geton(20);
      ride(b, me, BOARD.on + 0.05, Math.PI);
      Object.assign(me, { x: -8 + off, z: rail.a[2] + 11, heading: Math.PI + crooked });
      b.over();
      b.hop();
      b.held = true;
      let [sat, was, most] = [0, me.heading, 0];
      ride(b, me, 1.4, Math.PI + crooked, coral, 1, (k) => (k.state === "grind" && sat++, (most = Math.max(most, Math.abs(me.heading - was))), (was = me.heading)));
      expect(sat, `${off} beside, ${crooked} round`).toBeGreaterThan(10);
      expect(most).toBeLessThan(0.12);
    }
  });
  it("somebody brushing against him doesn't let him through a bench", () => {
    const at = { x: 0, z: 0 }, me = { x: -8, z: bench.a[2] + 14, heading: Math.PI }, b = new Board();
    // (She walks along beside him, touching him all the way.)
    const her = (): Post[] => [{ name: "somebody", x: at.x + 1.7, z: at.z, r: 0.9 }], free2 = (x: number, z: number) => free(x, z, her(), CLOSED);
    const s: Street = { ...coral, step: (x, z, dx, dz, k) => walk(x, z, dx, dz, her(), k, CLOSED), out: (x, z, dx, dz, k) => walk(x, z, dx, dz, [], k, CLOSED), clear: free2 };
    b.geton(17);
    for (let i = 0; i < 60 * 4; i++) {
      Object.assign(at, me);
      b.step(me, 1 / 60, Math.PI, 1, s);
      const o = boxOf(bench);
      expect(me.x > o.x0 && me.x < o.x1 && me.z > o.z0 && me.z < o.z1).toBe(false);
    }
  });
  it("without the button he is not taken, and nothing keeps him there; crossing it he is not turned along it", () => {
    for (const before of [3, 6, 9, 14, 20]) {
      const r = go(22, 0.4, before, false);
      expect(r.sat).toBe(0);
    }
    const me = { x: 4, z: 5, heading: -Math.PI / 2 }, b = new Board();
    b.geton(20);
    b.held = true;
    ride(b, me, BOARD.on + 0.05, -Math.PI / 2, OPEN);
    Object.assign(me, { x: 4, z: 5 });
    b.over();
    b.hop();
    ride(b, me, 1.2, -Math.PI / 2, coral, 1, (k) => expect(k.state).not.toBe("grind"));
    expect(inside(me.x, me.z)).toBe(false);
    expect(me.x).toBeLessThan(-9);
  });
});

describe("the street under him", () => {
  const kerb: Street = { ...OPEN, y: (_, z) => (z > 60 && z < 100 ? 0.5 : 0) };
  it("a kerb slows him, up more than down, and never stops him", () => {
    const { b, me } = on(17);
    const seen: [boolean, number, number][] = [];
    let [was, least] = [0, 99];
    ride(b, me, 7, 0, kerb, 1, (k, t) => {
      if (k.kerb < 0.01) seen.push([k.kerbUp, was, k.speed]);
      if (t > 1) least = Math.min(least, k.speed);
      was = k.speed;
    });
    expect(seen.map((s) => s[0])).toEqual([true, false]);
    expect(seen[0]![2] / seen[0]![1]).toBeLessThan(seen[1]![2] / seen[1]![1]);
    expect(least).toBeGreaterThan(8);
  });
  it("straight at a bench or a hydrant he pulls up before it, and held on into it steps off; on again he gets away", () => {
    const bench = { x0: -3, x1: 3, z0: 60, z1: 62 };
    const at: Street = {
      step: (x, z, dx, dz) => (z + dz > bench.z0 - 0.95 && z + dz < bench.z1 + 0.95 && Math.abs(x + dx) < 3.95 ? [x, z] : [x + dx, z + dz]), y: () => 0,
    };
    for (const v of [6, 17, 30]) {
      const { b, me } = on(v), least = { v: v };
      let [was, worst] = [v, 0];
      ride(b, me, 6, 0, at, 1, (k) => ((worst = Math.max(worst, was - k.speed)), (was = k.speed), (least.v = k.speed), expect(k.hit).toBe(false)));
      expect(["leave", "off"]).toContain(b.state);
      expect(me.z).toBeGreaterThan(55);
      expect(me.z).toBeLessThan(59.1);
      // (Softly: no more in one picture than the tail takes.)
      expect(worst).toBeLessThan(1.3);
      ride(b, me, 1.5, null, at);
      b.geton(0);
      ride(b, me, 4, Math.PI, at);
      expect(me.z).toBeLessThan(45);
    }
  });
  it("off at a wall and on again elsewhere, heading the same way: he rides", () => {
    const wall: Street = { step: (x, z, dx, dz) => (z + dz > 61 && z + dz < 62 ? [x, z] : [x + dx, z + dz]), y: () => 0 };
    const { b, me } = on(17);
    ride(b, me, 6, 0, wall);
    ride(b, me, 1.5, null, wall);
    Object.assign(me, { x: 0, z: 0 });
    b.geton(0);
    ride(b, me, 3, 0, wall);
    expect(me.z).toBeGreaterThan(15);
  });
  it("creeping over one he keeps going too", () => {
    const { b, me } = on(6, { x: 0, z: 58, heading: 0 });
    ride(b, me, 4, 0, kerb, 0.1);
    expect(me.z).toBeGreaterThan(63);
  });
  const coral = (more: readonly Post[] = []): Street => ({
    step: (x, z, dx, dz, keep) => walk(x, z, dx, dz, more, keep), y: (x) => groundY(x),
    soft: (x, z) => [...STREET.posts, ...more].some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 3),
  });
  it("straight at a wall he pulls up and, held on into it, steps off; at a flat angle he slides along it and rolls on", () => {
    const at = on(17, { x: 0, z: 30, heading: -Math.PI / 2 });
    let was = 17;
    ride(at.b, at.me, 4, -Math.PI / 2, coral(), 1, (k) => {
      // (Softly: the tail, and not the wall. The curb on the way is a curb.)
      if (k.kerb > 0.02) expect(was - k.speed).toBeLessThan(1.3);
      was = k.speed;
    });
    expect(["leave", "off"]).toContain(at.b.state);
    expect(at.me.x).toBeLessThan(-20);
    // (Two seconds along the fronts with the thumb a good way into them.)
    const by = on(17, { x: -18, z: 34, heading: Math.PI });
    let least = 99;
    ride(by.b, by.me, 1.2, Math.PI + 0.5, coral(), 1, (k, t) => t > 0.3 && (least = Math.min(least, k.speed)));
    expect(by.b.riding).toBe(true);
    expect(least).toBeGreaterThan(8);
    expect(by.me.z).toBeLessThan(20);
  });
  it("nobody he meets takes him off or stops him: he goes round", () => {
    for (let off = -1.6; off <= 1.6; off += 0.2) {
      const who: Post[] = [{ name: "somebody", x: off, z: -20, r: 0.9 }], r = on(17, { x: 0, z: 25, heading: Math.PI });
      let least = 99;
      ride(r.b, r.me, 3, Math.PI, coral(who), 1, (k, t) => t > 0.5 && (least = Math.min(least, k.speed)));
      expect(r.b.riding, `off by ${off.toFixed(1)}`).toBe(true);
      expect(least).toBeGreaterThan(8);
      expect(r.me.z).toBeLessThan(-26);
    }
  });
});

/** Every street, as the pages have them. */
const hoops = (m: typeof HOOPS_ST) => {
  const w = walksOn(m);
  return { b: m.bounds, free: (x: number, z: number) => w.free(x, z), s: { step: (x, z, dx, dz, k) => w.walk(x, z, dx, dz, [], k), y: m.y, soft: (x, z) => m.posts.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 3) } as Street };
};
const field = { b: FIELD_GROUND.bounds, free: (x: number, z: number) => free(x, z, [], FIELD_GROUND), s: { step: (x, z, dx, dz, k) => walk(x, z, dx, dz, [], k, FIELD_GROUND), y: () => 0, soft: (x, z) => FIELD_GROUND.posts.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 3) } as Street };
const STREETS = {
  "Coral Street": { b: BOUNDS, free: (x: number, z: number) => free(x, z), s: { step: (x, z, dx, dz, k) => walk(x, z, dx, dz, [], k), y: (x) => groundY(x), soft: (x, z) => STREET.posts.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 3) } as Street },
  "Hoops Street": hoops(HOOPS_ST), "Gym Street": hoops(GYM_ST), "the football part": field,
};
describe("never stuck, at twice the speed of a run", () => {
  for (const [name, { b: B, free: may, s }] of Object.entries(STREETS))
    it(`${name}: from full speed into every corner, he is in no wall, and gets away again`, () => {
      const bad: string[] = [];
      let tried = 0;
      // (Coral Street every four or five feet; the bigger ones as many places in all, further apart.)
      const wide = Math.max(1, Math.sqrt(((B.x1 - B.x0) * (B.z1 - B.z0)) / 7000));
      for (let x = B.x0 + 1; x < B.x1; x += 3.7 * wide)
        for (let z = B.z0 + 1; z < B.z1; z += 5.3 * wide) {
          if (!may(x, z)) continue;
          for (let i = 0; i < 12; i++) {
            const way = (i * Math.PI) / 6 + 0.07, me = { x, z, heading: way }, b = new Board();
            tried++;
            b.geton(30);
            for (let k = 0; k < 75; k++) if ((b.step(me, 1 / 30, way, 1, s), !may(me.x, me.z))) (bad.push(`in a wall at ${me.x.toFixed(1)},${me.z.toFixed(1)}`), (k = 99));
            // (Now the thumb goes some other way: he is gone from there.)
            const [ax, az] = [me.x, me.z];
            let far = 0;
            for (const back of [Math.PI, Math.PI / 2, -Math.PI / 2]) {
              const you = { ...me }, on2 = b.riding ? new Board() : null, k2 = pressing();
              on2?.geton(0);
              for (let k = 0; k < 90 && far < 6; k++) {
                if (on2?.riding) on2.step(you, 1 / 30, way + back, 1, s);
                else [you.x, you.z] = press(k2, you.x, you.z, way + back, 17, 1 / 30, s.step);
                far = Math.max(far, Math.hypot(you.x - ax, you.z - az));
              }
            }
            if (far < 6) bad.push(`stuck at ${ax.toFixed(1)},${az.toFixed(1)} from ${x.toFixed(1)},${z.toFixed(1)} way ${i * 30}: ${far.toFixed(1)} ft`);
          }
        }
      expect(tried).toBeGreaterThan(300);
      expect(bad.slice(0, 8), `${bad.length} of ${tried}`).toEqual([]);
    }, 180000);
  it("held into a corner he does not shake there on the board: he rides on, or he is off it", () => {
    const bad: string[] = [], s = STREETS["Coral Street"].s;
    for (let x = BOUNDS.x0 + 1; x < BOUNDS.x1; x += 3.7)
      for (let z = BOUNDS.z0 + 1; z < BOUNDS.z1; z += 5.3)
        for (let i = 0; i < 12; i++) {
          if (!free(x, z)) continue;
          const way = (i * Math.PI) / 6 + 0.07, me = { x, z, heading: way }, b = new Board();
          b.geton(30);
          ride(b, me, 6, way, s, 1, undefined, 1 / 30);
          const [ax, az] = [me.x, me.z];
          ride(b, me, 1.5, way, s, 1, undefined, 1 / 30);
          if (b.riding && b.state !== "stand" && b.state !== "leave" && Math.hypot(me.x - ax, me.z - az) < 1) bad.push(`${ax.toFixed(1)},${az.toFixed(1)} way ${i * 30} ${b.state} ${b.v.toFixed(1)}`);
        }
    expect(bad.slice(0, 8), `${bad.length}`).toEqual([]);
  }, 180000);
});

describe("the camera", () => {
  it("comes in for a wall as ever on foot, and never with a jerk on the board", () => {
    expect(follows(19, 6, 1 / 60, false)).toBeCloseTo(19 - 13 * (7 / 60), 6);
    expect(19 - follows(19, 6, 1 / 60, true)).toBeCloseTo(0.2, 6);
    expect(follows(18.9, 18.8, 1 / 60, true)).toBeCloseTo(follows(18.9, 18.8, 1 / 60, false), 6);
    expect(follows(10, 19, 1 / 60, true)).toBe(follows(10, 19, 1 / 60, false));
  });
  it("is as on foot up to a run, then further back, lower and wider, and never jumps", () => {
    expect(sees(0)).toEqual({ back: 0, down: 0, wide: 0 });
    expect(sees(17)).toEqual({ back: 0, down: 0, wide: 0 });
    expect(sees(30).back).toBeGreaterThan(3);
    expect(sees(30).wide).toBeGreaterThan(4);
    const e = new Sees();
    let [was, v] = [0, 17];
    for (let i = 0; i < 180; i++) {
      // (As fast as he gets going, and as fast as the tail stops him.)
      v = i < 90 ? Math.min(30, v + 21 / 60) : Math.max(0, v - 56 / 60);
      const k = e.step(1 / 60, v);
      expect(Math.abs(k.back - was)).toBeLessThan(0.35);
      was = k.back;
    }
  });
});
