/**
 * The Break Table — the Cards 3.0 test opening (Site Admin → Look Lab only).
 *
 * One pack, opened in the Break Room (cave-room.ts: a man cave with a trophy
 * case, framed jerseys and a neon sign, rendered once in 3D). The pack drops
 * onto the felt mat, you pick it up, and you tear it open with your finger: the
 * film tears along a jagged line that follows you, the flap peels back with a
 * white torn edge, and the stack slides up out of the pack with its edges
 * showing what's inside (white core, black core, gold edge). The empty wrapper
 * is tossed aside on the mat, still torn open. Each card lifts off the stack
 * face down showing its set's real card back; a big card gets its tell first
 * (table-fx.ts) — light bleeding out from under it and a scene in its finish —
 * then it turns over in one smooth physical flip with light moving across it.
 * Numbered cards get their serial stamped in front of you, and the pull ends
 * laid out on the mat.
 *
 * Framework-free on purpose: a class that builds its own DOM inside `root` and
 * runs its own clock, so the whole sequence can be driven and checked outside
 * the app. A thin React wrapper (opening-lab.tsx) mounts it. It draws cards
 * with the test look only (drawFoilLab / drawExpansionLab); nothing here opens
 * a real pack, reads or writes data, or is reachable by members.
 */
import { CARD_H, CARD_W, type PackArtSpec, type SetCardArtSpec } from "@/lib/card-art";
import { drawExpansionLab, drawFoil, drawFoilLab, drawPackLab, expansionMode, type LabFinish } from "@/lib/card-gl";
import { drawFace, setCardFace, type Face } from "@/lib/card4";
import { drawBack4 } from "@/lib/card4/back";
import { cards4On } from "@/lib/cards4";
import { BULBS_UV, shiftHue } from "@/lib/card-print-types";
import { drawSetPrint } from "@/lib/card-print";
import { drawPackPrint3, drawPlainBack3, drawSetBack3, type PlainBack, drawSetPrint3, packMasks3, PACK3_H, PACK3_W, SET_PATTERN, setMasks3 } from "@/lib/card-print3";
import { setMasks } from "@/lib/card-print";
import { cardFlip, cardsSlide, cardTap, crinkle, glints, heartbeat, packLand, riser, settle, stampPress, sting, tearBit, tearDone } from "@/lib/card-sound3";
import { haptic } from "@/lib/haptics";
import { paintCave } from "./cave-room";
import { FX_SEC, TableFx, type FxKind } from "./table-fx";

export type TableFinish = LabFinish | "glass" | "nebula" | "molten";
export interface TableCard {
  spec: SetCardArtSpec;
  finish: TableFinish;
  /** Finish name shown when the card lands. */
  label: string;
  /** A card painted in 2D at CARD_W×CARD_H instead of drawn by the GPU look (the Multiplier). It gets a clear acrylic body. */
  paint?: ((g: CanvasRenderingContext2D) => void) | undefined;
  /** The Cards 4 face of a card that isn't a Set Card (the Multiplier). */
  face?: Face | undefined;
  /** Its own back (the Multiplier), instead of the player's game back. */
  back?: PlainBack | undefined;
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
  /** "none": draw no room of its own — it runs over the Card Room, which dims through onMood. */
  backdrop?: "room" | "none" | undefined;
  /** How dark the room should be (0…1) and the color the light on the mat takes, as the opening plays. */
  onMood?: ((dim: number, color: string) => void) | undefined;
  /** Over the Card Room: a good card landed (strength 1–3) — the room flashes its color. */
  onHit?: ((color: string, strength: number) => void) | undefined;
}

type Core = "white" | "black" | "gold";
export const CORE: Record<TableFinish, Core> = { base: "white", chrome: "white", prism: "white", etch: "black", glass: "black", nebula: "black", molten: "black", gold: "gold", apex: "gold", black: "gold" };
export const CORE_COLORS: Record<Core, [string, string]> = { white: ["#f4f1e8", "#d6d1c3"], black: ["#141418", "#2c2c33"], gold: ["#f1d27a", "#a67c1f"] };
/** Reveal weight: 0 quick flip · 1 a short tell · 2 a full tell · 3 the room goes dark. */
export const WEIGHT: Record<TableFinish, 0 | 1 | 2 | 3> = { base: 0, chrome: 0, prism: 1, etch: 2, glass: 2, nebula: 2, molten: 2, gold: 2, apex: 3, black: 3 };
export const GLOW: Record<TableFinish, string> = { base: "#ffffff", chrome: "#dfe8f2", prism: "#c9b6ff", etch: "#ffffff", glass: "#ffb347", nebula: "#b18cff", molten: "#ff6a1a", gold: "#ffd766", apex: "#ffe9a0", black: "#f1d27a" };
const FX: Partial<Record<TableFinish, FxKind>> = { chrome: "chrome", prism: "prism", etch: "etch", glass: "glass", nebula: "nebula", molten: "molten", gold: "gold", apex: "apex", black: "black" };
const ART = new Set<TableFinish>(["glass", "nebula", "molten"]);

/**
 * Draw a card's face into a canvas at pw×ph: the GPU look for its finish at this tilt (−1…1) and time,
 * or its 2D paint (the Multiplier, drawn once). Shared by the Break Table and the Card Room opening.
 */
/** The card's Cards 4 face. */
export const faceOf = (card: TableCard): Face => card.face ?? setCardFace(card.spec);

export function paintTableFace(face: HTMLCanvasElement, card: TableCard, pw: number, ph: number, tx: number, ty: number, time: number, sweep = -1) {
  if (!card.paint || card.face) {
    const r = drawFace(face, pw, ph, faceOf(card), { tilt: [tx, ty], time, sweep });
    if (r === true) return;
    // its art is still on the way: keep what's there, or the card's back, never the earlier look
    if (r === "wait") { if (face.width !== pw || face.height !== ph) { paintTableBack(face, card, pw, ph); face.dataset["back"] = "1"; } return; }
  }
  if (card.paint) {
    if (face.width === pw && face.height === ph && !face.dataset["back"]) return;
    delete face.dataset["back"];
    face.width = pw; face.height = ph;
    const g2 = face.getContext("2d");
    if (g2) { g2.setTransform(pw / CARD_W, 0, 0, ph / CARD_H, 0, 0); card.paint(g2); }
    return;
  }
  const spec = card.spec;
  const tc = spec.teamColor ?? "";
  const team = /^#[0-9a-f]{6}$/i.test(tc) ? tc : "#2f6fd6";
  const f = card.finish;
  const old = f === "black";
  const key = `bt3:${old ? "o" : "n"}:${spec.name}:${spec.jersey}:${spec.finish}:${spec.design}:${spec.serial ?? ""}`;
  const print = () => { const k = document.createElement("canvas"); k.width = CARD_W; k.height = CARD_H; const g = k.getContext("2d"); if (g) (old ? drawSetPrint : drawSetPrint3)(g, spec); return k; };
  const masks = () => (old ? setMasks(spec) : setMasks3(spec));
  if (ART.has(f)) {
    const x = expansionMode(spec.finish, "base");
    if (x) drawExpansionLab(face, pw, ph, { ...x, tilt: [tx, ty], time, sweep: -1, team, team2: shiftHue(team, 35, -0.08), bulbs: BULBS_UV }, `${key}:p`, print, `${key}:m`, masks);
    return;
  }
  drawFoilLab(face, pw, ph, { finish: f as LabFinish, tilt: [tx, ty], time, team, pattern: SET_PATTERN[spec.design], sweep: sweep >= 0 ? sweep : undefined }, `${key}:p`, print, `${key}:m`, masks);
}

