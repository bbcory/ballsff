/**
 * Career — your player standing under his light: the locker stall on Home, the creator, the story's staged scenes.
 * Both sports use the same body here (he's out of his helmet), in his team's colors. One small scene, drawn only while
 * it's on screen, thrown away when it isn't.
 */
import { watchScreen, type Watched } from "@/lib/rebuild/phone-report";
import { lendSurface, takeBack } from "@/components/rebuild/gameday/spare-surface";
import * as THREE from "three";
import { letGo } from "@/components/rebuild/gameday/let-go";
import { arcadeOn } from "@/lib/rebuild/arcade";
import { Restful } from "@/lib/rebuild/restful";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { CareerPlayer, CareerSport } from "@/lib/career/contract";
import type { LookPatch } from "@/lib/rebuild/nba/play/appearance";
import { CT } from "@/lib/rebuild/nba/play/court";
import type { Ent, PPlayer } from "@/lib/rebuild/nba/play/sim";
import { hangers, hangParts, padBody, paintAthlete, paintHelmet, TALL } from "@/components/rebuild/gameday/body3d";
import { type GearDresser, gearDresser } from "@/components/rebuild/gameday/gear3d";
import { gearLook } from "@/lib/career/nba/world/gear-look";
import { dress } from "./nba/world/gear3d";
import { Drive, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { heroLook } from "@/lib/career/hero-look";
import { standTall } from "@/components/rebuild/athlete/hero-stand";
import { Talker } from "@/components/rebuild/athlete/talk";
import { Face, isMood } from "@/components/rebuild/athlete/mood";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { heroReady, heroSteps, loadHero } from "@/components/rebuild/athlete/hero";
import type { Held } from "./holds";
import { Alive } from "./alive";
import type { AfterGame } from "./after-game";
import { type Feeling, HIMSELF } from "./how-he-feels";
import { Rig, type TeamLook } from "@/components/rebuild/nba/gameday/player3d";

export type Shot = "full" | "head" | "body" | "feet" | "face" | "bust";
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
  /** Football, arcade look: with his helmet on (while its shell, cage and visor are being picked). */
  helmet?: boolean;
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
    hero: heroLook(p.look),
    hand: p.body.hand,
  };
}

const _eu = new THREE.Euler();
const ink = (hex: string) => {
  const c = new THREE.Color(hex);
  return c.r * 0.3 + c.g * 0.59 + c.b * 0.11 > 0.45 ? "#101216" : "#f4f4f2";
};
function entOf(v: ViewOf): Ent {
  const pl = { id: v.id, n: v.last, j: v.num, p: "SF", ht: v.ht, wt: v.wt, look: v.look, a: {}, td: {} } as unknown as PPlayer;
  return { i: 0, side: 0, team: 0, ri: 0, pl, x: CT.rimX, y: 24, vx: 0, vy: 0, dir: 0, z: 0, act: "idle", shot: null, man: -1, tx: 0, ty: 0, slot: -1, stun: 0, mv: 0, mvx: 0, mvy: 0, cd: 0, rcd: 0, jump: 0, react: 0, hands: 0, burst: 0, mk: 0, cut: 0, late: 0, hot: false, caught: 999, from: -1, since: 999, st: {} } as unknown as Ent;
}

/** Where the camera looks and how close, by what is being edited: height as a share of his, distance in heights. */
const SHOTS: Record<Shot, [number, number]> = { full: [0.53, 2.75], head: [0.905, 0.62], face: [0.915, 0.46], body: [0.7, 1.5], bust: [0.82, 1.1], feet: [0.2, 1.35] };

/** The arcade man's head is bigger and higher. */
const ARCADE_SHOTS: Record<Shot, [number, number]> = { full: [0.555, 2.78], head: [0.952, 1.02], face: [0.955, 0.82], body: [0.76, 1.62], bust: [0.87, 1.16], feet: [0.17, 1.35] };
const _hd = new THREE.Vector3();

