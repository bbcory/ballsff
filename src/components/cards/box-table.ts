/**
 * The box on the Break Table — the Cards 3.0 test box break (Look Lab only).
 *
 * A sealed display box sits on the mat. Drag across it to slice the shrink
 * wrap, lift the lid, and the packs stand inside in two files, front to back,
 * the way a hobby box holds them. Tap a file and its front pack lifts out; the
 * caller then opens that pack on the Break Table and comes back here with one
 * slot empty. Framework-free like break-table.ts, for the same reason: every
 * beat can be stepped and looked at outside the app. Uses made-up boxes only.
 */
import type { PackArtSpec } from "@/lib/card-art";
import { drawFoil, drawPackLab } from "@/lib/card-gl";
import { BOX_D, BOX_H, BOX_W, drawBoxFace, drawPackPrint, packMasks, PACK_PH, PACK_PW, type BoxArtSpec, type BoxFace } from "@/lib/card-print";
import { chime, rip, tick } from "@/lib/card-sound";
import { haptic } from "@/lib/haptics";
import { el, paintRoom } from "./break-table";

export type BoxStage = "sealed" | "lid" | "tray" | "lifting";
export interface BoxOptions {
  box: BoxArtSpec;
  pack: PackArtSpec;
  /** One entry per pack slot: true while the pack is still in the box. */
  packs: boolean[];
  /** The wrap and lid are already off (coming back from a pack). */
  open: boolean;
  setColor: string;
  tilt?: () => { x: number; y: number } | null;
  onStage?: (stage: BoxStage) => void;
  /** A pack was lifted out: open it. */
  onPick: (slot: number) => void;
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const easeOut = (u: number) => 1 - Math.pow(1 - u, 3);
const easeInOut = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);

interface Tween { o: Record<string, number>; k: string; from: number; to: number; t0: number; d: number; ease: (u: number) => number; done?: (() => void) | undefined }

export class BoxTable {
  private root: HTMLElement;
  private opts: BoxOptions;
  private w = 0;
  private h = 0;
  private bw = 0;
  private bh = 0;
  private bd = 0;
  private stage: BoxStage = "sealed";
  private raf = 0;
  private dead = false;
  private t = 0;
  private t0 = 0;
  private tweens: Tween[] = [];
  private timers: Array<{ at: number; fn: () => void }> = [];
  private boxEl!: HTMLDivElement;
  private lidEl!: HTMLDivElement;
  private wraps: HTMLDivElement[] = [];
  private packEls: Array<HTMLDivElement | null> = [];
  private packPose: Array<{ y: number; z: number; rx: number; s: number; o: number }> = [];
  private shadow!: HTMLDivElement;
  private caption!: HTMLDivElement;
  private sub!: HTMLDivElement;
  private pose = { y: 0, s: 1 };
  private lid = { y: 0, x: 0, rz: 0, o: 1 };
  private wrap = { p: 0, o: 1 };
  private tiltNow = { x: 0, y: 0 };
  private drag: { id: number; x0: number; y0: number; x: number; y: number; moved: boolean } | null = null;
  private busy = false;

  constructor(root: HTMLElement, opts: BoxOptions) {
    this.root = root;
    this.opts = opts;
    root.style.touchAction = "none";
    root.style.userSelect = "none";
    const r = root.getBoundingClientRect();
    this.w = Math.max(280, r.width); this.h = Math.max(420, r.height);
    this.bw = Math.round(Math.min(this.w * 0.76, 320, this.h * 0.36));
    this.bh = Math.round(this.bw * (BOX_H / BOX_W));
    this.bd = Math.round(this.bw * (BOX_D / BOX_W));
    this.build();
    root.addEventListener("pointerdown", this.onDown);
    root.addEventListener("pointermove", this.onMove);
    root.addEventListener("pointerup", this.onUp);
    root.addEventListener("pointercancel", this.onUp);
    this.t0 = performance.now();
    if (opts.open) {
      this.wrap.o = 0; this.lid.o = 0;
      this.enterTray(false);
    } else {
      this.pose.y = -this.h * 0.7;
      this.to(this.pose, { y: 0 }, 0.7, { ease: easeOut, done: () => { haptic("medium"); tick(0.3); this.setStage("sealed"); this.say("Slice the wrap", "Drag a finger across the box"); } });
    }
    this.raf = requestAnimationFrame(this.frame);
  }

