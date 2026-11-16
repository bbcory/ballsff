/**
 * The Break Table — the Cards 3.0 test opening (Site Admin → Look Lab only).
 *
 * One pack, opened at a table in a card shop: the pack drops onto the mat, you
 * rip it across the top, the cards slide out as a face-down stack whose edges
 * tell you what's inside (white core, black core, gold edge), you turn them one
 * at a time with a reveal sized to the card, numbered cards get their serial
 * stamped in front of you, and the pull ends laid out on the mat.
 *
 * Framework-free on purpose: a class that builds its own DOM inside `root` and
 * runs its own clock, so the whole sequence can be driven and checked outside
 * the app. A thin React wrapper (opening-lab.tsx) mounts it. It draws cards
 * with the test look only (drawFoilLab / drawExpansionLab); nothing here opens
 * a real pack, reads or writes data, or is reachable by members.
 */
import { CARD_H, CARD_W, drawCardBack, type PackArtSpec, type SetCardArtSpec } from "@/lib/card-art";
import { drawExpansionLab, drawFoil, drawFoilLab, drawPackLab, expansionMode, type LabFinish } from "@/lib/card-gl";
import { BULBS_UV, shiftHue } from "@/lib/card-print-types";
import { drawPackPrint, drawSetPrint, packMasks, setMasks, PACK_PH, PACK_PW } from "@/lib/card-print";
import { boom, chime, clink, rip, tick } from "@/lib/card-sound";
import { haptic } from "@/lib/haptics";

export type TableFinish = LabFinish | "glass" | "nebula" | "molten";
export interface TableCard {
  spec: SetCardArtSpec;
  finish: TableFinish;
  /** Finish name shown when the card lands. */
  label: string;
  /** A card painted in 2D at CARD_W×CARD_H instead of drawn by the GPU look (the Multiplier). It gets a clear acrylic body. */
  paint?: ((g: CanvasRenderingContext2D) => void) | undefined;
}
export type TableStage = "drop" | "pack" | "stack" | "reveal" | "spread";
export interface TableOptions {
  pack: PackArtSpec;
  /** Reveal order: first card first, best card last. */
  cards: TableCard[];
  setColor: string;
  /** Phone tilt (−1…1) when the gyro is on, else null. */
  tilt?: () => { x: number; y: number } | null;
  onStage?: (stage: TableStage) => void;
}

type Core = "white" | "black" | "gold";
const CORE: Record<TableFinish, Core> = { base: "white", chrome: "white", prism: "white", etch: "black", glass: "black", nebula: "black", molten: "black", gold: "gold", apex: "gold", black: "gold" };
const CORE_COLORS: Record<Core, [string, string]> = { white: ["#f4f1e8", "#d6d1c3"], black: ["#141418", "#2c2c33"], gold: ["#f1d27a", "#a67c1f"] };
/** Reveal weight: 0 quick flip · 1 slow roll · 2 the lamp dims · 3 the room goes dark. */
const WEIGHT: Record<TableFinish, 0 | 1 | 2 | 3> = { base: 0, chrome: 0, prism: 1, etch: 2, glass: 2, nebula: 2, molten: 2, gold: 2, apex: 3, black: 3 };
const GLOW: Record<TableFinish, string> = { base: "#ffffff", chrome: "#dfe8f2", prism: "#c9b6ff", etch: "#ffffff", glass: "#ffb347", nebula: "#b18cff", molten: "#ff6a1a", gold: "#ffd766", apex: "#ffe9a0", black: "#f1d27a" };
const ART = new Set<TableFinish>(["glass", "nebula", "molten"]);

interface Pose { x: number; y: number; z: number; rx: number; ry: number; rz: number; s: number; o: number }
interface Tween { o: Record<string, number>; k: string; from: number; to: number; t0: number; d: number; ease: (u: number) => number; done?: (() => void) | undefined }
interface CardObj { el: HTMLDivElement; face: HTMLCanvasElement; pose: Pose; card: TableCard; layers: number; landed: boolean; plate: HTMLDivElement | null }

/** Pixels between the sheets of a card's body. A little more than life, so the edge reads on a phone. */
const SHEET = 1.5;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const easeOut = (u: number) => 1 - Math.pow(1 - u, 3);
const easeIn = (u: number) => u * u * u;
const easeInOut = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const bounce = (u: number) => { const n = 7.5625, d = 2.75; if (u < 1 / d) return n * u * u; if (u < 2 / d) { const v = u - 1.5 / d; return n * v * v + 0.75; } if (u < 2.5 / d) { const v = u - 2.25 / d; return n * v * v + 0.9375; } const v = u - 2.625 / d; return n * v * v + 0.984375; };

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, css: string, parent?: HTMLElement): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.style.cssText = css;
  if (parent) parent.appendChild(e);
  return e;
}

/** A jagged tear line across the pack, as fractions of its box: [x, y] from left to right. */
function tearLine(seed: number): Array<[number, number]> {
  let a = seed >>> 0;
  const rnd = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  const pts: Array<[number, number]> = [];
  const n = 15;
  for (let i = 0; i <= n; i += 1) pts.push([i / n, 0.085 + (i % 2 ? 0.022 : -0.012) + (rnd() - 0.5) * 0.014]);
  return pts;
}

