/**
 * City — one of the four full people, built, dressed, standing (or sitting) as people.ts says, with what they hold: `await loadFull()` once,
 * then `const m = person(p, night)`, put `m.ath.root` where they belong and turn it. `m.seat`: how high they sit (feet), if they do. A player of the game is 6.5 high. For pictures.
 */
import * as THREE from "three";
import { gearOfOutfit, loadPrints, loadStreet, withPaint } from "@/components/park/clothes/wear";
import { loadInk } from "@/components/rebuild/athlete/arcade";
import { Athlete, BI, Drive, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { type Level, loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { ankleTape, apron, biscuit, hood, laugh, skirt, walrus, wristTape } from "./extras";
import type { FullPerson } from "./people";

const HT = 6.5;
const kit = { body: "#1f8f95", edge: "#f3e6cc", ink: "#f3e6cc", word: "", num: "", name: "", shoe: "#ffffff", accent: "#1f8f95", sole: "#ffffff", sock: "#ffffff" };
export const loadFull = (): Promise<void> => Promise.all([loadAthletes("nba"), ...([0, 1, 2] as const).flatMap((l) => [loadHero(l, true), loadStreet(l)]), loadInk(), loadPrints(), want("nba-offball")]).then(() => undefined);

/** Somebody of the corner, standing as they stand there. */
/** Everything of theirs that isn't the player's own body becomes one piece, one draw. (They stand still, so it needs no joints.) */
function joined(root: THREE.Object3D): () => void {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const [p, n, c] = [[] as number[], [] as number[], [] as number[]];
  const own: THREE.Mesh[] = [];
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh && !(o as THREE.SkinnedMesh).isSkinnedMesh) own.push(o as THREE.Mesh); });
  for (const o of own) {
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(inv.clone().multiply(o.matrixWorld));
    const [at, no, co] = [g.getAttribute("position"), g.getAttribute("normal"), g.getAttribute("color")];
    const col = (o.material as THREE.MeshStandardMaterial).color;
    for (let i = 0; i < at.count; i++) {
      p.push(at.getX(i), at.getY(i), at.getZ(i));
      n.push(no.getX(i), no.getY(i), no.getZ(i));
      c.push(col.r * (co ? co.getX(i) : 1), col.g * (co ? co.getY(i) : 1), col.b * (co ? co.getZ(i) : 1));
    }
    g.dispose();
  }
  for (const o of own) o.removeFromParent();
  if (!p.length) return () => undefined;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, mat);
  mesh.castShadow = mesh.receiveShadow = true;
  root.add(mesh);
  return () => (g.dispose(), mat.dispose());
}
/** `bench`: something under whoever sits, where the place has nothing of its own. `level`: how finely they are built, as in a game (0 the finest, 1, 2).
 * `look`: how much further to the left they turn their head, in degrees (- = right), to look at somebody; chest and neck go along. At most 75. */
