/**
 * City — one of the four full people, built, dressed, standing (or sitting) as people.ts says, with what they hold: `await loadFull()` once,
 * then `const m = person(p, night)`, put `m.ath.root` where they belong and turn it. `m.seat`: how high they sit (feet), if they do. A player of the game is 6.5 high. For pictures.
 */
import * as THREE from "three";
import { gearOfOutfit, loadPrints, loadStreet, type Outfit, withPaint } from "@/components/park/clothes/wear";
import { loadInk } from "@/components/rebuild/athlete/arcade";
import { Athlete, BI, Drive, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { type Level, loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { want } from "@/components/rebuild/athlete/packs";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { ankleTape, apron, biscuit, hood, laugh, lead, skirt, walrus, wristTape } from "./extras";
import { Notice } from "./notice";
import { faced } from "./faces";
import { swingIn } from "./gait";
import { stand } from "./stance";
import { mouth } from "./talk-mouth";
import { asBuilt, beatAt, blend, idleArm, Groove, OWN_WAYS, setArm, takeStance, turnHead, WAYS, type Way } from "./stances";
import type { FullPerson } from "./people";
import { finish } from "./people-finish";

const HT = 6.5;
const kit = { body: "#1f8f95", edge: "#f3e6cc", ink: "#f3e6cc", word: "", num: "", name: "", shoe: "#ffffff", accent: "#1f8f95", sole: "#ffffff", sock: "#ffffff" };
/** `levels` and `pieces`: only these builds and these clothes are asked for (a page that knows who stands in it and how far off: corner.ts); left out, everything. */
/** What those who are made from now on wear between them: their paint then has only that in it, and is ready in a part of the time. null: everything there is. */
export const wardrobe: { who: readonly (Outfit | undefined)[] | null } = { who: null };
export const loadFull = (levels: readonly Level[] = [0, 1, 2], pieces?: readonly string[]): Promise<void> => Promise.all([loadAthletes("nba"), ...levels.flatMap((l) => [loadHero(l, !pieces), loadStreet(l, pieces)]), loadInk(), loadPrints(), want("nba-offball")]).then(() => undefined);

/** Somebody of the corner, standing as they stand there. */
/** Everything of theirs that isn't the player's own body becomes one piece, one draw. (They stand still, so it needs no joints.) */
function joined(root: THREE.Object3D, skip?: (o: THREE.Object3D) => boolean, made?: THREE.Mesh[]): () => void {
  root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert();
  const [p, n, c] = [[] as number[], [] as number[], [] as number[]];
  const own: THREE.Mesh[] = [];
  root.traverse((o) => { if (!skip?.(o) && !o.userData["moves"] && (o as THREE.Mesh).isMesh && !(o as THREE.SkinnedMesh).isSkinnedMesh) own.push(o as THREE.Mesh); });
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
  made?.push(mesh);
  return () => (g.dispose(), mat.dispose());
}
/**
 * Several of those pieces, each hanging from its own part of him, in one draw: every point goes with the part its piece hung from, as if
 * it hung there still. (A walker's hands, head, hips and back were up to five draws each.)
 */
function asOne(under: THREE.Object3D, H: number, pieces: readonly THREE.Mesh[]): () => void {
  if (pieces.length < 2) return () => undefined;
  const [p, n, c, i, w] = [[] as number[], [] as number[], [] as number[], [] as number[], [] as number[]];
  const hung = pieces.map((m) => m.parent!);
  pieces.forEach((m, k) => {
    const g = m.geometry;
    for (const v of g.getAttribute("position").array) p.push(v);
    for (const v of g.getAttribute("normal").array) n.push(v);
    for (const v of g.getAttribute("color").array) c.push(v);
    for (let j = 0; j < g.getAttribute("position").count; j++) (i.push(k, 0, 0, 0), w.push(1, 0, 0, 0));
    m.removeFromParent();
    g.dispose();
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3));
  g.setAttribute("skinIndex", new THREE.Uint16BufferAttribute(i, 4));
  g.setAttribute("skinWeight", new THREE.Float32BufferAttribute(w, 4));
  const mat = pieces[0]!.material as THREE.MeshStandardMaterial;
  const mesh = new THREE.SkinnedMesh(g, mat);
  mesh.castShadow = mesh.receiveShadow = true;
  under.add(mesh);
  const skeleton = new THREE.Skeleton(hung as THREE.Bone[], hung.map(() => new THREE.Matrix4()));
  mesh.bind(skeleton, new THREE.Matrix4());
  // (Said once, round all of him: it is not worked out again as he moves.)
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, H * 0.5, 0), H * 1.2);
  return () => (g.dispose(), skeleton.dispose());
}
/** `bench`: something under whoever sits, where the place has nothing of its own. `level`: how finely they are built, as in a game (0 the finest, 1, 2).
 * `look`: how much further to the left they turn their head, in degrees (- = right), to look at somebody; chest and neck go along. At most 75. */
