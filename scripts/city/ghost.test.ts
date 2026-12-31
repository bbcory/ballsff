import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { Shades } from "./fewer";
import { bars, BESIDE, BIG, covers, FADE, fades, ghostAt, ghostly, ghostStep, goes, goesWith, pieces, thingGoes, THINGS, wholeAt, goneBody, wholeBody } from "./ghost";
import { wholes } from "./whole";

const EYE = { x: 0, y: 7, z: 0 }, HIM = { x: 0, y: 3.2, z: -14 };
/** Somebody with all sorts of things on them, as the street has them. */
function dad() {
  const root = new THREE.Group();
  const add = (m: THREE.Material, x: number, y: number) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), m);
    o.position.set(x, y, 0);
    root.add(o);
    return o;
  };
  const all = [new THREE.MeshStandardMaterial(), new THREE.MeshStandardMaterial({ transparent: true }), new THREE.MeshBasicMaterial(), new THREE.ShaderMaterial({ vertexShader: "void main() { gl_Position = vec4(0.0); }", fragmentShader: "void main(){ gl_FragColor = vec4(1.0); }" })];
  all.forEach((m, i) => add(m, i * 0.4, 1 + i));
  return { root, all };
}
/** What each of his materials is told: its shader's own number. */
const told = (m: THREE.Material) => {
  const sh = { uniforms: {} as Record<string, { value: number }>, vertexShader: "void main() { }", fragmentShader: "void main() { gl_FragColor = vec4(1.0); }" };
  m.onBeforeCompile(sh as never, null as never);
  return sh;
};

