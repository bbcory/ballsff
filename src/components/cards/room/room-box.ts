/**
 * A pack box on the Card Room's table, in 3D (Cards 3.0). BoxOpening drives the
 * steps (it owns the server calls); this draws them:
 *
 *   sealed  the box sits in the light on the mat, shrink-wrapped
 *   tear    the wrap splits down the middle and flies off, with a spray of plastic glints
 *   lid     the lid swings back on its hinge and light pours up out of the box
 *   packs   the packs rise out of the box and hang in rows in front of you; tap one
 *
 * Packs you've opened leave the rows. While a pack is being opened (PackOpening
 * borrows the room) the box hides; `resume` brings it back.
 */
import * as THREE from "three";

import { BOX3_D, BOX3_H, BOX3_W, drawBoxFace3, type BoxFace3 } from "@/lib/card-print3";
import type { PackArtSpec } from "@/lib/card-art";
import { boom, charge, chime, rip } from "@/lib/card-sound";
import { haptic } from "@/lib/haptics";
import { paintPackFace } from "../break-table";
import { radialGlow } from "../stage/glow-tex";
import { closedPack, wrapperPrint } from "./foil-pack";
import { BoxFilm, foldedBoard } from "./box-parts";
import { Shade } from "./opening-parts";
import { OPEN_FOV, OPEN_LOOK, OPEN_POS, type OpeningHost } from "./room-opening";

const MAT = new THREE.Vector3(0, 0.783, 1.52);
/** The box on the mat, a little bigger than life so it reads from the chair. */
const BW = 0.44, BH = BW * (BOX3_H / BOX3_W), BD = BW * (BOX3_D / BOX3_W);
const LID_H = 0.05;
const PW = 0.068, PH = PW * 1.6;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const easeInOut = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const easeOutBack = (u: number) => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };

export interface RoomBoxOptions {
  spec: PackArtSpec & { size: number; hitLabel?: string | undefined };
  /** Packs in the box right now. */
  count: number;
  unsealed: boolean;
  onTapBox?: (() => void) | undefined;
  onTapPack?: ((i: number) => void) | undefined;
  onSwipe?: ((dx: number, dy: number) => void) | undefined;
}

interface Anim { from: number; to: number; t0: number; d: number; set: (v: number) => void; ease: (u: number) => number; done?: (() => void) | undefined }

export class RoomBox {
  private host: OpeningHost;
  private opts: RoomBoxOptions;
  private root = new THREE.Group();
  private box = new THREE.Group();
  private lid = new THREE.Group();
  private wrapL!: THREE.Mesh;
  private wrapR!: THREE.Mesh;
  private glow!: THREE.Mesh;
  private packs: THREE.Group[] = [];
  private packMat!: THREE.Material[];
  private packGeo: THREE.BufferGeometry | null = null;
  private light = { v: 0 };
  private lidK = { v: 0 };
  private rise = { v: 0 };
  private wrapK = { v: 0 };
  private t = 0;
  private anims: Anim[] = [];
  private timers: Array<{ at: number; fn: () => void }> = [];
  private unhook: () => void = () => undefined;
  private dead = false;
  private glowColor = new THREE.Color();
  private key!: THREE.SpotLight;
  private texs: THREE.Texture[] = [];
  private down: { x: number; y: number; t: number; id: number } | null = null;
  private film: BoxFilm | null = null;
  private extra: Array<{ dispose: () => void }> = [];
  private sparks: THREE.Points;
  private sparkV: Float32Array;
  private sparkLife = new Float32Array(120);

