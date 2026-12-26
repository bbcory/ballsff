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
import { apron, walrus } from "./extras";
import type { FullPerson } from "./people";

const HT = 6.5;
const kit = { body: "#1f8f95", edge: "#f3e6cc", ink: "#f3e6cc", word: "", num: "", name: "", shoe: "#ffffff", accent: "#1f8f95", sole: "#ffffff", sock: "#ffffff" };
export const loadFull = (): Promise<void> => Promise.all([loadAthletes("nba"), ...([0, 1, 2] as const).flatMap((l) => [loadHero(l), loadStreet(l)]), loadInk(), loadPrints(), want("nba-offball")]).then(() => undefined);

/** Somebody of the corner, standing as they stand there. */
/** `bench`: something under whoever sits, where the place has nothing of its own. `level`: how finely they are built, as in a game (0 the finest, 1, 2). */
export function person(p: FullPerson, night: boolean, bench = false, level: Level = 0): { ath: Athlete; seat: number; gone(): void } {
  const o = night ? p.night : p.day;
  const ap = appearanceOf({ id: p.id, ht: 78, wt: 212, look: p.look });
  const ath = new Athlete(HT * p.size, ap.build, "arcade", true);
  const man = withPaint("all", () => makeHero(ath, { ap, build: ap.build, gear: gearOfOutfit(o), kit: { ...kit, shoe: o.shoe, accent: o.shoeB, sole: o.sole }, level, seed: 7 }));
  const bits: (() => void)[] = [() => man.dispose()];
  ath.play(p.pose as never, 4, { from: 0.3, to: 0.4, hold: true, in: 0 });
  const d = new Drive();
  for (let i = 0; i < 90; i++) {
    ath.move({ dt: 1 / 60, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: i === 0, clock: i / 60, seed: 0.3 });
    ath.finish(d, 1 / 60, i === 0);
  }
  ath.root.updateMatrixWorld(true);
  if (p.head) ath.bones[BI.head]!.scale.setScalar(p.head);
  ath.root.updateMatrixWorld(true);
  if (p.walrus) walrus(ath, man.meshes, p.walrus);
  if (p.apron) bits.push(apron(ath, man.meshes, p.apron));
  const H = ath.H;
  const place = (x: number, y: number, z: number) => ath.root.localToWorld(new THREE.Vector3(x, y, z).multiplyScalar(H));
  const thing = (g: THREE.BufferGeometry, color: string, at: THREE.Vector3) => {
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: 0.6 }));
    m.castShadow = true;
    m.position.copy(at);
    ath.root.add(m);
    return m;
  };
  if (p.holds === "ball") {
    const r = 0.39;
    const at = place(0.2, 0.55, 0.03);
    ath.stretch(0, place(0.27, 0.53, 0.06), 1);
    ath.hug(0, at, r, 1);
    const b = thing(new THREE.SphereGeometry(r, 32, 20), "#c8622b", at);
    for (const [x, y] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]] as const) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 6, 48), new THREE.MeshStandardMaterial({ color: "#2a1a14" })); t.rotation.set(x, y, 0); b.add(t); }
  }
  if (p.holds === "spatula" || p.holds === "toolbox") {
    const low = p.holds === "toolbox";
    if (low) ath.stretch(0, place(0.27, 0.45, 0.05), 1);
    else ath.stretch(0, place(0.2, 0.68, 0.22), 1);
    ath.root.updateMatrixWorld(true);
    ath.grip[0] = 1;
    const h = ath.palm(0, new THREE.Vector3());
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
  const seat = p.pack ? Math.max(0.68, ath.bones[BI.hips]!.getWorldPosition(new THREE.Vector3()).y - 0.54) : 0;
  if (seat && bench) {
    const plank = thing(new THREE.BoxGeometry(2.6, 0.16, 1.0), "#a5533c", new THREE.Vector3(0, seat - 0.14, -0.4));
    for (const x of [-1.1, 1.1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 0.9), new THREE.MeshStandardMaterial({ color: "#4a4f58" })); leg.position.set(x, -0.8, 0); plank.add(leg); }
  }
  ath.root.updateMatrixWorld(true);
  return { ath, seat, gone: () => bits.forEach((b) => b()) };
}
