/**
 * Takeovers of the runner and the defense, each with one picture that fills its moment for about half a second and that somebody knows without reading the name (a ring at his feet is gone on a phone):
 * the wings he opens over a man, the dirt that flies as he drags one along, the wave that goes through the crowd he broke, the two of him that a second juke leaves behind, the light that falls where the
 * passer is about to throw. Never two at once. Drawn over
 * everybody, never over the whole field, and only while it happens. Picture only: nothing here is asked by the rules.
 */
import * as THREE from "three";
import type { PlaySim } from "@/lib/rebuild/play/sim";

/** Seconds each of them stays. */
export const LASTS = { wings: 0.85, wave: 0.5, twin: 0.75, furrow: 0.6, shove: 0.6, cracks: 0.8, burn: 0.85, star: 0.5, shield: 0.5, wall: 0.7, run: 0.95, knot: 0.75, call: 0.6, close: 0.9, gone: 1, leap: 0.7, lure: 1, bite: 0.5, claws: 0.4, pop: 0.6, awe: 0.8, bend: 0.9, left: 0.6, bump: 0.5, snap: 0.65, pen: 0.9, gap: 0.45, fence: 0.9, again: 0.5, legs: 0.9, veil: 1, two: 0.8, bricks: 1, charge: 1, lamp: 0.8, dome: 0.8, hand: 0.55, dark: 0.6 } as const;
/** Seconds a clod is in the air at most: the earth is gone within a second. */
const CLOD = 0.85;
/** How big the wings are: seen from the game's own height, on a phone. */
const WIDE = 1.5;
const CLODS = 110;
/** How much of a mark is left, `t` of its seconds in: all of it at first, then it goes. */
export const left = (t: number, lasts: number, hold = 0.45): number => (t >= lasts ? 0 : t <= lasts * hold ? 1 : 1 - (t - lasts * hold) / (lasts * (1 - hold)));

type Spot = { x: number; y: number; z: number };
type At = (id: string) => Spot | undefined;
/** One that is up: its shapes, its colors with how strong each is, and what it does as it goes (`u` 0 to 1). */
interface Up { mesh: THREE.Group; mats: THREE.MeshBasicMaterial[]; most: number[]; t: number; lasts: number; hold: number; go?: (u: number, t: number) => void }
const glow = (color: number, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });

export class TakeMarks {
  readonly group = new THREE.Group();
  /** Where he was, newest last (scene). */
  private was: (Spot & { t: number; face: number })[] = [];
  private clock = 0;
  private wings: { mesh: THREE.Group; t: number; mats: THREE.MeshBasicMaterial[] } | null = null;
  private waves: { mesh: THREE.Group; t: number; mats: THREE.MeshBasicMaterial[] }[] = [];
  /** The one of the small ones that is up. */
  private up: Up | null = null;
  private at: At = () => undefined;
  private beam: { mesh: THREE.Group; mats: THREE.MeshBasicMaterial[]; a: number } | null = null;
  private shoves: { mesh: THREE.Group; t: number; mats: THREE.MeshBasicMaterial[]; kind: "fan" | "arrow"; far: number }[] = [];
  private twins: { mesh: THREE.Group; t: number; mat: THREE.MeshBasicMaterial }[] = [];
  private clods: THREE.InstancedMesh;
  private bits = Array.from({ length: CLODS }, () => ({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, s: 0, r: 0, life: 0, age: 0 }));
  private next = 0;
  private furrow: { from: Spot; to: Spot; t: number; on: boolean; mesh: THREE.Mesh } | null = null;
  private tmp = new THREE.Object3D();
  private seed = 7;