describe("near the lens somebody is there or not, never a part of them", () => {
  it("everything of theirs reads the one number, whatever it is painted with", () => {
    const { root, all } = dad();
    ghostly(root);
    const got = all.map(told);
    for (const sh of got) {
      expect(sh.uniforms["uWhole"]).toBe(got[0]!.uniforms["uWhole"]);
      // (Solid paint is laid on as glass by that number, no dots; paint that was see-through keeps the weave.)
      expect(sh.fragmentShader).toContain((all[got.indexOf(sh)]!.blending === THREE.CustomBlending ? goneBody : wholeBody)("uWhole"));
      // (Nothing else decides about a dot: not where it is.)
      expect(sh.fragmentShader).not.toContain("uGhost");
    }
    expect(all.map((m) => m.blending === THREE.CustomBlending)).toEqual([true, false, true, true]);
    ghostAt(HIM.x, HIM.y - 3.2, HIM.z);
    root.position.set(20, 0, -5);
    ghostStep(EYE, 1);
    expect([all[0]!.blendAlpha, all[0]!.transparent, all[0]!.blending]).toEqual([1, false, THREE.NoBlending]);
    root.position.set(1, 0, -1);
    ghostStep(EYE, FADE / 2);
    expect([all[0]!.blendAlpha, all[0]!.transparent, all[0]!.blending]).toEqual([0.5, true, THREE.CustomBlending]);
    {
    }
  });
  for (const side of [2, 4, 6, 8])
    it(`walking past ${side} feet from the lens: goes once, comes back once, half there only while it changes`, () => {
      const { root, all } = dad(), dt = 1 / 60;
      ghostly(root);
      const k = told(all[0]!).uniforms["uWhole"]!;
      ghostAt(HIM.x, HIM.y - 3.2, HIM.z);
      let [between, turns, last, least] = [0, 0, 1, 1];
      for (let z = 20; z > -34; z -= 4.5 * dt) {
        root.position.set(side, 0, z);
        ghostStep(EYE, dt);
        const v = k.value, d = Math.hypot(side, z);
        least = Math.min(least, v);
        if (v > 0 && v < 1) between += dt;
        // (By the time any of them could touch the lens nothing is left of them.)
        if (d < BESIDE - 4.5 * (FADE + 2 * dt)) expect(v).toBe(0);
        if ((v === 0 || v === 1) && v !== last) (turns++, (last = v));
      }
      expect(k.value).toBe(1);
      expect(turns).toBe(side < BESIDE ? 2 : least < 1 ? 2 : 0);
      expect(between).toBeLessThan(2 * FADE + 6 * dt);
    });
  it("standing on the very edge nobody flickers", () => {
    let [was, turns] = [false, 0];
    for (let i = 0; i < 400; i++) {
      const now = goes({ x: BESIDE + 0.25 * Math.sin(i), y: 0, z: 0.1 }, { ...EYE, y: 5 }, HIM, was);
      turns += +(now !== was);
      was = now;
    }
    expect(turns).toBeLessThanOrEqual(1);
  });
  it("between the lens and him they go, beside him, behind him and up on a balcony they stay", () => {
    expect(goes({ x: 0.5, y: 0, z: -9 }, EYE, HIM, false)).toBe(true);
    for (const p of [{ x: 5, y: 0, z: -9 }, { x: 1.5, y: 0, z: -13.5 }, { x: 0, y: 0, z: -18 }, { x: 0, y: 14, z: -9 }]) expect(goes(p, EYE, HIM, false), JSON.stringify(p)).toBe(false);
  });
  it("about a quarter of a second from all to nothing", () => {
    let [k, t] = [1, 0];
    while (k > 0) (k = fades(k, true, 1 / 60)), (t += 1 / 60);
    expect(t).toBeGreaterThan(0.15);
    expect(t).toBeLessThan(0.27);
  });
  it("what somebody pushes along, or has on their lap, is as much there as they are", () => {
    const { root, all } = dad(), truck = new THREE.Group(), steel = new THREE.ShaderMaterial();
    truck.add(new THREE.Mesh(new THREE.BoxGeometry(1, 4, 1), steel));
    ghostly(root);
    const tell = goesWith(truck), its = told(steel).uniforms["uWhole"]!, theirs = told(all[0]!).uniforms["uWhole"]!;
    const lap = pieces([[-0.8, 0.8, 2, 3.4, 4.6, 5.1]]), at = () => (THINGS.value.image.data as Uint8Array)[lap.first[0]! * 4]! / 255;
    root.position.set(0, 0, 5);
    ghostAt(HIM.x, 0, HIM.z);
    // (The lens comes up to them from behind, over them, and away.)
    const some = new Set<string>();
    for (let z = 20; z > -12; z -= 0.12) {
      ghostStep({ x: 0.3, y: 5, z }, 1 / 60);
      tell(root.position.x, root.position.z);
      expect(its.value).toBe(theirs.value);
      expect(at()).toBeCloseTo(theirs.value, 2);
      some.add(theirs.value === 0 ? "gone" : theirs.value === 1 ? "there" : "between");
    }
    expect([...some].sort()).toEqual(["between", "gone", "there"]);
    lap.free();
  });
  it("their dark on the ground goes along", () => {
    const { root } = dad(), street = new THREE.Group(), dark = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial());
    dark.userData["shade"] = true;
    street.add(root, dark);
    ghostly(root);
    const shades = new Shades(street), one = street.children.at(-1) as THREE.InstancedMesh;
    ghostAt(HIM.x, 0, HIM.z);
    for (const [z, many] of [[-40, 1], [-2, 0]] as const) {
      root.position.set(60, 0, z), dark.position.set(60, 0, z);
      if (!many) root.position.x = dark.position.x = 1;
      for (let i = 0; i < 40; i++) ghostStep(EYE, 1 / 60);
      shades.sync();
      expect(wholeAt(dark.position.x, z)).toBe(many);
      expect(one.count).toBe(many);
    }
  });
});