export function person(p: FullPerson, night: boolean, bench = false, level: Level = 0, look = 0, live = false): { ath: Athlete; seat: number; step(dt: number, speed: number, side?: number): void; gone(): void } {
  // (Alive and standing: they breathe and glance about. Alive and walking: they go.)
  const dribbles = live && p.holds === "dribble", goes = live && (!!p.walks || dribbles);
  const o = night ? p.night : p.day;
  const ap = appearanceOf({ id: p.id, ht: 78, wt: 212, look: faced(p) });
  const ath = new Athlete(HT * p.size, ap.build, "arcade", true);
  const man = withPaint(wardrobe.who ?? "all", () => makeHero(ath, { ap, build: ap.build, gear: p.uniform ? { shoeC: o.shoe, trimC: o.shoeB, soleC: o.sole, sockC: p.uniform.pants ? p.uniform.body : "#f4f4f0" } : gearOfOutfit(o), level, seed: 7,
    kit: { ...kit, ...(p.uniform ? { body: p.uniform.body, edge: p.uniform.edge, ink: p.uniform.edge, num: p.uniform.num } : {}), shoe: o.shoe, accent: o.shoeB, sole: o.sole, ...(p.uniform?.pants ? { sock: p.uniform.body } : {}) },
    ...(p.uniform?.pants ? { football: { pants: p.uniform.pants, stripe: p.uniform.body, sock: p.uniform.body, glove: "#ffffff", bare: true, helmet: null, cage: "#22252c", ink: p.uniform.edge, outline: "#101216" } } : {}),
  }));
  finish(ath.root);
  if (p.lips) for (const m of man.meshes) (((m.material as THREE.Material).userData["paint"] as Record<string, { value: THREE.Color }> | undefined)?.["lipC"])?.value.set(p.lips);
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
  // A cut in the brow that can be seen on a phone: the game's is a hair wide and near the end of it. (On his right brow.)
  if (p.look.hero?.brow?.cut) for (const m of man.meshes) {
    const mat = m.material as THREE.Material;
    const [was, key] = [mat.onBeforeCompile, mat.customProgramCacheKey()];
    mat.onBeforeCompile = function (sh, r) {
      was.call(this, sh, r);
      const wider = sh.fragmentShader
        .replace("cutK > 0.5 && q.x > 0.0 ) { float s = abs( q.x + ( q.y - 0.972 ) * 0.35 - 0.0400 );", "cutK > 0.5 && q.x < 0.0 ) { float s = abs( - q.x + ( q.y - 0.972 ) * 0.35 - 0.0375 );")
        .replace("smoothstep( 0.0007, 0.0011, s )", "smoothstep( 0.0024, 0.0030, s )");
      if (wider === sh.fragmentShader) console.error("the brow's cut has moved");
      sh.fragmentShader = wider;
    };
    mat.customProgramCacheKey = () => key + "wide-cut";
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
  // Which arms have nothing to do (stance.ts).
  const idleArms = [0, 1].map((s) => !p.reach?.[s] && !p.holds && !p.serves) as [boolean, boolean];
  // What makes this body theirs, on top of the game's own pose: every picture anew if they move.
  const side = new THREE.Vector3();
  /** How they stand (stances.ts), if they do. */
  // (Nobody said how, and their hands are free: a way of their own, always the same.)
  const stands = !goes && !p.pack && !p.walks, ownWay = p.id.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  // (Whoever has a cup or a phone in hand stands as one stands with it.)
  const named = p.way ?? (stands && (p.holds === "cup" || p.holds === "phone") ? p.holds : undefined) ?? (stands && !p.laughs && idleArms[0] && idleArms[1] ? OWN_WAYS[ownWay % OWN_WAYS.length]! : undefined);
  const way: Way | null = named && stands ? asBuilt(WAYS[named], p.age, p.look.build?.waist ?? 1) : null;
  // A hand with nothing to do: close by him, its palm turned to him (the game's own stand has them held out, ready to play).
  const busy = p.holds === "cup" || p.holds === "phone" ? [1] : p.holds === "bag" || p.holds === "toolbox" || p.holds === "dog" ? [0] : p.holds === "spatula" ? [0, 1] : p.holds === "ball" ? [0] : p.holds ? [0, 1] : [];
  const taken = (s: number) => busy.includes(s) && (p.holds === "ball" || p.holds === "pass" || p.holds === "spatula");
  const wide = (p.look.build?.waist ?? 1) - 1 + (p.look.hero?.flesh?.["belly"] ?? 0) * 0.12;
  const rest = (s: 0 | 1) => {
    const how = busy.includes(s) ? "carry" : (p.arms?.[s] ?? "side");
    const [x, y, z] = how === "pocket" ? [0.1, 0.49, 0.03] : how === "hip" ? [0.125, 0.575, 0.01] : how === "back" ? [0.045, 0.52, -0.105] : how === "carry" && (p.holds === "cup" || p.holds === "phone") ? [0.085, 0.665, 0.17] : [0.158, 0.43, 0.045];
    const out = (s ? -1 : 1) * (x + (how === "back" || z > 0.1 ? 0 : wide * 0.11));
    const at = (v: number) => ath.root.localToWorld(new THREE.Vector3(v, y, z).multiplyScalar(ath.H));
    ath.stretch(s, at(out), 1);
    // (The hand is turned whole: fingers down and palm to him; what carries something has the fingers forward, the palm inward.)
    const hand = ath.bones[s ? BI.handn : BI.handp]!;
    hand.updateWorldMatrix(true, true);
    const [on, faces] = [new THREE.Vector3(), new THREE.Vector3()];
    ath.palm(s, on, faces);
    const along = on.sub(hand.getWorldPosition(new THREE.Vector3())).normalize();
    const basis = (f: THREE.Vector3, p: THREE.Vector3) => {
      const side = new THREE.Vector3().crossVectors(f, p).normalize();
      return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(f, new THREE.Vector3().crossVectors(side, f), side));
    };
    const dir = (vx: number, vy: number, vz: number) => new THREE.Vector3(vx, vy, vz).normalize().applyQuaternion(ath.root.quaternion);
    const k = s ? 1 : -1;
    const want = z > 0.1 ? basis(dir(k * 0.15, 0.05, 1), dir(k, 0.25, 0)) : basis(dir(0, -1, 0.16), dir(k, 0, how === "back" ? 0.6 : 0.12));
    const over = hand.parent!.getWorldQuaternion(new THREE.Quaternion());
    const turn = want.multiply(basis(along, faces.normalize()).invert());
    hand.quaternion.premultiply(over.clone().invert().multiply(turn).multiply(over));
    hand.updateWorldMatrix(false, true);
  };
  const adjust = () => {
  const Z = side.set(0, 0, 1).applyQuaternion(ath.root.quaternion);
  if (p.close && !goes) for (const [t, f, s] of [[BI.thighp, BI.footp, 1], [BI.thighn, BI.footn, -1]] as const) (ath.bones[t]!.rotateOnWorldAxis(Z, -s * p.close), ath.root.updateMatrixWorld(true), ath.bones[f]!.rotateOnWorldAxis(Z, s * p.close));
  if (p.feet) {
    for (const f of [BI.footp, BI.footn]) ath.bones[f]!.scale.setScalar(p.feet);
    if (!goes) ath.bones[BI.hips]!.position.y -= 0.042 * ath.H * (1 - p.feet);
  }
  if (way) takeStance(ath, way);
  const turn = (Math.max(-75, Math.min(75, look)) * Math.PI) / 180;
  if (turn) for (const [b, k] of [[BI.chest, 0.2], [BI.neck, 0.3], [BI.head, 0.5]] as const) (ath.bones[b]!.rotateOnWorldAxis(new THREE.Vector3(0, 1, 0), turn * k), ath.root.updateMatrixWorld(true));
  if (p.bow) for (const [b, k] of [[BI.spine, 0.45], [BI.chest, 0.55]] as const) (ath.bones[b]!.rotateOnWorldAxis(new THREE.Vector3(1, 0, 0).applyQuaternion(ath.root.quaternion), p.bow * k), ath.root.updateMatrixWorld(true));
  if (p.tilt) ath.bones[BI.head]!.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-p.tilt[0], p.tilt[2], -p.tilt[1])));
  ath.root.updateMatrixWorld(true);
  if (goes && !dribbles) swingIn(ath, idleArms);
  // (A walker's hand that is in their pocket stays there.)
  if (goes && p.pocketed) rest(0);
  p.reach?.forEach((r, s) => { if (r) ath.stretch(s as 0 | 1, ath.root.localToWorld(new THREE.Vector3(...r).multiplyScalar(ath.H)), 1); });
  // (Those with a way of standing have their arms from it.)
  if (!way && !goes && !p.walks && !p.pack) for (const s of [0, 1] as const) if (!p.reach?.[s] && !taken(s)) rest(s);
  };
  adjust();
  if (p.hands) for (const h of [BI.handp, BI.handn]) ath.bones[h]!.scale.setScalar(p.hands);
  if (p.head) ath.bones[BI.head]!.scale.setScalar(p.head);
  ath.root.updateMatrixWorld(true);
  if (p.tape) wristTape(ath, p.tape === "words");
  if (p.ankle) ankleTape(ath);
  if (p.hood) hood(ath, man.meshes, p.hood);
  // (Alive and near, a mouth that moves; somebody who laughs keeps theirs open a little.)
  const lips = live && level < 2 ? mouth(ath, man.meshes, p.laughs ? 0.4 : 0) : null;
  if (lips) bits.push(lips.gone);
  else if (p.laughs) laugh(ath, man.meshes);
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
  let follow: ((far: number, how: number) => void) | null = null;
  let hang: ((far: number, how: number) => void) | null = null;
  const alone = new Set<THREE.Object3D>();
  if (p.holds === "ball" || p.holds === "pass") {
    const r = 0.39;
    // Under his arm, or held out to somebody in both hands.
    const at = p.holds === "pass" ? place(0, 0.69, 0.29) : place(0.2, 0.55, 0.03);
    if (p.holds === "pass") for (const s of [0, 1] as const) (ath.stretch(s, place(s ? -0.09 : 0.09, 0.67, 0.25), 1), ath.hug(s, at, r, 1));
    else (ath.stretch(0, place(0.27, 0.53, 0.06), 1), ath.hug(0, at, r, 1));
    const b = thing(new THREE.SphereGeometry(r, 18, 12), "#c8622b", at);
    for (const [x, y] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]] as const) { const t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 3, 24), new THREE.MeshStandardMaterial({ color: "#2a1a14" })); t.rotation.set(x, y, 0); b.add(t); }
  }
  // (What a way of standing has in the hand hangs from that hand: it goes along when the arm moves.)
  if (way?.holds) {
    const [s, phone] = [way.holds.hand, way.holds.what === "phone"], [mid, out] = [new THREE.Vector3(), new THREE.Vector3()];
    ath.palm(s, mid, out);
    const along = ath.bones[s ? BI.fingn : BI.fingp]!.getWorldPosition(new THREE.Vector3()).sub(ath.bones[s ? BI.handn : BI.handp]!.getWorldPosition(new THREE.Vector3())).normalize();
    const m = new THREE.Mesh(phone ? new THREE.BoxGeometry(0.4, 0.8, 0.06) : new THREE.CylinderGeometry(0.17, 0.13, 0.5, 12), new THREE.MeshStandardMaterial({ color: phone ? "#1b2027" : "#f3ead8", roughness: 0.5 }));
    if (phone) {
      const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.72), new THREE.MeshStandardMaterial({ color: "#9fd8e8", roughness: 0.3 }));
      glass.position.z = 0.032;
      m.add(glass);
      m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(along.clone().cross(out), along, out));
    } else {
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.05, 12), new THREE.MeshStandardMaterial({ color: "#5b3a2a" })), band = new THREE.Mesh(new THREE.CylinderGeometry(0.165, 0.145, 0.2, 12), new THREE.MeshStandardMaterial({ color: "#1f8f95" }));
      lid.position.y = 0.26;
      m.add(lid, band);
    }
    m.position.copy(mid).addScaledVector(out, phone ? 0.05 : 0.17).addScaledVector(along, phone ? 0.34 : 0.02);
    m.castShadow = true;
    ath.root.parent?.add(m);
    ath.root.updateMatrixWorld(true);
    m.updateMatrixWorld(true);
    ath.bones[s ? BI.handn : BI.handp]!.attach(m);
  }
  if (p.holds === "spatula" || p.holds === "toolbox") {
    const low = p.holds === "toolbox";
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
      // It hangs from his hand and swings a little; it doesn't turn with his wrist.
      const [at, off] = [new THREE.Vector3(), box.position.clone().sub(h)];
      if (goes) {
        const all = new THREE.Group();
        all.position.copy(box.position);
        ath.root.add(all);
        all.attach(box);
        alone.add(all);
        bits.push(joined(all));
        hang = (far, how) => {
          ath.root.worldToLocal(ath.palm(0, at));
          const a = Math.sin((far / (0.8 * H)) * Math.PI * 2) * 0.13 * how;
          all.rotation.x = a;
          all.position.set(at.x + off.x, at.y + off.y * Math.cos(a), at.z + off.z + off.y * Math.sin(a));
        };
      }
    } else {
      const rod = thing(new THREE.CylinderGeometry(0.035, 0.045, 1.0, 10), "#2b2f36", h.clone().add(new THREE.Vector3(0, 0.32, 0.12)));
      rod.rotation.x = 0.35;
      const flat = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.44, 0.03), new THREE.MeshStandardMaterial({ color: "#c9cdd2", metalness: 0.6, roughness: 0.3 }));
      flat.position.y = 0.68;
      rod.add(flat);
    }
  }
  if ((!way?.holds && (p.holds === "cup" || p.holds === "phone")) || p.holds === "bag") {
    ath.root.updateMatrixWorld(true);
    const s = p.holds === "bag" ? 0 : 1;
    const h = ath.root.worldToLocal(ath.palm(s, new THREE.Vector3()));
    if (p.holds === "cup") {
      const c = thing(new THREE.CylinderGeometry(0.027 * H, 0.021 * H, 0.095 * H, 12), "#f4f4f0", h.clone().add(new THREE.Vector3(0, 0.02 * H, 0.012 * H)));
      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.0266 * H, 0.0245 * H, 0.034 * H, 12), new THREE.MeshStandardMaterial({ color: "#a5533c" }));
      c.add(band);
    } else if (p.holds === "phone") {
      const f = thing(new THREE.BoxGeometry(0.058 * H, 0.108 * H, 0.012 * H), "#20242c", h.clone().add(new THREE.Vector3(0, 0.025 * H, 0.014 * H)));
      f.rotation.x = -0.5;
    } else {
      const sack = thing(new THREE.BoxGeometry(0.075 * H, 0.11 * H, 0.14 * H), "#d8b378", h.clone().add(new THREE.Vector3(0.03 * H, -0.085 * H, 0.02 * H)));
      const grip = new THREE.Mesh(new THREE.TorusGeometry(0.03 * H, 0.005 * H, 6, 16, Math.PI), new THREE.MeshStandardMaterial({ color: "#6d4a35" }));
      grip.rotation.y = Math.PI / 2;
      grip.position.y = 0.055 * H;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.028 * H, 0.07 * H, 8), new THREE.MeshStandardMaterial({ color: "#69904a" }));
      leaf.position.set(0, 0.08 * H, 0.03 * H);
      sack.add(grip, leaf);
    }
  }
  if (p.earrings) {
    const head = ath.bones[BI.head]!;
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.TorusGeometry(0.0095 * H, 0.0024 * H, 4, 10), new THREE.MeshStandardMaterial({ color: p.earrings, metalness: 0.5, roughness: 0.35 }));
      e.position.set(s * 0.0665 * H, 0.012 * H, 0.004 * H);
      e.rotation.y = 0.5 * s;
      head.add(e);
    }
  }
  if (p.serves) {
    // A plate with a fish and a slice of lemon, on the hand held out.
    const at = ath.palm(0, new THREE.Vector3()).add(new THREE.Vector3(0, 0.16, 0.3));
    const plate = thing(new THREE.CylinderGeometry(0.62, 0.38, 0.09, 16), "#fbf6ea", at);
    const gold = new THREE.MeshStandardMaterial({ color: "#d98a35", roughness: 0.7 });
    const fish = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 7).scale(1.7, 0.75, 0.85), gold);
    fish.position.set(-0.04, 0.16, 0);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.26, 12).rotateZ(Math.PI / 2).scale(1, 1, 0.45), gold);
    tail.position.set(0.36, 0.19, 0);
    const lemon = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.04, 18).rotateX(1.1), new THREE.MeshStandardMaterial({ color: "#f7d94c", roughness: 0.5 }));
    lemon.position.set(-0.18, 0.24, 0.17);
    plate.add(fish, tail, lemon);
  }
  if (p.holds === "dog") {
    const dog = biscuit(level === 0, !!p.walks && !goes, goes);
    dog.mesh.position.set(1.7, 0, 2.6);
    dog.mesh.rotation.y = 0.15;
    ath.root.add(dog.mesh);
    const rope = lead(ath.root, "#1f8f95");
    const [hand, neck] = [new THREE.Vector3(), new THREE.Vector3()];
    const tie = () => {
      ath.root.updateMatrixWorld(true);
      rope.set(ath.root.worldToLocal(ath.palm(0, hand)), ath.root.worldToLocal(dog.mesh.localToWorld(neck.copy(dog.neck))));
    };
    tie();
    bits.push(dog.gone, rope.gone);
    if (goes) {
      alone.add(dog.mesh).add(rope.mesh);
      follow = (far, how) => (dog.trot(far, how), tie());
    }
  }
  const seat = p.pack ? Math.max(0.68, ath.bones[BI.hips]!.getWorldPosition(new THREE.Vector3()).y - 0.54) : 0;
  if (seat && bench) {
    const plank = thing(new THREE.BoxGeometry(2.6, 0.16, 1.0), "#a5533c", new THREE.Vector3(0, seat - 0.14, -0.4));
    for (const x of [-1.1, 1.1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.5, 0.9), new THREE.MeshStandardMaterial({ color: "#4a4f58" })); leg.position.set(x, -0.8, 0); plank.add(leg); }
  }
  const pieces: THREE.Mesh[] = [];
  if (goes) {
    // What is in a hand goes with the hand, what is on the head with the head: a piece for each that has something.
    ath.root.updateMatrixWorld(true);
    for (const o of [...ath.root.children]) if ((o as THREE.Mesh).isMesh && !(o as THREE.SkinnedMesh).isSkinnedMesh && !alone.has(o)) ath.bones[p.holds === "spatula" || p.holds === "phone" || p.holds === "cup" ? BI.handn : BI.handp]!.attach(o);
    for (const b of [BI.handp, BI.handn, BI.head, BI.hips, BI.spine]) bits.push(joined(ath.bones[b]!, (o) => ath.bones.some((x, i) => i !== b && x === o.parent) || alone.has(o), pieces));
  } else if (live) {
    // What is on the head goes with the head; the rest stays where it is, a breath is less than one sees.
    const hand = way?.holds ? ath.bones[way.holds.hand ? BI.handn : BI.handp]! : null;
    if (hand) bits.push(joined(hand, (o) => ath.bones.some((x) => x !== hand && x === o.parent), pieces));
    bits.push(joined(ath.bones[BI.head]!, undefined, pieces), joined(ath.root, (o) => { for (let q: THREE.Object3D | null = o; q; q = q.parent) if (q === ath.bones[BI.head] || q === hand) return true; return false; }, pieces));
  } else bits.push(joined(ath.root));
  bits.push(asOne(ath.root, ath.H, pieces));
  ath.root.updateMatrixWorld(true);
  let [clock, far, pace, first] = [0, 0, 0, true];
  const still = [BI.spine, BI.chest, BI.neck, BI.head].map((b) => ath.bones[b]!.quaternion.clone());
  const [own, little] = [p.id.split("").reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7), new THREE.Quaternion()];
  let [glance, nod] = [0, 0];
  // What his way of standing does now and then: a sip, a gesture, a look down the track. The arms start from how they stand, each time.
  const armsOf = way?.then?.arms ? [BI.armp, BI.forep, BI.twistp, BI.handp, BI.armn, BI.foren, BI.twistn, BI.handn].map((i) => [ath.bones[i]!, ath.bones[i]!.quaternion.clone()] as const) : [];
  let did = 0;
  const STEPS = 8, swings: (THREE.Quaternion[][] | undefined)[] = [];
  const groove = way?.beat === "dance" ? new Groove(ath, own) : null;
  const does = (t: number) => {
    if (!way?.then || !way.beat) return;
    const k = beatAt(way.beat, way.beat === "clap" || way.beat === "dance" ? performance.now() / 1000 : t, own);
    if (way.then.head && k > 0.003) turnHead(ath, way, k);
    if (!armsOf.length || Math.abs(k - did) < 0.004) return;
    did = k;
    way.then.arms!.forEach((to, s) => {
      if (!to) return;
      const four = armsOf.slice(s * 4, s * 4 + 4), at = Math.max(0, Math.min(STEPS, k * STEPS)), i = Math.min(STEPS - 1, Math.floor(at));
      // (Worked out once, the first time, in a few steps from rest to all of it; after that a picture only blends two of them. It was the dearest thing about the people.)
      const on = (swings[s] ??= Array.from({ length: STEPS + 1 }, (_, j) => {
        for (const [b, was] of four) b.quaternion.copy(was);
        if (j) ath.bones[s ? BI.armn : BI.armp]!.updateWorldMatrix(true, true), setArm(ath, s as 0 | 1, blend(way.arms[s]!, to, j / STEPS));
        return four.map(([b]) => b.quaternion.clone());
      }));
      four.forEach(([b], n) => b.quaternion.slerpQuaternions(on[i]![n]!, on[i + 1]![n]!, at - i));
    });
  };
  const breathe = (t: number) => {
    const b = Math.sin(t * 1.55 + own) * 0.011;
    // Every few seconds the head goes somewhere else, a little. (A child's sooner and further, and all of him goes along: never quite still.)
    const child = way && p.age < 14 ? 1 : 0, n = Math.floor(t / (2.7 - 1.5 * child) + own * 0.13);
    const h = (k: number) => ((Math.imul(n * 7 + k + own, 2246822519) >>> 21) / 2048 - 0.5) * 2;
    glance += (h(1) * (0.11 + 0.3 * child) - glance) * (0.045 + 0.05 * child);
    nod += (h(2) * 0.05 - nod) * 0.045;
    const turns = [[b + child * 0.02 * Math.sin(t * 2.3 + own), child * (glance * 0.35 + 0.05 * Math.sin(t * 1.9 + own))], [-b * 1.6, child * glance * 0.3], [b * 0.6 + nod * 0.4, glance * 0.4], [nod * 0.6, glance * 0.6]] as const;
    [BI.spine, BI.chest, BI.neck, BI.head].forEach((q, i) => ath.bones[q]!.quaternion.copy(still[i]!).multiply(little.setFromEuler(new THREE.Euler(turns[i]![0], turns[i]![1], 0))));
  };
  // A player's walk is low, ready to go. Somebody on the way home stands taller: hips up, and each leg reaches for the place its foot already has.
  const [foot, turned, hips] = [[new THREE.Vector3(), new THREE.Vector3()], [new THREE.Quaternion(), new THREE.Quaternion()], ath.bones[BI.hips]!] as const;
  const LEGS = [[BI.thighp, BI.footp], [BI.thighn, BI.footn]] as const;
  const legs = ath as unknown as { bend(i: number, to: THREE.Vector3, foot: boolean, end: number): void };
  const joint = new THREE.Vector3();
  const reachOf = (ath.bones[BI.shinp]!.position.length() + ath.bones[BI.footp]!.position.length()) * 0.992;
  let lift: number | null = null;
  const tall = (dt: number) => {
    const [H, low] = [ath.H, 0.042 * ath.H * (1 - (p.feet ?? 1))];
    LEGS.forEach(([, f], k) => {
      ath.root.worldToLocal(ath.bones[f]!.getWorldPosition(foot[k]!));
      foot[k]!.x *= 1 - (p.close ?? 0) * 3;
      foot[k]!.y -= low;
      ath.root.localToWorld(foot[k]!);
      ath.bones[f]!.getWorldQuaternion(turned[k]!);
    });
    // Only as far as both legs still reach the ground.
    let up = 0.03 * H;
    LEGS.forEach(([t], k) => {
      const [h, f] = [ath.bones[t]!.getWorldPosition(joint), foot[k]!];
      up = Math.min(up, Math.sqrt(Math.max(0, reachOf ** 2 - (h.x - f.x) ** 2 - (h.z - f.z) ** 2)) - (h.y - f.y));
    });
    // (Not from one picture to the next.)
    lift = lift === null ? up : lift + (up - lift) * Math.min(1, dt * 16);
    hips.position.y += Math.max(-low, lift);
    ath.root.updateMatrixWorld(true);
    LEGS.forEach(([t, f], k) => {
      legs.bend(t, foot[k]!, true, 2);
      // (Only that leg has moved: the rest of him is as it was.)
      ath.bones[t]!.updateWorldMatrix(false, true);
      ath.bones[f]!.quaternion.copy(ath.bones[f]!.parent!.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(turned[k]!));
    });
    ath.root.updateMatrixWorld(true);
  };
  // (He comes by: they look, and who talks to him talks with a hand too. notice.ts)
  const idle = way ? (p.holds ? null : idleArm(way)) : ([1, 0] as const).find((s) => !p.reach?.[s] && !(p.holds && s === (p.holds === "spatula" ? 1 : 0)) && p.holds !== "pass");
  const eyes = man.meshes.map((m) => ((m.material as THREE.Material).userData["paint"] as Record<string, { value: THREE.Vector4 }> | undefined)?.["lookK"]).filter((u) => !!u);
  const notice = live ? new Notice(ath, p.id, own, { look: (Math.max(-75, Math.min(75, look)) * Math.PI) / 180, free: idle ?? null, loose: !p.holds && !p.serves && !p.apron && !p.skirt && !p.pack && !groove, goes, eyes, ...(lips ? { mouth: lips.set } : {}) }) : null;
  // (A ball that is played with: up and down from the hand, not held.)
  const game = dribbles ? new THREE.Mesh(new THREE.SphereGeometry(0.39, 28, 18), new THREE.MeshStandardMaterial({ color: "#c8622b", roughness: 0.6 })) : null;
  if (game) {
    for (const [x, y] of [[0, 0], [Math.PI / 2, 0], [0, Math.PI / 2]] as const) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.012, 6, 40), new THREE.MeshStandardMaterial({ color: "#2a1a14" })); t.rotation.set(x, y, 0); game.add(t); }
    game.castShadow = true;
    ath.root.add(game);
  }
  const bounced = new THREE.Vector3();
  let stood: THREE.Quaternion[] | null = null;
  const step = (dt: number, speed: number, side = 0) => {
    if (!live) return;
    if (!goes) {
      clock += dt;
      breathe(clock);
      groove?.step(performance.now() / 1000);
      does(clock);
      notice?.step(dt);
      return;
    }
    clock += dt;
    far += speed * dt;
    const was = pace;
    pace += (speed - pace) * Math.min(1, dt * 8);
    ath.move({ dt, vf: speed / ath.H, vl: side / ath.H, af: dt > 0 ? (pace - was) / dt / ath.H : 0, al: 0, low: false, ball: dribbles, stand: "i_tall" as never, snap: first, clock, seed: 0.3 });
    ath.finish(d, dt, first);
    first = false;
    ath.root.updateMatrixWorld(true);
    if (game) {
      const up = ath.root.position.y;
      // (The floor he bounces it on is his own feet.)
      ath.root.position.y = 0;
      ath.root.updateMatrixWorld(true);
      ath.dribble(dt, 0.39, bounced);
      game.position.copy(ath.root.worldToLocal(bounced));
      game.rotation.x += dt * 7;
      ath.root.position.y = up;
      ath.root.updateMatrixWorld(true);
    } else tall(dt);
    adjust();
    // (One who walks but stands just now holds their arms their own way, not ready for a pass.)
    if (!dribbles && pace < 1.5) {
      // (Where the arms end up is worked out once; from then on they only go there from wherever the walk has them.)
      const arms = [BI.armp, BI.forep, BI.twistp, BI.handp, BI.armn, BI.foren, BI.twistn, BI.handn].map((i) => ath.bones[i]!), k = 1 - pace / 1.5;
      if (!stood) {
        const was = arms.map((b) => b.quaternion.clone());
        stand(ath, ownWay, idleArms, 1);
        stood = arms.map((b) => b.quaternion.clone());
        arms.forEach((b, i) => b.quaternion.copy(was[i]!));
      }
      arms.forEach((b, i) => b.quaternion.slerp(stood![i]!, k));
      ath.root.updateMatrixWorld(true);
    }
    notice?.step(dt);
    follow?.(far, Math.min(1, pace / 2.5));
    hang?.(far, Math.min(1, pace / 2.5));
  };
  return { ath, seat, step, gone: () => bits.forEach((b) => b()) };
}
/**
 * Somebody who walks: Dad, or Mrs. Pell with Biscuit. Put `ath.root` where they are and turn it (position, rotation.y), then `step(dt, speed)` once a
 * picture, speed in feet a second (they stroll at about 4; 0 stands). The game's own walk. What they carry hangs on their hand; the lead and the dog go along.
 */
export const walker = (p: FullPerson, night: boolean, level: Level = 1) => person(p, night, false, level, 0, true);
/** Somebody who stands (or sits) and is alive: `step(dt, 0)` once a picture. They breathe and glance; the game itself makes them blink. */
export const alive = (p: FullPerson, night: boolean, level: Level = 1, look = 0) => person(p, night, false, level, look, true);