  constructor(private readonly half: number, private readonly twin: () => { mesh: THREE.Group; mat: THREE.MeshBasicMaterial }, private readonly trips?: (id: string) => void, at?: At) {
    if (at) this.at = at;
    this.clods = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.27, 0), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x120b05, depthTest: false }), CLODS);
    // (Light, and over everybody: dark ones drown in a crowd.)
    this.clods.renderOrder = 7;
    const dirt = [0x7a5230, 0x5f3d20, 0x8c623c, 0x4e6b2a, 0x6b4627, 0x553518, 0x7a5230].map((c) => new THREE.Color(c));
    for (let i = 0; i < CLODS; i++) this.clods.setColorAt(i, dirt[i % dirt.length]!);
    this.clods.frustumCulled = false;
    this.clods.visible = false;
    this.group.add(this.clods);
    this.group.renderOrder = 7;
  }
  /** (Its own numbers: the same down looks the same twice.) */
  private rnd() {
    this.seed = (Math.imul(this.seed, 1103515245) + 12345) & 0x7fffffff;
    return this.seed / 0x7fffffff;
  }

  said(sim: PlaySim, ev: string, at?: At) {
    const what = sim.o.take?.what, me = sim.o.take?.by, now = this.was[this.was.length - 1];
    if (!what || !now) return;
    if (at) this.at = at;
    const [word, a, b, c] = ev.split(":"), man = (id: string | undefined) => (id ? at?.(id) : undefined);
    if (what === "reel" && ev === "hurdle" && sim.carrier()?.id === me) this.hush(), this.fly();
    else if (what === "wreck" && word === "pile") this.hush(), this.wave(now);
    else if (what === "frenzy" && word === "frenzy") this.hush(), this.leave(now);
    else if (what === "freight" && word === "drag") this.hush(), this.plough(now);
    else if ((what === "bully" || what === "reroute") && word === "shove") {
      const m = man(b);
      if (m) this.hush(), this.shove(now, m, what === "bully" ? "fan" : "arrow");
    } else if (what === "ankles" && ev.startsWith(`beat:juke:${me}:`)) this.crack(man(c));
    else if (what === "dozer" && ev.startsWith(`beat:power:${me}:`)) this.hush(), this.wedge(now);
    else if (what === "cutback" && word === "cutback") this.burn();
    else if (what === "angry" && word === "pancake") this.star(man(a));
    else if (what === "armor" && ev === "broken" && sim.carrier()?.id === me) this.shield();
    else if (what === "extra" && word === "wide") this.wall(now, man(b));
    else if (what === "screen" && word === "catch" && b === me) this.runners(Object.keys(sim.takeMemo).filter((k) => k.startsWith("out:")).map((k) => k.slice(4)));
    else if (what === "slot" && /^(shook|step)$/.test(word!) && a === me) this.knot(b ?? this.nearest(sim, me!));
    else if (what === "caller" && word === "call" && a === me) this.line(sim.qb.id, me!);
    // The edge rusher's (and Game Wrecker, a blitzing linebacker's too).
    else if (word === "won" && a === me) {
      const from = this.nearest(sim, me!, "OL");
      this.beat = { t: sim.t, from, move: b };
      if (what === "wrecker") this.bump(now, 0xff2f3f, 3.4);
      else if (what === "collapse" && sim.phase === "live") this.pen(sim.qb.id);
      else if (what === "stuffer" && b === "1" && sim.phase === "run") this.gap(now, man(sim.ball.held ?? sim.qb.id));
    } else if (what === "neverquits" && word === "stuffed" && a === me) this.again();
    else if (what === "ninth" && word === "jumpgo" && a === me) this.two(sim);
    // The linebacker's and the safety's.
    else if (what === "jars" && ev.startsWith("rattled:")) this.pop(this.ball(sim), 0xff8a1f);
    else if (what === "jars" && ev === "fumble" && this.near(sim, me!, 4) && this.near(sim, sim.qb.id, 2)) this.pop(this.ball(sim), 0xff8a1f);
    else if (what === "nofly" && word === "scares" && a === me) this.dome(b!);
    else if (what === "everywhere" && ev === "swat" && sim.ball.air) this.hand(sim);
    else if (what === "lightsout" && ev.startsWith("lights:")) this.dark(this.ball(sim));
    // The corner's.
    else if (what === "leap" && word === "jumpgo" && a === me) this.streak(0x1f5bff, 0xffffff, LASTS.leap, true);
    else if (what === "street" && ev === "inc" && sim.result?.by === me) this.claws(this.ball(sim));
    else if (what === "takeaway" && ev === "fumble" && this.near(sim, me!, 3)) this.pop(this.ball(sim), 0xff2f3f);
    else if (what === "pickartist" && word === "convoy" && a === me) this.awe(now, this.others(sim, me!, 5));
  }
  private ball(sim: PlaySim): Spot {
    return { x: sim.ball.x - this.half, y: 1.5, z: -sim.ball.y };
  }
  private near(sim: PlaySim, id: string, yards: number): boolean {
    const e = sim.byId.get(id);
    return !!e && Math.hypot(e.x - sim.ball.x, e.y - sim.ball.y) < yards;
  }
  private others(sim: PlaySim, id: string, n: number): string[] {
    const e = sim.byId.get(id);
    return e ? sim.ents.filter((d) => d.side !== e.side).sort((p, q) => Math.hypot(p.x - e.x, p.y - e.y) - Math.hypot(q.x - e.x, q.y - e.y)).slice(0, n).map((d) => d.id) : [];
  }
  /** When he beat his blocker, and whom. */
  private beat: { t: number; from: string | undefined; move: string | undefined } | null = null;
  /** What has had its moment on this down. */
  private once = new Set<string>();
  private first(k: string): boolean {
    return !this.once.has(k) && !!this.once.add(k);
  }
  /** Those that no word tells of: read off the play as it runs. */
  private watch(sim: PlaySim) {
    const t = sim.o.take, me = t && sim.byId.get(t.by), air = sim.ball.air;
    if (!t || !me || sim.result) return;
    if ((t.what === "untouchable" || t.what === "unblockable") && this.beat && sim.phase === "live" && sim.t - this.beat.t > 0.2) {
      // The second one who tries.
      const next = sim.ents.find((x) => x.side !== me.side && x !== sim.qb && x.id !== this.beat!.from && /^(OL|RB|TE)/.test(x.role) && Math.hypot(x.x - me.x, x.y - me.y) < 1.5), at = this.was[this.was.length - 1];
      if (next && at && this.first("second")) t.what === "untouchable" ? this.shed(at) : this.snap(at);
    }
    // (As he comes off the block, not while he is still in it.)
    if (t.what === "corner" && this.beat?.move === "2" && sim.phase === "live" && sim.t - this.beat.t < 1.4 && !me.blk && Math.hypot(me.vx, me.vy) > 4 && this.first("bend")) this.streak(0xff7a1a, 0x5a1c00, LASTS.bend, true);
    const quick = Math.hypot(me.vx, me.vy), him = this.was[this.was.length - 1];
    if (t.what === "greenlight" && (sim.phase === "live" || sim.phase === "run") && sim.t < 1 && quick > 1.5 && this.first("lamp")) this.lamp();
    if (t.what === "freerunner" && sim.takeMemo["slipped"] && him && this.first("slipped")) this.shed(him, 0x19e6d2, 0xbffff6);
    if (t.what === "robber" && !me.man) {
      if (sim.phase === "live" && sim.t > 0.7 && quick < 1.6 && this.first("charge")) this.charge();
      if (air && him && this.once.has("charge") && this.first("breaks")) this.bump(him, 0xffd21f, 3.6);
    }
    const c = sim.carrier() ?? null, side = Math.sign(me.x - sim.qb.sx) || 1;
    if (t.what === "wall" && sim.phase === "run" && c && Math.abs(c.y) < 3.5 && quick < 3 && Math.hypot(c.x - me.x, c.y - me.y) < 7 && this.first("wall")) this.bricks();
    if (t.what === "noyards" && sim.phase === "run" && c && Math.hypot(c.x - me.x, c.y - me.y) < 6 && (c.x - me.x) * side > -1 && c.vx * side > 1 && this.first("fence")) this.fence(side);
    if (t.what === "fresh" && c && c.side !== me.side && c.y > me.y + 1.5 && Math.hypot(me.vx, me.vy) > 5 && this.first("fresh")) this.streak(0xff3df0, 0xffffff, LASTS.legs, false, 2, 1.7);
    if (t.what === "droprob" && sim.phase === "live" && sim.t > 0.35 && me.pose !== "rush" && !me.blk && this.first("veil")) this.veil(me.id);
    const man = me.man ? sim.byId.get(me.man) : undefined, off = man ? Math.hypot(man.x - me.x, man.y - me.y) : 0;
    if (t.what === "island" && air && man && air.to === man.id && off > 1.2 && this.first("island")) this.streak(0xffffff, 0x2a6fa8, LASTS.close, false);
    if (t.what === "erased" && man && sim.phase === "live" && sim.t > 0.5 && this.first("erased")) this.erase(man.id);
    if (t.what === "bait" && man) {
      if (sim.phase === "live" && off > 3 && this.first("lure")) this.lure(man.id, false);
      if (air && air.to === man.id && this.once.has("lure") && this.first("bite")) this.lure(man.id, true);
    }
  }
  /** Behind him as he goes: one broad band from where he jumped (`from`), or thin lines that follow him. */
  private streak(color: number, edge: number, lasts: number, from: boolean, lines = 3, wide = 0.85) {
    const pts: { x: number; z: number }[] = from ? [] : this.was.slice(-14).map((p) => ({ x: p.x, z: p.z })), n = from ? 1 : lines;
    this.put(lasts, [[edge, 0.9], [color, 0.95]], (mesh, mats) => {
      for (let i = 0; i < n; i++) mats.forEach((m, k) => {
        const o = new THREE.Mesh(new THREE.BufferGeometry(), m);
        o.renderOrder = 7 + k;
        mesh.add(o);
      });
    }, () => {
      const him = this.was[this.was.length - 1], mesh = this.up?.mesh;
      if (him) pts.push({ x: him.x, z: him.z });
      if (!from) while (pts.length > 40) pts.shift();
      if (!mesh || pts.length < 4) return;
      const back = pts.filter((_, i) => i % 3 === 0 || i === pts.length - 1).reverse(), [a, z] = [back[0]!, back[back.length - 1]!], m = Math.hypot(a.x - z.x, a.z - z.z) || 1, [sx, sz] = [-(a.z - z.z) / m, (a.x - z.x) / m];
      mesh.children.forEach((c, i) => {
        const k = Math.floor(i / 2), aside = from ? 0 : (k - (n - 1) / 2) * (wide + 0.3), line = back.map((p) => ({ x: p.x + sx * aside, z: p.z + sz * aside }));
        (c as THREE.Mesh).geometry.dispose();
        (c as THREE.Mesh).geometry = this.strip(line, (from ? 2.3 : wide) * (i % 2 ? 0.62 : 1), 0.1 + (i % 2) * 0.02, true);
      });
    }, 0.6);
  }
  /** Erased: his man goes gray, a gray figure over him, the light goes out where he runs, and flakes drift off as if he were wiped away. More than half of him comes through: whoever plays still has to see him. */
  private erase(id: string) {
    const { mesh: man, mat } = this.twin();
    mat.color.setHex(0x9aa3ad, THREE.SRGBColorSpace);
    man.visible = true;
    const flakes = Array.from({ length: 11 }, () => ({ x: (this.rnd() < 0.5 ? -1 : 1) * (0.5 + this.rnd() * 0.5), y: 0.3 + this.rnd() * 1.8, z: (this.rnd() - 0.5) * 0.8, v: 2.5 + this.rnd() * 3, s: 0.18 + this.rnd() * 0.18, at: this.rnd() * 0.5 }));
    this.put(LASTS.gone, [[0xe6ebf0, 0.95], [0xdfe5ec, 0.95], [0x10151c, 0.6]], (mesh, [ring, flake, dark]) => {
      const r = new THREE.Mesh(new THREE.RingGeometry(2.05, 2.35, 32, 1, 0, Math.PI * 1.6), ring), out = new THREE.Mesh(new THREE.CircleGeometry(2.1, 32), dark);
      out.rotation.x = -Math.PI / 2;
      out.position.y = 0.08;
      // (Under the men: it is the ground that goes dark, not he.)
      out.renderOrder = 3;
      out.material = (dark as THREE.MeshBasicMaterial).clone();
      (out.material as THREE.MeshBasicMaterial).depthTest = true;
      r.rotation.x = -Math.PI / 2;
      r.position.y = 0.1;
      mesh.add(man, r, out);
      for (const f of flakes) {
        const q = new THREE.Mesh(new THREE.PlaneGeometry(f.s, f.s), flake);
        q.position.set(f.x, f.y, f.z);
        mesh.add(q);
      }
    }, (u) => {
      const at = this.at(id), mesh = this.up?.mesh;
      if (at && mesh) mesh.position.set(at.x, 0, at.z);
      if (mesh) (mesh.children[1] as THREE.Object3D).rotation.z = u * 5;
      flakes.forEach((f, i) => {
        const q = mesh?.children[i + 3], t = Math.max(0, u - f.at);
        if (!q) return;
        q.visible = t > 0;
        q.position.set(f.x + t * 1.6, f.y + t * f.v, f.z);
        q.rotation.z = t * 6;
      });
      const out = mesh?.children[2] as THREE.Mesh | undefined;
      if (out) (out.material as THREE.MeshBasicMaterial).opacity = 0.62 * Math.min(1, u * 6) * Math.min(1, (1 - u) * 3);
      mat.opacity = 0.34 * Math.min(1, u * 6) * Math.min(1, (1 - u) * 3);
    });
  }
  /** A shock where two meet: a ring in this color, `far` yards at its widest, and half of one that stands. */
  private bump(at: Spot, color: number, far: number) {
    this.put(LASTS.bump, [[color, 0.95], [color === 0xffffff ? 0x2a6fa8 : 0xffffff, 0.9]], (mesh, [c, w]) => {
      const flat = new THREE.Mesh(new THREE.RingGeometry(0.66, 1, 40), c), thin = new THREE.Mesh(new THREE.RingGeometry(1, 1.08, 40), w), up = new THREE.Mesh(new THREE.RingGeometry(0.84, 1, 32, 1, 0, Math.PI), c);
      for (const o of [flat, thin]) (o.rotation.x = -Math.PI / 2), (o.position.y = 0.12);
      mesh.add(flat, thin, up);
      mesh.position.set(at.x, 0, at.z);
      this.toLens(mesh);
    }, (u) => this.up?.mesh.scale.setScalar(0.5 + (far - 0.5) * (1 - (1 - u) ** 2)), 0.4);
  }
  /** Untouchable: what the second blocker gets hold of is a violet shadow of him, left where he was. (Free Runner's is turquoise.) */
  private shed(at: Spot & { face?: number }, color = 0xa64dff, edge = 0xd9b3ff) {
    const { mesh: man, mat } = this.twin();
    mat.color.setHex(color, THREE.SRGBColorSpace);
    man.scale.multiplyScalar(1.2);
    man.visible = true;
    this.put(LASTS.left, [[edge, 0.95]], (mesh, [m]) => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.12, 28), m);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.1;
      mesh.add(man, ring);
      mesh.position.set(at.x, 0, at.z);
      mesh.rotation.y = Math.PI - (at.face ?? 0);
    }, (u) => {
      mat.opacity = 0.85 * Math.min(1, (1 - u) * 2.2);
      this.up?.mesh.children[1]?.scale.setScalar(1 + u * 1.4);
    });
  }
  /** Unblockable: the second blocker is a bright bar across his way, and it breaks in two. */
  private snap(at: Spot) {
    this.put(LASTS.snap, [[0x16300a, 0.95], [0xc6ff2e, 0.95]], (mesh, mats) => {
      for (const side of [-1, 1]) {
        const half = new THREE.Group();
        mats.forEach((c, k) => {
          const s = new THREE.Shape(), g = k ? 0 : 0.14;
          // (The broken end is jagged.)
          for (const [i, p] of ([[-g, -0.34 - g], [2.3 + g, -0.34 - g], [2.3 + g, 0.34 + g], [0.25 - g, 0.34 + g], [0.55 - g, 0.08], [0.1 - g, -0.05]] as const).entries()) i ? s.lineTo(p[0] * side, p[1]) : s.moveTo(p[0] * side, p[1]);
          const o = new THREE.Mesh(new THREE.ShapeGeometry(s), c);
          o.position.z = k * 0.03;
          o.renderOrder = 7 + k;
          half.add(o);
        });
        mesh.add(half);
      }
      // (Low enough that the passer beyond it is seen over it.)
      mesh.position.set(at.x, this.big < 1 ? 1.5 : 2.5, at.z);
      mesh.scale.setScalar(this.big < 1 ? 1.05 : 1.7);
      this.toLens(mesh);
    }, (u, t) => {
      const go = Math.max(0, t - 0.08);
      this.up?.mesh.children.forEach((h, i) => {
        const side = i ? 1 : -1;
        h.position.set(side * go * 5, go * 3.4 - go * go * 7, 0);
        h.rotation.z = side * go * 3;
      });
      void u;
    }, 0.5);
  }
  /** Follows him, turned to the camera or not. */
  private stay(turn = true, y = 0) {
    const him = this.was[this.was.length - 1], mesh = this.up?.mesh;
    if (!him || !mesh) return;
    mesh.position.set(him.x, y, him.z);
    if (turn) this.toLens(mesh);
  }
  /** Wall in the Middle: a wall of bricks as wide as three men, for as long as he stands there. He can be seen through it. */
  private bricks() {
    this.put(LASTS.bricks, [[0xc2502a, 0.6], [0xffd9b8, 0.9]], (mesh, [brick, edge]) => {
      // (Just beyond him, and he stands in front of it.)
      for (const m of [brick!, edge!]) m.depthTest = true;
      for (let r = 0; r < 4; r++)
        for (let i = 0; i < 5; i++) {
          const w = r % 2 && (i === 0 || i === 4) ? 0.45 : r % 2 ? 1 : 0.92, x = r % 2 ? (i === 0 ? -2.25 : i === 4 ? 2.25 : (i - 2) * 1.12) : (i - 2) * 1;
          const b = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.94, 0.56), brick);
          b.position.set(x, 0.33 + r * 0.62, 0);
          mesh.add(b);
        }
      for (const y of [0.02, 2.52]) {
        const e = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.13), edge);
        e.position.y = y;
        mesh.add(e);
      }
    }, (_u, t) => {
      this.stay();
      this.up?.mesh.translateZ(-0.9);
      // (Row by row, bottom first.)
      this.up?.mesh.children.forEach((c, i) => i < 20 && (c.visible = t > Math.floor(i / 5) * 0.045));
    }, 0.65);
  }
  /** Robber: he waits, and it gathers under him, yellow, tighter and tighter. */
  private charge() {
    this.put(LASTS.charge, [[0xffd21f, 0.4], [0xffc400, 0.95]], (mesh, [disc, ring]) => {
      const d = new THREE.Mesh(new THREE.CircleGeometry(1.5, 30), disc);
      mesh.add(d);
      for (let i = 0; i < 2; i++) mesh.add(new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 36), ring));
      for (const o of mesh.children) (o.rotation.x = -Math.PI / 2), (o.position.y = 0.1);
    }, (u) => {
      this.stay(false);
      const kids = this.up?.mesh.children ?? [];
      kids[0]?.scale.setScalar(0.3 + 0.8 * u);
      [0, 0.5].forEach((off, i) => kids[i + 1]?.scale.setScalar(3 - 2 * ((u * 2 + off) % 1)));
    }, 0.8);
  }
  /** Green Light: a small traffic light over his head jumps to green as he goes. */
  private lamp() {
    this.put(LASTS.lamp, [[0x141a22, 0.95], [0xffffff, 0.95], [0x5a1c1c, 0.95], [0x5a481c, 0.95], [0x2dff5a, 1]], (mesh, [box, rim, red, amber, green]) => {
      const add = (geo: THREE.BufferGeometry, m: THREE.Material, y: number, k: number) => {
        const o = new THREE.Mesh(geo, m);
        o.position.set(0, y, k * 0.02);
        o.renderOrder = 7 + k;
        mesh.add(o);
      };
      add(new THREE.PlaneGeometry(1.42, 3.42), rim!, 0, 0);
      add(new THREE.PlaneGeometry(1.2, 3.2), box!, 0, 1);
      add(new THREE.CircleGeometry(0.42, 20), red!, 1, 2);
      add(new THREE.CircleGeometry(0.42, 20), amber!, 0, 2);
      add(new THREE.CircleGeometry(0.62, 24), green!, -1, 2);
    }, (_u, t) => {
      this.stay(true, 4.9);
      this.up?.mesh.scale.setScalar((this.big < 1 ? 0.7 : 1) * (0.5 + 0.5 * Math.min(1, t / 0.1)));
      this.up?.mesh.children[4]?.scale.setScalar(t < 0.08 ? 0.6 : 1 + 0.35 * Math.max(0, 1 - (t - 0.08) / 0.2));
    }, 0.65);
  }
  /** No Fly Zone: a red dome comes down over the man he comes for. */
  private dome(id: string) {
    this.put(LASTS.dome, [[0xff2f3f, 0.3], [0xffb0b0, 0.95]], (mesh, [skin, rib]) => {
      mesh.add(new THREE.Mesh(new THREE.SphereGeometry(2.5, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), skin));
      for (let i = 0; i < 3; i++) {
        const r = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.07, 4, 24, Math.PI), rib);
        r.rotation.y = (i * Math.PI) / 3;
        mesh.add(r);
      }
      const foot = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.1, 4, 36), rib);
      foot.rotation.x = Math.PI / 2;
      foot.position.y = 0.1;
      mesh.add(foot);
    }, (_u, t) => {
      const at = this.at(id), mesh = this.up?.mesh;
      if (!at || !mesh) return;
      mesh.position.set(at.x, 0, at.z);
      mesh.scale.set(1, 0.2 + 0.8 * Math.min(1, t / 0.12), 1);
    });
  }
  /** Everywhere at Once: a long golden arm goes out to where the ball is, an open hand at its end. */
  private hand(sim: PlaySim) {
    this.put(LASTS.hand, [[0x5a3a00, 0.9], [0xffc21f, 0.95]], (mesh, mats) => mats.forEach((m, k) => {
      const grow = k ? 0 : 0.13, arm = new THREE.Mesh(new THREE.BufferGeometry(), m), palm = new THREE.Group();
      arm.renderOrder = 7 + k;
      const c = new THREE.Mesh(new THREE.CircleGeometry(0.52 + grow, 18), m);
      palm.add(c);
      for (let i = 0; i < 5; i++) {
        const a = -0.95 + i * 0.48, f = new THREE.Mesh(new THREE.PlaneGeometry(0.24 + grow * 2, (i === 0 ? 0.62 : 0.85) + grow * 2), m);
        f.position.set(Math.sin(a) * 0.82, Math.cos(a) * 0.82, 0);
        f.rotation.z = -a;
        palm.add(f);
      }
      palm.children.forEach((o) => (o.renderOrder = 7 + k));
      mesh.add(arm, palm);
    }), (_u, t) => {
      const him = this.was[this.was.length - 1], kids = this.up?.mesh.children ?? [];
      if (!him) return;
      const b = sim.ball.air ?? null, to = b ? { x: b.x1 - this.half, z: -b.y1 } : { x: sim.ball.x - this.half, z: -sim.ball.y }, [dx, dz] = [to.x - him.x, to.z - him.z], m = Math.hypot(dx, dz) || 1, long = Math.min(m, 6) * Math.min(1, t / 0.12), end = { x: him.x + (dx / m) * long, z: him.z + (dz / m) * long };
      [0, 1].forEach((k) => {
        const arm = kids[k * 2] as THREE.Mesh | undefined, palm = kids[k * 2 + 1];
        arm?.geometry.dispose();
        if (arm) arm.geometry = this.strip([him, end], k ? 0.42 : 0.68, 2.1);
        if (!palm) return;
        palm.position.set(end.x, 2.1 + k * 0.02, end.z);
        palm.rotation.set(-Math.PI / 2, 0, Math.atan2(-dx, -dz));
      });
    }, 0.6);
  }
  /** Lights Out: one soft white flash where it lands, and a dark wave that takes the light with it. */
  private dark(at: Spot) {
    this.put(LASTS.dark, [[0x05070c, 0.72], [0xffffff, 0.85]], (mesh, [night, white]) => {
      const wave = new THREE.Mesh(new THREE.RingGeometry(0.35, 1, 44), night), edge = new THREE.Mesh(new THREE.RingGeometry(1, 1.06, 44), white), burst = new THREE.Mesh(this.spikes(8, 2.6, 0.8), white);
      for (const o of [wave, edge]) (o.rotation.x = -Math.PI / 2), (o.position.y = 0.1);
      burst.position.y = 1.6;
      burst.renderOrder = 8;
      mesh.add(wave, edge, burst);
      mesh.position.set(at.x, 0, at.z);
      this.toLens(mesh);
    }, (u, t) => {
      const [wave, edge, burst] = this.up?.mesh.children ?? [], r = 0.8 + 5 * (1 - (1 - u) ** 2);
      wave?.scale.setScalar(r);
      edge?.scale.setScalar(r);
      burst?.scale.setScalar(Math.max(0.01, t < 0.08 ? t / 0.08 : 1 - (t - 0.08) / 0.16));
    }, 0.45);
  }
  /** Collapse the Pocket: a red wall where the passer would step up. */
  private pen(id: string) {
    this.put(LASTS.pen, [[0xff2f3f, 0.4], [0xffd0d0, 0.95]], (mesh, [pane, bar]) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.2), pane);
      p.position.y = 1.1;
      mesh.add(p);
      for (const y of [0.06, 2.2]) {
        const b = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.2), bar);
        b.position.y = y;
        mesh.add(b);
      }
      for (let i = 0; i < 6; i++) {
        const b = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 2.2), bar);
        b.position.set(-2.6 + i * 1.04, 1.1, 0);
        mesh.add(b);
      }
    }, (_u, t) => {
      const at = this.at(id), mesh = this.up?.mesh;
      if (!at || !mesh) return;
      mesh.position.set(at.x, 0, at.z - 2);
      mesh.scale.set(1, 0.1 + 0.9 * Math.min(1, t / 0.14), 1);
    }, 0.6);
  }
  /** Run Stuffer: the gap he goes through flashes, a white arrowhead from him to the man with the ball. */
  private gap(at: Spot, to: Spot | undefined) {
    const [dx, dz] = to ? [to.x - at.x, to.z - at.z] : [0, 4], m = Math.hypot(dx, dz) || 1, long = Math.max(3.5, Math.min(6, m));
    this.put(LASTS.gap, [[0x2a4a7a, 0.9], [0xffffff, 0.95]], (mesh, mats) => {
      mats.forEach((c, k) => {
        const s = new THREE.Shape(), g = k ? 0 : 0.18;
        for (const [i, p] of ([[-0.5 - g, -g], [0.5 + g, -g], [0.5 + g, long - 1.7], [1.3 + g * 2, long - 1.7 - g], [0, long + g * 2], [-1.3 - g * 2, long - 1.7 - g], [-0.5 - g, long - 1.7]] as const).entries()) i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]);
        const o = new THREE.Mesh(new THREE.ShapeGeometry(s), c);
        o.position.z = k * 0.02;
        o.renderOrder = 7 + k;
        mesh.add(o);
      });
      mesh.position.set(at.x, 0.12, at.z);
      mesh.rotation.set(-Math.PI / 2, 0, Math.atan2(-dx, -dz));
    }, (_u, t) => this.up?.mesh.scale.set(1, 0.2 + 0.8 * Math.min(1, t / 0.1), 1), 0.45);
  }
  /** No Yards: a red line from him to the sideline. Nobody gets around it. */
  private fence(side: number) {
    this.put(LASTS.fence, [[0xffffff, 0.9], [0xff2233, 0.95]], (mesh, mats) => {
      mats.forEach((c, k) => {
        const o = new THREE.Mesh(new THREE.PlaneGeometry(1, k ? 0.5 : 0.86), c);
        o.rotation.x = -Math.PI / 2;
        o.position.y = 0.1 + k * 0.02;
        mesh.add(o);
        if (!k) return;
        // (And it stands up a little: seen from behind him too.)
        const post = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.9), c);
        post.position.y = 0.45;
        mesh.add(post);
      });
    }, (_u, t) => {
      const him = this.was[this.was.length - 1], mesh = this.up?.mesh;
      if (!him || !mesh) return;
      const long = Math.max(1, this.half - him.x * side) * Math.min(1, t / 0.16);
      mesh.position.set(him.x + (side * long) / 2, 0, him.z);
      mesh.scale.set(long, 1, 1);
    }, 0.6);
  }
  /** Never Quits: the hands spark red, and at once white again. */
  private again() {
    this.put(LASTS.again, [[0xff2a1f, 0.95], [0xffffff, 0.95]], (mesh, mats) => {
      mats.forEach((c, k) => {
        const o = new THREE.Mesh(this.spikes(7, 0.95, 0.42), c);
        // (Out at his hands, so that he himself stays in sight.)
        o.position.set(k ? 1.05 : -1.05, 1.9, k * 0.05);
        o.renderOrder = 7 + k;
        mesh.add(o);
      });
    }, (_u, t) => {
      const him = this.was[this.was.length - 1], mesh = this.up?.mesh;
      if (!him || !mesh) return;
      mesh.position.set(him.x, 0, him.z);
      this.toLens(mesh);
      mesh.scale.setScalar(this.big < 1 ? 1 : 1.5);
      mesh.children[0]?.scale.setScalar(Math.max(0.01, t < 0.18 ? 0.4 + t * 5 : 1.3 - (t - 0.18) * 7));
      mesh.children[1]?.scale.setScalar(t < 0.16 ? 0.01 : Math.min(1.35, 0.3 + (t - 0.16) * 9));
    }, 0.7);
  }
  /** Drop and Rob: he goes see-through, a pale blue figure over him with a broken ring. More than half of him comes through. */
  private veil(id: string) {
    const { mesh: man, mat } = this.twin();
    mat.color.setHex(0x7fe0ff, THREE.SRGBColorSpace);
    man.visible = true;
    this.put(LASTS.veil, [[0x7fe0ff, 0.95], [0xffffff, 0.8]], (mesh, [c, w]) => {
      const dash = new THREE.Group(), scan = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.3, 28), w);
      for (let i = 0; i < 6; i++) dash.add(new THREE.Mesh(new THREE.RingGeometry(1.5, 1.85, 8, 1, (i * Math.PI) / 3, 0.6), c));
      for (const o of [dash, scan]) (o.rotation.x = -Math.PI / 2), (o.position.y = 0.1);
      mesh.add(man, dash, scan);
    }, (u, t) => {
      const at = this.at(id), mesh = this.up?.mesh;
      if (!at || !mesh) return;
      mesh.position.set(at.x, 0, at.z);
      (mesh.children[1] as THREE.Object3D).rotation.z = t * 3;
      // (A ring runs up him, and he is gone from the passer's eyes.)
      (mesh.children[2] as THREE.Object3D).position.y = 0.1 + 2.2 * Math.min(1, u * 2);
      (mesh.children[2] as THREE.Object3D).visible = u < 0.5;
      mat.opacity = 0.42 * Math.min(1, u * 5) * Math.min(1, (1 - u) * 3);
    });
  }
  /** Ninth Man: a yellow band between the two receivers his one jump takes away. */
  private two(sim: PlaySim) {
    const on = (sim as unknown as { jumpTo: string | null }).jumpTo, one = on ? sim.byId.get(on) : undefined;
    const other = one && sim.ents.filter((x) => x.side === one.side && x !== one && x !== sim.qb && /^(WR|TE|RB)/.test(x.role) && x.y > 1.5).sort((p, q) => Math.hypot(p.x - one.x, p.y - one.y) - Math.hypot(q.x - one.x, q.y - one.y))[0];
    if (!one || !other || Math.hypot(other.x - one.x, other.y - one.y) > 9) return;
    this.put(LASTS.two, [[0x5a4300, 0.85], [0xffd21f, 0.95]], (mesh, mats) => mats.forEach((c, k) => {
      const o = new THREE.Mesh(new THREE.BufferGeometry(), c);
      o.renderOrder = 7 + k;
      mesh.add(o);
      for (let i = 0; i < 2; i++) {
        const r = new THREE.Mesh(new THREE.RingGeometry(k ? 1.1 : 1, k ? 1.5 : 1.65, 30), c);
        r.rotation.x = -Math.PI / 2;
        r.renderOrder = 7 + k;
        mesh.add(r);
      }
    }), (_u, t) => {
      const [a, b] = [this.at(one.id), this.at(other.id)], kids = this.up?.mesh.children ?? [], s = Math.min(1, t / 0.15);
      if (!a || !b) return;
      const end = { x: a.x + (b.x - a.x) * s, z: a.z + (b.z - a.z) * s };
      [0, 1].forEach((k) => {
        const m = kids[k * 3] as THREE.Mesh | undefined;
        m?.geometry.dispose();
        if (m) m.geometry = this.strip([a, end], k ? 0.75 : 1.1, 0.1 + k * 0.02);
        kids[k * 3 + 1]?.position.set(a.x, 0.1 + k * 0.02, a.z);
        kids[k * 3 + 2]?.position.set(end.x, 0.1 + k * 0.02, end.z);
      });
    }, 0.6);
  }
  /** Bait: a small green ring that isn't meant, under his man; it tips to red as the passer falls for it. */
  private lure(id: string, bitten: boolean) {
    this.put(bitten ? LASTS.bite : LASTS.lure, [[bitten ? 0xff2f3f : 0x3dff7a, 0.95], [0xffffff, 0.85]], (mesh, [c, w]) => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.4, 30), c), dash = new THREE.Group();
      for (let i = 0; i < 4; i++) dash.add(new THREE.Mesh(new THREE.RingGeometry(1.5, 1.68, 8, 1, (i * Math.PI) / 2, 0.8), w));
      for (const o of [ring, dash]) (o.rotation.x = -Math.PI / 2), (o.position.y = 0.1);
      mesh.add(ring, dash);
    }, (u, t) => {
      const at = this.at(id), mesh = this.up?.mesh;
      if (!at || !mesh) return;
      mesh.position.set(at.x, 0, at.z);
      (mesh.children[1] as THREE.Object3D).rotation.z = t * 4;
      // (It snaps shut.)
      mesh.scale.setScalar(bitten ? 1.5 - 0.6 * Math.min(1, t / 0.12) : 1 + 0.08 * Math.sin(u * 25));
    });
  }
  /** Street Fight: three short white slashes, green at the edge, where he rips at the ball. */
  private claws(at: Spot) {
    this.put(LASTS.claws, [[0x0b6b2a, 0.95], [0xf4fff6, 0.95]], (mesh, mats) => {
      mats.forEach((m, k) => {
        for (let i = 0; i < 3; i++) {
          const s = new THREE.Shape(), w = k ? 0.17 : 0.36;
          s.moveTo(-0.55, 1.35);
          s.quadraticCurveTo(0.15 + w, 0.3, 0.45, -1.35);
          s.quadraticCurveTo(0.15 - w * 1.6, 0.2, -0.55, 1.35);
          const c = new THREE.Mesh(new THREE.ShapeGeometry(s, 8), m);
          c.position.set((i - 1) * 0.72, 0, k * 0.03);
          c.renderOrder = 7 + k;
          mesh.add(c);
        }
      });
      mesh.position.set(at.x, 1.8, at.z);
      this.toLens(mesh);
    }, (_u, t) => this.up?.mesh.scale.set(1.35, 1.35 * Math.min(1, 0.15 + t / 0.1), 1), 0.4);
  }
  /** The ball comes out: a ring in this color, and a jet that throws it up. */
  private pop(at: Spot, color: number) {
    this.put(LASTS.pop, [[color, 0.95], [0xffffff, 0.9]], (mesh, [c, w]) => {
      const flat = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 40), c), thin = new THREE.Mesh(new THREE.RingGeometry(0.88, 0.95, 40), w), jets = new THREE.Group();
      for (const o of [flat, thin]) (o.rotation.x = -Math.PI / 2), (o.position.y = 0.12);
      for (const [x, tilt, h] of [[-0.55, 0.42, 2.3], [0, 0, 3.4], [0.55, -0.42, 2.3]] as const) {
        const s = new THREE.Shape();
        s.moveTo(-0.24, 0);
        s.lineTo(0, h);
        s.lineTo(0.24, 0);
        const j = new THREE.Mesh(new THREE.ShapeGeometry(s), x ? c : w);
        j.position.x = x;
        j.rotation.z = tilt;
        jets.add(j);
      }
      mesh.add(flat, thin, jets);
      mesh.position.set(at.x, 0, at.z);
      jets.rotation.y = this.lens ? Math.atan2(this.lens.x - at.x, this.lens.z - at.z) : 0;
    }, (u, t) => {
      const [flat, thin, jets] = this.up?.mesh.children ?? [], r = 0.6 + 3.6 * (1 - (1 - u) ** 2);
      flat?.scale.setScalar(r);
      thin?.scale.setScalar(r);
      jets?.scale.set(1, Math.max(0.05, Math.min(1, t / 0.12)), 1);
    }, 0.4);
  }
  /** Pick Artist: a gold wave, and the ones it reaches stand in gold up to their chests for a moment. */
  private awe(from: Spot, ids: string[]) {
    this.put(LASTS.awe, [[0xffc21f, 0.9], [0xffe99a, 0.26]], (mesh, [c, shell]) => {
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 48), c);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(from.x, 0.12, from.z);
      mesh.add(ring);
      for (let i = 0; i < ids.length; i++) {
        const o = new THREE.Group(), tube = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.95, 1.5, 6, 1, true), shell), rim = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.07, 4, 6), c);
        tube.position.y = 0.75;
        rim.rotation.x = Math.PI / 2;
        rim.position.y = 1.5;
        o.add(tube, rim);
        mesh.add(o);
      }
    }, (u) => {
      const kids = this.up?.mesh.children ?? [], r = 1 + 8 * (1 - (1 - u) ** 2);
      kids[0]?.scale.setScalar(r);
      ids.forEach((id, i) => {
        const at = this.at(id), o = kids[i + 1];
        if (!at || !o) return;
        o.position.set(at.x, 0, at.z);
        o.visible = Math.hypot(at.x - from.x, at.z - from.z) < r + 0.5;
      });
    });
  }
  /** The other side's man closest to him, of this position if one is asked for. */
  private nearest(sim: PlaySim, id: string, role = ""): string | undefined {
    const e = sim.byId.get(id);
    return e && sim.ents.filter((d) => d.side !== e.side && d.role.startsWith(role)).sort((p, q) => Math.hypot(p.x - e.x, p.y - e.y) - Math.hypot(q.x - e.x, q.y - e.y))[0]?.id;
  }
  /** Whatever is still up makes room. */
  private hush() {
    this.end("wings");
    this.end("furrow");
    for (const w of [...this.waves, ...this.shoves]) this.drop(w.mesh);
    for (const w of this.twins) this.group.remove(w.mesh);
    [this.waves, this.shoves, this.twins] = [[], [], []];
    if (this.up) this.drop(this.up.mesh);
    this.up = null;
  }
  private put(lasts: number, colors: [color: number, most: number][], build: (mesh: THREE.Group, mats: THREE.MeshBasicMaterial[]) => void, go?: Up["go"], hold = 0.5) {
    this.hush();
    const mesh = new THREE.Group(), mats = colors.map(([c, o]) => glow(c, o));
    build(mesh, mats);
    mesh.traverse((m) => ((m.renderOrder ||= 7), (m.frustumCulled = false)));
    this.group.add(mesh);
    this.up = { mesh, mats, most: colors.map((x) => x[1]), t: 0, lasts, hold, ...(go ? { go } : {}) };
    go?.(0, 0);
  }
  /** A strip on the ground along points, `w` wide in the middle and pointed at its ends if asked. */
  private strip(pts: readonly { x: number; z: number }[], w: number, y: number, pointed = false): THREE.BufferGeometry {
    const v: number[] = [], ix: number[] = [];
    pts.forEach((p, i) => {
      const [q, n] = [pts[Math.max(0, i - 1)]!, pts[Math.min(pts.length - 1, i + 1)]!], m = Math.hypot(n.x - q.x, n.z - q.z) || 1, k = (w / 2) * (pointed ? 1 - i / (pts.length - 0.7) : 1);
      const [nx, nz] = [(-(n.z - q.z) / m) * k, ((n.x - q.x) / m) * k];
      v.push(p.x + nx, y, p.z + nz, p.x - nx, y, p.z - nz);
      if (i) ix.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    g.setIndex(ix);
    return g;
  }
  /** Ankle Breaker: the ground breaks under the man who falls like a pane of glass: ten thin jagged arms and the breaks between them, glowing where they are deepest. */
  private crack(at: Spot | undefined) {
    if (!at) return;
    this.put(LASTS.cracks, [[0x140b06, 0.95], [0xffb03a, 0.95]], (mesh, [dark, hot]) => {
      const arms: { x: number; z: number }[][] = [];
      for (let i = 0; i < 10; i++) {
        const long = 2.6 + this.rnd() * 1.6, pts = [{ x: 0, z: 0 }];
        let a = (i / 10) * Math.PI * 2 + (this.rnd() - 0.5) * 0.5;
        for (let k = 1; k <= 5; k++) (a += (k % 2 ? 1 : -1) * (0.3 + this.rnd() * 0.3)), pts.push({ x: pts[k - 1]!.x + (Math.sin(a) * long) / 5, z: pts[k - 1]!.z + (Math.cos(a) * long) / 5 });
        mesh.add(new THREE.Mesh(this.strip(pts, 0.4, 0.1, true), dark), new THREE.Mesh(this.strip(pts.slice(0, 5), 0.15, 0.12, true), hot));
        arms.push(pts);
      }
      // (From one arm to the next, farther out each: plates of ground, not legs.)
      arms.forEach((p, i) => {
        const n = arms[(i + 1) % arms.length]!;
        for (const k of i % 2 ? [2, 4] : [3]) mesh.add(new THREE.Mesh(this.strip([p[k]!, n[k]!], 0.2, 0.1), dark));
      });
      mesh.position.set(at.x, 0, at.z);
    }, (u, t) => this.up?.mesh.scale.setScalar(0.3 + 0.7 * Math.min(1, t / 0.12)));
  }
  /** Bulldozer: the earth goes out to both sides in front of him, like off a plough. */
  private wedge(at: Spot & { face?: number }) {
    const f = at.face ?? 0, [ux, uz] = [Math.sin(f), -Math.cos(f)];
    for (let i = 0; i < 36; i++) {
      // (To the sides and low: over him or into the hole it would hide what counts.)
      const side = i % 2 ? 1 : -1, a = side * (1 + this.rnd() * 0.45), [c, s] = [Math.cos(a), Math.sin(a)], from = { x: at.x + ux * 0.8 - uz * side * 1.4, y: 0, z: at.z + uz * 0.8 + ux * side * 1.4 };
      // (A clod flies away from the way it is given.)
      this.clod(from, -(ux * c - uz * s), -(uz * c + ux * s), 1.5, 0.25, 0.6);
    }
  }
  /** Cutback King: where he came from, where he turned and where he went, burnt into the grass: a V. */
  private burn() {
    const start = this.was.filter((p) => this.clock - p.t < 0.42), pts = start.map((p) => ({ x: p.x, z: p.z }));
    this.put(LASTS.burn, [[0xff5a1a, 0.9], [0xffe27a, 0.95]], (mesh, mats) => mats.forEach((m) => mesh.add(new THREE.Mesh(new THREE.BufferGeometry(), m))), (_u, t) => {
      const him = this.was[this.was.length - 1], mesh = this.up?.mesh;
      if (him && t < 0.42) pts.push({ x: him.x, z: him.z });
      if (!mesh || pts.length < 3) return;
      const thin = pts.filter((_, i) => i % 3 === 0 || i === pts.length - 1);
      mesh.children.forEach((c, i) => ((c as THREE.Mesh).geometry.dispose(), ((c as THREE.Mesh).geometry = this.strip(thin, i ? 0.32 : 0.95, 0.1 + i * 0.02))));
    });
  }
  /** Turned to the camera, wherever it is. */
  private toLens(o: THREE.Object3D) {
    if (this.lens) o.rotation.y = Math.atan2(this.lens.x - o.position.x, this.lens.z - o.position.z);
  }
  private lens: THREE.Vector3 | null = null;
  /** The big ones' size: whole on a phone held upright, where the line is tiny, two thirds sideways, where the camera is close and they would hide the man with the ball. */
  private big = 1;
  private spikes(n: number, out: number, inner: number): THREE.ShapeGeometry {
    const s = new THREE.Shape();
    for (let i = 0; i <= n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2, l = i % 2 ? inner : out * (i % 4 ? 0.72 : 1), [x, y] = [Math.sin(a) * l, Math.cos(a) * l];
      i ? s.lineTo(x, y) : s.moveTo(x, y);
    }
    return new THREE.ShapeGeometry(s);
  }
  /** Angry Runner: a red star where his shoulder meets the man, just before he goes over. */
  private star(at: Spot | undefined) {
    if (!at) return;
    this.put(LASTS.star, [[0xff2a1f, 0.95], [0xffd23a, 0.95], [0xffffff, 0.95]], (mesh, mats) => {
      mats.forEach((m, i) => {
        const o = new THREE.Mesh(this.spikes(9, [2.6, 1.8, 1][i]!, [1.35, 0.95, 0.5][i]!), m);
        o.position.z = i * 0.03;
        o.renderOrder = 7 + i;
        mesh.add(o);
      });
      mesh.position.set(at.x, 1.7, at.z);
      this.toLens(mesh);
    }, (_u, t) => this.up?.mesh.scale.setScalar(this.big * (0.4 + 0.75 * Math.min(1, t / 0.1))), 0.35);
  }
  /** Body Armor: a shield of steel stands around him for a moment. Only its rim is solid: he stays in sight. */
  private shield() {
    this.put(LASTS.shield, [[0xf4f8ff, 0.95], [0x5f8fc4, 0.34], [0x1c3f78, 0.95]], (mesh, [rim, face, edge]) => {
      const out = (k: number) => {
        const s = new THREE.Shape();
        s.moveTo(-1.5 * k, 1.55 * k);
        s.quadraticCurveTo(0, 2.05 * k, 1.5 * k, 1.55 * k);
        s.quadraticCurveTo(1.6 * k, -0.6 * k, 0, -1.9 * k);
        s.quadraticCurveTo(-1.6 * k, -0.6 * k, -1.5 * k, 1.55 * k);
        return s;
      };
      const ring = out(1.12);
      ring.holes.push(new THREE.Path(out(0.9).getPoints(10)));
      const outer = out(1.27);
      outer.holes.push(new THREE.Path(out(1.12).getPoints(10)));
      mesh.add(new THREE.Mesh(new THREE.ShapeGeometry(ring, 10), rim), new THREE.Mesh(new THREE.ShapeGeometry(outer, 10), edge), new THREE.Mesh(new THREE.ShapeGeometry(out(0.9), 10), face));
    }, (_u, t) => {
      const him = this.was[this.was.length - 1], mesh = this.up?.mesh;
      if (!him || !mesh) return;
      mesh.position.set(him.x, him.y + 0.35, him.z);
      this.toLens(mesh);
      mesh.scale.setScalar((this.big < 1 ? 0.74 : 1) * (1.25 - 0.25 * Math.min(1, t / 0.12)));
    });
  }
  /** Extra Lineman: a wall of light between him and the two of them. */
  private wall(me: Spot, other: Spot | undefined) {
    if (!other) return;
    const face = this.was[this.was.length - 1]?.face ?? 0, a = Math.atan2(other.x - me.x, -(other.z - me.z)), w = Number.isFinite(a) ? a : face;
    this.put(LASTS.wall, [[0x12e0c8, this.big < 1 ? 0.24 : 0.5], [0xeafffb, this.big < 1 ? 0.7 : 0.95]], (mesh, [pane, bar]) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 3.4), pane);
      p.position.y = 1.7;
      mesh.add(p);
      for (const y of [0.05, 1.7, 3.4]) {
        const b = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 0.2), bar);
        b.position.y = y;
        mesh.add(b);
      }
      for (let i = 0; i < 5; i++) {
        const b = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 3.4), bar);
        b.position.set(-3.2 + i * 1.6, 1.7, 0);
        mesh.add(b);
      }
      mesh.position.set(me.x + Math.sin(w) * 0.9, 0, me.z - Math.cos(w) * 0.9);
      this.toLens(mesh);
    }, (_u, t) => this.up?.mesh.scale.set(0.2 + 0.8 * Math.min(1, t / 0.14), 1, 1));
  }
  private chevrons(mat: THREE.Material, rim: THREE.Material): THREE.Group {
    const g = new THREE.Group(), s = new THREE.Shape();
    for (const [i, p] of ([[-1.15, -0.5], [0, 0.55], [1.15, -0.5], [1.15, 0.15], [0, 1.2], [-1.15, 0.15]] as const).entries()) i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]);
    for (let i = 0; i < 3; i++) {
      const c = new THREE.Group(), r = new THREE.Mesh(new THREE.ShapeGeometry(s), rim), f = new THREE.Mesh(new THREE.ShapeGeometry(s), mat);
      r.scale.set(1.2, 1.35, 1);
      r.position.y = -0.12;
      r.renderOrder = 7;
      f.renderOrder = 8;
      c.add(r, f);
      c.position.y = 1.4 + i * 1.7;
      g.add(c);
    }
    g.rotation.x = -Math.PI / 2;
    return g;
  }
  /** Screen Game: he has the ball, and arrows run ahead of the two linemen who are out for him. */
  private runners(ids: string[]) {
    if (!ids.length) return;
    this.put(LASTS.run, [[0xff7a1a, 0.95], [0xffffff, 0.95]], (mesh, [m, rim]) => {
      ids.forEach(() => mesh.add(this.chevrons(m!, rim!)));
    }, (_u, t) => {
      this.up?.mesh.children.forEach((c, i) => {
        const at = this.at(ids[i]!);
        // (Sideways the men are big: a step farther on, past them.)
        if (at) c.position.set(at.x, 0.14, at.z - (this.big < 1 ? 2.2 : 0.6));
        c.children.forEach((x, k) => x.scale.setScalar(1.05 + 0.4 * Math.max(0, Math.sin(t * 14 - k * 1.1))));
      });
    }, 0.65);
  }
  /** Slot Receiver: his man's feet tangle: a thin rope of light winds round his shins and pulls tight, and he stumbles. */
  private knot(id: string | undefined) {
    if (!id || !this.at(id)) return;
    this.trips?.(id);
    const pts = Array.from({ length: 40 }, (_, i) => new THREE.Vector3(Math.cos((i / 39) * Math.PI * 5) * (1 + (i / 39) * 0.45), 0.12 + (i / 39) * 0.5, Math.sin((i / 39) * Math.PI * 5) * (1 + (i / 39) * 0.45)));
    this.put(LASTS.knot, [[0xff7a1f, 0.95]], (mesh, [m]) => mesh.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.075, 5), m)), (_u, t) => {
      const at = this.at(id), mesh = this.up?.mesh;
      if (!at || !mesh) return;
      mesh.position.set(at.x, 0, at.z);
      mesh.rotation.y = t * 7;
      const k = 1.5 - 0.75 * Math.min(1, t / 0.4);
      mesh.scale.set(k, 1, k);
    });
  }
  /** Pass Catcher: a blue line of light from the passer to him as he calls, and it runs his way. */
  private line(from: string, to: string) {
    this.put(LASTS.call, [[0x2f9bff, 0.55], [0xdff1ff, 0.95]], (mesh, mats) => mats.forEach((m) => mesh.add(new THREE.Mesh(new THREE.BufferGeometry(), m))), (u, t) => {
      const [a, b] = [this.at(from), this.at(to)], mesh = this.up?.mesh;
      if (!a || !b || !mesh) return;
      const k = Math.min(1, t / 0.18), line = Array.from({ length: 16 }, (_, i) => new THREE.Vector3(a.x + (b.x - a.x) * (i / 15) * k, 1.6 + Math.sin((i / 15) * Math.PI) * 1.4 * Math.min(1, Math.hypot(b.x - a.x, b.z - a.z) / 8), a.z + (b.z - a.z) * (i / 15) * k)), curve = new THREE.CatmullRomCurve3(line);
      mesh.children.forEach((c, i) => ((c as THREE.Mesh).geometry.dispose(), ((c as THREE.Mesh).geometry = new THREE.TubeGeometry(curve, 24, (i ? 0.09 : 0.26) * this.big, 6))));
      void u;
    }, 0.6);
  }

  /** Up he goes: two wings open on his back, where the camera looks. Three rows of feathers each, the outer ones the longest. */
  private fly() {
    this.end("wings");
    const mesh = new THREE.Group(), mats = [glow(0xff9d00, 0.9), glow(0xffd21f, 0.95), glow(0xfff6c9, 0.95)];
    for (const side of [-1, 1]) {
      const wing = new THREE.Group();
      mats.forEach((mat, row) => {
        const n = 6 - row, long = [3.1, 2.3, 1.5][row]!;
        for (let i = 0; i < n; i++) {
          // (A feather: slim, round at its end, turned from nearly straight up to nearly straight down.)
          const k = i / (n - 1), l = long * (1 - k * 0.5), shape = new THREE.Shape();
          shape.moveTo(0, -0.12);
          shape.quadraticCurveTo(l * 0.7, -0.36, l, 0);
          shape.quadraticCurveTo(l * 0.7, 0.3, 0, 0.12);
          const f = new THREE.Mesh(new THREE.ShapeGeometry(shape, 5), mat);
          f.rotation.z = 0.95 - k * 1.35;
          // (They begin beside him: he stays in sight between them.)
          f.position.set(0.32 + k * 0.05, 0.15 - k * 0.45, row * 0.02);
          f.renderOrder = 7 + row;
          f.frustumCulled = false;
          wing.add(f);
        }
      });
      wing.scale.x = side;
      mesh.add(wing);
    }
    this.group.add(mesh);
    this.wings = { mesh, t: 0, mats };
  }
  /** Through the crowd: a thick ring on the ground and one standing up, both running outward from him. */
  private wave(at: Spot) {
    const mesh = new THREE.Group(), mats = [glow(0xff8a1f, 0.95), glow(0xfff0c8, 0.95), glow(0xffb347, 0.8)];
    const flat = new THREE.Mesh(new THREE.RingGeometry(0.74, 1, 48), mats[0]), thin = new THREE.Mesh(new THREE.RingGeometry(0.9, 0.97, 48), mats[1]), up = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 40, 1, 0, Math.PI), mats[2]);
    for (const m of [flat, thin]) (m.rotation.x = -Math.PI / 2), (m.position.y = 0.12), (m.renderOrder = 7);
    up.renderOrder = 7;
    mesh.add(flat, thin, up);
    mesh.position.set(at.x, 0, at.z);
    this.group.add(mesh);
    this.waves.push({ mesh, t: 0, mats });
  }
  /** Two of him, left standing where his jukes went: one on each side of the way he came. */
  private leave(now: Spot) {
    const back = (secs: number) => [...this.was].reverse().find((p) => this.clock - p.t >= secs) ?? this.was[0]!;
    [back(0.16), back(0.34)].forEach((p, i) => {
      const { mesh, mat } = this.twin(), side = (i ? -1 : 1) * 1.15;
      mat.color.setHex(i ? 0xff4fd8 : 0x35e0ff, THREE.SRGBColorSpace);
      mesh.position.set(p.x + side, 0, p.z + 0.25 * i);
      mesh.rotation.y = Math.atan2(now.x - p.x, now.z - p.z) + (i ? 0.5 : -0.5);
      mesh.visible = true;
      this.group.add(mesh);
      this.twins.push({ mesh, mat, t: 0 });
    });
  }
  /** Bully: three red waves out of his hands, against the man and past him. Reroute: a thick violet arrow from the middle of the field that ends at the man and sends him aside. */
  private shove(from: Spot, man: Spot, kind: "fan" | "arrow") {
    const mesh = new THREE.Group(), mats: THREE.MeshBasicMaterial[] = [], [dx, dz] = [man.x - from.x, man.z - from.z], m = Math.hypot(dx, dz) || 1;
    if (kind === "fan") {
      for (let i = 0; i < 3; i++) {
        const mat = glow([0xff3b2f, 0xff9a5c, 0xffffff][i]!, 0.95), w = new THREE.Mesh(new THREE.RingGeometry(0.76 + i * 0.04, 1, 28, 1, -0.95, 1.9), mat);
        w.renderOrder = 7;
        mats.push(mat);
        mesh.add(w);
      }
      mesh.rotation.set(-Math.PI / 2, 0, Math.atan2(-dz, dx));
      mesh.position.set(from.x, 1, from.z);
    } else {
      const side = Math.sign(dx) || 1, a = new THREE.Shape();
      for (const [i, p] of ([[0, -0.55], [3, -0.55], [3, -1.4], [5.2, 0], [3, 1.4], [3, 0.55], [0, 0.55]] as const).entries()) i ? a.lineTo(p[0], p[1]) : a.moveTo(p[0], p[1]);
      for (const [col, k] of [[0xffffff, 1.14], [0x9b4dff, 1]] as const) {
        const mat = glow(col, 0.95), w = new THREE.Mesh(new THREE.ShapeGeometry(a), mat);
        w.scale.setScalar(k);
        w.position.x = (1 - k) * 2.6;
        w.renderOrder = col === 0xffffff ? 7 : 8;
        mats.push(mat);
        mesh.add(w);
      }
      mesh.rotation.set(-Math.PI / 2, 0, side > 0 ? 0 : Math.PI);
      mesh.position.set(man.x - side * 5.6, 0.15, man.z);
    }
    this.group.add(mesh);
    this.shoves.push({ mesh, t: 0, mats, kind, far: m });
  }
  /** Sees Everything: light falls from above on the place, before the ball is even on its way. (From then on the game's own spot shows it to everybody.) */
  private light(at: Spot | null, dt: number) {
    if (!at && !this.beam) return;
    const b = (this.beam ??= (() => {
      const mesh = new THREE.Group(), mats = [glow(0xffd21f, 0), glow(0xffffff, 0), glow(0xffd21f, 0)];
      const wide = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.05, 9, 20, 1, true), mats[0]), core = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.35, 9, 12, 1, true), mats[1]), disc = new THREE.Mesh(new THREE.CircleGeometry(1.6, 28), mats[2]);
      wide.position.y = core.position.y = 4.5;
      disc.rotation.x = -Math.PI / 2;
      disc.position.y = 0.1;
      for (const m of [wide, core, disc]) m.renderOrder = 6;
      mesh.add(wide, core, disc);
      this.group.add(mesh);
      return { mesh, mats, a: 0 };
    })());
    b.a = Math.max(0, Math.min(1, b.a + (at ? dt * 7 : -dt * 5)));
    if (at) {
      // (It glides there: the passer looks around.)
      const k = b.a < 0.2 ? 1 : 1 - Math.exp(-dt * 9);
      b.mesh.position.x += (at.x - b.mesh.position.x) * k;
      b.mesh.position.z += (at.z - b.mesh.position.z) * k;
    }
    b.mats.forEach((m, i) => (m.opacity = [0.24, 0.3, 0.5][i]! * b.a));
    b.mesh.visible = b.a > 0.01;
  }
  private plough(at: Spot) {
    this.end("furrow");
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x3b2612, transparent: true, opacity: 0.9, depthWrite: false }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.06;
    mesh.renderOrder = 4;
    this.group.add(mesh);
    this.furrow = { from: { ...at }, to: { ...at }, t: 0, on: true, mesh };
  }
  private clod(at: Spot, ux: number, uz: number, hard = 1, wide = 1, high = 1) {
    const b = this.bits[(this.next = (this.next + 1) % CLODS)]!, a = (this.rnd() - 0.5) * 2.2 * wide, v = (2.5 + this.rnd() * 4) * hard;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    // (Behind them and to both sides, and high: over the heads it can be seen.)
    Object.assign(b, { x: at.x, y: 0.2, z: at.z, vx: (-ux * c + uz * s) * v, vz: (-uz * c - ux * s) * v, vy: (7.5 + this.rnd() * 6) * high, s: 0.55 + this.rnd() * 1, r: this.rnd() * 6, life: 1, age: 0 });
    this.clods.visible = true;
  }

  /** Something is up (for finding downs to film: scripts/athlete/football/take-film.ts). */
  get showing(): boolean {
    return !!this.up || !!this.wings || !!this.furrow || this.waves.length + this.shoves.length + this.twins.length > 0 || (this.beam?.a ?? 0) > 0.5 || this.bits.some((b) => b.life > 0);
  }
  /** `him` = his hips as he is drawn (scene), and the way he faces. `toLens` turns what stands up toward the camera. */
  tick(sim: PlaySim, him: (Spot & { face: number }) | null, camera: THREE.Camera, dt: number) {
    this.clock += dt;
    this.lens = camera.position;
    this.big = ((camera as THREE.PerspectiveCamera).aspect ?? 1) > 1.1 ? 0.66 : 1;
    if (him && sim.o.take) {
      this.was.push({ ...him, t: this.clock });
      while (this.was.length > 60) this.was.shift();
    } else this.was = [];
    this.watch(sim);
    const o = this.up;
    if (o) {
      o.t += dt;
      const k = left(o.t, o.lasts, o.hold);
      if (k <= 0) this.drop(o.mesh), (this.up = null);
      else o.go?.(o.t / o.lasts, o.t), o.mats.forEach((m, i) => (m.opacity = o.most[i]! * k));
    }
    const a = this.wings;
    if (a) {
      a.t += dt;
      const k = left(a.t, LASTS.wings, 0.6), open = Math.min(1, a.t / 0.14), beat = Math.sin(Math.min(1, a.t / 0.5) * Math.PI * 2) * 0.22;
      if (him) a.mesh.position.set(him.x, him.y + 0.75, him.z);
      a.mesh.rotation.y = Math.atan2(camera.position.x - a.mesh.position.x, camera.position.z - a.mesh.position.z);
      a.mesh.children.forEach((w, i) => {
        const side = i ? 1 : -1;
        w.scale.set(side * WIDE * this.big * (0.25 + 0.75 * open), WIDE * this.big * (0.4 + 0.6 * open), 1);
        w.rotation.z = side * beat;
      });
      a.mats.forEach((m, i) => (m.opacity = [0.85, 0.92, 0.95][i]! * k));
      if (k <= 0) this.end("wings");
    }
    this.waves = this.waves.filter((w) => {
      w.t += dt;
      const k = left(w.t, LASTS.wave, 0.25), r = 0.8 + 6.2 * (this.big < 1 ? 0.55 : 1) * (1 - (1 - Math.min(1, w.t / LASTS.wave)) ** 2.2);
      w.mesh.scale.setScalar(r);
      (w.mesh.children[2] as THREE.Mesh).rotation.y = Math.atan2(camera.position.x - w.mesh.position.x, camera.position.z - w.mesh.position.z);
      w.mats.forEach((m, i) => (m.opacity = [0.95, 0.95, 0.7][i]! * k));
      if (k <= 0) this.drop(w.mesh);
      return k > 0;
    });
    this.twins = this.twins.filter((w) => {
      w.t += dt;
      const k = left(w.t, LASTS.twin, 0.4);
      w.mat.opacity = 0.88 * k;
      if (k <= 0) this.group.remove(w.mesh), (w.mesh.visible = false);
      return k > 0;
    });
    this.shoves = this.shoves.filter((w) => {
      w.t += dt;
      const u = Math.min(1, w.t / LASTS.shove), k = left(w.t, LASTS.shove, 0.45);
      if (w.kind === "fan") w.mesh.children.forEach((c, i) => c.scale.setScalar(Math.max(0.3, (w.far + 5.5) * (1 - (1 - u) ** 2) - i * 1.5)));
      else w.mesh.scale.setScalar(0.35 + 0.65 * Math.min(1, w.t / 0.16));
      w.mats.forEach((m) => (m.opacity = 0.95 * k));
      if (k <= 0) this.drop(w.mesh);
      return k > 0;
    });
    const sees = sim.o.take?.what === "sees" && !sim.result ? (sim.ball.air ? null : sim.mightLand()) : null;
    this.light(sees ? { x: sees[0] - this.half, y: 0, z: -sees[1] } : null, dt);
    // (An edge rusher's Freight Train: the same earth, out from under the man he drives back.)
    const pulls = sim as unknown as { drag: unknown; drive: { until: number } }, bull = sim.o.take?.what === "bull" && sim.phase === "live" && !!pulls.drive && sim.t < pulls.drive.until;
    if (bull && him && !this.furrow?.on) this.plough(him);
    const f = this.furrow;
    if (f) {
      const on = f.on && !!him && !sim.result && (!!pulls.drag || bull);
      if (f.on && him) f.to = { ...him };
      const [dx, dz] = [f.to.x - f.from.x, f.to.z - f.from.z], m = Math.hypot(dx, dz), face = him?.face ?? 0, [ux, uz] = m > 0.15 ? [dx / m, dz / m] : [Math.sin(face), -Math.cos(face)];
      // (Two fountains, one on either side: he stays in sight between them.)
      if (on) for (const side of [-1, 1]) this.clod({ x: f.to.x - uz * side * 1.3 - ux * 0.7, y: 0, z: f.to.z + ux * side * 1.3 - uz * 0.7 }, uz * side + ux * 0.6, -ux * side + uz * 0.6, 0.9, 0.4);
      else (f.on = false), (f.t += dt);
      f.mesh.position.set((f.from.x + f.to.x) / 2 - ux * 0.5, 0.06, (f.from.z + f.to.z) / 2 - uz * 0.5);
      f.mesh.rotation.z = Math.atan2(-ux, -uz);
      f.mesh.scale.set(0.95, m + 1, 1);
      const k = left(f.t, LASTS.furrow, 0.5);
      (f.mesh.material as THREE.MeshBasicMaterial).opacity = 0.9 * k;
      if (k <= 0) this.end("furrow");
    }
    if (this.clods.visible) {
      let some = false;
      this.bits.forEach((b, i) => {
        if (b.life > 0) {
          b.vy -= 15 * dt;
          if ((b.age += dt) > CLOD) b.life -= dt * 7;
          (b.x += b.vx * dt), (b.y += b.vy * dt), (b.z += b.vz * dt), (b.r += dt * 9);
          if (b.y < 0.06 && b.vy < 0) (b.y = 0.06), (b.vx *= 0.8), (b.vz *= 0.8), (b.vy = 0), (b.life -= dt * 5);
          some = true;
        }
        this.tmp.position.set(b.x, b.life > 0 ? b.y : -9, b.z);
        this.tmp.rotation.set(b.r, b.r * 0.7, 0);
        this.tmp.scale.setScalar(b.life > 0 ? b.s * Math.min(1, b.life * 1.6) : 0.001);
        this.tmp.updateMatrix();
        this.clods.setMatrixAt(i, this.tmp.matrix);
      });
      this.clods.instanceMatrix.needsUpdate = true;
      this.clods.visible = some;
    }
  }
  private drop(o: THREE.Object3D) {
    this.group.remove(o);
    o.traverse((x) => {
      const m = x as THREE.Mesh;
      if (m.isMesh) m.geometry.dispose(), (m.material as THREE.Material).dispose();
    });
  }
  private end(what: "wings" | "furrow") {
    if (what === "wings" && this.wings) this.drop(this.wings.mesh), (this.wings = null);
    else if (what === "furrow" && this.furrow) this.drop(this.furrow.mesh), (this.furrow = null);
  }
  /** Another down: nothing of the last one is left. */
  clear() {
    this.hush();
    this.once.clear();
    this.beat = null;
    this.end("wings");
    this.end("furrow");
    for (const w of [...this.waves, ...this.shoves]) this.drop(w.mesh);
    if (this.beam) this.drop(this.beam.mesh);
    this.beam = null;
    this.shoves = [];
    for (const w of this.twins) this.group.remove(w.mesh);
    [this.waves, this.twins, this.was] = [[], [], []];
    for (const b of this.bits) b.life = 0;
    this.clods.visible = false;
  }
  dispose() {
    this.clear();
    this.clods.geometry.dispose();
    (this.clods.material as THREE.Material).dispose();
    this.clods.dispose();
  }
}