describe("a bench is one thing", () => {
  const box = (x: number, y: number, z: number, w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d).toNonIndexed().translate(x, y, z);
  const draw = (...g: THREE.BufferGeometry[]) => {
    const all = new THREE.BufferGeometry();
    all.setAttribute("position", new THREE.Float32BufferAttribute(g.flatMap((o) => [...o.getAttribute("position").array]), 3));
    return new THREE.Mesh(all, new THREE.ShaderMaterial({ uniforms: { uThings: THINGS } }));
  };
  it("boards in one draw and legs in another have one number; the house, the pavement and the bench next to it another or none", async () => {
    const bench = (z: number) => [[box(0, 1.6, z, 5, 0.2, 1.4), box(0, 2.6, z - 0.7, 5, 0.8, 0.2), box(0, 2, z - 0.7, 0.2, 1, 0.2)], [box(-2, 0.75, z, 0.2, 1.5, 1), box(2, 0.75, z, 0.2, 1.5, 1)]] as const;
    const [a, b] = [bench(0), bench(12)], street = new THREE.Group();
    const top = draw(...a[0], ...b[0], box(-20, 15, 0, 12, 30, 60)), legs = draw(...a[1], ...b[1], box(0, -0.1, 0, 40, 0.2, 80));
    street.add(top, legs);
    const free: (() => void)[] = [];
    await wholes(street, (o) => free.push(() => o.dispose()));
    const of = (m: THREE.Mesh, i: number) => m.geometry.getAttribute("aThing").getX(i * 36);
    const one = of(top, 0), two = of(top, 3);
    expect(one).toBeGreaterThan(0);
    expect(two).toBeGreaterThan(0);
    expect(two).not.toBe(one);
    expect([of(top, 1), of(top, 2), of(legs, 0), of(legs, 1)]).toEqual([one, one, one, one]);
    expect([of(top, 6), of(legs, 4)]).toEqual([0, 0]);
    // All of it by the one number, near the lens and away from it.
    const at = () => (THINGS.value.image.data as Uint8Array)[one * 4];
    ghostAt(0, 0, -12);
    for (let i = 0; i < 30; i++) ghostStep({ x: 0, y: 5, z: 3 }, 1 / 60);
    expect(at()).toBe(0);
    ghostAt(0, 0, 60);
    for (let i = 0; i < 30; i++) ghostStep({ x: 0, y: 6, z: 46 }, 1 / 60);
    expect(at()).toBe(255);
    free.forEach((f) => f());
  });
  it("a lamp's head, a basket of flowers and a palm's crown go with their pole, a wire over the street and a balcony don't", async () => {
    const m = draw(
      box(0, 9, 0, 0.4, 18, 0.4), box(1.5, 17.5, 0, 3, 0.2, 0.2), box(2.8, 17, 0, 0.8, 0.9, 0.8), box(-0.9, 10, 0.4, 1.4, 1.8, 0.02),
      box(12, 14, 0, 1.2, 28, 1.2), box(12, 27, 0, 24, 5, 24),
      box(6, 17.9, 0, 60, 0.02, 0.02), box(-12, 14, 0, 4, 3, 8),
    ), street = new THREE.Group();
    street.add(m);
    const free: (() => void)[] = [];
    await wholes(street, (o) => free.push(() => o.dispose()));
    const of = Array.from({ length: 8 }, (_, i) => m.geometry.getAttribute("aThing").getX(i * 36));
    expect(of[0]).toBeGreaterThan(0);
    expect(of.slice(1, 4)).toEqual([of[0], of[0], of[0]]);
    expect(of[4]).toBeGreaterThan(0);
    expect(of[4]).not.toBe(of[0]);
    expect(of[5]).toBe(of[4]);
    expect(of.slice(6)).toEqual([0, 0]);
    free.forEach((f) => f());
  });
  it("a trunk close before the lens lets the street through; one beside him, far ahead or behind him stands, and so does a bench", () => {
    const trunk = (x: number, z: number): [number, number, number, number, number, number] => [x - 0.6, x + 0.6, 0, 28, z - 0.6, z + 0.6];
    expect(bars(trunk(2.5, -10), EYE, HIM, false)).toBe(true);
    for (const [x, z] of [[8, -10], [2.5, -20], [2, 6]] as const) expect(bars(trunk(x, z), EYE, HIM, false), `${x} ${z}`).toBe(false);
    expect(bars([1, 6, 0, 2.6, -11, -9.5], EYE, HIM, false)).toBe(false);
    // (Going past one it changes once and once back.)
    let [was, turns] = [false, 0];
    for (let z = -40; z < 10; z += 0.05) {
      const now = bars(trunk(2.5, z), EYE, HIM, was);
      turns += +(now !== was);
      was = now;
    }
    expect(turns).toBe(2);
  });
  it("walking past trunks and lamps and turning the camera, each goes softly, never blinks, and never twice in a row", () => {
    const posts: [number, number, number][] = [[14.6, -22, 0.6], [14.6, -58, 0.6], [12.4, -40, 0.25]], dt = 1 / 60;
    const mine = pieces(posts.map(([x, z, r]) => [x - r, x + r, 0, 26, z - r, z + r])), here = (i: number) => (THINGS.value.image.data as Uint8Array)[mine.first[i]! * 4]!;
    let [paths, went, quick, most] = [0, 0, 0, 0];
    // (Down the pavement and the road, at a walk and a run, the camera swinging now and then as a thumb turns it.)
    for (const x of [6, 9, 11, 12.5, 16, 18]) for (const v of [4.5, 11]) for (const swing of [0, 0.35, 0.8]) for (const beat of [0.6, 1.7]) {
      paths++;
      const was = posts.map(() => 255), last = posts.map(() => -9);
      let t = 0;
      for (let z = 14; z > -84; z -= v * dt, t += dt) {
        const yaw = Math.PI + swing * Math.sin(t * beat), eye = { x: x - Math.sin(yaw) * 13, y: 7, z: z - Math.cos(yaw) * 13 };
        ghostAt(x, 0, z);
        ghostStep(eye, dt);
        posts.forEach(([px, pz, r], i) => {
          const k = here(i);
          // (Never from all to nothing in one picture.)
          most = Math.max(most, Math.abs(k - was[i]!));
          if (was[i] === 255 && k < 255) {
            went++;
            // (Right between the lens and him it must go at any time, or it covers him.)
            if (t - last[i]! < 0.5 && !thingGoes([px - r, px + r, 0, 26, pz - r, pz + r], eye, { x, y: 3.2, z }, true)) quick++;
          }
          if (k === 255 && was[i]! < 255) last[i] = t;
          was[i] = k;
        });
      }
      ghostAt(400, 0, 400);
      for (let i = 0; i < 150; i++) ghostStep({ x: 400, y: 7, z: 413 }, dt);
    }
    mine.free();
    expect(most).toBeLessThan(40);
    expect(went).toBeGreaterThan(paths);
    expect(quick, `${quick} of ${went}`).toBe(0);
  }, 60_000);
  it("what he stands beside stays, what is before him goes, and a number given back is used again", () => {
    expect(thingGoes([-0.5, 0.5, 0, 20, -7, -6], EYE, HIM, false)).toBe(true);
    expect(thingGoes([1.2, 6, 0, 2.6, -15, -13.5], EYE, HIM, false)).toBe(false);
    expect(thingGoes([-3, 3, 0, 2.6, -20, -18], EYE, HIM, false)).toBe(false);
    const a = pieces([[0, 1, 0, 1, 0, 1]]);
    a.free();
    const b = pieces([[0, 1, 0, 1, 0, 1]]);
    expect(b.first).toEqual(a.first);
    b.free();
  });
});

describe("somebody big beside the line to him", () => {
  // (An upright phone, the lens level.)
  const lens = { x: 0, y: 0, z: -1, fy: 1.54, aspect: 0.46 }, far = { x: 0, y: 3.2, z: -18 };
  it("goes when their head and chest cover much of the picture, and stays when small or behind him", () => {
    const near = { x: -2.2, y: 0.5, z: -9 };
    expect(goes(near, EYE, far, false)).toBe(false);
    expect(covers(near, EYE, lens)).toBeGreaterThan(BIG);
    expect(goes(near, EYE, far, false, 0, lens)).toBe(true);
    expect(goes({ x: -3, y: 0.5, z: -15 }, EYE, far, false, 0, lens)).toBe(false);
    expect(goes({ x: -9, y: 0.5, z: -9 }, EYE, far, false, 0, lens)).toBe(false);
    expect(goes({ x: -2.2, y: 0.5, z: -22 }, EYE, far, false, 0, lens)).toBe(false);
  });
});