  private face(kind: BoxFace, wCss: number, hCss: number, transform: string, parent: HTMLElement) {
    const c = el("canvas", `position:absolute;left:0;top:0;width:${wCss}px;height:${hCss}px;margin:${-hCss / 2}px ${-wCss / 2}px;display:block;transform:${transform};backface-visibility:hidden;-webkit-backface-visibility:hidden`, parent);
    const d = Math.min(1.5, window.devicePixelRatio || 1);
    const pw = kind === "side" ? BOX_D : BOX_W, ph = kind === "lid" || kind === "inside" ? BOX_D : BOX_H;
    c.width = Math.round(wCss * d); c.height = Math.round(hCss * d);
    const g = c.getContext("2d");
    if (g) { g.setTransform(c.width / pw, 0, 0, c.height / ph, 0, 0); drawBoxFace(g, this.opts.box, kind); }
    return c;
  }

  private build() {
    const { root, w, h, bw, bh, bd } = this;
    const bg = el("canvas", "position:absolute;inset:0;width:100%;height:100%;display:block", root);
    paintRoom(bg, w, h, this.opts.setColor);
    el("div", "position:absolute;inset:0;pointer-events:none;mix-blend-mode:screen;background:radial-gradient(62% 58% at 50% 6%,rgba(255,226,170,0.34),rgba(255,210,150,0.07) 50%,transparent 72%)", root);
    const stage = el("div", `position:absolute;inset:0;perspective:${Math.round(Math.max(900, h * 1.3))}px;perspective-origin:50% 34%;transform-style:preserve-3d`, root);
    this.shadow = el("div", `position:absolute;left:0;top:0;width:${bw * 1.25}px;height:${bd * 0.62}px;margin:${-bd * 0.31}px ${-bw * 0.625}px;border-radius:50%;background:rgba(0,0,0,0.78);filter:blur(18px);pointer-events:none`, stage);
    this.boxEl = el("div", "position:absolute;left:0;top:0;width:0;height:0;transform-style:preserve-3d;will-change:transform", stage);
    const b = this.boxEl;
    // Inside: dark walls and floor, so the packs read against them.
    const inner = (wCss: number, hCss: number, transform: string, bgCss: string) => el("div", `position:absolute;left:0;top:0;width:${wCss}px;height:${hCss}px;margin:${-hCss / 2}px ${-wCss / 2}px;transform:${transform};background:${bgCss};backface-visibility:hidden;-webkit-backface-visibility:hidden`, b);
    inner(bw, bh, `translateZ(${-bd / 2 + 1}px)`, "linear-gradient(180deg,#0c0c10,#1b1b21)");
    inner(bd, bh, `rotateY(90deg) translateZ(${-bw / 2 + 1}px)`, "linear-gradient(180deg,#0a0a0d,#17171c)");
    inner(bd, bh, `rotateY(-90deg) translateZ(${-bw / 2 + 1}px)`, "linear-gradient(180deg,#0a0a0d,#17171c)");
    inner(bw, bd, `rotateX(90deg) translateZ(${-bh / 2 + 1}px)`, "#09090b");
    // Outside.
    this.face("back", bw, bh, `rotateY(180deg) translateZ(${bd / 2}px)`, b);
    this.face("side", bd, bh, `rotateY(-90deg) translateZ(${bw / 2}px)`, b);
    this.face("side", bd, bh, `rotateY(90deg) translateZ(${bw / 2}px)`, b);

    // The packs: two files, front to back. One render of the wrapper, shared by every pack.
    const n = this.opts.packs.length, perFile = Math.ceil(n / 2);
    const pwCss = Math.round(bw * 0.44), phCss = Math.round(Math.min(pwCss * 1.6, bh * 1.12));
    const src = document.createElement("canvas");
    const d = Math.min(1.5, window.devicePixelRatio || 1);
    const spec = this.opts.pack;
    const key = `bx:pack:${spec.setName}:${spec.kind ?? spec.sport}`;
    const print = () => { const k = document.createElement("canvas"); k.width = PACK_PW; k.height = PACK_PH; const g = k.getContext("2d"); if (g) drawPackPrint(g, spec); return k; };
    const pw = Math.round(pwCss * d), ph = Math.round(pwCss * 1.6 * d);
    const ok = drawPackLab(src, pw, ph, { tilt: [0.18, -0.1], time: 1 }, `${key}:p`, print, `${key}:m`, () => packMasks(spec)) || drawFoil(src, pw, ph, { finish: 7, tilt: [0.18, -0.1], time: 1, sweep: -1 }, `${key}:p`, print, `${key}:m`, () => packMasks(spec));
    let url = "";
    try { url = ok ? src.toDataURL("image/jpeg", 0.86) : ""; } catch { url = ""; }
    src.width = 1; src.height = 1;
    this.opts.packs.forEach((there, i) => {
      const file = i % 2, k = Math.floor(i / 2);
      const z = bd * 0.36 - (perFile > 1 ? (k * bd * 0.72) / (perFile - 1) : 0);
      this.packPose[i] = { y: bh / 2 - phCss / 2 - 2, z, rx: 0, s: 1, o: there ? 1 : 0 };
      if (!there) { this.packEls[i] = null; return; }
      const x = (file - 0.5) * bw * 0.48;
      const p = el("div", `position:absolute;left:0;top:0;width:${pwCss}px;height:${phCss}px;margin:${-phCss / 2}px ${-pwCss / 2 - 0}px;border-radius:4px;background:${url ? `url(${url}) top center / 100% auto no-repeat` : this.opts.setColor};box-shadow:inset 0 0 0 1px rgba(0,0,0,0.35)`, b);
      p.dataset["x"] = String(x);
      this.packEls[i] = p;
    });

    this.face("front", bw, bh, `translateZ(${bd / 2}px)`, b);
    // Lid, then the shrink wrap over the front and the lid.
    this.lidEl = el("div", "position:absolute;left:0;top:0;width:0;height:0;transform-style:preserve-3d", b);
    this.face("lid", bw, bd, `rotateX(90deg) translateZ(${bh / 2}px)`, this.lidEl);
    const film = "linear-gradient(118deg,rgba(255,255,255,0.38),rgba(255,255,255,0.07) 30%,rgba(255,255,255,0.22) 46%,rgba(255,255,255,0.06) 60%,rgba(255,255,255,0.28))";
    const wrapFace = (wCss: number, hCss: number, transform: string) => {
      const e = el("div", `position:absolute;left:0;top:0;width:${wCss}px;height:${hCss}px;margin:${-hCss / 2}px ${-wCss / 2}px;transform:${transform};background:${film};box-shadow:inset 0 0 0 1px rgba(255,255,255,0.35);pointer-events:none`, b);
      el("div", "position:absolute;left:0;right:0;top:50%;height:1px;background:rgba(255,255,255,0.55);box-shadow:0 0 6px rgba(255,255,255,0.5)", e);
      this.wraps.push(e);
    };
    wrapFace(bw, bh, `translateZ(${bd / 2 + 1}px)`);
    wrapFace(bw, bd, `rotateX(90deg) translateZ(${bh / 2 + 1}px)`);

    const words = el("div", "position:absolute;left:20px;right:20px;bottom:calc(max(18px,var(--safe-bottom,0px)) + 30px);display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;pointer-events:none", root);
    this.caption = el("div", "color:#fff;font:400 28px/1 var(--font-display,system-ui);letter-spacing:0.06em;text-transform:uppercase;text-shadow:0 2px 12px rgba(0,0,0,0.9)", words);
    this.sub = el("div", "max-width:300px;color:rgba(255,255,255,0.72);font:600 12px/1.35 var(--font-sans,system-ui);letter-spacing:0.03em;text-shadow:0 1px 8px rgba(0,0,0,0.9)", words);
  }