export class PlayerView {
  private r: THREE.WebGLRenderer;
  readonly canvas: HTMLCanvasElement;
  private scene = new THREE.Scene();
  private cam = new THREE.PerspectiveCamera(26, 1, 0.1, 80);
  /** The soft room's picture on the borrowed surface. The surface is kept for whoever comes next, so this is given back by hand. */
  private room: THREE.WebGLRenderTarget | null = null;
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
  /** Inches of the tallest man this picture has to hold. 0 = the camera fits whoever stands there. */
  stageHt = 0;
  private at: [number, number] = [...SHOTS.full];
  private to: [number, number] = SHOTS.full;
  private seq = 0;
  private midX = 0;
  private dead = false;
  private readonly arcade = arcadeOn();
  /** Just changed: he gives a little hop (arcade). */
  private pop = 1;
  /** Football: the body in pads under his own head. */
  private pads: { own: { dispose(): void }[]; undress?: void | (() => void) } | null = null;

  /** His eyes stay open until then (ms): in a still picture always, and in the first moment of a line. */
  private awake = 0;
  /** `still`: never on the page, one picture at a time (`snap`), this many pixels wide and high. */
  constructor(still?: number, talk = false) {
    const r = (this.r = lendSurface());
    this.canvas = r.domElement;
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.02;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    // One man under one light, with his team's color catching each shoulder from behind.
    this.scene.add(new THREE.HemisphereLight(0xe9edf6, 0x2b221a, 0.4));
    // A soft room round him, so eyes, skin and shoes have something to reflect.
    const pm = new THREE.PMREMGenerator(r);
    this.room = pm.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.room.texture;
    this.scene.environmentIntensity = 0.26;
    pm.dispose();
    this.key.position.set(2.6, 15, 9);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(1024, 1024);
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.03;
    this.key.target.position.set(0, 3.4, 0);
    this.sideA.position.set(-7, 6, -6);
    this.sideB.position.set(7, 5, -6);
    if (this.arcade) {
      // Bright and simple: a strong warm key and hard color on both shoulders.
      this.key.intensity = 205;
      this.sideA.intensity = 3.4;
      this.sideB.intensity = 2.8;
    }
    const front = new THREE.DirectionalLight(0xfff6ea, this.arcade ? 0.8 : 0.5);
    front.position.set(-2, 6, 10);
    this.scene.add(this.key, this.key.target, this.sideA, this.sideB, front);
    const floor = new THREE.Mesh(new THREE.CircleGeometry(5, 48), new THREE.ShadowMaterial({ opacity: 0.5 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);
    if (still) {
      this.awake = Infinity;
      // (`talk`: somebody close, talking. The stage's bright light washed his skin out to wax.)
      if (talk) (this.key.intensity *= 0.62), (this.sideA.intensity *= 0.45), (this.sideB.intensity *= 0.45);
      r.setPixelRatio(1);
      r.setSize(still, still, false);
      this.cam.aspect = 1;
      this.cam.updateProjectionMatrix();
      return;
    }
    this.report = watchScreen("Career figure", () => ({ level: 0, sharp: r.getPixelRatio() }));
    this.size();
    this.raf = requestAnimationFrame(this.frame);
  }
  private report: Watched | null = null;
  /** One picture of this man, or nothing when somebody else was asked for meanwhile. */
  async snap(v: ViewOf, shot: Shot, near = 1, turn?: number, faces: readonly string[] = [], each?: (i: number, pic: string) => void): Promise<string | null> {
    await this.show(v);
    if (this.dead || !this.rig) return null;
    this.look(shot);
    if (turn !== undefined) this.turnTo = turn;
    this.nod = turn === undefined ? 0 : 0.11;
    [this.turn, this.at, this.pop, this.midX] = [this.turnTo, [this.to[0], this.to[1] * near], 1, 0];
    this.to = [...this.at];
    const rig = this.rig;
    await this.paints();
    if (this.dead || this.rig !== rig) return null;
    // (Twice: the first settles his pose and puts his head where the camera looks for it.)
    for (const dt of [0.2, 0.2]) this.draw(dt);
    const pic = this.canvas.toDataURL("image/webp", 0.8);
    // (The same man with each of the faces he pulls: only numbers his head's paint reads, so he is not made again.)
    // ("back": from behind, for the edge of a picture that is somebody else's.)
    const front = this.turn;
    faces.forEach((show, i) => {
      this.turn = this.turnTo = show === "back" ? Math.sign(front || 1) * (Math.PI - 0.62) : front;
      this.feel(show);
      this.draw(0);
      each?.(i, this.canvas.toDataURL("image/webp", 0.8));
    });
    this.turn = this.turnTo = front;
    if (faces.length) this.feel(null);
    return pic;
  }
  /** What is on it now, to stand in while the next screen gets its own one ready. */
  keep(): string | null {
    if (this.dead || !this.rig || !this.ent) return null;
    this.draw(0);
    return this.canvas.toDataURL("image/webp", 0.8);
  }
  /** Off the page for a moment, between two screens: nothing is drawn, nothing is thrown away. */
  rest() {
    cancelAnimationFrame(this.raf);
    this.onDrawn = null;
  }
  /** Something covers him: not one picture till `goOn`. Unlike `rest`, everything stays as it was. */
  halt() {
    cancelAnimationFrame(this.raf);
  }
  goOn() {
    if (this.dead) return;
    this.last = 0;
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.frame);
  }
  /** On the next screen: the same man, in its frame, facing the front again. */
  wake() {
    if (this.dead) return;
    this.last = 0;
    this.stageHt = 0;
    this.turn = this.turnTo = 0.32;
    this.size();
    this.at = [...this.to];
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.frame);
  }
  /** Who stands there, in the words of whoever asked for him (so nobody is built twice). */
  shown = "";
  /** He has been drawn at least once. */
  onDrawn: (() => void) | null = null;