/** The room, painted once: blurred shelves, the table edge, the mat. Shared by the pack and the box scenes. */
export function paintRoom(c: HTMLCanvasElement, w: number, h: number, setColor: string) {
  const d = Math.min(2, window.devicePixelRatio || 1);
  c.width = Math.round(w * d); c.height = Math.round(h * d);
  const g = c.getContext("2d");
  if (!g) return;
  g.setTransform(d, 0, 0, d, 0, 0);
  // Shelves of boxes, drawn tiny and scaled up so they sit out of focus.
  const sw = Math.max(24, Math.round(w / 16)), sh = Math.max(24, Math.round((h * 0.52) / 16));
  const small = document.createElement("canvas"); small.width = sw; small.height = sh;
  const sg = small.getContext("2d");
  if (sg) {
    sg.fillStyle = "#0d0b0f"; sg.fillRect(0, 0, sw, sh);
    const cols = ["#ff7a1a", "#2b6bff", "#e9c869", "#b3202a", "#19a974", "#8f6cff", "#e8e8ee", "#ff4fa3", setColor];
    let seed = 41;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const rows = 4;
    for (let r = 0; r < rows; r += 1) {
      const y1 = ((r + 1) / rows) * sh;
      let x = -1;
      while (x < sw) {
        const bw = 1.5 + rnd() * 2.5, bh = (sh / rows) * (0.45 + rnd() * 0.4);
        sg.globalAlpha = 0.28 + rnd() * 0.36;
        sg.fillStyle = cols[Math.floor(rnd() * cols.length)] ?? "#888";
        sg.fillRect(x, y1 - bh - 0.6, bw, bh);
        x += bw + 0.3 + rnd() * 0.8;
      }
      sg.globalAlpha = 1; sg.fillStyle = "#3a2c20"; sg.fillRect(0, y1 - 0.6, sw, 0.6);
    }
  }
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "high";
  g.drawImage(small, 0, 0, w, h * 0.52);
  g.fillStyle = "rgba(6,6,9,0.42)"; g.fillRect(0, 0, w, h * 0.52);
  // Table.
  const ty = h * 0.5;
  const wood = g.createLinearGradient(0, ty, 0, h);
  wood.addColorStop(0, "#2a1d14"); wood.addColorStop(1, "#0c0806");
  g.fillStyle = wood; g.fillRect(0, ty, w, h - ty);
  g.fillStyle = "rgba(255,220,170,0.22)"; g.fillRect(0, ty, w, 1.5);
  // Mat.
  const my = h * 0.535;
  const mat = (inset: number, top: number) => { g.beginPath(); g.moveTo(w * 0.07 + inset, my + top); g.lineTo(w * 0.93 - inset, my + top); g.lineTo(w * 1.12 - inset * 1.3, h + 20); g.lineTo(-w * 0.12 + inset * 1.3, h + 20); g.closePath(); };
  const felt = g.createRadialGradient(w / 2, my + h * 0.08, 10, w / 2, my + h * 0.12, h * 0.6);
  felt.addColorStop(0, "#3a3d49"); felt.addColorStop(0.6, "#1b1d24"); felt.addColorStop(1, "#0e0f13");
  mat(0, 0); g.fillStyle = felt; g.fill();
  g.strokeStyle = "rgba(255,255,255,0.2)"; g.lineWidth = 1.2; g.stroke();
  mat(12, 9); g.setLineDash([8, 5]); g.strokeStyle = setColor; g.globalAlpha = 0.85; g.lineWidth = 1.8; g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
  g.fillStyle = "rgba(255,255,255,0.05)"; g.textAlign = "center";
  g.font = `400 ${Math.round(w * 0.12)}px "Bebas Neue", system-ui, sans-serif`;
  g.fillText("BB SPORTS", w / 2, h * 0.93);
  // Vignette.
  const vg = g.createRadialGradient(w / 2, h * 0.45, h * 0.25, w / 2, h * 0.45, h * 0.85);
  vg.addColorStop(0, "rgba(0,0,0,0)"); vg.addColorStop(1, "rgba(0,0,0,0.72)");
  g.fillStyle = vg; g.fillRect(0, 0, w, h);
}


