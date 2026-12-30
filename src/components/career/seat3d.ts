/**
 * Career — his seat before a game (arcade look), both sports: the bench or the sideline, the last seconds. A towel over his head; he takes it off, laces a
 * shoe, the coach stops by with one word, he nods. Who starts stands up and walks out into the light; who doesn't stays, and the game begins without him.
 * One small scene of its own, built while the ride there is shown, thrown away as the game opens. It changes nothing about the game.
 */
import { watchScreen, type Watched } from "@/lib/rebuild/phone-report";
import * as THREE from "three";
import { gearOfOutfit, loadStreet, type Outfit, piecesOf } from "@/components/park/clothes/wear";
import { Athlete, BI, loadAthletes } from "@/components/rebuild/athlete/athlete";
import { heroReady, loadHero, makeHero } from "@/components/rebuild/athlete/hero";
import { SKINS } from "@/components/rebuild/athlete/hero-look";
import { want } from "@/components/rebuild/athlete/packs";
import { Talker } from "@/components/rebuild/athlete/talk";
import { hangers, hangParts, padBuild, paintHelmet, TALL } from "@/components/rebuild/gameday/body3d";
import { arcadeAppearance } from "@/components/rebuild/nba/gameday/arcade-looks";
import type { CareerLook, GameAsk } from "@/lib/career/contract";
import { makeRng, mixSeed } from "@/lib/games/rng";
import { appearanceOf } from "@/lib/rebuild/nba/play/appearance";
import { lookPatch } from "./player3d-view";
import { lookFor } from "./tale/people";
import { wearNumber } from "@/lib/career/numbers";

/** When what happens (seconds), and how long it all takes. */
export const SEAT = { off: 1.1, lace: 2.5, coach: 3.2, says: 5.3, nod: 6.5, up: 7.5, out: 8.4, end: 9.6 } as const;
/** What the coach says: the one thing he has to know. */
export const coachSays = (role: { starter: boolean; share: number }): string =>
  role.starter ? "You're starting. Go set the tone." : role.share > 0.3 ? "You're first in. Stay warm." : "Stay ready. I'll call your name.";

const lum = (hex: string) => {
  const c = new THREE.Color(hex);
  return c.r * 0.3 + c.g * 0.59 + c.b * 0.11;
};
const ink = (hex: string) => (lum(hex) > 0.45 ? "#101216" : "#f4f4f2");
const ease = (k: number) => {
  const c = Math.min(1, Math.max(0, k));
  return c * c * (3 - 2 * c);
};
interface Man {
  ath: Athlete;
  t: Talker;
  gone(): void;
}
/** Camera: when, where from and at what (his heights; he sits at 0, his right hand toward −x, the floor before him toward +z). */
const SHOTS: [t: number, from: [number, number, number], to: [number, number, number]][] = [
  [0, [-0.62, 0.5, 1.75], [0, 0.42, 0]],
  [1.9, [-0.66, 0.42, 1.55], [0, 0.42, 0]],
  [3.3, [-0.85, 0.2, 1.15], [-0.06, 0.26, 0]],
  [4.4, [-0.85, 0.24, 1.25], [-0.02, 0.32, 0]],
  [5.6, [-0.85, 0.56, 1.95], [0.1, 0.58, 0]],
  [7.4, [-0.7, 0.58, 1.95], [0.06, 0.58, 0]],
  [8.6, [-0.55, 0.5, 2.5], [0, 0.66, 0.2]],
  [9.6, [-0.5, 0.48, 2.7], [0.05, 0.66, 0.6]],
];

export class SeatScene {
  private readonly r: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly cam = new THREE.PerspectiveCamera(30, 1, 0.1, 120);
  private readonly trash: { dispose(): void }[] = [];
  private men: Man[] = [];
  private raf = 0;
  private last = 0;
  private dead = false;
  private readonly did = new Set<string>();
  /** Football: what puts his own gear on him (visor and mask stay with the helmet on the bench). */
  private dresser: typeof import("./nfl/world/arcade-gear") | null = null;
  /** How far it is (seconds). */
  at = 0;
  /** The coach speaks (his line), or has done (null). `x`, `y`: over his head, 0…1 of the picture. */
  onSay: ((line: string | null, x: number, y: number) => void) | null = null;
  /** 0…1: into the game. */
  onLight: ((k: number) => void) | null = null;
  onEnd: (() => void) | null = null;