/** A card's back (its player's game back, or its own plain back) into a canvas at pw×ph. */
export function paintTableBack(back: HTMLCanvasElement, card: TableCard, pw: number, ph: number) {
  back.width = pw; back.height = ph;
  const g = back.getContext("2d");
  if (!g) return;
  g.setTransform(pw / CARD_W, 0, 0, ph / CARD_H, 0, 0);
  if (cards4On()) drawBack4(g, card.spec.setName, card.spec.setColor); else if (card.back) drawPlainBack3(g, card.spec, card.back); else drawSetBack3(g, card.spec);
}

export const FX_OF = FX;

/** The pack's foil face (GPU look, 2D fallback) into a canvas at pw×ph. False when nothing could be drawn yet. */
export function paintPackFace(out: HTMLCanvasElement, spec: PackArtSpec, pw: number, ph: number, tx: number, ty: number, time: number): boolean {
  const key = `bt3:pack:${spec.design}:${spec.setName}:${spec.kind ?? spec.sport}`;
  const print = () => { const k = document.createElement("canvas"); k.width = PACK3_W; k.height = PACK3_H; const g = k.getContext("2d"); if (g) drawPackPrint3(g, spec); return k; };
  return Boolean(drawPackLab(out, pw, ph, { tilt: [tx, ty], time }, `${key}:p`, print, `${key}:m`, () => packMasks3(spec)) || drawFoil(out, pw, ph, { finish: 7, tilt: [tx, ty], time, sweep: -1 }, `${key}:p`, print, `${key}:m`, () => packMasks3(spec)));
}

interface Pose { x: number; y: number; z: number; rx: number; ry: number; rz: number; s: number; o: number }
interface Tween { o: Record<string, number>; k: string; from: number; to: number; t0: number; d: number; ease: (u: number) => number; done?: (() => void) | undefined }
interface CardObj { el: HTMLDivElement; face: HTMLCanvasElement; faceShade: HTMLDivElement; backShade: HTMLDivElement; pose: Pose; card: TableCard; layers: number; landed: boolean; flipping: boolean; plate: HTMLDivElement | null }

/** Pixels between the sheets of a card's body. A little more than life, so the edge reads on a phone. */
const SHEET = 1.5;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const easeOut = (u: number) => 1 - Math.pow(1 - u, 3);
const easeIn = (u: number) => u * u * u;
const easeInOut = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const easeOutBack = (u: number) => { const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(u - 1, 3) + c1 * Math.pow(u - 1, 2); };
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
  const n = 34;
  let y = 0.092;
  for (let i = 0; i <= n; i += 1) { y = clamp(y + (rnd() - 0.5) * 0.012, 0.078, 0.108); pts.push([i / n, y + (i % 2 ? 0.006 : -0.004) + (rnd() - 0.5) * 0.005]); }
  return pts;
}
/** The tear line's height at x (0…1). */
function tearAt(line: Array<[number, number]>, x: number) {
  for (let i = 1; i < line.length; i += 1) { const [x1, y1] = line[i]!; const [x0, y0] = line[i - 1]!; if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / Math.max(1e-6, x1 - x0); }
  return line[line.length - 1]![1];
}
const pc = (v: number) => `${(v * 100).toFixed(2)}%`;

