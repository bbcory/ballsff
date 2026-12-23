/**
 * Career — your player standing under his light: the locker stall on Home, the creator, the story's staged scenes.
 * Both sports use the same body here (he's out of his helmet), in his team's colors. One small scene, drawn only while
 * it's on screen, thrown away when it isn't.
 */
import * as THREE from "three";
import type { CareerPlayer } from "@/lib/career/contract";
import type { LookPatch } from "@/lib/rebuild/nba/play/appearance";
import { CT } from "@/lib/rebuild/nba/play/court";
import type { Ent, PPlayer } from "@/lib/rebuild/nba/play/sim";
import { asNewPlayer, loadBodies } from "@/components/rebuild/nba/gameday/mocap";
import { Rig, type RigCtx, type TeamLook } from "@/components/rebuild/nba/gameday/player3d";

export type Shot = "full" | "head" | "body" | "feet";
export interface ViewOf {
  id: string;
  last: string;
  num: string;
  ht: number;
  wt: number;
  look: LookPatch;
  colors: { c: string; c2: string; word: string };
}

/** The shared look record, in the words the 3D player understands. */
export function lookPatch(p: Pick<CareerPlayer, "look" | "body">, gear: Record<string, string> = {}): LookPatch {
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
const SHOTS: Record<Shot, [number, number]> = { full: [0.53, 2.75], head: [0.915, 0.62], body: [0.7, 1.5], feet: [0.2, 1.35] };

export class PlayerView {
  private r: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(26, 1, 0.1, 80);
  private rig: Rig | null = null;
  private ent: Ent | null = null;
  private shadow = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4, depthWrite: false });
  private blob = new THREE.CircleGeometry(1, 28);
  private key = new THREE.SpotLight(0xfff2dc, 260, 40, 0.42, 0.7, 1.6);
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
  private lift = 0;

  constructor(private canvas: HTMLCanvasElement) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" }));
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.12;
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
    const front = new THREE.DirectionalLight(0xfff6ea, 0.62);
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
    // The game stands him on its own floor; here his spot is the middle.
    const holder = new THREE.Group();
    holder.position.set(-(ent.x - CT.rimX), 0, -ent.y);
    holder.add(rig.root);
    this.lift = 0;
    rig.root.traverse((o) => ((o.castShadow = true), (o.frustumCulled = false)));
    this.scene.add(holder);
    this.sideA.color.set(v.colors.c).lerp(new THREE.Color("#ffffff"), 0.35);
    this.sideB.color.set(v.colors.c2).lerp(new THREE.Color("#ffffff"), 0.35);
  }
  private drop() {
    if (!this.rig) return;
    this.rig.root.parent?.removeFromParent();
    this.rig.dispose();
    this.rig = null;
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
    // Facing the camera is −y in the game's own directions.
    this.ent.dir = Math.PI / 2 - this.turn;
    const far = new THREE.Vector3(0, 3, 60);
    const cx: RigCtx = { dt, clock: this.clock, flip: false, has: false, guard: false, ball: far, ballState: "loose", incoming: -1, onBall: false, rim: far, threat: null };
    this.rig.update(this.ent, cx);
    const H = this.rig.H;
    // Tall and narrow screens need more room to fit his shoulders than his height.
    const wide = Math.max(1, 0.62 / this.cam.aspect);
    const d = this.at[1] * H * (this.at[1] > 2 ? Math.max(1, wide * 0.86) : wide);
    this.cam.position.set(0, this.at[0] * H + (this.at[1] > 2 ? H * 0.06 : 0) + this.lift, d);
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
  }
}