  constructor(host: OpeningHost, opts: RoomBoxOptions) {
    this.host = host; this.opts = opts;
    host.scene.add(this.root);
    this.buildBox();
    this.buildPacks(opts.count);
    // a key light on the box, from above your shoulder
    this.key = new THREE.SpotLight(0xfff1dc, 0.9, 3.5, 0.45, 0.7, 2);
    this.key.position.copy(OPEN_POS).add(new THREE.Vector3(0.35, 0.45, -0.2));
    this.key.target.position.copy(MAT);
    this.root.add(this.key, this.key.target);
    // plastic glints for the wrap tear
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(120 * 3), 3));
    this.sparkV = new Float32Array(120 * 3);
    this.sparks = new THREE.Points(g, new THREE.PointsMaterial({ map: this.dot(), size: host.art ? 0.009 : 0.012, color: 0xe8f4ff, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    this.sparks.frustumCulled = false;
    this.root.add(this.sparks);
    if (opts.unsealed) { this.wrapK.v = 1; this.wrapL.visible = this.wrapR.visible = false; }
    this.resume();
    host.dom.addEventListener("pointerdown", this.onDown);
    host.dom.addEventListener("pointerup", this.onUp);
  }

  /* ------------------------------------------------------------ build */

  /** A round, soft spark. */
  private dot() { const t = radialGlow(32, 0.95, 1.6); this.texs.push(t); return t; }

  private face(face: BoxFace3, w: number, h: number): THREE.MeshStandardMaterial {
    if (this.host.art) { w *= 2; h *= 2; }
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d");
    if (g) {
      const fw = face === "side" ? BOX3_D : BOX3_W, fh = face === "lid" || face === "inside" ? BOX3_D : BOX3_H;
      g.scale(w / fw, h / fh);
      drawBoxFace3(g, { ...this.opts.spec, size: this.opts.spec.size, hitLabel: this.opts.spec.hitLabel ?? "" }, face);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.texs.push(t);
    if (this.host.art) {
      // gloss board: deep ink under a clear laminate that catches the studio lamps
      t.anisotropy = Math.min(8, this.host.anisotropy ?? 4);
      return new THREE.MeshPhysicalMaterial({ map: t, color: 0x9a9a9a, roughness: 0.5, metalness: 0, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.42, clearcoat: 1, clearcoatRoughness: 0.09, envMap: this.host.env, envMapIntensity: 0.75 });
    }
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.62, metalness: 0.02, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.015 });
  }

  private buildBox() {
    const fr = this.face("front", 600, 380), bk = this.face("back", 600, 380), sd = this.face("side", 420, 380), top = this.face("lid", 600, 420), inside = this.face("inside", 600, 420);
    this.box.position.copy(MAT);
    this.root.add(this.box);
    if (this.host.art) { this.buildBox4(fr, bk, sd, top, inside); return; }
    // the tray: four walls and a floor, open at the top
    const bodyH = BH - LID_H;
    const wall = (w: number, h: number, d: number, x: number, z: number, mats: THREE.Material | THREE.Material[]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats); m.position.set(x, h / 2, z); m.castShadow = true; m.receiveShadow = true; this.box.add(m); return m;
    };
    const dark = new THREE.MeshStandardMaterial({ color: 0x15161b, roughness: 0.8 });
    wall(BW, bodyH, 0.006, 0, BD / 2 - 0.003, [dark, dark, dark, dark, fr, dark]);
    wall(BW, bodyH, 0.006, 0, -BD / 2 + 0.003, [dark, dark, dark, dark, dark, bk]);
    wall(0.006, bodyH, BD, BW / 2 - 0.003, 0, [sd, dark, dark, dark, dark, dark]);
    wall(0.006, bodyH, BD, -BW / 2 + 0.003, 0, [dark, sd, dark, dark, dark, dark]);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(BW - 0.012, BD - 0.012), inside); floor.rotation.x = -Math.PI / 2; floor.position.y = 0.004; this.box.add(floor);
    // the lid, hinged along the back top edge
    this.lid.position.set(0, bodyH, -BD / 2);
    this.box.add(this.lid);
    const lidMesh = new THREE.Mesh(new THREE.BoxGeometry(BW + 0.008, LID_H, BD + 0.008), [sd, sd, top, inside, fr, bk]);
    lidMesh.position.set(0, LID_H / 2, BD / 2);
    lidMesh.castShadow = true;
    this.lid.add(lidMesh);
    // shrink wrap: two halves of clear film so it can split down the middle
    const film = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.07, clearcoat: 1, clearcoatRoughness: 0.05, envMap: this.host.env, envMapIntensity: 0.12, side: THREE.DoubleSide, depthWrite: false });
    const half = (sx: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(BW / 2 + 0.006, BH + 0.01, BD + 0.012), film); m.position.set(sx * (BW / 4 + 0.002), (BH + 0.01) / 2, 0); m.renderOrder = 3; this.box.add(m); return m; };
    this.wrapL = half(-1); this.wrapR = half(1);
    // the light inside, once the lid is up
    const gt = radialGlow(128, 0.95, 2.4); this.texs.push(gt);
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(BW * 1.6, BW * 1.2), new THREE.MeshBasicMaterial({ map: gt, color: new THREE.Color(this.opts.spec.setColor).lerp(new THREE.Color(1, 1, 1), 0.5), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    this.glow.position.set(0, BH + 0.08, 0);
    this.box.add(this.glow);
    // the box's contact shadow
    const sc = document.createElement("canvas"); sc.width = sc.height = 64; const sg = sc.getContext("2d")!; const sr = sg.createRadialGradient(32, 32, 0, 32, 32, 32); sr.addColorStop(0, "rgba(0,0,0,0.7)"); sr.addColorStop(1, "rgba(0,0,0,0)"); sg.fillStyle = sr; sg.fillRect(0, 0, 64, 64);
    const st = new THREE.CanvasTexture(sc); this.texs.push(st);
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(BW * 1.5, BD * 1.7), new THREE.MeshBasicMaterial({ map: st, transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.002; this.box.add(shadow);
  }

  /** Cards 4: folded board with real thickness and rounded folds, a lid with a lip, and film that creases and crumples. */
  private buildBox4(fr: THREE.Material, bk: THREE.Material, sd: THREE.Material, top: THREE.Material, inside: THREE.Material) {
    const bodyH = BH - LID_H, edge = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(this.opts.spec.setColor).multiplyScalar(0.16).addScalar(0.012), roughness: 0.45, clearcoat: 0.8, clearcoatRoughness: 0.12, envMap: this.host.env, envMapIntensity: 0.8 });
    const lining = new THREE.MeshStandardMaterial({ color: 0x0c0d11, roughness: 0.85, envMap: this.host.env, envMapIntensity: 0.25 });
    const tray = foldedBoard(BW, bodyH, BD, 0.007, true), cap = foldedBoard(BW + 0.009, LID_H, BD + 0.009, 0.007, false);
    this.box.add(new THREE.Mesh(tray, [fr, bk, sd, edge, lining, inside]));
    this.lid.position.set(0, bodyH, -BD / 2); this.box.add(this.lid);
    const l = new THREE.Mesh(cap, [fr, bk, sd, edge, inside, top]); l.position.set(0, 0, BD / 2); this.lid.add(l);
    this.film = new BoxFilm(this.host.art!, this.host.env, BW + 0.016, BH + 0.008, BD + 0.016); this.box.add(this.film.group); this.extra.push(this.film);
    this.wrapL = this.film.left; this.wrapR = this.film.right;
    const gt = radialGlow(128, 0.95, 2.4); this.texs.push(gt);
    this.glow = new THREE.Mesh(new THREE.PlaneGeometry(BW * 1.4, BW), new THREE.MeshBasicMaterial({ map: gt, color: new THREE.Color(this.opts.spec.setColor).lerp(new THREE.Color(1, 1, 1), 0.35), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    this.glow.position.set(0, BH * 0.9, 0); this.box.add(this.glow);
    const s = new Shade(BW * 1.3, BD * 1.35, 0.003); s.mesh.rotation.x = -Math.PI / 2; s.mesh.material.opacity = 0.92; s.mesh.position.y = 0.003; this.box.add(s.mesh); this.extra.push(s, tray, cap);
  }

  private buildPacks(n: number) {
    if (this.host.art) {
      const t = new THREE.CanvasTexture(wrapperPrint(this.opts.spec, 0.5)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
      const f = new THREE.Texture(this.host.art.foil); f.flipY = false; f.needsUpdate = true; this.texs.push(t, f);
      const v = new THREE.Vector2(0.7, 0.7);
      this.packMat = [new THREE.MeshPhysicalMaterial({ map: t, metalness: 0.42, roughness: 0.3, normalMap: f, normalScale: v, clearcoat: 0.6, clearcoatRoughness: 0.12, envMap: this.host.env, envMapIntensity: 1 }), new THREE.MeshStandardMaterial({ color: 0xb9bec8, metalness: 1, roughness: 0.32, envMap: this.host.env, envMapIntensity: 0.8 })];
      this.packGeo = closedPack(this.host.art, PW); this.extra.push(this.packGeo);
      for (let i = 0; i < n; i += 1) this.addPack(i);
      return;
    }
    const c = document.createElement("canvas");
    const pw = 220, ph = 352;
    c.width = pw; c.height = ph;
    paintPackFace(c, this.opts.spec, pw, ph, 0.1, -0.1, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; this.texs.push(t);
    const foil = new THREE.MeshStandardMaterial({ color: 0xc9ced8, metalness: 0.9, roughness: 0.3, envMap: this.host.env, envMapIntensity: 0.25 });
    const front = new THREE.MeshStandardMaterial({ map: t, roughness: 0.35, metalness: 0.1, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.06, envMap: this.host.env, envMapIntensity: 0.2 });
    this.packMat = [foil, foil, foil, foil, front, foil];
    for (let i = 0; i < n; i += 1) this.addPack(i);
  }

  private addPack(i: number) {
    const g = new THREE.Group();
    const m = new THREE.Mesh(this.packGeo ?? new THREE.BoxGeometry(PW, PH, 0.008), this.packMat);
    m.castShadow = true;
    m.userData["pack"] = i;
    g.add(m);
    g.visible = false;
    this.root.add(g);
    this.packs.push(g);
  }

  /* ----------------------------------------------------------- layout */

  /** Where pack i of n hangs: rows of up to five in front of you, above the open box. */
  private slot(i: number, n: number) {
    const f = OPEN_LOOK.clone().sub(OPEN_POS).normalize();
    const r = new THREE.Vector3().crossVectors(f, new THREE.Vector3(0, 1, 0)).normalize();
    const u = new THREE.Vector3().crossVectors(r, f).normalize();
    const per = Math.min(5, n);
    const rows = Math.ceil(n / per);
    const row = Math.floor(i / per), col = i % per;
    const inRow = row === rows - 1 ? n - row * per : per;
    const gap = PW + 0.016;
    const center = OPEN_POS.clone().addScaledVector(f, 0.9).addScaledVector(u, 0.09);
    return center.addScaledVector(r, (col - (inRow - 1) / 2) * gap).addScaledVector(u, ((rows - 1) / 2 - row) * (PH + 0.02));
  }

  private place() {
    const n = this.packs.length;
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(OPEN_POS, OPEN_LOOK, new THREE.Vector3(0, 1, 0)));
    this.packs.forEach((p, i) => {
      const k = clamp(this.rise.v * 1.25 - i * 0.04, 0, 1);
      const e = easeOutBack(k);
      const from = this.box.position.clone().add(new THREE.Vector3(((i % 5) - 2) * 0.05, BH * 0.5, 0));
      const to = this.slot(i, n);
      p.position.copy(from).lerp(to, e);
      p.position.y += Math.sin(this.t * 1.3 + i) * 0.003 * k;
      p.quaternion.copy(q);
      p.rotateZ(Math.sin(this.t * 0.9 + i * 1.7) * 0.03 * k);
      p.scale.setScalar(0.4 + 0.6 * e);
      p.visible = k > 0.01;
    });
  }

  /* ------------------------------------------------------------- clock */

  private tween(from: number, to: number, d: number, set: (v: number) => void, ease = easeInOut, done?: () => void) { this.anims.push({ from, to, t0: this.t, d, set, ease, done }); }

  private frame = (dt: number) => {
    if (this.dead || !this.root.visible) return;
    this.t += dt;
    const fin: Array<() => void> = [];
    this.anims = this.anims.filter((a) => { const u = clamp((this.t - a.t0) / a.d, 0, 1); a.set(a.from + (a.to - a.from) * a.ease(u)); if (u >= 1) { if (a.done) fin.push(a.done); return false; } return true; });
    for (const f of fin) f();
    const due = this.timers.filter((x) => x.at <= this.t); this.timers = this.timers.filter((x) => x.at > this.t);
    for (const x of due) x.fn();
    this.lid.rotation.x = -this.lidK.v * 1.95;
    (this.glow.material as THREE.MeshBasicMaterial).opacity = this.light.v * 0.35 * (0.8 + 0.2 * Math.sin(this.t * 6));
    this.glow.quaternion.copy(this.host.camera.quaternion);
    const w = this.wrapK.v;
    if (this.film) this.film.pose(w, this.t);
    else {
    this.wrapL.position.x = -(BW / 4 + 0.002) - w * 0.5; this.wrapL.position.y = (BH + 0.01) / 2 + w * 0.25; this.wrapL.rotation.z = w * 1.2;
    this.wrapR.position.x = BW / 4 + 0.002 + w * 0.5; this.wrapR.position.y = (BH + 0.01) / 2 + w * 0.3; this.wrapR.rotation.z = -w * 1.4;
    }
    this.host.tableGlow?.(MAT.clone().add(new THREE.Vector3(0, 0.3, 0)), this.glowColor.set(this.opts.spec.setColor), this.light.v * 0.9);
    // the box breathes a little in the light while it waits
    const idle = this.lidK.v < 0.01 ? 1 : 0;
    this.box.rotation.y = -0.32 + Math.sin(this.t * 0.6) * 0.03 * idle;
    this.place();
    const pos = this.sparks.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < 120; i += 1) {
      if (this.sparkLife[i]! <= 0) { pos.setXYZ(i, 0, -10, 0); continue; }
      this.sparkLife[i]! -= dt;
      this.sparkV[i * 3 + 1]! -= 1.4 * dt;
      pos.setXYZ(i, pos.getX(i) + this.sparkV[i * 3]! * dt, pos.getY(i) + this.sparkV[i * 3 + 1]! * dt, pos.getZ(i) + this.sparkV[i * 3 + 2]! * dt);
    }
    pos.needsUpdate = true;
    this.host.setCam(OPEN_POS, OPEN_LOOK, OPEN_FOV);
  };

  /* ------------------------------------------------------------ steps */

  /** The wrap splits and flies off. */
  tearWrap() {
    rip(); haptic("medium");
    const pos = this.sparks.geometry.getAttribute("position") as THREE.BufferAttribute;
    for (let i = 0; i < 120; i += 1) {
      pos.setXYZ(i, MAT.x + (Math.random() - 0.5) * BW, MAT.y + BH * (0.3 + Math.random() * 0.8), MAT.z + (Math.random() - 0.5) * BD);
      this.sparkV[i * 3] = (Math.random() - 0.5) * 1.2; this.sparkV[i * 3 + 1] = 0.4 + Math.random() * 0.9; this.sparkV[i * 3 + 2] = (Math.random() - 0.2) * 0.8;
      this.sparkLife[i] = 0.5 + Math.random() * 0.6;
    }
    this.tween(0, 1, this.film ? 1.15 : 0.7, (v) => { this.wrapK.v = v; }, this.film ? (u) => u : (u) => u * u, () => { this.wrapL.visible = this.wrapR.visible = false; });
  }

  /** The lid swings back, light pours out, and the packs rise into rows. */
  openLid(onRisen?: () => void) {
    charge(); haptic("success");
    this.host.setMood(0.9, this.opts.spec.setColor);
    this.tween(0, 1, 1.0, (v) => { this.lidK.v = v; }, easeOutBack);
    this.tween(0, 1, 0.5, (v) => { this.light.v = v; });
    this.timers.push({ at: this.t + 0.65, fn: () => { boom(); haptic("success"); this.host.pulse(this.opts.spec.setColor, 1); } });
    this.timers.push({ at: this.t + 1.0, fn: () => { chime(); this.tween(0, 1, 1.1, (v) => { this.rise.v = v; }, (u) => u, onRisen); } });
  }

  /** Packs left in the box: opened ones leave the rows (they all look alike, so the last one goes). */
  showPacksIfRisen(n: number) {
    while (this.packs.length > n) { const p = this.packs.pop(); if (p) this.root.remove(p); }
  }

  /** The box steps aside while a pack is opened on the table, and comes back after. */
  setVisible(on: boolean) { this.root.visible = on; }

  /** Take the room's camera and lights back (after PackOpening handed the room back). */
  resume() {
    this.unhook();
    this.unhook = this.host.hook(this.frame);
    this.host.setMood(this.lidK.v > 0.5 ? 0.88 : 0.8, this.opts.spec.setColor);
  }

  /* ------------------------------------------------------------ input */

  private pickAt(x: number, y: number): "box" | number | null {
    const r = this.host.dom.getBoundingClientRect();
    const ndc = new THREE.Vector2(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, this.host.camera);
    const hits = ray.intersectObjects([...this.packs.filter((p) => p.visible), this.box], true);
    for (const h of hits) {
      const i = h.object.userData["pack"];
      if (typeof i === "number") return i;
      return "box";
    }
    return null;
  }
  private onDown = (e: PointerEvent) => { if (this.root.visible) this.down = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId }; };
  private onUp = (e: PointerEvent) => {
    const d = this.down; this.down = null;
    if (!d || d.id !== e.pointerId || !this.root.visible) return;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (Math.hypot(dx, dy) > 24) { this.opts.onSwipe?.(dx, dy); return; }
    const hit = this.pickAt(e.clientX, e.clientY);
    if (typeof hit === "number") this.opts.onTapPack?.(hit);
    else this.opts.onTapBox?.();
  };

  /** Headless testing: run the clock forward without the hub's loop. */
  debugAdvance(sec: number) { for (let k = 0; k < Math.round(sec * 30); k += 1) this.frame(1 / 30); }

  destroy() {
    if (this.dead) return;
    this.dead = true;
    this.unhook();
    this.host.dom.removeEventListener("pointerdown", this.onDown);
    this.host.dom.removeEventListener("pointerup", this.onUp);
    this.host.scene.remove(this.root);
    this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh || (o as THREE.Points).isPoints) { m.geometry.dispose(); const mats = Array.isArray(m.material) ? m.material : [m.material]; for (const mm of mats) mm.dispose(); } });
    for (const t of this.texs) t.dispose();
    for (const x of this.extra) x.dispose();
  }
}