/** Keep long-press, double-tap and drags from selecting text or popping the callout while a scene is up. */
export function guardTouches(root: HTMLElement): () => void {
  const s = root.style as CSSStyleDeclaration & { webkitUserSelect?: string; webkitTouchCallout?: string; webkitTapHighlightColor?: string };
  s.userSelect = "none"; s.webkitUserSelect = "none"; s.webkitTouchCallout = "none"; s.webkitTapHighlightColor = "transparent"; s.touchAction = "none";
  const stop = (e: Event) => { if (e.cancelable) e.preventDefault(); };
  root.addEventListener("touchstart", stop, { passive: false });
  root.addEventListener("selectstart", stop);
  root.addEventListener("contextmenu", stop);
  root.addEventListener("dragstart", stop);
  try { window.getSelection()?.removeAllRanges(); } catch { /* ok */ }
  return () => {
    root.removeEventListener("touchstart", stop);
    root.removeEventListener("selectstart", stop);
    root.removeEventListener("contextmenu", stop);
    root.removeEventListener("dragstart", stop);
  };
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



/** The Break Room: the 3D man cave when the device can draw it, else the 2D shelves. */
export function paintBreakRoom(c: HTMLCanvasElement, w: number, h: number, setColor: string) {
  if (!paintCave(c, w, h, setColor)) paintRoom(c, w, h, setColor);
}

/** The inside of a pack: the back panel's silver film, seen through the torn top. */
function paintInside(c: HTMLCanvasElement, w: number, h: number) {
  c.width = w; c.height = h;
  const g = c.getContext("2d");
  if (!g) return;
  const gr = g.createLinearGradient(0, 0, w, h * 0.3);
  gr.addColorStop(0, "#8a909c"); gr.addColorStop(0.35, "#eef2f7"); gr.addColorStop(0.6, "#9aa1ad"); gr.addColorStop(1, "#5d636e");
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  let a = 77; const r = () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; };
  for (let i = 0; i < 90; i += 1) { g.strokeStyle = `rgba(255,255,255,${0.08 + r() * 0.2})`; g.lineWidth = 0.6 + r(); g.beginPath(); const x = r() * w, y = r() * h; g.moveTo(x, y); g.lineTo(x + (r() - 0.5) * w * 0.3, y + (r() - 0.5) * h * 0.08); g.stroke(); }
  const sh = g.createLinearGradient(0, 0, 0, h); sh.addColorStop(0, "rgba(0,0,0,0)"); sh.addColorStop(0.25, "rgba(0,0,0,0.55)"); sh.addColorStop(1, "rgba(0,0,0,0.85)");
  g.fillStyle = sh; g.fillRect(0, 0, w, h);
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
  private unguard: () => void = () => {};
  private bg!: HTMLCanvasElement;
  private darkEl!: HTMLDivElement;
  private glowEl!: HTMLDivElement;
  private lampEl!: HTMLDivElement;
  private stageEl!: HTMLDivElement;
  private caption!: HTMLDivElement;
  private sub!: HTMLDivElement;
  private fx!: TableFx;
  private dark = { v: 0 };
  // pack
  private packEl!: HTMLDivElement;
  private packInside!: HTMLCanvasElement;
  private packBody!: HTMLCanvasElement;
  private flapA!: HTMLCanvasElement;
  private flapB!: HTMLCanvasElement;
  private lining!: HTMLCanvasElement;
  private packSrc!: HTMLCanvasElement;
  private packShadow!: HTMLDivElement;
  private emerge!: HTMLDivElement;
  private emergePose = { y: 0, o: 0 };
  private packPose: Pose = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: -5, s: 1, o: 1 };
  private tear = { p: 0, dir: 1, done: false, fly: 0, flyX: 0, flyR: 0 };
  private line = tearLine(7);
  private pw = 0;
  private ph = 0;
  private pwCss = 0;
  private phCss = 0;
  private packLive = true;
  private lastTear = 0;
  // cards
  private cards: CardObj[] = [];
  private next = 0;
  private focus: CardObj | null = null;
  private tiltNow = { x: 0.2, y: -0.1 };
  private tiltGoal = { x: 0.2, y: -0.1 };
  private stampEl: HTMLDivElement | null = null;
  private stampPose = { x: 0, y: 0, o: 0, s: 1 };
  private hover = { v: 0 };
  // pointer
  private drag: { id: number; x0: number; y0: number; x: number; y: number; moved: boolean; onPack: boolean } | null = null;
  private busy = false;
  private lastMood = -1;
  private lastMoodColor = "";

  constructor(root: HTMLElement, opts: TableOptions) {
    this.root = root;
    this.opts = opts;
    this.unguard = guardTouches(root);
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
    this.cw = Math.round(Math.min(this.w * 0.66, 310, (this.h * 0.5) / 1.4));
  }

  private build() {
    const { root, w, h } = this;
    const own = this.opts.backdrop !== "none";
    this.bg = el("canvas", `position:absolute;inset:-12px;width:calc(100% + 24px);height:calc(100% + 24px);display:${own ? "block" : "none"};pointer-events:none`, root);
    if (own) paintBreakRoom(this.bg, w + 24, h + 24, this.opts.setColor);
    // The lamp's pool on the mat, and the dark that closes in for a big card.
    this.lampEl = el("div", `position:absolute;inset:0;pointer-events:none;mix-blend-mode:screen;background:radial-gradient(60% 34% at 50% 70%,rgba(255,214,160,${own ? 0.16 : 0.08}),transparent 70%)`, root);
    this.darkEl = el("div", `position:absolute;inset:0;pointer-events:none;opacity:0;background:radial-gradient(48% 36% at 50% 42%,rgba(0,0,0,0) 0,rgba(0,0,0,${own ? 0.75 : 0.45}) 60%,rgba(0,0,0,${own ? 0.97 : 0.8}) 100%)`, root);
    const back = el("canvas", "position:absolute;inset:0;width:100%;height:100%;pointer-events:none", root);
    this.glowEl = el("div", `position:absolute;left:50%;top:42%;width:${this.cw * 2.2}px;height:${this.cw * 2.2}px;margin:${-this.cw * 1.1}px;border-radius:50%;pointer-events:none;opacity:0;filter:blur(${Math.round(this.cw * 0.18)}px)`, root);
    this.stageEl = el("div", `position:absolute;inset:0;perspective:${Math.round(Math.max(900, h * 1.25))}px;perspective-origin:50% 42%;transform-style:preserve-3d`, root);
    const front = el("canvas", "position:absolute;inset:0;width:100%;height:100%;pointer-events:none", root);
    this.fx = new TableFx(back, front);
    this.fx.resize(w, h);
    const words = el("div", "position:absolute;left:20px;right:20px;bottom:calc(max(18px,var(--safe-bottom,0px)) + 30px);display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;pointer-events:none", root);
    this.caption = el("div", "color:#fff;font:400 30px/1 var(--font-display,system-ui);letter-spacing:0.06em;text-transform:uppercase;text-shadow:0 2px 14px rgba(0,0,0,0.95)", words);
    this.sub = el("div", "max-width:300px;color:rgba(255,255,255,0.78);font:600 12px/1.35 var(--font-sans,system-ui);letter-spacing:0.03em;text-shadow:0 1px 8px rgba(0,0,0,0.95)", words);

    // The pack: one GPU render, shown as the body below the tear and two flap pieces above it.
    const pwCss = Math.round(Math.min(w * 0.6, 250, (h * 0.5) / 1.6));
    const phCss = Math.round(pwCss * 1.6);
    this.pwCss = pwCss; this.phCss = phCss;
    const d = Math.min(1.5, window.devicePixelRatio || 1);
    this.pw = Math.round(pwCss * d); this.ph = Math.round(phCss * d);
    this.packShadow = el("div", `position:absolute;left:0;top:0;width:${pwCss * 1.15}px;height:${pwCss * 0.34}px;margin:${-pwCss * 0.17}px ${-pwCss * 0.575}px;border-radius:50%;background:rgba(0,0,0,0.8);filter:blur(12px);pointer-events:none`, this.stageEl);
    this.packEl = el("div", `position:absolute;left:0;top:0;width:${pwCss}px;height:${phCss}px;margin:${-phCss / 2}px ${-pwCss / 2}px;transform-style:preserve-3d;will-change:transform`, this.stageEl);
    const line = this.line;
    const below = line.map(([x, y]) => `${pc(x)} ${pc(y)}`).join(",");
    // inside: the back panel, torn a little higher than the front so its silver lip shows
    this.packInside = el("canvas", `position:absolute;inset:0;width:100%;height:100%;display:block;border-radius:4px;transform:translateZ(-1.5px);clip-path:polygon(${line.map(([x, y]) => `${pc(x)} ${pc(y - 0.022)}`).join(",")},100% 100%,0 100%);opacity:0`, this.packEl);
    paintInside(this.packInside, Math.round(this.pw / 2), Math.round(this.ph / 2));
    // the stack inside the pack, slid up after the tear
    this.emerge = el("div", `position:absolute;left:${pwCss * 0.07}px;top:${phCss * 0.115}px;width:${pwCss * 0.86}px;height:${pwCss * 0.86 * 1.4}px;transform-style:preserve-3d;opacity:0`, this.packEl);
    this.packBody = el("canvas", `position:absolute;inset:0;width:100%;height:100%;display:block;border-radius:4px;transform:translateZ(1.5px);clip-path:polygon(${below},100% 100%,0 100%)`, this.packEl);
    this.flapA = el("canvas", `position:absolute;inset:0;width:100%;height:100%;display:block;border-radius:4px;transform:translateZ(1.6px);clip-path:polygon(0 0,0 0,0 0)`, this.packEl);
    this.flapB = el("canvas", `position:absolute;inset:0;width:100%;height:100%;display:block;border-radius:4px;transform:translateZ(1.6px)`, this.packEl);
    this.lining = el("canvas", `position:absolute;inset:0;width:100%;height:100%;display:block;pointer-events:none;transform:translateZ(1.8px)`, this.packEl);
    this.lining.width = this.pw; this.lining.height = this.ph;
    this.packSrc = document.createElement("canvas");
    this.packPose.x = w / 2; this.packPose.y = -phCss;
    this.setFlaps();

    // The cards, built face down and hidden until they come out of the pack.
    const cw = this.cw, ch = Math.round(cw * 1.4), radius = cw * 0.056;
    let backUrl = "";
    this.opts.cards.forEach((card, i) => {
      const core = CORE[card.finish];
      const layers = card.paint ? 8 : card.finish === "black" ? 12 : core === "white" ? 5 : 9;
      const [c0, c1] = card.paint ? ["rgba(200,230,255,0.62)", "rgba(130,175,225,0.45)"] : CORE_COLORS[core];
      const box = el("div", `position:absolute;left:0;top:0;width:${cw}px;height:${ch}px;margin:${-ch / 2}px ${-cw / 2}px;transform-style:preserve-3d;will-change:transform;opacity:0`, this.stageEl);
      for (let z = layers - 1; z >= 1; z -= 1) {
        const gilt = card.finish === "black" && z > 2 && z < layers - 2;
        el("div", `position:absolute;inset:0;border-radius:${radius}px;transform:translateZ(${(-z * SHEET).toFixed(1)}px);background:${gilt ? (z % 2 ? "#141418" : "#2c2c33") : z % 2 ? c0 : c1}`, box);
      }
      const backWrap = el("div", `position:absolute;inset:0;border-radius:${radius}px;overflow:hidden;transform:translateZ(${(-layers * SHEET).toFixed(1)}px) rotateY(180deg);backface-visibility:hidden;-webkit-backface-visibility:hidden`, box);
      const back = el("canvas", "position:absolute;inset:0;width:100%;height:100%;display:block", backWrap);
      const bd = Math.min(1.5, window.devicePixelRatio || 1);
      back.width = Math.round(cw * bd); back.height = Math.round(ch * bd);
      const bg2 = back.getContext("2d");
      if (bg2) { bg2.setTransform(back.width / CARD_W, 0, 0, back.height / CARD_H, 0, 0); if (card.back) drawPlainBack3(bg2, card.spec, card.back); else drawSetBack3(bg2, card.spec); }
      if (i === 0) { try { backUrl = back.toDataURL("image/jpeg", 0.8); } catch { backUrl = ""; } }
      const backShade = el("div", "position:absolute;inset:0;pointer-events:none;opacity:0", backWrap);
      const faceWrap = el("div", `position:absolute;inset:0;border-radius:${radius}px;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden`, box);
      const face = el("canvas", "position:absolute;inset:0;width:100%;height:100%;display:block", faceWrap);
      const faceShade = el("div", "position:absolute;inset:0;pointer-events:none;opacity:0", faceWrap);
      const obj: CardObj = { el: box, face, faceShade, backShade, pose: { x: w / 2, y: h * 0.5, z: -40 - i, rx: 0, ry: 180, rz: 0, s: 0.7, o: 0 }, card, layers, landed: false, flipping: false, plate: null };
      this.cards.push(obj);
    });
    // The stack as it sits in the pack: the backs, each card's edge showing its core.
    const n = this.cards.length;
    this.cards.slice().reverse().forEach((c, k) => {
      const i = n - 1 - k; // the first card turned is on top
      const core = c.card.paint ? "#bcd7ee" : CORE_COLORS[CORE[c.card.finish]][0];
      const off = (n - 1 - i);
      el("div", `position:absolute;inset:0;border-radius:${radius * 0.86}px;transform:translate(${off * 1.4}px,${-off * 2.2}px) translateZ(${-off * 0.4}px);background:${core};box-shadow:0 0 0 1.5px ${core},0 2px 3px rgba(0,0,0,0.5)`, this.emerge);
    });
    const top = el("div", `position:absolute;inset:0;border-radius:${radius * 0.86}px;background:#222 center/cover no-repeat;${backUrl ? `background-image:url(${backUrl});` : ""}box-shadow:0 1px 4px rgba(0,0,0,0.6)`, this.emerge);
    top.style.transform = "translateZ(0.5px)";
  }

  /* --------------------------------------------------------------- drawing */

  private renderFace(c: CardObj, tx: number, ty: number, time: number) {
    const d = Math.min(1.5, window.devicePixelRatio || 1, 760 / Math.max(1, this.cw));
    const pw = Math.round(this.cw * d), ph = Math.round(pw * 1.4);
    paintTableFace(c.face, c.card, pw, ph, tx, ty, time);
  }


  private renderPack(tx: number, ty: number, time: number) {
    const spec = this.opts.pack;
    const key = `bt3:pack:${spec.design}:${spec.setName}:${spec.kind ?? spec.sport}`;
    const print = () => { const k = document.createElement("canvas"); k.width = PACK3_W; k.height = PACK3_H; const g = k.getContext("2d"); if (g) drawPackPrint3(g, spec); return k; };
    if (!drawPackLab(this.packSrc, this.pw, this.ph, { tilt: [tx, ty], time }, `${key}:p`, print, `${key}:m`, () => packMasks3(spec)) && !drawFoil(this.packSrc, this.pw, this.ph, { finish: 7, tilt: [tx, ty], time, sweep: -1 }, `${key}:p`, print, `${key}:m`, () => packMasks3(spec))) return;
    for (const t of [this.packBody, this.flapA, this.flapB]) {
      if (t.style.display === "none") continue;
      if (t.width !== this.pw || t.height !== this.ph) { t.width = this.pw; t.height = this.ph; }
      const g = t.getContext("2d");
      if (g) { g.clearRect(0, 0, this.pw, this.ph); g.drawImage(this.packSrc, 0, 0); }
    }
  }

  /** Torn range of the top strip, as fractions of the width. */
  private torn(): [number, number] {
    const p = this.tear.done ? 1 : this.tear.p;
    return this.tear.dir > 0 ? [0, p] : [1 - p, 1];
  }

  /** Clip the two flap pieces to the torn and untorn parts of the strip, and draw the white torn edge. */
  private setFlaps() {
    const [a, b] = this.torn();
    const line = this.line;
    const seg = (x0: number, x1: number) => {
      const pts: Array<[number, number]> = [[x0, tearAt(line, x0)]];
      for (const [x, y] of line) if (x > x0 && x < x1) pts.push([x, y]);
      pts.push([x1, tearAt(line, x1)]);
      return pts;
    };
    const flap = (x0: number, x1: number) => {
      if (x1 - x0 < 0.002) return "polygon(0 0,0 0,0 0)";
      const s = seg(x0, x1).reverse();
      return `polygon(${pc(x0)} 0,${pc(x1)} 0,${s.map(([x, y]) => `${pc(x)} ${pc(y)}`).join(",")})`;
    };
    this.flapA.style.clipPath = flap(a, b);
    const rest: [number, number] = this.tear.dir > 0 ? [b, 1] : [0, a];
    this.flapB.style.clipPath = flap(rest[0], rest[1]);
    // the torn edge: white film fibers along the tear, on the body side
    const g = this.lining.getContext("2d");
    if (!g) return;
    const W = this.pw, H = this.ph;
    g.clearRect(0, 0, W, H);
    if (b - a < 0.002) return;
    const pts = seg(a, b);
    g.lineJoin = "round"; g.lineCap = "round";
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x * W, y * H + 1.5) : g.moveTo(x * W, y * H + 1.5)));
    g.strokeStyle = "rgba(0,0,0,0.45)"; g.lineWidth = 3; g.stroke();
    g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x * W, y * H) : g.moveTo(x * W, y * H)));
    g.strokeStyle = "rgba(255,255,255,0.95)"; g.lineWidth = Math.max(1.6, W * 0.008); g.stroke();
    g.strokeStyle = "rgba(200,210,225,0.9)"; g.lineWidth = Math.max(0.8, W * 0.003);
    for (let i = 0; i < pts.length; i += 1) { const [x, y] = pts[i]!; if (i % 2) continue; g.beginPath(); g.moveTo(x * W, y * H); g.lineTo(x * W + (i % 3 - 1) * 2, y * H - 2 - (i % 4)); g.stroke(); }
  }

  private place(e: HTMLElement, p: Pose) {
    e.style.transform = `translate3d(${p.x.toFixed(2)}px,${p.y.toFixed(2)}px,${p.z.toFixed(2)}px) rotateX(${p.rx.toFixed(2)}deg) rotateY(${p.ry.toFixed(2)}deg) rotateZ(${p.rz.toFixed(2)}deg) scale(${p.s.toFixed(4)})`;
    e.style.opacity = String(clamp(p.o, 0, 1));
  }

  /** Light on a card as it turns: it darkens edge-on and a highlight slides across its face. */
  private shadeCard(c: CardObj, ry: number, rx: number) {
    const a = ((ry % 360) + 360) % 360;
    const edge = Math.abs(Math.sin((a * Math.PI) / 180));
    const faceUp = Math.cos((a * Math.PI) / 180);
    const pos = 50 + Math.sin((a * Math.PI) / 180) * 70 + rx * 0.5;
    const grad = (o: number) => `linear-gradient(105deg,rgba(0,0,0,${(0.55 * edge).toFixed(3)}) 0%,rgba(0,0,0,${(0.2 * edge).toFixed(3)}) ${Math.max(0, pos - 30).toFixed(1)}%,rgba(255,255,255,${o.toFixed(3)}) ${pos.toFixed(1)}%,rgba(0,0,0,${(0.25 * edge).toFixed(3)}) ${Math.min(100, pos + 30).toFixed(1)}%,rgba(0,0,0,${(0.5 * edge).toFixed(3)}) 100%)`;
    if (edge < 0.02) { c.faceShade.style.opacity = "0"; c.backShade.style.opacity = "0"; return; }
    if (faceUp >= 0) { c.faceShade.style.background = grad(0.32 * edge); c.faceShade.style.opacity = "1"; }
    else { c.backShade.style.background = grad(0.22 * edge); c.backShade.style.opacity = "1"; }
  }

  /* ----------------------------------------------------------------- clock */

  private to(o: object, props: Record<string, number>, d: number, opt: { delay?: number; ease?: (u: number) => number; done?: () => void } = {}) {
    const rec = o as unknown as Record<string, number>;
    const keys = Object.keys(props);
    this.tweens = this.tweens.filter((tw) => !(tw.o === rec && keys.includes(tw.k) && tw.t0 <= this.t + (opt.delay ?? 0)));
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
    // The room drifts a little against the tilt.
    this.bg.style.transform = `translate3d(${(-this.tiltNow.x * 8).toFixed(1)}px,${(this.tiltNow.y * 6).toFixed(1)}px,0)`;

    // Pack.
    if (this.packEl.style.display !== "none") {
      if (this.packLive) this.renderPack(this.tiltNow.x * 0.8, this.tiltNow.y * 0.8, t);
      const pp = this.packPose;
      const held = this.stage === "pack" || this.stage === "drop";
      this.packEl.style.transform = `translate3d(${pp.x.toFixed(2)}px,${pp.y.toFixed(2)}px,${pp.z.toFixed(2)}px) rotateX(${(pp.rx - (held ? this.tiltNow.y * 8 : 0)).toFixed(2)}deg) rotateY(${(pp.ry + (held ? this.tiltNow.x * 12 : 0)).toFixed(2)}deg) rotateZ(${pp.rz.toFixed(2)}deg) scale(${pp.s.toFixed(4)})`;
      this.packEl.style.opacity = String(clamp(pp.o, 0, 1));
      // the flap peels back from the tear front; once free it flies off
      const tr = this.tear; const [a, b] = this.torn();
      const hingeX = tr.dir > 0 ? b : a;
      const peel = tr.done ? 1 : clamp(tr.p * 1.4, 0, 1);
      this.flapA.style.transformOrigin = `${pc(hingeX)} ${pc(tearAt(this.line, hingeX))}`;
      this.flapA.style.transform = `translateZ(${(1.6 + peel * 14 + tr.fly * 60).toFixed(1)}px) translate(${(tr.fly * tr.flyX).toFixed(1)}px,${(-peel * 4 + tr.fly * this.h * 0.5).toFixed(1)}px) rotateZ(${(-tr.dir * peel * 22 + tr.fly * tr.flyR).toFixed(2)}deg) rotateX(${(peel * 38 + tr.fly * 120).toFixed(2)}deg) rotateY(${(tr.dir * peel * 18).toFixed(2)}deg)`;
      this.flapA.style.opacity = String(clamp(1 - tr.fly * 1.4, 0, 1));
      this.emerge.style.transform = `translate3d(0,${this.emergePose.y.toFixed(1)}px,0)`;
      this.emerge.style.opacity = String(clamp(this.emergePose.o, 0, 1));
      const ground = this.h * 0.74;
      const lift = clamp((ground - pp.y) / (this.h * 0.9), 0, 1);
      this.packShadow.style.transform = `translate3d(${pp.x.toFixed(1)}px,${(ground + (pp.y > ground ? pp.y - ground : 0) * 0.9).toFixed(1)}px,0) scale(${((0.55 + 0.5 * (1 - lift)) * pp.s).toFixed(3)})`;
      this.packShadow.style.opacity = String(clamp(pp.o, 0, 1) * (0.25 + 0.6 * (1 - lift)));
    }

    // Cards.
    const [sx, sy] = this.fx.shake(t);
    for (const c of this.cards) {
      const p = c.pose;
      if (c === this.focus && (c.landed || c.flipping)) {
        this.renderFace(c, this.tiltNow.x, this.tiltNow.y, t);
        const k = c.landed ? 1 : 0.35;
        const pose = { ...p, rx: p.rx - this.tiltNow.y * 15 * k, ry: p.ry + this.tiltNow.x * 19 * k };
        this.place(c.el, pose);
        this.shadeCard(c, pose.ry, pose.rx);
      } else if (c === this.focus) {
        const hv = this.hover.v;
        this.place(c.el, { ...p, x: p.x + sx, y: p.y + sy + Math.sin(t * 2.2) * 3 * hv, z: p.z + Math.sin(t * 1.7) * 8 * hv, rz: p.rz + Math.sin(t * 1.3) * 1.5 * hv });
        this.shadeCard(c, p.ry, p.rx);
      } else this.place(c.el, p);
    }
    if (this.stampEl) {
      this.stampEl.style.transform = `translate3d(${this.stampPose.x.toFixed(1)}px,${this.stampPose.y.toFixed(1)}px,160px) rotate(12deg) scale(${this.stampPose.s.toFixed(3)})`;
      this.stampEl.style.opacity = String(clamp(this.stampPose.o, 0, 1));
    }
    this.fx.draw(t);
    const dim = clamp(Math.max(this.dark.v, this.fx.dim), 0, 1);
    this.darkEl.style.opacity = String(dim);
    // Over the Card Room: the room's own lights follow, tinted by the card on its way.
    if (this.opts.onMood) {
      // the room stays dark (lamp only) the whole time; a tell takes it the rest of the way
      const room = 0.8 + dim * 0.2;
      const color = this.focus && !this.focus.card.paint && (this.fx.progress(t) >= 0 || this.focus.landed) ? GLOW[this.focus.card.finish] : this.opts.setColor;
      if (Math.abs(room - this.lastMood) > 0.01 || color !== this.lastMoodColor) { this.lastMood = room; this.lastMoodColor = color; this.opts.onMood(room, color); }
    }
  }

  private nextHint() { return this.next >= this.cards.length - 1 ? "Tap to lay out your pull" : "Tap for the next card"; }
  private say(title: string, sub = "") { this.caption.textContent = title; this.sub.textContent = sub; }
  private setStage(s: TableStage) { this.stage = s; this.opts.onStage?.(s); }

  /* ----------------------------------------------------------------- flow */

  /** The pack falls onto the mat, settles, and you pick it up. */
  private dropPack() {
    this.setStage("drop");
    this.say("", "");
    const pp = this.packPose;
    pp.rx = 58; pp.rz = -16; pp.s = 0.82; pp.y = -this.phCss;
    this.to(pp, { y: this.h * 0.71 }, 0.75, { ease: bounce });
    this.to(pp, { rz: -7 }, 0.75, { ease: easeOut });
    this.after(0.27, () => { haptic("medium"); packLand(); });
    this.after(0.55, () => { haptic("light"); crinkle(0.4); });
    // pick it up: it comes up off the mat into your hands
    this.after(1.15, () => {
      crinkle(1);
      this.to(pp, { y: this.h * 0.47, rx: 0, rz: -2, s: 1, z: 40 }, 0.6, { ease: easeInOut, done: () => { this.setStage("pack"); this.say("Rip it open", "Drag across the top of the pack"); } });
    });
  }

  private finishRip() {
    if (this.busy || this.tear.done) return;
    this.busy = true;
    this.tear.done = true;
    tearDone(); haptic("success");
    this.setFlaps();
    this.flapB.style.display = "none";
    const tr = this.tear;
    tr.flyX = tr.dir * this.w * 0.35; tr.flyR = -tr.dir * 80;
    this.to(tr, { fly: 1 }, 0.8, { delay: 0.12, ease: easeIn });
    this.packInside.style.opacity = "1";
    this.after(0.25, () => this.slideOut());
  }

  /** The stack slides up out of the pack, the pack is tossed aside on the mat, and the stack goes down face down. */
  private slideOut() {
    this.say("", "");
    this.emergePose.o = 1; this.emergePose.y = 0;
    cardsSlide();
    this.to(this.emergePose, { y: -this.phCss * 0.78 }, 0.75, { ease: easeInOut });
    this.after(0.95, () => {
      // hand off: the real cards take the stack's place on screen
      const r = this.emerge.getBoundingClientRect();
      const rr = this.root.getBoundingClientRect();
      const cx = r.left + r.width / 2 - rr.left, cy = r.top + r.height / 2 - rr.top;
      const sc = (this.pwCss * 0.86) / this.cw;
      const n = this.cards.length;
      this.cards.forEach((c, i) => { c.pose.x = cx; c.pose.y = cy; c.pose.z = 60 - i; c.pose.s = sc; c.pose.rx = 0; c.pose.ry = 180; c.pose.rz = this.packPose.rz; c.pose.o = 1; });
      this.emerge.style.display = "none";
      // the empty wrapper: crumpled a little and dropped at the side of the mat, still torn open
      this.packLive = false;
      this.to(this.packPose, { x: this.w * 0.15, y: this.h * 0.63, z: -30, rx: 64, rz: -28, s: 0.4 }, 0.6, { ease: easeInOut, done: () => crinkle(0.5) });
      // the stack goes down on the mat, tipped back so the edges read
      const base = this.h * 0.69;
      const th = 58, sin = Math.sin((th * Math.PI) / 180), cos = Math.cos((th * Math.PI) / 180);
      const s2 = 0.62;
      let height = 0;
      const lift: number[] = [];
      for (let i = n - 1; i >= 0; i -= 1) { lift[i] = height; height += ((this.cards[i]?.layers ?? 5) * SHEET + 2) * s2; }
      this.cards.forEach((c, i) => {
        const hgt = lift[i] ?? 0;
        const mid = (n - 1) / 2;
        this.to(c.pose, { x: this.w / 2 + (i - mid) * -3, y: base - hgt * sin, z: hgt * cos, rx: th, rz: (i - mid) * 2.4, s: s2 }, 0.6, { delay: 0.05, ease: easeInOut });
      });
      this.after(0.62, () => { cardTap(0.8); haptic("light"); });
      this.after(0.9, () => {
        this.busy = false;
        this.setStage("stack");
        const cores = this.cards.filter((c) => !c.card.paint).map((c) => CORE[c.card.finish]);
        const hint = cores.includes("gold") ? "A gold edge. Something big is in there." : cores.includes("black") ? "A black edge. That one is numbered." : "All white edges this time.";
        const clear = this.cards.some((c) => c.card.paint) ? " The clear one is your Multiplier." : "";
        this.say("Read the edges", `${hint}${clear} Tap to turn the top card.`);
      });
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
    const kind = c.card.paint ? undefined : FX[c.card.finish];
    const cx = this.w / 2, cy = this.h * 0.42;
    this.glowEl.style.background = GLOW[c.card.finish];
    cardsSlide();
    // lift it off the stack, still face down
    this.to(c.pose, { x: cx, y: cy, z: 80, rx: 6, ry: 180, rz: 0, s: 1 }, 0.5, { ease: easeInOut });
    const flipAt = kind && kind !== "chrome" ? 0.5 + FX_SEC[kind] : 0.55;
    if (kind && kind !== "chrome") {
      this.after(0.5, () => {
        this.hover.v = 1;
        const ch = this.cw * 1.4;
        this.fx.start(kind, this.t, cx, cy, this.cw, ch, c.card.spec.teamColor ?? "#ffffff");
        riser(FX_SEC[kind], wgt >= 3 ? 1.2 : 0.8);
        if (kind === "black") heartbeat();
        if (kind === "gold") glints(8);
        haptic(wgt >= 3 ? "warning" : "medium");
        const beats = Math.round(FX_SEC[kind] / 0.35);
        for (let k = 1; k < beats; k += 1) this.after(k * 0.35, () => haptic("light"));
      });
    }
    this.after(flipAt, () => this.flip(c, wgt, kind));
  }

  private flip(c: CardObj, wgt: number, kind: FxKind | undefined) {
    this.hover.v = 0;
    c.flipping = true;
    this.renderFace(c, this.tiltNow.x, this.tiltNow.y, this.t);
    cardFlip(wgt);
    const spin = wgt >= 3;
    const d = spin ? 1.1 : wgt >= 1 ? 0.62 : 0.46;
    // up in an arc while it turns, then back down
    this.to(c.pose, { z: spin ? 190 : 130, s: spin ? 1.06 : 1.02 }, d * 0.5, { ease: easeOut, done: () => this.to(c.pose, { z: 80, s: 1 }, d * 0.6, { ease: easeInOut }) });
    this.to(c.pose, { rx: 0 }, d, { ease: easeInOut });
    this.to(c.pose, { ry: spin ? -360 : 0 }, d, { ease: spin ? easeOutBack : easeInOut, done: () => this.land(c, wgt, kind) });
    if (kind) this.after(d * (spin ? 0.25 : 0.45), () => this.fx.burst(kind, this.t, c.pose.x, c.pose.y, wgt >= 3));
  }

  private land(c: CardObj, wgt: number, kind: FxKind | undefined) {
    c.flipping = false;
    c.landed = true;
    c.pose.ry = 0;
    this.fx.stop();
    if (wgt >= 1) sting(Math.min(3, wgt) as 1 | 2 | 3);
    if (wgt >= 1 && !c.card.paint) this.opts.onHit?.(GLOW[c.card.finish], Math.min(3, wgt));
    else cardTap(0.6);
    haptic(wgt >= 2 ? "success" : wgt ? "medium" : "light");
    if (wgt >= 2) this.after(0.18, () => haptic("success"));
    this.to(this.dark, { v: wgt >= 3 ? 0.75 : wgt === 2 ? 0.5 : wgt ? 0.2 : 0 }, 0.5);
    this.glowEl.style.transition = "opacity 500ms"; this.glowEl.style.opacity = kind ? String(0.14 + wgt * 0.07) : "0";
    const spec = c.card.spec;
    if (!c.card.paint && spec.serial && spec.printRun) this.after(0.4, () => this.stamp(c));
    else { this.say(c.card.label, this.nextHint()); this.busy = false; }
  }

  /** The serial is pressed into the card: the stamp comes down, lands, and lifts to show the number. */
  private stamp(c: CardObj) {
    const spec = c.card.spec;
    const cw = this.cw;
    const x = c.pose.x + cw * 0.27, y = c.pose.y - cw * 0.5;
    if (!this.stampEl) {
      this.stampEl = el("div", "position:absolute;left:0;top:0;width:66px;height:92px;margin:-90px -33px;pointer-events:none;opacity:0", this.stageEl);
      el("div", "position:absolute;left:21px;top:0;width:24px;height:40px;border-radius:12px 12px 4px 4px;background:linear-gradient(90deg,#2a1608,#7a4a22 35%,#c88a52 50%,#5a3214)", this.stampEl);
      el("div", "position:absolute;left:14px;top:36px;width:38px;height:22px;border-radius:3px;background:linear-gradient(90deg,#5e430a,#fff3bf 35%,#b8891f 70%,#5e430a)", this.stampEl);
      el("div", "position:absolute;left:0;top:56px;width:66px;height:30px;border-radius:4px;background:linear-gradient(90deg,#4a3408,#f6e3a0 32%,#b8891f 68%,#4a3408);box-shadow:0 14px 18px rgba(0,0,0,0.65),inset 0 -3px 0 rgba(0,0,0,0.35)", this.stampEl);
    }
    this.stampPose.x = x + 18; this.stampPose.y = y - 160; this.stampPose.o = 0; this.stampPose.s = 1.1;
    this.to(this.stampPose, { o: 1 }, 0.12);
    this.to(this.stampPose, { x, y, s: 1 }, 0.22, { delay: 0.1, ease: easeIn, done: () => {
      haptic("success"); stampPress();
      const text = c.card.finish === "black" ? "ONE OF ONE" : `${String(spec.serial).padStart(spec.printRun && spec.printRun >= 100 ? 3 : 2, "0")} / ${spec.printRun}`;
      const plate = el("div", `position:absolute;right:6.5%;top:2.4%;padding:${Math.max(3, cw * 0.012)}px ${Math.max(7, cw * 0.028)}px;border-radius:3px;background:linear-gradient(180deg,#0b0906,#1a1408);box-shadow:inset 0 1px 2px rgba(0,0,0,0.9),0 0 0 1px rgba(241,210,122,0.8),0 0 14px rgba(241,210,122,0.45);color:#f6dc7e;font:800 ${Math.max(10, Math.round(cw * 0.042))}px/1.1 var(--font-sans,system-ui);letter-spacing:0.12em;transform:translateZ(1.5px) scale(1.35);opacity:0;transition:transform 260ms cubic-bezier(.2,1.5,.4,1),opacity 120ms;backface-visibility:hidden;-webkit-backface-visibility:hidden`, c.el);
      plate.textContent = text;
      c.plate = plate;
      requestAnimationFrame(() => { plate.style.opacity = "1"; plate.style.transform = "translateZ(1.5px) scale(1)"; });
      c.pose.y += 6; this.to(c.pose, { y: c.pose.y - 6 }, 0.3, { ease: easeOut });
      this.to(this.stampPose, { y: y - 140, o: 0 }, 0.45, { delay: 0.16, ease: easeOut });
      this.say(c.card.label, `${text} · ${this.nextHint()}`);
      this.busy = false;
    } });
  }

  /** Slide the turned card to its spot at the front of the mat and bring up the next one. */
  private setAside() {
    const c = this.focus;
    if (!c || this.busy) return;
    const n = this.cards.length;
    const i = this.cards.indexOf(c);
    this.focus = null;
    c.faceShade.style.opacity = "0";
    this.to(this.dark, { v: 0 }, 0.4);
    this.glowEl.style.opacity = "0";
    const slotW = Math.min(this.cw * 0.27, (this.w - 32) / n);
    const x = this.w / 2 + (i - (n - 1) / 2) * (slotW + 8);
    this.to(c.pose, { x: x + this.w * 0.08, y: this.h * 0.805, z: 0, rx: 52, ry: 0, rz: (i - (n - 1) / 2) * 4, s: slotW / this.cw }, 0.5, { ease: easeInOut, done: () => cardTap(0.5) });
    this.next += 1;
    if (this.next >= n) { this.after(0.3, () => this.spread()); return; }
    this.setStage("stack");
    this.say("", "");
    this.after(0.25, () => this.reveal());
  }

  /** The end of the break: best card standing up front, the rest laid out on the mat. */
  private spread() {
    this.busy = true;
    const n = this.cards.length;
    const best = this.cards[n - 1];
    const rest = this.cards.slice(0, n - 1);
    this.to(this.dark, { v: 0 }, 0.4);
    if (best) this.to(best.pose, { x: this.w / 2, y: this.h * 0.37, z: 50, rx: 4, ry: 0, rz: 0, s: 0.8 }, 0.6, { ease: easeInOut });
    const slotW = Math.min(this.cw * 0.4, (this.w - 40) / Math.max(1, rest.length));
    rest.forEach((c, i) => {
      const mid = (rest.length - 1) / 2;
      this.to(c.pose, { x: this.w / 2 + (i - mid) * (slotW + 10), y: this.h * 0.75, z: 0, rx: 50, ry: 0, rz: (i - mid) * 4, s: slotW / this.cw }, 0.6, { delay: 0.05 * i, ease: easeInOut });
    });
    this.after(0.65, () => {
      settle(); haptic("success");
      this.focus = best ?? null;
      if (best) best.landed = true;
      this.say(best ? best.card.label : "", "Test pack. Nothing was added to your collection.");
      this.setStage("spread");
      this.busy = false;
    });
  }

  /* -------------------------------------------------------------- pointer */

  private overPack(x: number, y: number) {
    const r = this.packEl.getBoundingClientRect();
    return x >= r.left - 30 && x <= r.right + 30 && y >= r.top - 40 && y <= r.bottom + 20;
  }

  private onDown = (e: PointerEvent) => {
    if (this.dead) return;
    try { this.root.setPointerCapture(e.pointerId); } catch { /* ok */ }
    try { window.getSelection()?.removeAllRanges(); } catch { /* ok */ }
    this.drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, moved: false, onPack: this.stage === "pack" && this.overPack(e.clientX, e.clientY) };
    if (this.drag.onPack) crinkle(0.3);
  };

  private onMove = (e: PointerEvent) => {
    const d = this.drag;
    if (!d || d.id !== e.pointerId) return;
    d.x = e.clientX; d.y = e.clientY;
    const dx = d.x - d.x0, dy = d.y - d.y0;
    if (Math.hypot(dx, dy) > 8) d.moved = true;
    if (this.stage === "pack" && d.onPack && !this.busy && !this.tear.done) {
      if (Math.abs(dx) > 6 && this.tear.p < 0.02) this.tear.dir = dx > 0 ? 1 : -1;
      const p = clamp((Math.abs(dx) - 6) / (this.pwCss * 0.82), 0, 1);
      if (p > this.tear.p) {
        this.tear.p = p;
        this.setFlaps();
        if (p - this.lastTear > 0.05) { this.lastTear = p; tearBit(p); haptic("light"); }
      }
      if (p >= 0.97) { this.drag = null; this.finishRip(); }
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
      // a tear stays torn: once past halfway it finishes itself, otherwise it waits for the next pull
      if (this.tear.p > 0.5) this.autoTear();
      else if (!d.moved) this.say("Rip it open", "Put a finger on the pack and drag sideways across the top");
      return;
    }
    if (d.moved || this.busy) return;
    if (this.stage === "stack") this.reveal();
    else if (this.stage === "reveal" && this.focus?.landed) this.setAside();
  };

  /** Finish a tear that's past halfway on its own. */
  private autoTear() {
    if (this.tear.done) return;
    const tr = this.tear;
    const start = tr.p;
    const o = { p: start };
    this.busy = true;
    const steps = 6;
    for (let k = 1; k <= steps; k += 1) this.after(k * 0.03, () => { o.p = start + ((1 - start) * k) / steps; tr.p = o.p; this.setFlaps(); if (k % 2) tearBit(o.p); });
    this.after(steps * 0.03 + 0.02, () => { this.busy = false; this.finishRip(); });
  }

  /* --------------------------------------------------------------- public */

  /** Jump straight to the laid-out pull (Skip, and reduced motion). */
  skip() {
    if (this.stage === "spread") return;
    this.tweens = []; this.timers = [];
    this.fx.clear();
    this.packLive = false; this.tear.done = true; this.tear.fly = 1; this.flapB.style.display = "none"; this.emerge.style.display = "none"; this.packInside.style.opacity = "1";
    this.setFlaps();
    Object.assign(this.packPose, { x: this.w * 0.15, y: this.h * 0.63, z: -30, rx: 64, rz: -28, s: 0.4, o: 1 });
    if (this.stampEl) this.stampPose.o = 0;
    this.dark.v = 0; this.glowEl.style.opacity = "0"; this.hover.v = 0;
    for (const c of this.cards) { c.pose.o = 1; c.pose.ry = 0; c.landed = true; c.flipping = false; }
    this.next = this.cards.length; this.focus = null; this.busy = false;
    this.renderPack(0, 0, this.t);
    this.spread();
  }

  /** Stop everything and give the canvases back. */
  destroy() {
    this.dead = true;
    cancelAnimationFrame(this.raf);
    const { root } = this;
    this.unguard();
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
  debugTear(p: number, dir = 1) { if (this.stage === "pack") { this.tear.dir = dir; this.tear.p = clamp(p, 0, 1); this.setFlaps(); } }
  debugRip() { if (this.stage === "pack") this.finishRip(); }
  debugTap() { if (this.busy) return; if (this.stage === "stack") this.reveal(); else if (this.stage === "reveal" && this.focus?.landed) this.setAside(); }
  debugStage() { return this.stage; }
}