  /* ----------------------------------------------------------------- clock */

  private to(o: object, props: Record<string, number>, d: number, opt: { delay?: number; ease?: (u: number) => number; done?: () => void } = {}) {
    const rec = o as unknown as Record<string, number>;
    const keys = Object.keys(props);
    this.tweens = this.tweens.filter((tw) => !(tw.o === rec && keys.includes(tw.k)));
    keys.forEach((k, i) => {
      this.tweens.push({ o: rec, k, from: NaN, to: props[k] ?? 0, t0: this.t + (opt.delay ?? 0), d: Math.max(0.001, d), ease: opt.ease ?? easeOut, done: i === keys.length - 1 ? opt.done : undefined });
    });
  }
  private after(sec: number, fn: () => void) { this.timers.push({ at: this.t + sec, fn }); }

  private frame = (now: number) => {
    if (this.dead) return;
    this.t = (now - this.t0) / 1000;
    this.step();
    this.raf = requestAnimationFrame(this.frame);
  };

  private step() {
    const t = this.t;
    const due = this.timers.filter((x) => x.at <= t);
    if (due.length) { this.timers = this.timers.filter((x) => x.at > t); for (const x of due) x.fn(); }
    const finished: Tween[] = [];
    for (const tw of this.tweens) {
      if (t < tw.t0) continue;
      if (Number.isNaN(tw.from)) tw.from = tw.o[tw.k] ?? 0;
      const u = clamp((t - tw.t0) / tw.d, 0, 1);
      tw.o[tw.k] = tw.from + (tw.to - tw.from) * tw.ease(u);
      if (u >= 1) finished.push(tw);
    }
    if (finished.length) { this.tweens = this.tweens.filter((tw) => !finished.includes(tw)); for (const tw of finished) tw.done?.(); }

    const gy = this.opts.tilt?.() ?? null;
    const gx = gy ? gy.x : Math.sin(t * 0.5) * 0.45, gyy = gy ? gy.y : Math.cos(t * 0.38) * 0.3;
    this.tiltNow.x += (gx - this.tiltNow.x) * 0.1; this.tiltNow.y += (gyy - this.tiltNow.y) * 0.1;
    const cx = this.w / 2, cy = this.h * 0.60 + this.pose.y;
    this.boxEl.style.transform = `translate3d(${cx.toFixed(1)}px,${cy.toFixed(1)}px,0) rotateX(${(-27 - this.tiltNow.y * 4).toFixed(2)}deg) rotateY(${(-17 + this.tiltNow.x * 9).toFixed(2)}deg) scale(${this.pose.s.toFixed(3)})`;
    this.shadow.style.transform = `translate3d(${cx.toFixed(1)}px,${(this.h * 0.60 + this.bh * 0.62).toFixed(1)}px,-40px)`;
    this.shadow.style.opacity = String(clamp(1 + this.pose.y / (this.h * 0.5), 0.2, 1));
    this.lidEl.style.transform = `translate3d(${this.lid.x.toFixed(1)}px,${this.lid.y.toFixed(1)}px,0) rotateZ(${this.lid.rz.toFixed(2)}deg)`;
    this.lidEl.style.opacity = String(clamp(this.lid.o, 0, 1));
    this.lidEl.style.display = this.lid.o <= 0.01 ? "none" : "block";
    this.wraps.forEach((e, i) => {
      e.style.opacity = String(clamp(this.wrap.o * (1 - this.wrap.p * 0.45), 0, 1));
      e.style.display = this.wrap.o <= 0.01 ? "none" : "block";
      if (i === 0) e.style.clipPath = `inset(0 0 0 ${(this.wrap.p * 100).toFixed(1)}%)`;
    });
    this.packEls.forEach((p, i) => {
      const ps = this.packPose[i];
      if (!p || !ps) return;
      p.style.transform = `translate3d(${p.dataset["x"] ?? "0"}px,${ps.y.toFixed(1)}px,${ps.z.toFixed(1)}px) rotateX(${ps.rx.toFixed(2)}deg) scale(${ps.s.toFixed(3)})`;
      p.style.opacity = String(clamp(ps.o, 0, 1));
      // Nobody can see into a closed box: the packs only draw once the lid is on its way off.
      p.style.display = this.lid.o > 0.01 && this.lid.y > -4 ? "none" : "block";
    });
  }

