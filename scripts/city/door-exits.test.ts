import { describe, expect, it } from "vitest";
import { goesIn, OUT_AT } from "./drip-shop";
import * as THREE from "three";
import { FIELD_GROUND, goesInLot, LOT_OUT, SEAT as FIELD_SEAT } from "./football-map";
import { BIN, CAGE_VIEW, GYM_ST, HOOPS_ST, outOf, walksOn } from "./hoops-walk";
import { Ground2, standing } from "./solids";
import { hoopsThings } from "./street-things";
import { BODY, CAM, outView, putAt, ROOMS, roomAt, SEAT, STICK, STREET, free, goes, press, pressing, QUEUE, turnTo, walk, type Ground } from "./walk-map";
import { across, comesOut, MEET } from "./town";
import { backOf, camOf, type Seat } from "./you-walk";

/** Where a point lands in the picture of a phone lying down (874 x 402, 38 degrees high): -1..1 is inside. */
function seen(c: { from: number[]; to: number[] }, p: number[]) {
  const sub = (a: number[], b: number[]) => [a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!];
  const dot = (a: number[], b: number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
  const unit = (a: number[]) => a.map((n) => n / Math.hypot(...a));
  const f = unit(sub(c.to, c.from)), r = unit([-f[2]!, 0, f[0]!]), up = [r[1]! * f[2]! - r[2]! * f[1]!, r[2]! * f[0]! - r[0]! * f[2]!, r[0]! * f[1]! - r[1]! * f[0]!];
  const d = sub(p, c.from), z = dot(d, f), t = Math.tan((19 * Math.PI) / 180);
  return { u: dot(d, r) / (z * t * (874 / 402)), v: dot(d, up) / (z * t), z };
}
/** A second after he comes out: the camera has eased to where it stands. His head and feet are in, and nothing solid is between. */
function whole(x: number, z: number, yaw: number, seat: Seat) {
  const back = CAM.back + (backOf(x, z, yaw, seat) - CAM.back) * (1 - Math.exp(-7));
  const c = camOf(x, 0, z, yaw, 0, back, seat);
  for (const y of [0, 6.4]) {
    const s = seen(c, [x, y, z]);
    expect(s.z).toBeGreaterThan(3);
    expect(Math.abs(s.u)).toBeLessThan(0.9);
    expect(Math.abs(s.v)).toBeLessThan(0.97);
  }
  for (let k = 0; k < 0.9; k += 0.03) expect(seat.tall(c.from[0]! + (x - c.from[0]!) * k, c.from[2]! + (z - c.from[2]!) * k), `solid ${k.toFixed(2)} of the way`).toBe(false);
}

/** Five feet and more from where he was put: straight away from the door, and along its front (one way may end at the street's edge). */
function leaves(x: number, z: number, way: number, g: Ground) {
  const [away, left, right] = [0, Math.PI / 2, -Math.PI / 2].map((turn) => {
    const [ex, ez] = walk(x, z, Math.sin(way + turn) * 7, Math.cos(way + turn) * 7, [], { side: 0 }, g);
    return Math.hypot(ex - x, ez - z);
  });
  expect(away).toBeGreaterThanOrEqual(5);
  expect(Math.max(left!, right!)).toBeGreaterThanOrEqual(5);
  expect(Math.min(left!, right!)).toBeGreaterThanOrEqual(4);
}

describe("out of every door", () => {
  const doors = { "DRIP SHOP": OUT_AT, ...ROOMS } as Record<string, readonly [number, number, number]>;
  for (const [name, [x, z]] of Object.entries(doors))
    it(`${name}: he stands free, can walk off, and is whole in the picture`, () => {
      expect(free(x, z)).toBe(true);
      expect([0, 1, 2, 3, 4, 5, 6, 7].filter((i) => free(x + Math.sin((i * Math.PI) / 4) * 0.8, z + Math.cos((i * Math.PI) / 4) * 0.8)).length).toBeGreaterThanOrEqual(5);
      whole(x, z, outView(name), SEAT);
    });
  for (const [name, [x, z, way]] of Object.entries(doors))
    it(`${name}: five feet away and nothing holds him`, () => leaves(x, z, way, STREET));
  /** The thumb up for a second, as the picture looks from there. */
  const up = (x: number, z: number, yaw: number) => {
    const way = goes({ x: 0, y: 1 }, camOf(x, 0, z, yaw, 0, backOf(x, z, yaw, SEAT), SEAT).seen), k = pressing();
    let [ex, ez] = [x, z], inn = false;
    for (let i = 0; i < 60; i++) {
      [ex, ez] = press(k, ex, ez, way, STICK.run, 1 / 60, (a, b, dx, dz, keep) => walk(a, b, dx, dz, [], keep));
      inn ||= Math.hypot(ex - x, ez - z) < 8 && (goesIn(ex, ez, way, true) || roomAt(ex, ez, way, true) !== null);
    }
    return { far: Math.hypot(ex - x, ez - z), inn };
  };
  for (const [name, [x, z, way]] of Object.entries(doors))
    it(`${name}: the first push up leads him away, not back in or into the wall`, () => {
      const a = up(x, z, outView(name));
      expect(a.inn).toBe(false);
      expect(a.far).toBeGreaterThan(9);
      // (He faces the street, and the picture looks no more than a right angle off that.)
      expect(Math.sin(way)).toBeGreaterThan(0.6);
      expect(Math.abs(turnTo(way, outView(name)))).toBeLessThan(Math.PI / 2);
    });
  it("back from the other parts: free, and off at once, wherever he crossed", () => {
    for (const from of ["hoops", "field"] as const)
      for (let x = -20; x <= 20; x += 1) {
        const at = across(comesOut(from, "coral", x));
        expect(free(at, MEET.coral.into), `${from} ${x}`).toBe(true);
        expect(up(at, MEET.coral.into, Math.PI).far, `${from} ${x}`).toBeGreaterThan(9);
      }
  });
  it("back from Hoops Street after dark: straight on, past the queue at Lou's, wherever he crossed", () => {
    const who = Object.entries(QUEUE).map(([name, [x, z]]) => ({ name, x, z, r: 1.1 }));
    // (Lou's stand as its meshes lie on the ground.)
    const g: Ground = { ...STREET, boxes: [...STREET.boxes.filter((b) => b.name !== "Lou's stand"), { name: "Lou's stand", x0: 14.5, x1: 27.5, z0: -5.2, z1: 6.6 }] };
    for (let x = 3; x <= 11; x += 0.5) {
      const k = pressing();
      let [px, pz] = [x, MEET.coral.into as number];
      for (let i = 0; i < 240; i++) [px, pz] = press(k, px, pz, Math.PI, STICK.run, 1 / 60, (a, b, dx, dz, keep) => walk(a, b, dx, dz, who, keep, g));
      expect(pz, `from ${x}`).toBeLessThan(-10);
    }
  });
  it("somebody standing right where he comes out: he is put beside them", () => {
    for (const [name, [x, z]] of Object.entries(doors)) {
      const who = [{ name: "somebody", x: x + 0.3, z, r: 1.1 }], [px, pz] = putAt(x, z, who);
      expect(free(x, z, who)).toBe(false);
      expect(free(px, pz, who), name).toBe(true);
      expect(Math.hypot(px - x, pz - z), name).toBeLessThan(2 * BODY + 1.5);
      expect(putAt(x, z)).toEqual([x, z]);
    }
  });
  it("THE CAGE: whole in the picture, the fence not between", () => {
    const map = walksOn(HOOPS_ST);
    whole(HOOPS_ST.doors[0]!.x, HOOPS_ST.doors[0]!.z, CAGE_VIEW, map.seat);
  });
});

describe("put down on the other three streets", () => {
  type Step = (x: number, z: number, dx: number, dz: number, keep: { side: number; clear?: number }) => [number, number];
  const run = (x: number, z: number, way: number, secs: number, step: Step): [number, number] => {
    const k = pressing();
    for (let i = 0; i < secs * 60; i++) [x, z] = press(k, x, z, way, STICK.run, 1 / 60, step);
    return [x, z];
  };
  /** How far the thumb held up for a second takes him, as the picture looks from there. */
  const up = (x: number, z: number, yaw: number, seat: Seat, step: Step) => {
    const [ex, ez] = run(x, z, goes({ x: 0, y: 1 }, camOf(x, 0, z, yaw, 0, backOf(x, z, yaw, seat), seat).seen), 1, step);
    return Math.hypot(ex - x, ez - z);
  };
  for (const [street, m] of Object.entries({ "Hoops Street": HOOPS_ST, "Gym Street": GYM_ST })) {
    const map = walksOn(m), step: Step = (x, z, dx, dz, keep) => map.walk(x, z, dx, dz, [], keep);
    for (const d of m.doors)
      it(`${street}, ${d.name}: wherever in its ring he went in, he comes out free, whole in the picture, and up leads away`, () => {
        // (He is not moved: he comes out where he stood.)
        for (let dx = -4; dx <= 4; dx += 2)
          for (let dz = -4; dz <= 4; dz += 2) {
            const [x, z] = [d.x + dx, d.z + dz];
            if (Math.hypot(dx, dz) >= d.r || !map.free(x, z)) continue;
            const { heading, yaw } = outOf(d.id);
            expect(up(x, z, yaw, map.seat, step), `${x},${z}`).toBeGreaterThan(9);
            expect(Math.abs(turnTo(heading, yaw))).toBeLessThan(Math.PI / 2);
          }
        whole(d.x, d.z, outOf(d.id).yaw, map.seat);
      });
  }
  it("round the corner, and from Coral Street: free, and off at once", () => {
    for (const m of [HOOPS_ST, GYM_ST])
      for (const e of m.exits) {
        const to = e.to === "gym" ? GYM_ST : HOOPS_ST, map = walksOn(to), [x, z, way] = e.at;
        expect(map.free(x, z)).toBe(true);
        expect(up(x, z, way, map.seat, (a, b, dx, dz, keep) => map.walk(a, b, dx, dz, [], keep)), e.to).toBeGreaterThan(9);
      }
    const hoops = walksOn(HOOPS_ST);
    for (let x = -20; x <= 20; x += 1) {
      const at = across(x);
      expect(hoops.free(at, MEET.hoops.into)).toBe(true);
      expect(up(at, MEET.hoops.into, Math.PI, hoops.seat, (a, b, dx, dz, keep) => hoops.walk(a, b, dx, dz, [], keep)), `hoops ${x}`).toBeGreaterThan(9);
      expect(free(at, MEET.field.into, [], FIELD_GROUND)).toBe(true);
      expect(up(at, MEET.field.into, Math.PI, FIELD_SEAT, (a, b, dx, dz, keep) => walk(a, b, dx, dz, [], keep, FIELD_GROUND)), `field ${x}`).toBeGreaterThan(9);
    }
  });
  it("THE LOT: free, whole in the picture, and up leads down the street and not back in", () => {
    const { x, z, heading } = LOT_OUT;
    expect(free(x, z, [], FIELD_GROUND)).toBe(true);
    whole(x, z, heading, FIELD_SEAT);
    expect(up(x, z, heading, FIELD_SEAT, (a, b, dx, dz, keep) => walk(a, b, dx, dz, [], keep, FIELD_GROUND))).toBeGreaterThan(9);
    expect(goesInLot(x, z, heading, true)).toBe(false);
  });
  it("Hoops Street's pavement by the Cage: past the bin, the student at the rack, the bench and the bush, from every side", async () => {
    // What stands about, as the street draws it, laid on the ground; and the two who are always there.
    const all = new THREE.Group(), mat = new THREE.MeshBasicMaterial();
    const put = (w: number, h: number, d: number, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      all.add(m);
    };
    await hoopsThings({
      slab: (x0, x1, y0, y1, z0, z1) => put(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2),
      bar: (a, b, r) => put(Math.abs(a[0] - b[0]) + 2 * r, Math.abs(a[1] - b[1]) + 2 * r, Math.abs(a[2] - b[2]) + 2 * r, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2),
      ball: (x, y, z, r) => put(2 * r, 2 * r, 2 * r, x, y, z),
    });
    const b = HOOPS_ST.bounds, g = new Ground2({ x0: b.x0 - 4, x1: b.x1 + 4, z0: b.z0 - 4, z1: b.z1 + 4 });
    standing(all, g);
    const map = walksOn({ ...HOOPS_ST, boxes: [...HOOPS_ST.boxes, ...g.boxes()] });
    const who = [[20.4, -28], [22.2, -40]].map(([x, z]) => ({ name: "somebody", x: x!, z: z!, r: 0.9 }));
    expect(HOOPS_ST.posts.some((p) => p.x === BIN.x && p.z === BIN.z)).toBe(true);
    // (Always straight at the place, as somebody does who doesn't look: that is how one was caught at the bin, at the ball that lay out there, and at the bush.)
    for (const [tx, tz] of [[25.5, -31], [20, -71], [25, -63]] as const)
      for (const [sx, sz] of [[0, 25], [0, -20], [0, -50], [0, -90], [20, -50], [20, -80], [20, 0]] as const) {
        const k = pressing();
        let [x, z] = [sx, sz] as [number, number];
        for (let i = 0; i < 1200 && Math.hypot(tx - x, tz - z) >= 1; i++) [x, z] = press(k, x, z, Math.atan2(tx - x, tz - z), STICK.run, 1 / 60, (a, c, dx, dz, keep) => map.walk(a, c, dx, dz, who, keep));
        expect(Math.hypot(tx - x, tz - z), `${sx},${sz} to ${tx},${tz}: ${x.toFixed(1)},${z.toFixed(1)}`).toBeLessThan(1);
      }
  });
});