  private constructor(private readonly canvas: HTMLCanvasElement, private ask: GameAsk) {
    const r = (this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }));
    r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
  }
  /** Everything he needs, and the scene. Fails quietly on a phone that can't have it: then the game opens as it did. */
  static async make(canvas: HTMLCanvasElement, ask: GameAsk, late: () => boolean = () => false, how: { /** The breath between two people (ms). */ rest?: () => number; /** Everybody sits: only the paints are missing. */ near?: () => void } = {}): Promise<SeatScene | null> {
    const nfl = ask.sport === "nfl";
    const polo: Outfit = { top: "polo", topA: ask.us.c, topB: ask.us.c2, topP: "plain", low: "track", lowA: "#2b2f38", lowB: "#8b919c", hat: "none", hatA: "#2b2f38", hatB: "#f4f4f0", shoes: "court", shoe: "#f4f4f0", shoeB: "#8b919c", sole: "#f4f4f0" } as Outfit;
    const [, , talk] = await Promise.all([loadAthletes("nba"), loadHero(0, nfl), want("nba-talk"), loadStreet(0, piecesOf(polo)).catch(() => undefined)]);
    if (!talk || !heroReady(0) || late()) return null;
    const dresser = nfl ? await import("./nfl/world/arcade-gear").catch(() => null) : null;
    if (late()) return null;
    const s = new SeatScene(canvas, ask);
    s.dresser = dresser;
    try {
      await s.build(polo, late, how);
      return s;
    } catch {
      s.dispose();
      return null;
    }
  }
  private own<T extends { dispose(): void }>(o: T): T {
    this.trash.push(o);
    return o;
  }

  private man(o: { id: string; ht: number; wt: number; look: ReturnType<typeof lookPatch>; wear: Record<string, string>; num: string; name: string; uniform: boolean; helmet?: boolean; mine?: boolean; seed: number }): Man {
    const { us, sport } = this.ask, nfl = sport === "nfl" && o.uniform;
    const ap = appearanceOf({ id: o.id, ht: o.ht, wt: o.wt, look: o.look } as Parameters<typeof appearanceOf>[0]);
    const build = nfl ? padBuild((o.wt - 190) / 130) : ap.build;
    const ath = new Athlete(o.ht / 12, build, "arcade", true);
    if (nfl) ath.pad(build);
    const pants = lum(us.c2) > 0.3 ? us.c2 : lum(us.c) > 0.3 ? "#1b1c20" : "#d9d9d4", shell = lum(us.c2) > 0.75 ? us.c : us.c2, stripe = shell === us.c ? "#ffffff" : us.c;
    // (Football's gear has words of its own for his shoes, socks and gloves; the same as on his page: player3d-view.ts.)
    const own = nfl && o.mine && this.dresser ? o.wear : null, skin = o.look.skin ?? "#a87450";
    const paint = { jersey: us.c, trim: us.c2, ink: ink(us.c), outline: us.c2, pants, stripe: us.c, sock: own?.["sockC"] ?? us.c, skin, glove: !own ? "#f4f4f2" : own["gloves"] === "none" ? skin : (own["gloveC"] ?? (lum(us.c) > 0.4 ? "#17181c" : "#f1f1ee")), shoe: own?.["shoeC"] ?? o.wear["shoeColor"] ?? "#f4f4f2" };
    const man = makeHero(ath, {
      ap: arcadeAppearance(ap, o.id), build, gear: nfl ? {} : o.wear, level: 0, seed: o.seed,
      kit: { body: us.c, edge: us.c2, ink: ink(us.c), word: o.uniform && !nfl ? us.ab : "", num: o.num, name: o.name.toUpperCase(), shoe: paint.shoe, accent: us.c2, sole: "#e4e6ea", sock: nfl ? paint.sock : "#f4f4f2", side: 1 },
      ...(nfl ? { football: { pants, stripe: us.c, sock: paint.sock, glove: paint.glove, bare: true, helmet: o.helmet ? (paintHelmet(shell, stripe, us.ab.slice(0, 2), ink(shell), stripe).image as HTMLCanvasElement) : null, cage: "#888888", ink: ink(us.c), outline: us.c2 } } : {}),
    } as Parameters<typeof makeHero>[1]);
    let undress: void | (() => void) = undefined;
    if (own) {
      const hold = hangers(ath, o.ht / 12 / TALL);
      hold["head"]!.removeFromParent();
      undress = this.dresser!.dressArcadePlayer(hangParts(ath.root, hold), { pick: { ...own, ...(o.look.hand === "left" ? { hand: "left" } : {}) }, colors: paint, big: o.wt > 268 });
    }
    ath.root.traverse((q) => ((q.castShadow = true), (q.frustumCulled = false)));
    this.scene.add(ath.root);
    const t = new Talker(ath, (o.seed % 97) / 97);
    return { ath, t, gone: () => (undress?.(), t.dispose(), man.dispose()) };
  }

  private paintOff: (() => void) | null = null;
  private paintBack() {
    this.paintOff?.();
    this.paintOff = null;
  }
  /** The game as he chose to play it: the seat was got ready before he had. */
  for(ask: GameAsk) {
    this.ask = ask;
  }
  private async build(polo: Outfit, late: () => boolean, how: { rest?: () => number; near?: () => void }) {
    const { ask, scene } = this, { player: p, us } = ask, H = p.body.ht / 12, r = makeRng(mixSeed(ask.seed, "seat"));
    // (A breath between two people, for the ride on the screen; and nobody more is made once it has gone on without him.)
    const rest = async () => {
      await new Promise((ok) => setTimeout(ok, how.rest?.() ?? 0));
      if (late()) throw new Error("too late");
    };
    this.place(H);
    // (Painted with the gear's lines in it from the start: one version of the paint for everybody here, not two.)
    this.paintOff = this.dresser?.gearPaintOn() ?? null;
    const gear = p.gear["home"] ?? {};
    this.men.push(this.man({ id: p.id, ht: p.body.ht, wt: p.body.wt, look: lookPatch(p, gear), wear: gear, num: p.num, name: p.last, uniform: true, mine: true, seed: 7 }));
    await rest();
    const like = (id: string, age: number, wear: Record<string, string>) => {
      const seed = mixSeed(ask.seed, id), look: CareerLook = lookFor({ id, name: "", seed, skin: SKINS[2 + (seed % (SKINS.length - 2))]!, mate: true }, age);
      return { look: lookPatch({ look, body: p.body, sport: "nba" } as Parameters<typeof lookPatch>[0], wear), wear, seed: seed % 1000 };
    };
    this.men.push(this.man({ id: "seat-coach", ht: 73, wt: 205, ...like("seat-coach", 50, gearOfOutfit(polo) as Record<string, string>), num: "", name: "", uniform: false }));
    await rest();
    for (const side of [1, -1]) {
      const ht = 75 + r.int(6);
      const m = this.man({ id: `seat-mate${side}`, ht, wt: ask.sport === "nfl" ? 225 + r.int(60) : 205 + r.int(30), ...like(`seat-mate${side}`, 24, {}), num: wearNumber(ask.sport, ask.sport === "nfl" ? "LB" : "SF", ask.level, new Set([p.num]), r.int(2 ** 31)), name: "", uniform: true, helmet: side > 0 });
      m.ath.root.position.set(side * 0.66 * H, 0, 0.01 * H);
      m.ath.root.rotation.y = side * -0.12;
      m.t.does("sit");
      this.men.push(m);
      await rest();
    }
    this.paintBack();
    const [me, coach] = this.men as [Man, Man];
    me.t.does("towel");
    coach.ath.root.position.set(2.2 * H, 0, 0.3 * H);
    this.size();
    how.near?.();
    // (Its paints are worked out on the side: at once, with the first picture, everything would stand still for as long as that takes, the way on to the game too.)
    const began = performance.now();
    await this.r.compileAsync(scene, this.cam);
    this.paintSecs = (performance.now() - began) / 1000;
    await rest();
    // (Everything drawn once before it is seen.)
    this.step(1 / 60);
    void us;
  }

  /** The bench, the ground, the boards behind and the crowd in the dark. */
  private place(H: number) {
    const { ask, scene } = this, { us, player: p } = ask, nfl = ask.sport === "nfl";
    const paint = (w: number, h: number, f: (c: CanvasRenderingContext2D) => void) => {
      const cv = document.createElement("canvas");
      [cv.width, cv.height] = [w, h];
      f(cv.getContext("2d")!);
      const t = this.own(new THREE.CanvasTexture(cv));
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    };
    const flat = (w: number, h: number, map: THREE.Texture, lit = false) => new THREE.Mesh(this.own(new THREE.PlaneGeometry(w, h)), this.own(lit ? new THREE.MeshStandardMaterial({ map, roughness: nfl ? 1 : 0.55 }) : new THREE.MeshBasicMaterial({ map })));
    const box = (w: number, h: number, d: number, c: string, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(this.own(new THREE.BoxGeometry(w, h, d)), this.own(new THREE.MeshStandardMaterial({ color: c, roughness: 0.6 })));
      m.position.set(x, y, z);
      m.castShadow = m.receiveShadow = true;
      scene.add(m);
      return m;
    };
    const ground = flat(60, 40, paint(1024, 1024, (c) => {
      const q = makeRng(5);
      c.fillStyle = nfl ? "#2f7d3a" : "#c98d4c";
      c.fillRect(0, 0, 1024, 1024);
      for (let i = 0; i < (nfl ? 9000 : 44); i++) {
        if (nfl) (c.fillStyle = q.next() < 0.5 ? "rgba(20,70,30,.35)" : "rgba(120,190,90,.22)"), c.fillRect(q.next() * 1024, q.next() * 1024, 2, 5);
        else (c.fillStyle = `rgba(${q.next() < 0.5 ? "90,50,15" : "255,215,150"},${0.05 + q.next() * 0.09})`), c.fillRect(i * 24, 0, 23, 1024);
      }
      // The line one steps over.
      c.fillStyle = nfl ? "#f4f4ee" : us.c;
      c.fillRect(0, 612, 1024, nfl ? 60 : 26);
    }), true);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);
    const seat = 0.21 * H;
    box(5 * 0.66 * H, 0.16 * seat, 0.24 * H, nfl ? "#c7ccd4" : us.c, 0, seat * 0.92, -0.23 * H);
    for (const x of [-2, -0.75, 0.75, 2]) box(0.12, seat * 0.85, 0.2 * H, "#5a616e", x * 0.66 * H, seat * 0.42, -0.23 * H);
    // His name on a strip of tape, on the edge of the bench under him.
    const tape = flat(0.36 * H, 0.05 * H, paint(512, 72, (c) => {
      c.fillStyle = "#f3f0e4";
      c.fillRect(0, 0, 512, 72);
      c.fillStyle = "#1b1d22";
      c.textAlign = "center";
      let px = 54;
      const says = `${p.last.toUpperCase()}  ${p.num}`;
      do c.font = `800 ${px}px system-ui, sans-serif`; while (c.measureText(says).width > 480 && (px -= 3) > 20);
      c.fillText(says, 256, 55);
    }));
    tape.position.set(0, seat * 0.9, -0.108 * H);
    scene.add(tape);
    // The boards behind, in his team's colors, and the crowd above: lights and heads out of focus.
    let boards!: THREE.Texture;
    const board = flat(68, 3.1, (boards = paint(2048, 188, (c) => {
      c.fillStyle = us.c;
      c.fillRect(0, 0, 2048, 188);
      c.fillStyle = us.c2;
      c.fillRect(0, 0, 2048, 14);
      c.fillStyle = ink(us.c);
      c.textAlign = "center";
      c.font = "900 120px system-ui, sans-serif";
      for (let i = 0; i < 4; i++) c.fillText(us.name.toUpperCase().slice(0, 14), 256 + i * 512, 142, 440);
    })), true);
    boards.wrapS = THREE.RepeatWrapping;
    boards.repeat.x = 2;
    board.position.set(0, 1.55, -1.25 * H);
    scene.add(board);
    const crowd = flat(130, 30, paint(1024, 416, (c) => {
      const q = makeRng(mixSeed(ask.seed, "crowd")), g = c.createLinearGradient(0, 0, 0, 416);
      g.addColorStop(0, "#080b16"), g.addColorStop(0.55, "#141a2e"), g.addColorStop(1, "#1d2338");
      c.fillStyle = g;
      c.fillRect(0, 0, 1024, 416);
      c.filter = "blur(4px)";
      for (let i = 0; i < 620; i++) {
        const y = 150 + q.next() * 266;
        c.fillStyle = [us.c, us.c, us.c2, "#d8b48e", "#8a5a3a", "#e9e6dc", "#3a4258"][q.int(7)]!;
        c.globalAlpha = 0.12 + 0.34 * ((y - 150) / 266);
        c.beginPath();
        c.arc(q.next() * 1024, y, 5 + 5 * ((y - 150) / 266), 0, 7);
        c.fill();
      }
      c.globalAlpha = 1;
      c.filter = "blur(7px)";
      for (let i = 0; i < 9; i++) (c.fillStyle = "#fff3d6"), c.beginPath(), c.arc(60 + i * 113, 58 + (i % 2) * 16, 15, 0, 7), c.fill();
    }));
    crowd.position.set(0, 12, -4.4 * H);
    scene.add(crowd);
    if (nfl) this.shell(H);
    scene.background = new THREE.Color("#080b16");
    scene.add(new THREE.HemisphereLight("#cdd8ff", nfl ? "#3c6a42" : "#8a5c34", 1.25));
    const key = new THREE.DirectionalLight("#fff0d6", 2.9);
    key.position.set(-6, 13, 11);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -4, far: 40 });
    key.shadow.bias = -0.0008;
    key.shadow.normalBias = 0.04;
    for (const [x, c] of [[-9, us.c], [9, us.c2]] as const) {
      const l = new THREE.DirectionalLight(new THREE.Color(c).lerp(new THREE.Color("#ffffff"), 0.4), 2);
      l.position.set(x, 8, -8);
      scene.add(l);
    }
    scene.add(key);
  }
  /** Football: his helmet, beside him on the bench; in his hand once he stands. */
  private lid: THREE.Group | null = null;
  private shell(H: number) {
    const { us, player } = this.ask, his = player.gear["home"] ?? {}, bar = /^#[0-9a-f]{6}$/i.test(his["maskColor"] ?? "") ? his["maskColor"]! : "#9aa0aa", c = lum(us.c2) > 0.75 ? us.c : us.c2, g = (this.lid = new THREE.Group()), R = 0.085 * H;
    const mat = this.own(new THREE.MeshStandardMaterial({ color: c, roughness: 0.25, metalness: 0.1, side: THREE.DoubleSide })), grey = this.own(new THREE.MeshStandardMaterial({ color: bar, roughness: 0.4 }));
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, y = 0, z = 0) => {
      const q = new THREE.Mesh(this.own(geo), m);
      q.position.set(0, y, z);
      q.castShadow = true;
      g.add(q);
      return q;
    };
    // (Open at the face: a ball with a slice out of its front.)
    add(new THREE.SphereGeometry(R, 24, 16, Math.PI * 0.5 + 0.72, Math.PI * 2 - 1.44, 0, Math.PI * 0.76).scale(1, 1, 1.12), mat);
    add(new THREE.SphereGeometry(R * 1.002, 24, 8, 0, Math.PI * 2, 0, Math.PI * 0.27).scale(1, 1, 1.12), mat);
    add(new THREE.BoxGeometry(R * 0.26, R * 0.1, R * 1.9), this.own(new THREE.MeshStandardMaterial({ color: c === us.c ? "#ffffff" : us.c, roughness: 0.4 })), R * 0.95);
    for (const y of [-0.12, -0.4, -0.66]) add(new THREE.TorusGeometry(R * 0.86, R * 0.055, 6, 16, Math.PI * 0.9).rotateX(Math.PI / 2).rotateY(-Math.PI * 0.05), grey, y * R, R * 0.36);
    // (His visor, where he wears one: a strip across the eyes.)
    const glass = { clear: ["#dfeaf2", 0.35, 0.1], smoke: ["#15181e", 0.88, 0.15], mirror: ["#a9c4dc", 0.95, 0.08], gold: ["#e2ab3a", 0.95, 0.12] }[his["visor"] ?? ""] as [string, number, number] | undefined;
    if (glass) add(new THREE.SphereGeometry(R * 0.97, 20, 8, Math.PI * 0.5 - 0.78, 1.56, Math.PI * 0.33, Math.PI * 0.17).scale(1, 1, 1.12), this.own(new THREE.MeshStandardMaterial({ color: glass[0], roughness: glass[2], metalness: 0.4, transparent: true, opacity: glass[1], side: THREE.DoubleSide })));
    g.position.set(0.3 * H, 0.21 * H + R * 0.72, -0.2 * H);
    g.rotation.y = -0.5;
    this.scene.add(g);
  }

  size() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
  }
  start() {
    this.report ??= watchScreen("Career seat", () => ({ level: 0, sharp: this.r.getPixelRatio(), paint: this.paintSecs }));
    this.report.up();
    this.last = performance.now();
    this.at = 0;
    this.raf = requestAnimationFrame(this.frame);
  }
  private report: Watched | null = null;
  private paintSecs = 0;
  private frame = (now: number) => {
    if (this.dead) return;
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    if (document.hidden) return;
    this.report?.frame(now);
    this.step(dt);
  };
  private once(id: string, t: number, f: () => void) {
    if (this.at < t || this.did.has(id)) return;
    this.did.add(id);
    f();
  }
  /** One picture, `dt` on. (Pictures without a screen: called by itself.) */
  step(dt: number) {
    const { ask, cam } = this, [me, coach, ...mates] = this.men as [Man, Man, ...Man[]], H = me.ath.H, starts = ask.role.starter;
    const t = (this.at += dt);
    this.once("off", SEAT.off, () => void me.t.acts("tl_off", 1.35, "sit"));
    this.once("lace", SEAT.lace, () => void me.t.acts("tl_lace", 2.5, "sit"));
    // The coach: in from the far side along the bench, turns to him, a hand on his shoulder, and on he goes.
    const c = coach.ath.root, [cx, cz] = [0.37 * H, 0.13 * H], arrive = 1.9;
    let pace = 0;
    if (t > SEAT.coach && t < SEAT.coach + arrive) {
      const k = (t - SEAT.coach) / arrive, along = 1 - (1 - k) * (1 - k);
      c.position.set(2.2 * H + (cx - 2.2 * H) * along, 0, 0.3 * H + (cz - 0.3 * H) * along);
      pace = ((2.2 * H - cx) * 2 * (1 - k)) / arrive;
      c.rotation.y = -Math.PI / 2 + -0.85 * ease((k - 0.7) / 0.3);
    } else if (t >= SEAT.coach + arrive && t < SEAT.up) c.rotation.y = -Math.PI / 2 - 0.85;
    else if (t >= SEAT.up) {
      const k = t - SEAT.up;
      c.rotation.y = -Math.PI / 2 - 0.85 + (Math.PI + 0.75) * ease(k / 0.6);
      pace = 4.2 * ease((k - 0.35) / 0.5);
      c.position.x += pace * dt;
    }
    this.once("pat", SEAT.coach + arrive - 0.12, () => void coach.t.acts("tl_pat", 1.8, "easy"));
    this.once("says", SEAT.says, () => (coach.t.speaks(true), this.say(coachSays(ask.role), coach)));
    this.once("look", SEAT.says - 0.2, () => me.t.does("away", 1));
    this.once("nod", SEAT.nod, () => me.t.does("nod"));
    this.once("quiet", SEAT.up - 0.1, () => (coach.t.speaks(false), this.say(null, coach)));
    this.once("mate", 4.1, () => mates[1]?.t.does("away", 1));
    coach.t.frame(dt, pace);
    // Him: up, and out onto the floor. (Who doesn't start stays where he is.)
    let mine = 0;
    if (starts) {
      this.once("up", SEAT.up, () => me.t.does("easy"));
      if (t > SEAT.out) {
        mine = 6.2 * ease((t - SEAT.out) / 0.5);
        me.ath.root.rotation.y = 0.28 * ease((t - SEAT.out) / 0.6);
        me.ath.root.position.x += Math.sin(me.ath.root.rotation.y) * mine * dt;
        me.ath.root.position.z += Math.cos(me.ath.root.rotation.y) * mine * dt;
      }
    } else this.once("clap", SEAT.up + 0.3, () => mates[0]?.t.does("nod"));
    me.t.frame(dt, mine);
    this.overPads(me);
    if (this.lid && starts && t > SEAT.up + 0.25) {
      // (He takes it by the bars as he gets up.)
      const h = me.ath.bones[BI.handn]!.getWorldPosition(_v), k = ease((t - SEAT.up - 0.25) / 0.35);
      this.lid.position.lerp(_w.set(h.x, h.y - 0.1 * H, h.z), k);
    }
    for (const m of mates) (m.t.frame(dt), this.overPads(m));
    this.onLight?.(ease((t - (SEAT.end - 0.75)) / 0.7));
    let i = 0;
    while (i < SHOTS.length - 2 && t > SHOTS[i + 1]![0]) i++;
    const [a, b] = [SHOTS[i]!, SHOTS[i + 1]!], k = ease((t - a[0]) / (b[0] - a[0])), at = (n: 1 | 2, j: number) => (a[n][j]! + (b[n][j]! - a[n][j]!) * k) * H;
    // (Held upright the picture is narrow: further back, so his shoulders and the coach fit.)
    const far = Math.max(1, Math.min(1.75, 1.05 / cam.aspect));
    const [lx, ly, lz] = [at(2, 0), at(2, 1), at(2, 2)];
    cam.position.set(lx + (at(1, 0) - lx) * far, ly + (at(1, 1) - ly) * far, lz + (at(1, 2) - lz) * far);
    cam.lookAt(lx, ly, lz);
    this.r.render(this.scene, cam);
    this.once("end", SEAT.end, () => this.onEnd?.());
  }
  /** Football's pants are thicker than what the sitting was drawn for: his forearms come up a little, so his hands lie on them and not in them. */
  private overPads({ ath }: Man) {
    const low = this.ask.sport === "nfl" ? ease((0.42 - ath.bones[BI.hips]!.position.y / ath.H) / 0.08) : 0;
    if (low <= 0) return;
    for (const b of [BI.forep, BI.foren]) {
      const fore = ath.bones[b]!;
      // (Only a hand that lies on a leg: not one at his shoe or in the air.)
      const y = fore.localToWorld(_v.set(0, -0.16 * ath.H, 0)).y / ath.H, k = low * ease((y - 0.24) / 0.06) * ease((0.5 - y) / 0.08);
      fore.parent!.getWorldQuaternion(_p);
      _r.setFromAxisAngle(_w.set(1, 0, 0).applyQuaternion(ath.root.quaternion), -0.1 * k);
      fore.quaternion.premultiply(_r.premultiply(_q.copy(_p).invert()).multiply(_p));
    }
    ath.root.updateMatrixWorld(true);
  }
  private say(line: string | null, who: Man) {
    const p = who.ath.headAnchor.getWorldPosition(_v);
    p.y += 0.24 * who.ath.H;
    p.project(this.cam);
    this.onSay?.(line, p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
  }

  /** The phone took its picture away (it was put aside for a while). */
  get lost() {
    return this.r.getContext().isContextLost();
  }
  dispose() {
    if (this.dead) return;
    this.report?.close();
    this.paintBack();
    this.dead = true;
    cancelAnimationFrame(this.raf);
    for (const m of this.men) m.gone();
    for (const o of this.trash) o.dispose();
    this.r.dispose();
    // (Handed back now: an iPhone runs out after a few, and the game that opens needs one.)
    this.r.forceContextLoss();
    this.r.domElement.width = this.r.domElement.height = 1;
    this.r.domElement.remove();
  }
}
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
const _p = new THREE.Quaternion();
const _q = new THREE.Quaternion();
const _r = new THREE.Quaternion();