export class BreakTable {
  private root: HTMLElement;
  private opts: TableOptions;
  private w = 0;
  private h = 0;
  private cw = 0;
  private stage: TableStage = "drop";
  private raf = 0;
  private dead = false;
  private t = 0;
  private t0 = 0;
  private tweens: Tween[] = [];
  private timers: Array<{ at: number; fn: () => void }> = [];
  private bg!: HTMLCanvasElement;
  private darkEl!: HTMLDivElement;
  private glowEl!: HTMLDivElement;
  private stageEl!: HTMLDivElement;
  private caption!: HTMLDivElement;
  private sub!: HTMLDivElement;
  private dark = { v: 0 };
  // pack
  private packEl!: HTMLDivElement;
  private packBody!: HTMLCanvasElement;
  private packStrip!: HTMLCanvasElement;
  private packSrc!: HTMLCanvasElement;
  private spill!: HTMLDivElement;
  private packShadow!: HTMLDivElement;
  private packPose: Pose = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: -5, s: 1, o: 1 };
  private strip = { p: 0, fallY: 0, fallR: 0, o: 1, dir: 1 };
  private tear = tearLine(7);
  private pw = 0;
  private ph = 0;
  private packLive = true;
  // cards
  private cards: CardObj[] = [];
  private next = 0;
  private focus: CardObj | null = null;
  private tiltNow = { x: 0.2, y: -0.1 };
  private tiltGoal = { x: 0.2, y: -0.1 };
  private stampEl: HTMLDivElement | null = null;
  private stampPose = { x: 0, y: 0, o: 0, s: 1 };
  // pointer
  private drag: { id: number; x0: number; y0: number; x: number; y: number; moved: boolean; onPack: boolean } | null = null;
  private lastTick = 0;
  private busy = false;

  constructor(root: HTMLElement, opts: TableOptions) {
    this.root = root;
    this.opts = opts;
    root.style.touchAction = "none";
    root.style.userSelect = "none";
    this.measure();
    this.build();
    root.addEventListener("pointerdown", this.onDown);
    root.addEventListener("pointermove", this.onMove);
    root.addEventListener("pointerup", this.onUp);
    root.addEventListener("pointercancel", this.onUp);
    this.t0 = performance.now();
    this.dropPack();
    this.raf = requestAnimationFrame(this.frame);
  }

  /* ----------------------------------------------------------------- setup */

  private measure() {
    const r = this.root.getBoundingClientRect();
    this.w = Math.max(280, r.width);
    this.h = Math.max(420, r.height);
    this.cw = Math.round(Math.min(this.w * 0.64, 310, (this.h * 0.5) / 1.4));
  }

  private build() {
    const { root, w, h } = this;
    this.bg = el("canvas", "position:absolute;inset:0;width:100%;height:100%;display:block", root);
    this.paintRoom();
    // The lamp over the mat, and the dark that closes in for a big card.
    el("div", "position:absolute;inset:0;pointer-events:none;mix-blend-mode:screen;background:radial-gradient(62% 58% at 50% 6%,rgba(255,226,170,0.34),rgba(255,210,150,0.07) 50%,transparent 72%)", root);
    this.darkEl = el("div", "position:absolute;inset:0;pointer-events:none;opacity:0;background:radial-gradient(46% 40% at 50% 41%,rgba(0,0,0,0) 0,rgba(0,0,0,0.5) 55%,rgba(0,0,0,0.94) 100%)", root);
    this.glowEl = el("div", `position:absolute;left:50%;top:41%;width:${this.cw * 2.2}px;height:${this.cw * 2.2}px;margin:${-this.cw * 1.1}px;border-radius:50%;pointer-events:none;opacity:0;filter:blur(${Math.round(this.cw * 0.18)}px)`, root);
    this.stageEl = el("div", `position:absolute;inset:0;perspective:${Math.round(Math.max(900, h * 1.3))}px;perspective-origin:50% 40%;transform-style:preserve-3d`, root);
    const words = el("div", "position:absolute;left:20px;right:20px;bottom:calc(max(18px,var(--safe-bottom,0px)) + 30px);display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;pointer-events:none", root);
    this.caption = el("div", "color:#fff;font:400 28px/1 var(--font-display,system-ui);letter-spacing:0.06em;text-transform:uppercase;text-shadow:0 2px 12px rgba(0,0,0,0.9)", words);
    this.sub = el("div", "max-width:300px;color:rgba(255,255,255,0.72);font:600 12px/1.35 var(--font-sans,system-ui);letter-spacing:0.03em;text-shadow:0 1px 8px rgba(0,0,0,0.9)", words);

    // The pack: one GPU render, shown as two pieces (the body and the strip you tear off).
    const pwCss = Math.round(Math.min(w * 0.56, 250, (h * 0.5) / 1.6));
    const phCss = Math.round(pwCss * 1.6);
    const d = Math.min(1.5, window.devicePixelRatio || 1);
    this.pw = Math.round(pwCss * d); this.ph = Math.round(phCss * d);
    this.packShadow = el("div", `position:absolute;left:0;top:0;width:${pwCss * 1.1}px;height:${pwCss * 0.26}px;margin:${-pwCss * 0.13}px ${-pwCss * 0.55}px;border-radius:50%;background:rgba(0,0,0,0.75);filter:blur(14px);pointer-events:none`, this.stageEl);
    this.packEl = el("div", `position:absolute;left:0;top:0;width:${pwCss}px;height:${phCss}px;margin:${-phCss / 2}px ${-pwCss / 2}px;transform-style:preserve-3d;will-change:transform`, this.stageEl);
    this.spill = el("div", `position:absolute;left:-30%;right:-30%;top:-34%;height:60%;opacity:0;pointer-events:none;mix-blend-mode:screen;background:radial-gradient(50% 60% at 50% 88%,rgba(255,240,205,0.95),rgba(255,190,110,0.32) 45%,transparent 72%)`, this.packEl);
    const line = this.tear.map(([x, y]) => `${(x * 100).toFixed(2)}% ${(y * 100).toFixed(2)}%`);
    this.packBody = el("canvas", `position:absolute;inset:0;width:100%;height:100%;display:block;border-radius:5px;clip-path:polygon(${line.join(",")},100% 100%,0 100%)`, this.packEl);
    this.packStrip = el("canvas", `position:absolute;inset:0;width:100%;height:100%;display:block;border-radius:5px;clip-path:polygon(0 0,100% 0,${[...line].reverse().join(",")})`, this.packEl);
    this.packSrc = document.createElement("canvas");
    this.packPose.x = w / 2; this.packPose.y = -phCss;

    // The cards, built face down and hidden inside the pack until the rip.
    const cw = this.cw, ch = Math.round(cw * 1.4), radius = cw * 0.056;
    this.opts.cards.forEach((card, i) => {
      const core = CORE[card.finish];
      const layers = card.paint ? 8 : card.finish === "black" ? 12 : core === "white" ? 5 : 9;
      const [c0, c1] = card.paint ? ["rgba(200,230,255,0.62)", "rgba(130,175,225,0.45)"] : CORE_COLORS[core];
      const box = el("div", `position:absolute;left:0;top:0;width:${cw}px;height:${ch}px;margin:${-ch / 2}px ${-cw / 2}px;transform-style:preserve-3d;will-change:transform;opacity:0`, this.stageEl);
      for (let z = layers - 1; z >= 1; z -= 1) {
        const gilt = card.finish === "black" && z > 2 && z < layers - 2;
        el("div", `position:absolute;inset:0;border-radius:${radius}px;transform:translateZ(${(-z * SHEET).toFixed(1)}px);background:${gilt ? (z % 2 ? "#141418" : "#2c2c33") : z % 2 ? c0 : c1}`, box);
      }
      const back = el("canvas", `position:absolute;inset:0;width:100%;height:100%;display:block;border-radius:${radius}px;transform:translateZ(${(-layers * SHEET).toFixed(1)}px) rotateY(180deg);backface-visibility:hidden;-webkit-backface-visibility:hidden`, box);
      const bd = Math.min(1.5, window.devicePixelRatio || 1);
      back.width = Math.round(cw * bd); back.height = Math.round(ch * bd);
      const bg2 = back.getContext("2d");
      if (bg2) { bg2.setTransform(back.width / CARD_W, 0, 0, back.height / CARD_H, 0, 0); drawCardBack(bg2, { setName: card.spec.setName, setNumber: card.spec.setNumber, setColor: card.spec.setColor }); }
      const face = el("canvas", `position:absolute;inset:0;width:100%;height:100%;display:block;border-radius:${radius}px;backface-visibility:hidden;-webkit-backface-visibility:hidden`, box);
      const obj: CardObj = { el: box, face, pose: { x: w / 2, y: h * 0.5, z: -40 - i, rx: 0, ry: 180, rz: 0, s: 0.7, o: 0 }, card, layers, landed: false, plate: null };
      this.cards.push(obj);
      this.renderFace(obj, 0.22, -0.12, 0);
    });
  }

  private paintRoom() { paintRoom(this.bg, this.w, this.h, this.opts.setColor); }

  /* --------------------------------------------------------------- drawing */

  private renderFace(c: CardObj, tx: number, ty: number, time: number) {
    const d = Math.min(1.5, window.devicePixelRatio || 1, 760 / Math.max(1, this.cw));
    const pw = Math.round(this.cw * d), ph = Math.round(pw * 1.4);
    if (c.card.paint) {
      // Painted once; it doesn't change with the light.
      if (c.face.width === pw && c.face.height === ph) return;
      c.face.width = pw; c.face.height = ph;
      const g2 = c.face.getContext("2d");
      if (g2) { g2.setTransform(pw / CARD_W, 0, 0, ph / CARD_H, 0, 0); c.card.paint(g2); }
      return;
    }
    const spec = c.card.spec;
    const tc = spec.teamColor ?? "";
    const team = /^#[0-9a-f]{6}$/i.test(tc) ? tc : "#2f6fd6";
    const key = `bt:${spec.name}:${spec.jersey}:${spec.finish}:${spec.design}`;
    const print = () => { const k = document.createElement("canvas"); k.width = CARD_W; k.height = CARD_H; const g = k.getContext("2d"); if (g) drawSetPrint(g, spec); return k; };
    const masks = () => setMasks(spec);
    const f = c.card.finish;
    if (ART.has(f)) {
      const x = expansionMode(spec.finish, "base");
      if (x) drawExpansionLab(c.face, pw, ph, { ...x, tilt: [tx, ty], time, sweep: -1, team, team2: shiftHue(team, 35, -0.08), bulbs: BULBS_UV }, `${key}:p`, print, `${key}:m`, masks);
      return;
    }
    drawFoilLab(c.face, pw, ph, { finish: f as LabFinish, tilt: [tx, ty], time, team }, `${key}:p`, print, `${key}:m`, masks);
  }

  private renderPack(tx: number, ty: number, time: number) {
    const spec = this.opts.pack;
    const key = `bt:pack:${spec.setName}:${spec.kind ?? spec.sport}`;
    const print = () => { const k = document.createElement("canvas"); k.width = PACK_PW; k.height = PACK_PH; const g = k.getContext("2d"); if (g) drawPackPrint(g, spec); return k; };
    if (!drawPackLab(this.packSrc, this.pw, this.ph, { tilt: [tx, ty], time }, `${key}:p`, print, `${key}:m`, () => packMasks(spec)) && !drawFoil(this.packSrc, this.pw, this.ph, { finish: 7, tilt: [tx, ty], time, sweep: -1 }, `${key}:p`, print, `${key}:m`, () => packMasks(spec))) return;
    for (const t of [this.packBody, this.packStrip]) {
      if (t.width !== this.pw || t.height !== this.ph) { t.width = this.pw; t.height = this.ph; }
      const g = t.getContext("2d");
      if (g) { g.clearRect(0, 0, this.pw, this.ph); g.drawImage(this.packSrc, 0, 0); }
    }
  }

  private place(e: HTMLElement, p: Pose) {
    e.style.transform = `translate3d(${p.x.toFixed(2)}px,${p.y.toFixed(2)}px,${p.z.toFixed(2)}px) rotateX(${p.rx.toFixed(2)}deg) rotateY(${p.ry.toFixed(2)}deg) rotateZ(${p.rz.toFixed(2)}deg) scale(${p.s.toFixed(4)})`;
    e.style.opacity = String(clamp(p.o, 0, 1));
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

  /** Advance everything to `this.t` and draw. Split from the rAF so the sequence can be stepped by hand. */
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

    // Tilt: the phone if it's sharing its tilt, a finger while it's down, else a slow sway.
    const gy = this.opts.tilt?.() ?? null;
    if (!(this.drag && this.focus?.landed)) {
      if (gy) { this.tiltGoal.x = gy.x; this.tiltGoal.y = gy.y; }
      else { this.tiltGoal.x = Math.sin(t * 0.55) * 0.5; this.tiltGoal.y = Math.cos(t * 0.4) * 0.32; }
    }
    this.tiltNow.x += (this.tiltGoal.x - this.tiltNow.x) * 0.14;
    this.tiltNow.y += (this.tiltGoal.y - this.tiltNow.y) * 0.14;

    // Pack.
    if (this.packLive) {
      this.renderPack(this.tiltNow.x * 0.8, this.tiltNow.y * 0.8, t);
      const pp = this.packPose;
      this.packEl.style.transform = `translate3d(${pp.x.toFixed(2)}px,${pp.y.toFixed(2)}px,${pp.z.toFixed(2)}px) rotateX(${(pp.rx - this.tiltNow.y * 9).toFixed(2)}deg) rotateY(${(pp.ry + this.tiltNow.x * 13).toFixed(2)}deg) rotateZ(${pp.rz.toFixed(2)}deg) scale(${pp.s.toFixed(4)})`;
      this.packEl.style.opacity = String(clamp(pp.o, 0, 1));
      const s = this.strip;
      const hinge = s.dir > 0 ? "100%" : "0%";
      this.packStrip.style.transformOrigin = `${hinge} 9%`;
      this.packStrip.style.transform = `translate3d(0,${(s.fallY - s.p * 6).toFixed(2)}px,${(s.p * 18).toFixed(2)}px) rotateZ(${(-s.dir * s.p * 34 + s.fallR).toFixed(2)}deg) rotateX(${(s.p * 24).toFixed(2)}deg)`;
      this.packStrip.style.opacity = String(clamp(s.o, 0, 1));
      this.spill.style.opacity = String(clamp(s.p * 1.1, 0, 1) * clamp(pp.o, 0, 1));
      const ground = this.h * 0.74;
      const lift = clamp((ground - pp.y) / (this.h * 0.9), 0, 1);
      this.packShadow.style.transform = `translate3d(${pp.x.toFixed(1)}px,${ground.toFixed(1)}px,0) scale(${(0.6 + 0.5 * (1 - lift)).toFixed(3)})`;
      this.packShadow.style.opacity = String(clamp(pp.o, 0, 1) * (0.35 + 0.65 * (1 - lift)));
    }

    // Cards.
    for (const c of this.cards) {
      if (c === this.focus && c.landed) {
        this.renderFace(c, this.tiltNow.x, this.tiltNow.y, t);
        const p = c.pose;
        this.place(c.el, { ...p, rx: p.rx - this.tiltNow.y * 15, ry: p.ry + this.tiltNow.x * 19 });
      } else this.place(c.el, c.pose);
    }
    if (this.stampEl) {
      this.stampEl.style.transform = `translate3d(${this.stampPose.x.toFixed(1)}px,${this.stampPose.y.toFixed(1)}px,160px) rotate(14deg) scale(${this.stampPose.s.toFixed(3)})`;
      this.stampEl.style.opacity = String(clamp(this.stampPose.o, 0, 1));
    }
    this.darkEl.style.opacity = String(clamp(this.dark.v, 0, 1));
  }

  private nextHint() { return this.next >= this.cards.length - 1 ? "Tap to lay out your pull" : "Tap for the next card"; }
  private say(title: string, sub = "") { this.caption.textContent = title; this.sub.textContent = sub; }
  private setStage(s: TableStage) { this.stage = s; this.opts.onStage?.(s); }

  /* ----------------------------------------------------------------- flow */

  private dropPack() {
    this.setStage("drop");
    this.say("", "");
    const rest = this.h * 0.43;
    this.to(this.packPose, { y: rest }, 0.85, { ease: bounce, done: () => { this.setStage("pack"); this.say("Rip it", "Pull across the top of the pack"); } });
    this.to(this.packPose, { rz: -4 }, 0.85, { ease: easeOut });
    this.packPose.rz = -14;
    this.after(0.31, () => { haptic("medium"); tick(0.3); });
    this.after(0.62, () => haptic("light"));
  }

  private finishRip() {
    if (this.busy) return;
    this.busy = true;
    rip(); haptic("success");
    const s = this.strip;
    this.to(s, { p: 1 }, 0.14, { ease: easeOut, done: () => {
      this.to(s, { fallY: this.h * 0.55, fallR: -s.dir * 70 }, 0.75, { ease: easeIn });
      this.to(s, { o: 0 }, 0.3, { delay: 0.5 });
    } });
    this.after(0.22, () => this.showStack());
  }

  /** The cards slide out and settle as a face-down stack, tipped back so the edges read. */
  private showStack() {
    this.say("", "");
    const n = this.cards.length;
    const base = this.h * 0.62;
    const th = 64, sin = Math.sin((th * Math.PI) / 180), cos = Math.cos((th * Math.PI) / 180);
    const sc = 0.8;
    // Card 0 is turned first, so it sits on top; the best card is at the bottom.
    let height = 0;
    const lift: number[] = [];
    for (let i = n - 1; i >= 0; i -= 1) { lift[i] = height; height += ((this.cards[i]?.layers ?? 5) * SHEET + 3) * sc; }
    this.cards.forEach((c, i) => {
      const hgt = lift[i] ?? 0;
      const mid = (n - 1) / 2;
      c.pose.x = this.packPose.x; c.pose.y = this.packPose.y - this.cw * 0.1; c.pose.z = -30 - i; c.pose.s = 0.62; c.pose.o = 0; c.pose.rx = 0; c.pose.rz = 0; c.pose.ry = 180;
      const delay = 0.05 + (n - 1 - i) * 0.07;
      this.to(c.pose, { o: 1 }, 0.12, { delay });
      this.to(c.pose, { y: this.packPose.y - this.cw * 1.05 }, 0.34, { delay, ease: easeOut });
      this.to(c.pose, { x: this.w / 2 + (i - mid) * -5, y: base - hgt * sin, z: hgt * cos, rx: th, rz: (i - mid) * 3.2, s: sc }, 0.55, { delay: delay + 0.36, ease: easeInOut });
    });
    this.to(this.packPose, { y: this.h * 1.35, rz: 8 }, 0.6, { delay: 0.3, ease: easeIn, done: () => { this.packLive = false; this.packEl.style.display = "none"; this.packShadow.style.display = "none"; } });
    this.after(0.5, () => tick(0.2));
    this.after(1.25, () => {
      this.busy = false;
      this.setStage("stack");
      const cores = this.cards.filter((c) => !c.card.paint).map((c) => CORE[c.card.finish]);
      const hint = cores.includes("gold") ? "A gold edge. Something big is in there." : cores.includes("black") ? "A black edge. That one is numbered." : "All white edges this time.";
      const clear = this.cards.some((c) => c.card.paint) ? " The clear one is your Multiplier." : "";
      this.say("Read the edges", `${hint}${clear} Tap to turn the top card.`);
      haptic("light");
    });
  }

  private reveal() {
    const c = this.cards[this.next];
    if (!c || this.busy) return;
    this.busy = true;
    this.focus = c;
    this.setStage("reveal");
    this.say("", "");
    const wgt = c.card.paint ? 0 : WEIGHT[c.card.finish];
    const cx = this.w / 2, cy = this.h * 0.41;
    this.glowEl.style.background = GLOW[c.card.finish];
    const land = () => {
      c.landed = true;
      c.pose.ry = 0;
      if (wgt >= 2) { boom(); haptic("success"); this.after(0.2, () => haptic("success")); } else { clink(); haptic(wgt ? "medium" : "light"); }
      this.glowEl.style.transition = "opacity 500ms"; this.glowEl.style.opacity = wgt ? String(0.16 + wgt * 0.07) : "0";
      const spec = c.card.spec;
      if (!c.card.paint && spec.serial && spec.printRun) this.after(0.35, () => this.stamp(c));
      else { this.say(c.card.label, this.nextHint()); this.busy = false; }
    };
    if (wgt === 0) {
      this.to(c.pose, { x: cx, y: cy, z: 70, rx: 0, rz: 0, s: 1 }, 0.5, { ease: easeInOut });
      this.to(c.pose, { ry: 0 }, 0.5, { delay: 0.12, ease: easeInOut, done: land });
      return;
    }
    // Lift it face down first, let the room react, then turn it over in stops.
    this.to(c.pose, { x: cx, y: cy, z: 70, rx: 8, rz: 0, s: 1 }, 0.55, { ease: easeInOut });
    this.to(this.dark, { v: wgt === 3 ? 1 : wgt === 2 ? 0.62 : 0.3 }, 0.6);
    haptic(wgt === 3 ? "warning" : "medium");
    const hold = wgt === 3 ? 1.25 : wgt === 2 ? 0.8 : 0.55;
    if (wgt === 3) { this.to(c.pose, { z: 130, s: 1.05 }, hold, { ease: easeInOut }); this.after(0.45, () => haptic("light")); this.after(0.85, () => haptic("light")); }
    const stops = wgt === 3 ? [180, 120, 60, 0, -360] : [180, 118, 58, 0];
    let at = hold;
    for (let i = 1; i < stops.length; i += 1) {
      const last = i === stops.length - 1;
      const spin = wgt === 3 && last;
      const d = spin ? 0.9 : 0.24;
      this.to(c.pose, { ry: stops[i] ?? 0 }, d, { delay: at, ease: spin ? easeOut : easeInOut, ...(last ? { done: land } : {}) });
      const when = at;
      this.after(when, () => { haptic("light"); tick(0.16 + i * 0.07); });
      at += d + (last ? 0 : 0.17);
    }
    this.to(c.pose, { rx: 0, z: 70, s: 1 }, 0.3, { delay: at - 0.25 });
  }

  /** The serial is pressed into the card: the stamp comes down, lands, and lifts to show the number. */
  private stamp(c: CardObj) {
    const spec = c.card.spec;
    const cw = this.cw;
    const x = c.pose.x + cw * 0.27, y = c.pose.y - cw * 0.52;
    if (!this.stampEl) {
      this.stampEl = el("div", "position:absolute;left:0;top:0;width:64px;height:74px;margin:-66px -32px;pointer-events:none;opacity:0", this.stageEl);
      el("div", "position:absolute;left:19px;top:0;width:26px;height:46px;border-radius:5px 5px 0 0;background:linear-gradient(90deg,#3a2a06,#f3d77a 40%,#8a6414)", this.stampEl);
      el("div", "position:absolute;left:0;top:44px;width:64px;height:28px;border-radius:4px;background:linear-gradient(90deg,#5e430a,#fff3bf 35%,#b8891f 70%,#5e430a);box-shadow:0 12px 16px rgba(0,0,0,0.6)", this.stampEl);
    }
    this.stampPose.x = x + 18; this.stampPose.y = y - 150; this.stampPose.o = 0; this.stampPose.s = 1.1;
    this.to(this.stampPose, { o: 1 }, 0.12);
    this.to(this.stampPose, { x, y, s: 1 }, 0.2, { delay: 0.1, ease: easeIn, done: () => {
      haptic("success"); tick(0.5); clink();
      const text = c.card.finish === "black" ? "ONE OF ONE" : `${String(spec.serial).padStart(spec.printRun && spec.printRun >= 100 ? 3 : 2, "0")} / ${spec.printRun}`;
      const plate = el("div", `position:absolute;right:6.5%;top:8.6%;padding:${Math.max(3, cw * 0.014)}px ${Math.max(7, cw * 0.03)}px;border-radius:4px;background:linear-gradient(180deg,#0b0906,#1a1408);box-shadow:inset 0 1px 2px rgba(0,0,0,0.9),0 0 0 1px rgba(241,210,122,0.75),0 0 16px rgba(241,210,122,0.5);color:#f6dc7e;font:800 ${Math.max(10, Math.round(cw * 0.046))}px/1.1 var(--font-sans,system-ui);letter-spacing:0.12em;transform:translateZ(1.5px) scale(1.35);opacity:0;transition:transform 260ms cubic-bezier(.2,1.5,.4,1),opacity 120ms;backface-visibility:hidden;-webkit-backface-visibility:hidden`, c.el);
      plate.textContent = text;
      c.plate = plate;
      requestAnimationFrame(() => { plate.style.opacity = "1"; plate.style.transform = "translateZ(1.5px) scale(1)"; });
      c.pose.y += 5; this.to(c.pose, { y: c.pose.y - 5 }, 0.3, { ease: easeOut });
      this.to(this.stampPose, { y: y - 130, o: 0 }, 0.4, { delay: 0.16, ease: easeOut });
      this.say(c.card.label, `${text} · ${this.nextHint()}`);
      this.busy = false;
    } });
  }

  /** Slide the turned card to its spot at the edge of the mat and bring up the next one. */
  private setAside() {
    const c = this.focus;
    if (!c || this.busy) return;
    const n = this.cards.length;
    const i = this.cards.indexOf(c);
    this.focus = null;
    this.to(this.dark, { v: 0 }, 0.4);
    this.glowEl.style.opacity = "0";
    const slotW = Math.min(this.cw * 0.27, (this.w - 32) / n);
    const x = this.w / 2 + (i - (n - 1) / 2) * (slotW + 8);
    this.to(c.pose, { x, y: this.h * 0.775, z: 0, rx: 24, ry: 0, rz: (i - (n - 1) / 2) * 4, s: (slotW / this.cw) }, 0.5, { ease: easeInOut });
    tick(0.14);
    this.next += 1;
    if (this.next >= n) { this.after(0.3, () => this.spread()); return; }
    this.setStage("stack");
    this.say("", "");
    this.after(0.25, () => this.reveal());
  }

  /** The end of the break: best card on the stand, the rest fanned below it. */
  private spread() {
    this.busy = true;
    const n = this.cards.length;
    const best = this.cards[n - 1];
    const rest = this.cards.slice(0, n - 1);
    this.to(this.dark, { v: 0 }, 0.4);
    if (best) this.to(best.pose, { x: this.w / 2, y: this.h * 0.33, z: 40, rx: 4, ry: 0, rz: 0, s: 0.78 }, 0.6, { ease: easeInOut });
    const slotW = Math.min(this.cw * 0.42, (this.w - 40) / Math.max(1, rest.length));
    rest.forEach((c, i) => {
      const mid = (rest.length - 1) / 2;
      this.to(c.pose, { x: this.w / 2 + (i - mid) * (slotW + 10), y: this.h * 0.68, z: 0, rx: 30, ry: 0, rz: (i - mid) * 5, s: slotW / this.cw }, 0.6, { delay: 0.05 * i, ease: easeInOut });
    });
    this.after(0.65, () => {
      chime(); haptic("success");
      this.focus = best ?? null;
      this.say(best ? best.card.label : "", "Test pack. Nothing was added to your collection.");
      this.setStage("spread");
      this.busy = false;
    });
  }

  /* -------------------------------------------------------------- pointer */

  private overPack(x: number, y: number) {
    const r = this.packEl.getBoundingClientRect();
    return x >= r.left - 20 && x <= r.right + 20 && y >= r.top - 30 && y <= r.bottom + 20;
  }

  private onDown = (e: PointerEvent) => {
    if (this.dead) return;
    try { this.root.setPointerCapture(e.pointerId); } catch { /* ok */ }
    this.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false, onPack: this.stage === "pack" && this.overPack(e.clientX, e.clientY) };
  };

  private onMove = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    d.x = e.clientX; d.y = e.clientY;
    const dx = d.x - d.x0, dy = d.y - d.y0;
    if (Math.hypot(dx, dy) > 8) d.moved = true;
    if (this.stage === "pack" && d.onPack && !this.busy) {
      const pwCss = this.packEl.offsetWidth || 200;
      if (Math.abs(dx) > 8 && this.strip.p < 0.02) this.strip.dir = dx > 0 ? 1 : -1;
      const p = clamp((Math.abs(dx) - 8) / (pwCss * 0.85), 0, 1);
      this.strip.p = p;
      if (p - this.lastTick > 0.08) { this.lastTick = p; haptic("light"); tick(0.12); }
      if (p >= 0.98) { this.drag = null; this.finishRip(); }
    } else if (this.focus?.landed) {
      this.tiltGoal.x = clamp(dx / (this.cw * 0.6), -1, 1);
      this.tiltGoal.y = clamp(-dy / (this.cw * 0.8), -1, 1);
    }
  };

  private onUp = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    this.drag = null;
    if (this.stage === "pack" && !this.busy) {
      if (this.strip.p > 0.38) this.finishRip();
      else { this.lastTick = 0; this.to(this.strip, { p: 0 }, 0.3, { ease: easeOut }); if (!d.moved) this.say("Rip it", "Put a finger on the pack and pull sideways"); }
      return;
    }
    if (d.moved || this.busy) return;
    if (this.stage === "stack") this.reveal();
    else if (this.stage === "reveal" && this.focus?.landed) this.setAside();
  };

  /* --------------------------------------------------------------- public */

  /** Jump straight to the laid-out pull (Skip, and reduced motion). */
  skip() {
    if (this.stage === "spread") return;
    this.tweens = []; this.timers = [];
    this.packLive = false; this.packEl.style.display = "none"; this.packShadow.style.display = "none";
    if (this.stampEl) this.stampPose.o = 0;
    this.dark.v = 0; this.glowEl.style.opacity = "0";
    for (const c of this.cards) { c.pose.o = 1; c.pose.ry = 0; c.landed = true; }
    this.next = this.cards.length; this.focus = null; this.busy = false;
    this.spread();
  }

  /** Stop everything and give the canvases back. */
  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    const { root } = this;
    root.removeEventListener("pointerdown", this.onDown);
    root.removeEventListener("pointermove", this.onMove);
    root.removeEventListener("pointerup", this.onUp);
    root.removeEventListener("pointercancel", this.onUp);
    root.querySelectorAll("canvas").forEach((c) => { c.width = 1; c.height = 1; });
    this.packSrc.width = 1; this.packSrc.height = 1;
    root.textContent = "";
  }

  /**
   * Test hooks (used by the offline check that renders each beat of the sequence):
   * run the clock forward by hand, and do what a finger would do.
   */
  debugAdvance(seconds: number, dt = 1 / 60) {
    cancelAnimationFrame(this.raf); this.dead = true;
    const end = this.t + seconds;
    while (this.t < end) { this.t = Math.min(end, this.t + dt); this.step(); }
  }
  debugTear(p: number) { if (this.stage === "pack") this.strip.p = clamp(p, 0, 1); }
  debugRip() { if (this.stage === "pack") this.finishRip(); }
  debugTap() { if (this.busy) return; if (this.stage === "stack") this.reveal(); else if (this.stage === "reveal" && this.focus?.landed) this.setAside(); }
}
