/**
 * Career — your player standing under his light: the locker stall on Home, the creator, the story's staged scenes.
 * Both sports use the same body here (he's out of his helmet), in his team's colors. One small scene, drawn only while
 * it's on screen, thrown away when it isn't.
 */
import * as THREE from "three";
import type { CareerPlayer, CareerSport } from "@/lib/career/contract";
import type { LookPatch } from "@/lib/rebuild/nba/play/appearance";
import { CT } from "@/lib/rebuild/nba/play/court";
import type { Ent, PPlayer } from "@/lib/rebuild/nba/play/sim";
import { buildBody, clothBump, makeBones, paintPlayer, type Bones } from "@/components/rebuild/gameday/body3d";
import { gearDresser } from "@/components/rebuild/gameday/gear3d";
import { gearLook } from "@/lib/career/nba/world/gear-look";
import { dress } from "./nba/world/gear3d";
import { asNewPlayer, loadBodies } from "@/components/rebuild/nba/gameday/mocap";
import { Rig, type TeamLook } from "@/components/rebuild/nba/gameday/player3d";

export type Shot = "full" | "head" | "body" | "feet";
export interface ViewOf {
  id: string;
  last: string;
  num: string;
  ht: number;
  wt: number;
  look: LookPatch;
  colors: { c: string; c2: string; word: string };
  /** What he plays: football puts him in pads and a jersey, with his own head on. */
  sport: CareerSport;
  /** What he has on, as picked; football reads its colors from here. */
  wear?: Record<string, string>;
}

/** The shared look record, in the words the 3D player understands. */
export function lookPatch(p: Pick<CareerPlayer, "look" | "body" | "sport">, gear: Record<string, string> = {}): LookPatch {
  const g = (k: string) => gear[k];
  const side = (v: string | undefined) => (v === "left" || v === "right" || v === "both" ? v : "none");
  const band = g("headband");
  return {
    skin: p.look.skin,
    hair: p.look.hair as NonNullable<LookPatch["hair"]>,
    face: p.look.beard as NonNullable<LookPatch["face"]>,
    band: { kind: band === "wide" || band === "thin" ? band : "none", color: g("headbandColor") ?? "#f4f4f2" },
    sleeve: side(g("sleeve")),
    legSleeve: side(g("legSleeve")),
    wristband: side(g("wristband")),
    kneePad: side(g("kneePad")),
    goggles: g("goggles") === "on",
    tattoos: p.look.tattoos["armL"] && p.look.tattoos["armR"] ? "both" : p.look.tattoos["armL"] ? "left" : p.look.tattoos["armR"] ? "right" : "none",
    shoe: g("shoeColor") ?? null,
    sock: g("sockColor") ?? null,
    build: p.look.shape,
    ...(p.sport === "nba" ? gearLook(gear) : {}),
    ...(Object.keys(p.look.face).length ? { features: p.look.face } : {}),
    hand: p.body.hand,
  };
}

const ink = (hex: string) => {
  const c = new THREE.Color(hex);
  return c.r * 0.3 + c.g * 0.59 + c.b * 0.11 > 0.45 ? "#101216" : "#f4f4f2";
};
function entOf(v: ViewOf): Ent {
  const pl = { id: v.id, n: v.last, j: v.num, p: "SF", ht: v.ht, wt: v.wt, look: v.look, a: {}, td: {} } as unknown as PPlayer;
  return { i: 0, side: 0, team: 0, ri: 0, pl, x: CT.rimX, y: 24, vx: 0, vy: 0, dir: 0, z: 0, act: "idle", shot: null, man: -1, tx: 0, ty: 0, slot: -1, stun: 0, mv: 0, mvx: 0, mvy: 0, cd: 0, rcd: 0, jump: 0, react: 0, hands: 0, burst: 0, mk: 0, cut: 0, late: 0, hot: false, caught: 999, from: -1, since: 999, st: {} } as unknown as Ent;
}

/** Where the camera looks and how close, by what is being edited: height as a share of his, distance in heights. */
const SHOTS: Record<Shot, [number, number]> = { full: [0.53, 2.75], head: [0.9, 0.7], body: [0.7, 1.5], feet: [0.2, 1.35] };