  private say(title: string, sub = "") { this.caption.textContent = title; this.sub.textContent = sub; }
  private setStage(s: BoxStage) { this.stage = s; this.opts.onStage?.(s); }

  /* ------------------------------------------------------------------ flow */

  private unwrap() {
    if (this.busy) return;
    this.busy = true;
    rip(0.5); haptic("success");
    this.to(this.wrap, { p: 1 }, 0.18);
    this.to(this.wrap, { o: 0 }, 0.4, { delay: 0.1, done: () => { this.busy = false; this.setStage("lid"); this.say("Lift the lid", "Tap the box"); } });
  }

  private liftLid() {
    if (this.busy) return;
    this.busy = true;
    haptic("medium"); tick(0.25);
    this.say("", "");
    this.to(this.lid, { y: -this.bh * 1.5 }, 0.45, { ease: easeOut });
    this.to(this.lid, { x: this.bw * 1.1, rz: 16 }, 0.5, { delay: 0.3, ease: easeInOut });
    this.to(this.lid, { o: 0 }, 0.3, { delay: 0.6, done: () => { chime(); this.enterTray(true); } });
  }

  private enterTray(fresh: boolean) {
    this.busy = false;
    this.setStage("tray");
    const left = this.opts.packs.filter(Boolean).length;
    if (left === 0) { this.say("Box done", ""); return; }
    this.say(fresh ? "Pick a pack" : `${left} left`, fresh ? "Tap either file to pull its front pack" : "Tap a file for the next pack");
  }