  /** Puts this man on (or changes what he wears). Quick calls while a slider moves only draw the last one. */
  async show(v: ViewOf): Promise<void> {
    const n = ++this.seq;
    if (this.rig) await new Promise((ok) => requestAnimationFrame(ok));
    if (this.dead || n !== this.seq) return;
    await Promise.all([loadAthletes("nba"), v.sport === "nfl" ? loadAthletes("nfl") : null, loadHero(0, v.sport === "nfl").catch(() => undefined)]);
    if (this.arcade && v.sport === "nfl") this.dresser ??= await import("./nfl/world/arcade-gear").then((m) => ((this.paintOn = m.gearPaintOn), m.dressArcadePlayer), () => null);
    const has = v.sport === "nba" ? v.wear?.["holds"] : undefined, holds = has ? await import("./holds").catch(() => null) : null;
    if (this.dead || n !== this.seq) return;
    const team: TeamLook = { body: v.colors.c, edge: v.colors.c2, ink: ink(v.colors.c), word: v.colors.word };
    const ent = entOf(v);
    const modern = v.sport === "nba" && heroReady(0);
    if (modern) ent.pl.cx = { ...ent.pl.cx, gear: v.wear ?? {} } as never;
    const rig = new Rig(ent, team, this.shadow, this.blob, this.r.capabilities.getMaxAnisotropy(), true, v.sport === "nba");
    let pads: PlayerView["pads"] = null;
    if (v.sport === "nfl") {
      const steps = this.suitSteps(v, rig);
      // (New look, on the page: built in portions, so the screen moves and answers meanwhile. Whoever stood there stands until he is done.)
      const slowly = this.arcade && this.canvas.isConnected && !document.hidden;
      for (;;) {
        if (slowly) await new Promise((ok) => requestAnimationFrame(() => setTimeout(ok)));
        if (this.dead || n !== this.seq) return rig.dispose();
        // (Painted with the gear's lines in it from the start: one version of the paint, not two.)
        const off = this.paintOn?.();
        const s = steps.next();
        off?.();
        if (s.done) {
          pads = s.value;
          break;
        }
      }
    }
    this.retire();
    this.rig = rig;
    this.ent = ent;
    this.sport = v.sport;
    this.pads = pads;
    const holder = new THREE.Group();
    holder.add(rig.root);
    if (v.sport !== "nfl") {
      // What he wears: cut from his own body, so it fits whatever build he has.
      if (!modern) dress(rig.skin.geometry, v.wear ?? {}, { H: rig.H, reach: 1, righty: v.look.hand !== "left" });
      rig.finishStanding();
    }
    // (The story's people: a ball under the arm, an apron.)
    if (holds && rig.body) {
      const skins: THREE.SkinnedMesh[] = [];
      rig.root.traverse((o) => void ((o as THREE.SkinnedMesh).isSkinnedMesh && o.visible && skins.push(o as THREE.SkinnedMesh)));
      this.held = holds.hold(has!, rig.body, skins);
    }
    // (He blinks by the clock, wherever that is: a picture could be taken in just that moment.)
    rig.root.traverse((o) => {
      const eyes = ((o as THREE.Mesh).material as THREE.Material | undefined)?.userData?.["paint"]?.lookK?.value as THREE.Vector4 | undefined, was = o.onBeforeRender;
      if (eyes) o.onBeforeRender = (...a) => (was.apply(o, a), performance.now() < this.awake && (eyes.z = 0));
    });
    if (this.arcade && this.clock > 0.5) this.pop = 0;
    this.fresh = true;
    rig.root.traverse((o) => ((o.castShadow = true), (o.frustumCulled = false)));
    this.scene.add(holder);
    this.sideA.color.set(v.colors.c).lerp(new THREE.Color("#ffffff"), 0.35);
    this.sideB.color.set(v.colors.c2).lerp(new THREE.Color("#ffffff"), 0.35);
  }
  // ── a talk: several people kept, one of them live at a time (tale/live.ts) ──
  /** Whoever was brought, by name, out of sight until it is his turn. */
  private cast = new Map<string, { rig: Rig; ent: Ent; pads: PlayerView["pads"]; held: Held | null; talker: Talker; faced: Face }>();
  /** Who speaks now: he moves like somebody who talks and not like a man on a stand. */
  private talker: Talker | null = null;
  private faced: Face | null = null;
  /**
   * How whoever is on now feels about the line on screen: a word and how much of it ("smile:10", "sad:5"), or nothing. `mine`: it is his own line, else he
   * listens. A live one gets there in a quarter of a second, and his mouth goes with the words as long as `talker.speaks`; a still one is there at once.
   */
  feel(show: string | null, mine = true) {
    const body = this.rig?.body;
    if (!body) return;
    const [word = "", tenths] = (show ?? "").split(":"), m = isMood(word) ? word : "calm", k = Number(tenths ?? 10) / 10;
    this.faced ??= new Face(body);
    if (mine) this.faced.feels(m, k);
    else this.faced.listens(m, k);
    if (!this.talker) this.faced.still();
  }
  /** Makes somebody for later. False when it could not be done, or the scene is gone. */
  async bring(who: string, v: ViewOf, seed: number): Promise<boolean> {
    if (this.dead || this.cast.has(who)) return !this.dead;
    // (Made as anybody here is, while whoever speaks waits a moment in his last picture.)
    const [rig, ent, pads, held, was] = [this.rig, this.ent, this.pads, this.held, this.faced];
    [this.rig, this.ent, this.pads, this.held] = [null, null, null, null];
    await this.show(v);
    const made = this.rig as Rig | null;
    if (made?.body && this.ent) {
      const talker = new Talker(made.body, seed), faced = new Face(made.body, seed);
      this.cast.set(who, { rig: made, ent: this.ent, pads: this.pads, held: this.held, talker, faced });
      made.root.visible = false;
    }
    if (this.dead) return false;
    [this.rig, this.ent, this.pads, this.held, this.faced] = [rig, ent, pads, held, was];
    await this.paints();
    return !this.dead && this.cast.has(who);
  }
  /** Brought people, lent to a scene of two that stands and draws them itself (draft-hug). Given back by `dispose`. */
  lend(...names: string[]) {
    const people = names.map((n) => this.cast.get(n));
    if (this.dead || people.some((c) => !c?.rig.body)) return null;
    return { r: this.r, scene: this.scene, people: people.map((c) => ({ root: c!.rig.root, ath: c!.rig.body!, face: c!.faced, H: c!.rig.H })) };
  }
  private painting: Promise<unknown> | null = null;
  /** His paints, worked out on the side: left to his first picture, the whole page stands still for as long as that takes. */
  private paints(): Promise<unknown> {
    return (this.painting = this.r.compileAsync(this.scene, this.cam).catch(() => undefined));
  }
  /** It is this one's turn: in the same frame as his still picture, from the next picture on. */
  turnOf(who: string, turn?: number, shot: Shot = "body"): Talker | null {
    const c = this.cast.get(who);
    if (!c || this.dead) return null;
    for (const x of this.cast.values()) x.rig.root.visible = x === c;
    // (He was a picture since his last line: what he felt then is over.)
    if (this.talker !== c.talker) c.faced.feels("calm"), c.faced.still();
    [this.rig, this.ent, this.pads, this.held, this.talker, this.faced] = [c.rig, c.ent, c.pads, c.held, c.talker, c.faced];
    // (A child stands small, as in the still picture: people.ts.)
    this.stageHt = shot === "body" && (c.ent.pl.ht ?? 74) < 62 ? 74 : 0;
    this.awake = performance.now() + 900;
    this.look(shot);
    if (turn !== undefined) (this.turnTo = turn), (c.talker.open = turn > 0 ? -1 : 1);
    [this.turn, this.at, this.pop, this.midX] = [this.turnTo, [...this.to], 1, 0];
    this.draw(1 / 60);
    return c.talker;
  }
  /** Draws from now on by itself; `each` is told how long it was since the picture before (ms). Again with nothing: it stops. */
  run(each?: (ms: number) => void) {
    cancelAnimationFrame(this.raf);
    if (!each) return;
    let was = 0;
    const next = (t: number) => {
      if (this.dead) return;
      this.raf = requestAnimationFrame(next);
      const ms = was ? t - was : 0;
      was = t;
      if (document.hidden || !this.rig) return;
      this.draw(Math.min(0.05, ms / 1000));
      if (ms) each(ms);
    };
    this.raf = requestAnimationFrame(next);
  }
  /** What he has with him (holds.ts). */
  private held: Held | null = null;
  /** The last man, kept one more frame so his paint isn't thrown away and mixed again. */
  private old: (() => void) | null = null;
  private retire() {
    this.held?.dispose();
    this.held = null;
    this.old?.();
    this.old = null;
    const { rig, pads } = this;
    this.faced = null;
    this.alive?.dispose();
    this.alive = null;
    this.showing = "";
    if (!rig) return;
    pads?.undress?.();
    rig.root.parent?.removeFromParent();
    this.pads = null;
    this.rig = null;
    this.old = () => {
      for (const o of pads?.own ?? []) o.dispose();
      rig.dispose();
    };
  }
  private drop() {
    this.faced = null;
    this.alive?.dispose();
    this.alive = null;
    this.held?.dispose();
    this.held = null;
    this.old?.();
    this.old = null;
    if (!this.rig) return;
    this.pads?.undress?.();
    for (const o of this.pads?.own ?? []) o.dispose();
    this.pads = null;
    this.rig.root.parent?.removeFromParent();
    this.rig.dispose();
    this.rig = null;
  }
  /** The arcade man's football gear, once it has come down. */
  private dresser: GearDresser | null = null;
  private paintOn: (() => () => void) | null = null;
  /** Football: his own head (face, hair, beard) on the body in pads. */
  private suitUp(v: ViewOf, rig: Rig) {
    const steps = this.suitSteps(v, rig);
    for (;;) {
      const s = steps.next();
      if (s.done) return void (this.pads = s.value);
    }
  }
  /** `suitUp` in portions. What he wears comes back at the end; whoever asked puts it in `pads`. */
  private *suitSteps(v: ViewOf, rig: Rig): Generator<undefined, PlayerView["pads"]> {
    const { H, body: ath, build } = rig;
    if (!ath || !build) return null;
    const geo = rig.skin.geometry;
    const pos = geo.getAttribute("position");
    const idx = geo.getIndex()!;
    const keep: number[] = [];
    for (let i = 0; i < idx.count; i += 3) {
      const t = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)];
      // The head and the neck under it; the shoulders and shirt go.
      if (t.every((k) => pos.getY(k) > H * 0.795 && (pos.getY(k) > H * 0.885 || Math.abs(pos.getX(k)) < H * 0.05))) keep.push(...t);
    }
    geo.setIndex(keep);
    rig.finishStanding();
    // The modelled man, when he is here, in place of the old head and pads.
    const modern = heroReady(0);
    if (modern) {
      rig.skin.visible = false;
      rig.hideHair();
    }
    const lum = (hex: string) => {
      const c = new THREE.Color(hex);
      return c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
    };
    const c = v.colors;
    const pants = lum(c.c2) > 0.3 ? c.c2 : lum(c.c) > 0.3 ? "#1b1c20" : "#d9d9d4";
    const paint = { jersey: c.c, trim: c.c2, ink: ink(c.c), outline: lum(c.c) > 0.45 ? "#ffffff" : lum(c.c2) > 0.5 ? "#101216" : c.c2, pants, stripe: c.c, sock: v.wear?.["sockC"] ?? v.look.sock ?? c.c, skin: v.look.skin ?? "#a87450", glove: v.wear?.["gloves"] === "none" ? (v.look.skin ?? "#a87450") : v.wear?.["gloveC"] ?? (lum(c.c) > 0.4 ? "#17181c" : "#f1f1ee"), shoe: v.wear?.["shoeC"] ?? v.look.shoe ?? "#17181c" };
    /** His team's shell, as the game paints it. */
    const lid = () => {
      const plain = lum(c.c2) > 0.75;
      const [shell, stripe] = plain ? [c.c, "#ffffff"] : [c.c2, c.c];
      return paintHelmet(shell, stripe, (c.word || v.last).slice(0, 2).toUpperCase(), lum(shell) > 0.35 ? "#14181f" : "#ffffff", lum(shell) > 0.35 ? "rgba(255,255,255,0.5)" : stripe).image as HTMLCanvasElement;
    };
    const man = modern ? yield* heroSteps(ath, { ap: appearanceOf({ id: v.id, ht: v.ht, wt: v.wt, look: v.look }), build, gear: {}, level: 0, seed: 1, kit: { body: paint.jersey, edge: paint.trim, ink: paint.ink, word: "", num: v.num, name: v.last.toUpperCase(), shoe: paint.shoe, accent: paint.trim, sole: "#e4e6ea", sock: paint.sock, side: 1 }, football: { pants: paint.pants, stripe: paint.stripe, sock: paint.sock, glove: paint.glove, bare: v.wear?.["gloves"] === "none", helmet: this.dresser && v.helmet ? lid() : null, cage: "#888888", ink: paint.ink, outline: paint.outline } }) : null;
    const map = paintAthlete(paint, v.num, v.last, 0);
    const suit = padBody(build, false, false);
    const mat = new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.74, metalness: 0, envMapIntensity: 0.5, side: THREE.DoubleSide });
    const mesh = new THREE.SkinnedMesh(suit, mat);
    ath.bindHeights(mesh);
    mesh.visible = !man;
    const size = H / TALL;
    const hold = hangers(ath, size);
    // He stands here without his helmet, so what hangs on it (visor, mask) goes nowhere.
    hold["head"]!.removeFromParent();
    const undress = (this.dresser ?? gearDresser())?.(hangParts(rig.root, hold), { pick: { ...v.wear, ...(v.look.hand === "left" ? { hand: "left" } : {}) }, colors: paint, big: v.wt > 268 });
    return { own: [suit, mat, map, ...(man ? [man] : [])], undress };
  }
  private fresh = true;
  private pose = new Drive();
  /** His chin down by this much, for somebody who looks at another and not over his head. */
  private nod = 0;
  /** Your own player where he only stands: he lives there (alive.ts). "home": all of him, with a ball now and then; "page": from the waist up; "scene": all of him, without a ball. */
  lives: "home" | "page" | "scene" | null = null;
  private alive: Alive | null = null;
  /** The result screen: what the game was (only where he lives). */
  after: AfterGame | null = null;
  /** What his face shows (so it is told once, not every picture). */
  private showing = "";
  /** How his career is going (how-he-feels.ts). */
  feeling: Feeling = HIMSELF;
  tapped() {
    this.alive?.tapped();
  }
  live(how: PlayerView["lives"]) {
    if (how === this.lives) return;
    this.lives = how;
    this.alive?.dispose();
    this.alive = null;
    this.showing = "";
    // (On the next screen he is as he was made.)
    if (!how) this.faced?.feels("calm"), this.faced?.still(), this.faced?.frame(0);
  }
  /** (Less movement, set on the phone: he only breathes.) */
  private readonly calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  private sport: CareerSport = "nba";
  /** At ease: the recorded stand, breathing, looking about a little. */
  private stand(dt: number) {
    const ath = this.rig?.body;
    if (!this.rig || !ath) return;
    const t = this.clock;
    this.rig.root.rotation.y = this.turn;
    if (this.talker) return this.talker.frame(dt), this.faced?.frame(dt, this.talker.speaking);
    const d = this.pose;
    d.look = 0.55;
    d.head.setFromEuler(_eu.set(0.05 + this.nod + Math.sin(t * 1.5) * 0.01, Math.sin(t * 0.37) * 0.12, 0));
    // Arms a little off his sides, so sleeves and gloves show.
    d.chest.setFromEuler(_eu.set(-0.02 + Math.sin(t * 1.5) * 0.012, 0, 0));
    d.arms = [0.8, 0.8];
    for (const i of [0, 1] as const) {
      const s = i ? -1 : 1;
      d.arm[i]!.setFromEuler(_eu.set(i ? 0.06 : 0.1, 0, s * (0.17 + Math.sin(t * 1.5) * 0.006)));
      d.fore[i]!.setFromEuler(_eu.set(i ? -0.26 : -0.32, 0, s * 0.08));
      d.hand[i]!.setFromEuler(_eu.set(-0.3, s * -0.35, s * 0.05));
    }
    ath.move({ dt, vf: 0, vl: 0, af: 0, al: 0, low: false, ball: false, snap: this.fresh, clock: t, seed: 0.3 });
    ath.finish(d, dt, this.fresh);
    if (this.lives && this.arcade && !this.held) {
      const a = (this.alive ??= new Alive(ath, { ball: this.lives === "home" && this.sport === "nba", half: this.lives === "page", scene: this.lives === "scene", sleeves: this.sport === "nfl" }));
      a.still = this.calm;
      a.feeling = this.feeling;
      a.after = this.after;
      a.front = -Math.atan2(Math.sin(this.turn), Math.cos(this.turn));
      standTall(ath, a.tall);
      a.frame(dt);
      const [mood, k] = a.face, is = `${mood}:${k}`;
      this.faced ??= new Face(ath);
      if (a.wearing) this.faced.wears(a.wearing), (this.showing = "");
      else {
        if (is !== this.showing) this.faced.feels(mood, k);
        this.showing = is;
      }
    } else standTall(ath);
    this.faced?.frame(dt);
    this.held?.step();
    this.fresh = false;
  }
  look(at: Shot) {
    this.to = (this.arcade ? ARCADE_SHOTS : SHOTS)[at];
    if (at === "head") this.turnTo = 0.42;
    if (at === "face") this.turnTo = 0.22;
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
  /** Battery: while he only stands and nobody has touched for two seconds, every second picture is left out (restful.ts). */
  private readonly restful = new Restful(2000);
  private get stands() {
    return this.arcade && !this.talker && !this.onDrawn && !this.alive?.doing && this.pop >= 1 && Math.abs(this.turnTo - this.turn) < 0.01 && Math.abs(this.to[0] - this.at[0]) + Math.abs(this.to[1] - this.at[1]) < 0.01;
  }
  private frame = (t: number) => {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.frame);
    // (Left out before the clock is read, so the next picture moves him on by both.)
    const calm = this.stands;
    if (this.restful.skip(t, calm)) return void this.report?.rests();
    const dt = Math.min(0.05, (t - this.last) / 1000 || 0);
    this.last = t;
    if (!this.rig || !this.ent || document.hidden) return;
    this.draw(dt);
    this.report?.up();
    this.report?.frame(t);
    this.onDrawn?.();
    this.onDrawn = null;
  };
  private draw(dt: number) {
    if (!this.rig || !this.ent) return;
    this.clock += dt;
    const k = 1 - Math.exp(-dt * 7);
    this.turn += (this.turnTo - this.turn) * k;
    this.at = [this.at[0] + (this.to[0] - this.at[0]) * k, this.at[1] + (this.to[1] - this.at[1]) * k];
    this.stand(dt);
    if (this.pop < 1) {
      this.pop = Math.min(1, this.pop + dt * 3.2);
      const p = Math.sin(this.pop * Math.PI * 2) * (1 - this.pop) * 0.05;
      this.rig.root.scale.set(1 - p * 0.6, 1 + p, 1 - p * 0.6);
    }
    // (`stageHt`: the camera stands where it would for somebody that tall, so a smaller man looks smaller.)
    const H = this.rig.H * (this.stageHt && this.ent.pl.ht ? Math.max(1, this.stageHt / this.ent.pl.ht) : 1);
    // Tall and narrow screens need more room to fit his shoulders than his height.
    const wide = Math.max(1, 0.62 / this.cam.aspect);
    const d = this.at[1] * H * (this.at[1] > 2 ? Math.max(1, wide * 0.86) : wide);
    // Close up, the camera stays on his face as he shifts about.
    const near = Math.max(0, Math.min(1, ((this.arcade ? 1.3 : 0.95) - this.at[1]) / 0.3));
    const x = near && this.rig.body ? this.rig.body.headAnchor.getWorldPosition(_hd).x * near : 0;
    this.midX += (x - this.midX) * Math.min(1, dt * 5);
    this.cam.position.set(this.midX, this.at[0] * H + (this.at[1] > 2 ? H * 0.06 : 0), d);
    this.cam.lookAt(this.midX, this.at[0] * H, 0);
    this.r.render(this.scene, this.cam);
    this.old?.();
    this.old = null;
  }
  /** Local testing: where the camera is. */
  get ready() {
    return !!this.rig;
  }
  dispose() {
    // (Once only: the surface is somebody else's after that.)
    if (this.dead) return;
    this.report?.close();
    this.dead = true;
    cancelAnimationFrame(this.raf);
    // (Not while paints are being worked out: thrown away under it, that wait never ends.)
    if (this.painting) void this.painting.then(() => this.clear());
    else this.clear();
  }
  private clear() {
    letGo(this.r, this.scene);
    if (this.cast.size) [this.rig, this.pads, this.held, this.talker] = [null, null, null, null];
    for (const c of this.cast.values()) {
      c.talker.dispose();
      c.held?.dispose();
      c.pads?.undress?.();
      for (const o of c.pads?.own ?? []) o.dispose();
      c.rig.root.parent?.removeFromParent();
      c.rig.dispose();
    }
    this.cast.clear();
    this.drop();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
    });
    this.blob.dispose();
    this.shadow.dispose();
    // (The texture alone frees nothing: letGo above cannot reach what a render target made.)
    this.room?.dispose();
    takeBack(this.r);
  }
}