export class PlayerView {
  private r: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(26, 1, 0.1, 80);
  private rig: Rig | null = null;
  private ent: Ent | null = null;
  private shadow = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false });
  private blob = new THREE.CircleGeometry(1, 28);
  private key = new THREE.SpotLight(0xfff2dc, 165, 40, 0.42, 0.7, 1.6);
  private sideA = new THREE.DirectionalLight(0xffffff, 1.6);
  private sideB = new THREE.DirectionalLight(0xffffff, 1.2);
  private raf = 0;
  private last = 0;
  private clock = 0;
  private turn = 0.32;
  private turnTo = 0.32;
  private at: [number, number] = [...SHOTS.full];
  private to: [number, number] = SHOTS.full;
  private seq = 0;
  private dead = false;
  private bones: THREE.Bone[] = [];
  /** Football: the body in pads under his own head. */
  private pads: { b: Bones; root: THREE.Group; own: { dispose(): void }[]; undress?: void | (() => void) } | null = null;
  private hipY = 0;

  constructor(private canvas: HTMLCanvasElement) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" }));
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.02;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    // One man under one light, with his team's color catching each shoulder from behind.
    this.scene.add(new THREE.HemisphereLight(0xe9edf6, 0x2b221a, 0.55));
    this.key.position.set(2.6, 15, 9);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.03;
    this.key.target.position.set(0, 3.4, 0);
    this.sideA.position.set(-7, 6, -6);
    this.sideB.position.set(7, 5, -6);
    const front = new THREE.DirectionalLight(0xfff6ea, 0.5);
    front.position.set(-2, 6, 10);
    this.scene.add(this.key, this.key.target, this.sideA, this.sideB, front);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(5, 48), new THREE.ShadowMaterial({ opacity: 0.5 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.size();
    this.raf = requestAnimationFrame(this.frame);
  }

  /** Puts this man on (or changes what he wears). Quick calls while a slider moves only draw the last one. */
  async show(v: ViewOf): Promise<void> {
    const n = ++this.seq;
    await loadBodies();
    if (this.dead || n !== this.seq) return;
    const team: TeamLook = { body: v.colors.c, edge: v.colors.c2, ink: ink(v.colors.c), word: v.colors.word };
    const ent = entOf(v);
    const rig = asNewPlayer(() => new Rig(ent, team, this.shadow, this.blob, this.r.capabilities.getMaxAnisotropy()));
    this.drop();
    this.rig = rig;
    this.ent = ent;
    // He is posed here, not by the game: the skeleton starts out standing with his arms down.
    this.bones = [];
    rig.root.traverse((o) => (o as THREE.Bone).isBone && this.bones.push(o as THREE.Bone));
    this.hipY = this.bones[1]?.position.y ?? 0;
    const holder = new THREE.Group();
    holder.add(rig.root);
    if (v.sport === "nfl") this.suitUp(v, rig);
    else
      rig.root.traverse((o) => {
        // What he wears: cut from his own body, so it fits whatever build he has.
        if ((o as THREE.SkinnedMesh).isSkinnedMesh && (o as THREE.SkinnedMesh).geometry.getAttribute("color")) dress((o as THREE.SkinnedMesh).geometry, v.wear ?? {}, { H: rig.H, reach: v.look.build?.reach ?? 1, righty: v.look.hand !== "left" });
      });
    rig.root.traverse((o) => ((o.castShadow = true), (o.frustumCulled = false)));
    this.scene.add(holder);
    this.sideA.color.set(v.colors.c).lerp(new THREE.Color("#ffffff"), 0.35);
    this.sideB.color.set(v.colors.c2).lerp(new THREE.Color("#ffffff"), 0.35);
  }
  private drop() {
    if (!this.rig) return;
    this.pads?.undress?.();
    for (const o of this.pads?.own ?? []) o.dispose();
    this.pads = null;
    this.rig.root.parent?.removeFromParent();
    this.rig.dispose();
    this.rig = null;
  }
  /**
   * The football body faces the other way and is measured in yards-ish units; his head (face, hair, beard) is kept from
   * the other model, which happens to sit at the same height. Everything below the collar is swapped for pads.
   */
  private suitUp(v: ViewOf, rig: Rig) {
    const H = rig.H;
    let head: THREE.SkinnedMesh | null = null;
    rig.root.traverse((o) => ((o as THREE.SkinnedMesh).isSkinnedMesh ? (head = o as THREE.SkinnedMesh) : null));
    if (!head) return;
    const mesh = head as THREE.SkinnedMesh;
    const pos = mesh.geometry.getAttribute("position");
    const idx = mesh.geometry.getIndex();
    const keep: number[] = [];
    const n = idx ? idx.count : pos.count;
    const at = (i: number) => (idx ? idx.getX(i) : i);
    for (let i = 0; i < n; i += 3) {
      const t = [at(i), at(i + 1), at(i + 2)];
      // The head, and a clean column of neck under it: the shoulders and shirt straps go.
      if (t.every((k) => pos.getY(k) > H * 0.83 && (pos.getY(k) > H * 0.888 || (pos.getY(k) > H * 0.872 && Math.abs(pos.getX(k)) < H * 0.034) || Math.hypot(pos.getX(k), pos.getZ(k)) < H * 0.037))) keep.push(...t);
    }
    mesh.geometry.setIndex(keep);
    const lum = (hex: string) => {
      const c = new THREE.Color(hex);
      return c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
    };
    const c = v.colors;
    const pants = lum(c.c2) > 0.3 ? c.c2 : lum(c.c) > 0.3 ? "#1b1c20" : "#d9d9d4";
    const paint = { jersey: c.c, trim: c.c2, ink: ink(c.c), outline: lum(c.c) > 0.45 ? "#ffffff" : lum(c.c2) > 0.5 ? "#101216" : c.c2, pants, stripe: c.c, sock: v.wear?.["sockC"] ?? v.look.sock ?? c.c, skin: v.look.skin ?? "#a87450", glove: v.wear?.["gloves"] === "none" ? (v.look.skin ?? "#a87450") : v.wear?.["gloveC"] ?? (lum(c.c) > 0.4 ? "#17181c" : "#f1f1ee"), shoe: v.wear?.["shoeC"] ?? v.look.shoe ?? "#17181c" };
    const map = paintPlayer(paint, v.num, v.last);
    const bump = clothBump();
    // The build sliders thicken or slim him around what his weight says.
    const sh = Object.values(v.look.build ?? {}).filter((x): x is number => typeof x === "number");
    const more = sh.length ? (sh.reduce((n, x) => n + (x - 1), 0) / 6) * 3 : 0;
    const geo = buildBody(Math.max(0, Math.min(1, (v.wt - 195) / 115 + more)));
    const mat = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 0.6, vertexColors: true, roughness: 0.78, metalness: 0, envMapIntensity: 0.5 });
    const b = makeBones();
    const body = new THREE.SkinnedMesh(geo, mat);
    const root = new THREE.Group();
    root.add(b.by.pelvis, body);
    root.updateMatrixWorld(true);
    body.bind(new THREE.Skeleton(b.list));
    // His chin has to meet the collar: 1.96 is the football man's height in his own units.
    root.scale.setScalar(H / 1.96);
    root.rotation.y = Math.PI;
    rig.root.add(root);
    const j = b.by;
    const pair = (k: "arm" | "elbow" | "leg" | "knee" | "foot"): [THREE.Object3D, THREE.Object3D] => [j[`${k}L`], j[`${k}R`]];
    // His hands sit at the end of the forearm; the joint itself is only needed to hang gloves and tape on.
    const end = (bone: THREE.Object3D) => {
      const o = new THREE.Object3D();
      o.position.y = -0.33;
      bone.add(o);
      return o;
    };
    // He stands here without his helmet, so what hangs on it (visor, mask) goes nowhere.
    const off = new THREE.Object3D();
    const undress = gearDresser()?.(
      { root, pelvis: j.pelvis, torso: j.spine, head: off, upperArm: pair("arm"), forearm: pair("elbow"), hand: [end(j.elbowL), end(j.elbowR)], thigh: pair("leg"), shin: pair("knee"), foot: pair("foot") },
      { pick: v.wear ?? {}, colors: paint, big: v.wt > 268 },
    );
    this.pads = { b, root, own: [geo, mat, map, bump], undress };
  }
  /** At ease: weight on one leg, breathing, looking about a little. */
  private stand() {
    const b = this.bones;
    const [root, hips, chest, head, armL, foreL, handL, armR, foreR, handR, legL, shinL, footL, legR, shinR, footR] = b;
    if (!footR || !this.rig) return;
    const t = this.clock;
    const breath = Math.sin(t * 1.5);
    const sway = Math.sin(t * 0.55);
    root!.rotation.y = 0;
    this.rig.root.rotation.y = this.turn;
    hips!.position.y = this.hipY - this.rig.H * 0.0025;
    hips!.rotation.set(0.01, 0.05, 0.028 + sway * 0.005);
    chest!.rotation.set(-0.03 + breath * 0.01, -0.03, -0.04 - sway * 0.007);
    head!.rotation.set(0.03 - breath * 0.005, 0.05 * Math.sin(t * 0.37) - 0.04, 0.012);
    // Arms hang a little off his sides, elbows soft.
    armL!.rotation.set(0.07, 0.12, -0.13 - breath * 0.006);
    armR!.rotation.set(0.03, -0.12, 0.14 + breath * 0.006);
    foreL!.rotation.set(-0.3, 0, 0.05);
    foreR!.rotation.set(-0.24, 0, -0.05);
    handL!.rotation.set(-0.08, 0.5, 0);
    handR!.rotation.set(-0.08, -0.5, 0);
    const p = this.pads?.b.by;
    if (p) {
      // Same stance in the other body's directions (its front is −z).
      hips!.rotation.set(0, 0, 0);
      chest!.rotation.set(0, 0, 0);
      p.pelvis.rotation.set(0, 0, 0);
      p.spine.rotation.set(-0.02 + breath * 0.008, 0, sway * 0.006);
      for (const [s, L] of [[-1, "L"], [1, "R"]] as const) {
        p[`arm${L}`].rotation.set(0.05 + (s > 0 ? 0.04 : 0), 0, s * (0.17 + breath * 0.006));
        p[`elbow${L}`].rotation.set(0.36, 0, -s * 0.06);
        p[`leg${L}`].rotation.set(s > 0 ? 0.05 : -0.01, s * -0.18, s * 0.09);
        p[`knee${L}`].rotation.set(s > 0 ? -0.1 : -0.02, 0, 0);
        p[`foot${L}`].rotation.set(s > 0 ? 0.05 : 0.03, 0, -s * 0.09);
      }
      return;
    }
    legL!.rotation.set(-0.03, -0.16, -0.085);
    shinL!.rotation.set(0.05, 0, 0.0);
    footL!.rotation.set(-0.02, -0.04, 0.057);
    legR!.rotation.set(-0.09, 0.2, 0.05);
    shinR!.rotation.set(0.14, 0, 0);
    footR.rotation.set(-0.05, 0.05, -0.078);
  }
  look(at: Shot) {
    this.to = SHOTS[at];
    if (at === "head") this.turnTo = 0.18;
  }
  spin(by: number) {
    this.turnTo += by;
  }
  size() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }
  private frame = (t: number) => {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, (t - this.last) / 1000 || 0);
    this.last = t;
    if (!this.rig || !this.ent || document.hidden) return;
    this.clock += dt;
    const k = 1 - Math.exp(-dt * 7);
    this.turn += (this.turnTo - this.turn) * k;
    this.at = [this.at[0] + (this.to[0] - this.at[0]) * k, this.at[1] + (this.to[1] - this.at[1]) * k];
    this.stand();
    const H = this.rig.H;
    // Tall and narrow screens need more room to fit his shoulders than his height.
    const wide = Math.max(1, 0.62 / this.cam.aspect);
    const d = this.at[1] * H * (this.at[1] > 2 ? Math.max(1, wide * 0.86) : wide);
    this.cam.position.set(0, this.at[0] * H + (this.at[1] > 2 ? H * 0.06 : 0), d);
    this.cam.lookAt(0, this.at[0] * H, 0);
    this.r.render(this.scene, this.cam);
  };
  /** Local testing: where the camera is. */
  get ready() {
    return !!this.rig;
  }
  dispose() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    this.drop();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
    });
    this.blob.dispose();
    this.shadow.dispose();
    this.r.dispose();
    // Hand the graphics back now. Left to the browser, an iPhone runs out after a few visits and the next game draws black.
    this.r.forceContextLoss();
  }
}