export function person(p: FullPerson, night: boolean, bench = false, level: Level = 0, look = 0): { ath: Athlete; seat: number; gone(): void } {
  const o = night ? p.night : p.day;
  const ap = appearanceOf({ id: p.id, ht: 78, wt: 212, look: p.look });
  const ath = new Athlete(HT * p.size, ap.build, "arcade", true);
  const man = withPaint("all", () => makeHero(ath, { ap, build: ap.build, gear: p.uniform ? { shoeC: o.shoe, trimC: o.shoeB, soleC: o.sole, sockC: p.uniform.pants ? p.uniform.body : "#f4f4f0" } : gearOfOutfit(o), level, seed: 7,
    kit: { ...kit, ...(p.uniform ? { body: p.uniform.body, edge: p.uniform.edge, ink: p.uniform.edge, num: p.uniform.num } : {}), shoe: o.shoe, accent: o.shoeB, sole: o.sole, ...(p.uniform?.pants ? { sock: p.uniform.body } : {}) },
    ...(p.uniform?.pants ? { football: { pants: p.uniform.pants, stripe: p.uniform.body, sock: p.uniform.body, glove: "#ffffff", bare: true, helmet: null, cage: "#22252c", ink: p.uniform.edge, outline: "#101216" } } : {}),
  }));
  if (p.mood) for (const m of man.meshes) {
    const u = (m.material as THREE.Material).userData["paint"] as Record<string, { value: THREE.Vector4 }> | undefined;
    if (!u) continue;
    const { up = 0, slant = 0, look: at = [0, 0], open = 1 } = p.mood;
    u["browK"]!.value.y += up * 0.006;
    u["browK"]!.value.w += slant * 0.28;
    u["lookK"]!.value.x = at[0] * 0.0062;
    u["lookK"]!.value.y = at[1] * 0.0045;
    u["lidK"]!.value.x *= open;
    u["lidK"]!.value.z *= open;
  }
  const bits: (() => void)[] = [() => man.dispose()];
  const d = new Drive();
  if (p.walks) {
    // His own walk, stopped where that foot is farthest ahead.
    const [pace, dt] = [0.72, 1 / 60];
    const apart = () => (ath.root.updateMatrixWorld(true), (ath.bones[BI.footp]!.getWorldPosition(new THREE.Vector3()).z - ath.bones[BI.footn]!.getWorldPosition(new THREE.Vector3()).z) * p.walks!);
    let was = -9;
    for (let i = 0; i < 400; i++) {
      ath.root.position.z += pace * ath.H * dt;
      ath.move({ dt, vf: pace, vl: 0, af: 0, al: 0, low: false, ball: false, snap: i === 0, clock: i * dt, seed: 0.3 });
      ath.finish(d, dt, i === 0);
      const now = apart();
      if (i > 120 && now < was && was > 0.1 * ath.H) break;
      was = now;
    }
    ath.root.position.set(0, 0, 0);
  } else {
    ath.play(p.pose as never, 4, { from: 0.3, to: 0.4, hold: true, in: 0 });
    for (let i = 0; i < 90; i++) {
      ath.move({ dt: 1 / 60, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: i === 0, clock: i / 60, seed: 0.3 });
      ath.finish(d, 1 / 60, i === 0);
    }
  }
  ath.root.updateMatrixWorld(true);
  const Z = new THREE.Vector3(0, 0, 1);
  if (p.close) for (const [t, f, s] of [[BI.thighp, BI.footp, 1], [BI.thighn, BI.footn, -1]] as const) (ath.bones[t]!.rotateOnWorldAxis(Z, -s * p.close), ath.root.updateMatrixWorld(true), ath.bones[f]!.rotateOnWorldAxis(Z, s * p.close));
  if (p.feet) {
    for (const f of [BI.footp, BI.footn]) ath.bones[f]!.scale.setScalar(p.feet);
    ath.bones[BI.hips]!.position.y -= 0.042 * ath.H * (1 - p.feet);
  }
  const turn = (Math.max(-75, Math.min(75, look)) * Math.PI) / 180;
  if (turn) for (const [b, k] of [[BI.chest, 0.2], [BI.neck, 0.3], [BI.head, 0.5]] as const) (ath.bones[b]!.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), turn * k), ath.root.updateMatrixWorld(true));
  if (p.bow) for (const [b, k] of [[BI.spine, 0.45], [BI.chest, 0.55]] as const) (ath.bones[b]!.rotateOnWorldAxis(new THREE.Vector3(1, 0, 0), p.bow * k), ath.root.updateMatrixWorld(true));
  if (p.tilt) ath.bones[BI.head]!.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-p.tilt[0], p.tilt[2], -p.tilt[1])));
  ath.root.updateMatrixWorld(true);
  p.reach?.forEach((r, s) => { if (r) ath.stretch(s as 0 | 1, ath.root.localToWorld(new THREE.Vector3(...r).multiplyScalar(ath.H)), 1); });
  if (p.hands) for (const h of [BI.handp, BI.handn]) ath.bones[h]!.scale.setScalar(p.hands);
  if (p.head) ath.bones[BI.head]!.scale.setScalar(p.head);
  ath.root.updateMatrixWorld(true);
  if (p.tape) wristTape(ath, p.tape === "words");
  if (p.ankle) ankleTape(ath);
  if (p.hood) hood(ath, man.meshes, p.hood);
  if (p.laughs) laugh(ath, man.meshes);
  if (p.walrus) walrus(ath, man.meshes, p.walrus);
  if (p.apron) bits.push(apron(ath, man.meshes, p.apron));
  if (p.skirt) bits.push(skirt(ath, man.meshes, p.skirt.color, p.skirt.low));
  const H = ath.H;
  const place = (x: number, y: number, z: number) => ath.root.localToWorld(new THREE.Vector3(x, y, z).multiplyScalar(H));
  const thing = (g: THREE.BufferGeometry, color: string, at: THREE.Vector3) => {
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.6 }));
    m.castShadow = true;
    m.position.copy(at);
    ath.root.add(m);
    return m;
  };
  if (p.holds === "ball" || p.holds === "pass") {
    const r = 0.39;
    // Under his arm, or held out to somebody in both hands.
    const at = p.holds === "pass" ? place(0, 0.69, 0.29) : place(0.2, 0.55, 0.03);
    if (p.holds === "pass") for (const s of [0, 1] as const) (ath.stretch(s, place(s ? -0.09 : 0.09, 0.67, 0.25), 1), ath.hug(s, at, r, 1));
    else (ath.stretch(0, place(0.27, 0.53, 0.06), 1), ath.hug(0, at, r, 1));
    const b = thing(new THREE.SphereGeometry(r, 32, 20), "#c8622b", at);
    for (const [x, y] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]] as const) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 6, 48), new THREE.MeshStandardMaterial({ color: "#2a1a14" })); t.rotation.set(x, y, 0); b.add(t); }
  }
  if (p.holds === "spatula" || p.holds === "toolbox") {
    const low = p.holds === "toolbox";
    if (low) ath.stretch(0, place(0.24, 0.44, 0.03), 1);
    ath.root.updateMatrixWorld(true);
    const h = ath.palm(low ? 0 : 1, new THREE.Vector3());
    if (low) {
      const box = thing(new THREE.BoxGeometry(0.62, 0.62, 1.4), "#e8735a", h.clone().add(new THREE.Vector3(0.06, -0.58, 0.1)));
      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.12, 1.46), new THREE.MeshStandardMaterial({ color: "#c9cdd2", metalness: 0.4, roughness: 0.4 }));
      lid.position.y = 0.32;
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.045, 8, 20, Math.PI), new THREE.MeshStandardMaterial({ color: "#2b2f36" }));
      bow.rotation.y = Math.PI / 2;
      bow.position.y = 0.36;
      box.add(lid, bow);
      box.rotation.y = 0.35;
    } else {
      const rod = thing(new THREE.CylinderGeometry(0.035, 0.045, 1.0, 10), "#2b2f36", h.clone().add(new THREE.Vector3(0, 0.32, 0.12)));
      rod.rotation.x = 0.35;
      const flat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.03), new THREE.MeshStandardMaterial({ color: "#c9cdd2", metalness: 0.6, roughness: 0.3 }));
      flat.position.y = 0.68;
      rod.add(flat);
    }
  }
  if (p.earrings) {
    const head = ath.bones[BI.head]!;
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.TorusGeometry(0.0095 * H, 0.0024 * H, 8, 18), new THREE.MeshStandardMaterial({ color: p.earrings, metalness: 0.5, roughness: 0.35 }));
      e.position.set(s * 0.0665 * H, 0.012 * H, 0.004 * H);
      e.rotation.y = 0.5 * s;
      head.add(e);
    }
  }
  if (p.serves) {
    // A plate with a fish and a slice of lemon, on the hand held out.
    const at = ath.palm(0, new THREE.Vector3()).add(new THREE.Vector3(0, 0.16, 0.3));
    const plate = thing(new THREE.CylinderGeometry(0.62, 0.38, 0.09, 26), "#fbf6ea", at);
    const gold = new THREE.MeshStandardMaterial({ color: "#d98a35", roughness: 0.7 });
    const fish = new THREE.Mesh(new THREE.SphereGeometry(0.2, 18, 12).scale(1.7, 0.75, 0.85), gold);
    fish.position.set(-0.04, 0.16, 0);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.26, 12).rotateZ(Math.PI / 2).scale(1, 1, 0.45), gold);
    tail.position.set(0.36, 0.19, 0);
    const lemon = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 18).rotateX(1.1), new THREE.MeshStandardMaterial({ color: "#f7d94c", roughness: 0.5 }));
    lemon.position.set(-0.18, 0.24, 0.17);
    plate.add(fish, tail, lemon);
  }
  if (p.holds === "dog") {
    const dog = biscuit(level === 0, !!p.walks);
    dog.mesh.position.set(1.7, 0, 2.6);
    dog.mesh.rotation.y = 0.15;
    ath.root.add(dog.mesh);
    ath.root.updateMatrixWorld(true);
    const [a, b] = [ath.root.worldToLocal(ath.palm(0, new THREE.Vector3())), ath.root.worldToLocal(dog.mesh.localToWorld(dog.neck.clone()))];
    const sag = a.clone().lerp(b, 0.55).add(new THREE.Vector3(0, -0.45, 0));
    thing(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, sag, b), 20, 0.035, 6), "#1f8f95", new THREE.Vector3());
    bits.push(dog.gone);
  }
  const seat = p.pack ? Math.max(0.68, ath.bones[BI.hips]!.getWorldPosition(new THREE.Vector3()).y - 0.54) : 0;
  if (seat && bench) {
    const plank = thing(new THREE.BoxGeometry(2.6, 0.16, 1.0), "#a5533c", new THREE.Vector3(0, seat - 0.14, -0.4));
    for (const x of [-1.1, 1.1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 0.9), new THREE.MeshStandardMaterial({ color: "#4a4f58" })); leg.position.set(x, -0.8, 0); plank.add(leg); }
  }
  bits.push(joined(ath.root));
  ath.root.updateMatrixWorld(true);
  return { ath, seat, gone: () => bits.forEach((b) => b()) };
}