  /** Lift the front pack of a file (0 left, 1 right) out of the box. */
  private pick(file: number) {
    if (this.busy) return;
    let slot = -1;
    this.opts.packs.forEach((there, i) => { if (there && i % 2 === file && slot < 0) slot = i; });
    if (slot < 0) { this.opts.packs.forEach((there, i) => { if (there && slot < 0) slot = i; }); }
    const ps = this.packPose[slot];
    if (slot < 0 || !ps) return;
    this.busy = true;
    this.setStage("lifting");
    this.say("", "");
    haptic("light"); tick(0.2);
    this.to(ps, { y: ps.y - this.bh * 1.25, z: ps.z + 30, rx: 22, s: 1.12 }, 0.5, { ease: easeInOut });
    this.to(ps, { o: 0 }, 0.18, { delay: 0.42 });
    const chosen = slot;
    this.after(0.62, () => this.opts.onPick(chosen));
  }

  /* --------------------------------------------------------------- pointer */

  private onDown = (e: PointerEvent) => {
    if (this.dead) return;
    try { this.root.setPointerCapture(e.pointerId); } catch { /* ok */ }
    this.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false };
  };
  private onMove = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    d.x = e.clientX; d.y = e.clientY;
    const dx = d.x - d.x0, dy = d.y - d.y0;
    if (Math.hypot(dx, dy) > 8) d.moved = true;
    if (this.stage === "sealed" && !this.busy) {
      this.wrap.p = clamp((Math.abs(dx) - 8) / (this.bw * 0.8), 0, 1);
      if (this.wrap.p >= 0.98) { this.drag = null; this.unwrap(); }
    } else if (this.stage === "lid" && !this.busy && dy < -40) { this.drag = null; this.liftLid(); }
  };
  private onUp = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    this.drag = null;
    if (this.busy) return;
    if (this.stage === "sealed") { if (this.wrap.p > 0.4) this.unwrap(); else { this.to(this.wrap, { p: 0 }, 0.25); if (!d.moved) this.say("Slice the wrap", "Put a finger on the box and drag sideways"); } return; }
    if (d.moved) return;
    if (this.stage === "lid") this.liftLid();
    else if (this.stage === "tray") this.pick(d.x < this.w / 2 ? 0 : 1);
  };

  /* ---------------------------------------------------------------- public */

  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    const { root } = this;
    root.removeEventListener("pointerdown", this.onDown);
    root.removeEventListener("pointermove", this.onMove);
    root.removeEventListener("pointerup", this.onUp);
    root.removeEventListener("pointercancel", this.onUp);
    root.querySelectorAll("canvas").forEach((c) => { c.width = 1; c.height = 1; });
    root.textContent = "";
  }

  /** Test hooks, as in break-table.ts. */
  debugAdvance(seconds: number, dt = 1 / 60) {
    cancelAnimationFrame(this.raf); this.dead = true;
    const end = this.t + seconds;
    while (this.t < end) { this.t = Math.min(end, this.t + dt); this.step(); }
  }
  debugSlice(p: number) { if (this.stage === "sealed") this.wrap.p = clamp(p, 0, 1); }
  debugUnwrap() { if (this.stage === "sealed") this.unwrap(); }
  debugLid() { if (this.stage === "lid") this.liftLid(); }
  debugPick(file: number) { if (this.stage === "tray") this.pick(file); }
}
