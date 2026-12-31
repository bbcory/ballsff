/**
 * Jump In — drawing one frame of a down on a 2D canvas. Reads the sim, changes
 * nothing. Field and ring colors are fixed (a canvas can't use the app's theme
 * tokens); jerseys use the two teams' own colors.
 */
import { called } from "@/lib/rebuild/called";
import { againstWhite } from "@/lib/rebuild/team-colors";
import { FIELD_W } from "@/lib/rebuild/play/design";
import { ABILITY } from "@/lib/rebuild/play/stars";
import type { Ent, PlaySim, Ring } from "@/lib/rebuild/play/sim";

export interface View {
  /** Canvas size in CSS pixels. */
  w: number;
  h: number;
  /** Pixels per yard. */
  s: number;
  /** World yard (past the line) shown at the anchor row. */
  camY: number;
  /** Where on the screen the camera row sits, 0 top … 1 bottom. */
  anchor: number;
  /** Pixels from the left edge of the canvas to the sideline (the apron outside the field). */
  ox?: number;
}

/** The whole frame is drawn turned around (the defense's view): words are turned back so they read. */
let FLIP = false;
function txt(c: CanvasRenderingContext2D, text: string, x: number, y: number) {
  if (!FLIP) return c.fillText(text, x, y);
  c.save();
  c.translate(x, y);
  c.rotate(Math.PI);
  c.fillText(text, 0, 0);
  c.restore();
}

/** Yards of apron drawn outside each sideline (benches, chains). */
export const APRON = 1.7;
/** Fit a view to a canvas width: the field plus an apron on each side. */
export function fitView(v: View, w: number, h: number) {
  v.w = w;
  v.h = h;
  v.s = w / (FIELD_W + APRON * 2);
  v.ox = APRON * v.s;
}

export interface Kit {
  /** Offense: jersey and trim. */
  oc: string;
  oc2: string;
  /** Defense: trim color (white jerseys). */
  dc: string;
  /** End-zone paint. */
  ez: string;
  ezName: string;
  /** Midfield logo (home team): color and letters. */
  mid?: { c: string; ab: string } | undefined;
  /** Letters for the helmets: yours, then theirs. */
  abs?: [string | undefined, string | undefined] | undefined;
  /** The offense's own end zone. */
  own?: { c: string; name: string } | undefined;
  /** You're on defense: your colors (oc, oc2) go on the defense and the offense wears the white set. */
  swap?: boolean | undefined;
}

export interface Overlay {
  /** Career: the one man the person is playing (a ring and a pointer stay on him), and his next cut. */
  me?: string | undefined;
  /** His takeover is on: its emblem, painted on the ground under him. */
  under?: { key: string; canvas: HTMLCanvasElement; color: string } | undefined;
  /** It has just come on: the move he makes of it before this snap (comes-on.ts). */
  comes?: string | undefined;
  /** That move is being shown on its own, between downs, with the camera on him (career/nfl/engine/takeover-on.tsx). */
  star?: boolean | undefined;
  /** Career, the game is over: how they take it (last-whistle.ts). */
  last?: import("./last-whistle").LastWhistle | null | undefined;
  cut?: { x: number; y: number; eta: number } | null | undefined;
  /** Slingshot: where the throw is aimed (yards), its kind and how settled the aim is (0–1). */
  aim?: { x: number; y: number; kind: "bullet" | "touch" | "lob"; settle: number; /** Free aim: nobody is locked on, the ball goes right here. */ free?: boolean; pull: [number, number, number, number]; /** Receiver the throw is locked onto, if any. */ on?: string | null } | undefined;
  /** Seconds since the screen opened (for small animations). */
  clock: number;
  /** Camera shake in pixels. */
  shake: number;
  /** Zoom punch on a big hit or a score, 0–1 (the picture pushes in around the ball; touches are not affected). */
  punch?: number | undefined;
  /** The ball pressed together in his hands (0 to 1). */
  squeeze?: number | undefined;
  /** Seconds that have really passed since the last picture, also while the game stands still. */
  wall?: number | undefined;
  /** A wash of color over the whole field that fades out (a touchdown in the scoring team's color, a turnover). */
  wash?: { color: string; a: number } | undefined;
  /** First-down marker, yards past the line (0 = none). */
  toGo: number;
  /** Effects to draw on top of the play. */
  fx?: Fx | undefined;
  /** Whose eyes this is: on defense the routes and the open/covered rings are not shown (that's the offense's information). */
  side?: "o" | "d" | undefined;
  /** No routes or names: the play hasn't been called yet. */
  plain?: boolean | undefined;
  /** Everybody in the stands is on their feet, for as long as it is on (career: his last home game). */
  ovation?: boolean | undefined;
  /** The tunnel he goes into then (pregame/way-out.ts). */
  out?: import("./pregame/way-out").WayOut | undefined;
  /** A kick: nobody of the made-up down gets the ring of a man with a job (its "passer" is the kicker, who runs off it). */
  noRing?: boolean | undefined;
  /** A kick by hand in the air, 0 to 1: the ball up to twice its size, with a bright trail, so it reads against the stands. */
  kickBall?: number | undefined;
  /** Turn the field around so the offense comes down the screen at you (the defense's view). */
  flip?: boolean | undefined;
}

const RING: Record<Ring, string> = { 0: "#f04a4a", 1: "#f5c542", 2: "#3ddc84" };
const GRASS_A = "#2f7d43";
const GRASS_B = "#2a733d";
const LINE = "rgba(255,255,255,0.78)";

export const toScreen = (v: View, x: number, y: number): [number, number] => [(v.ox ?? 0) + x * v.s, v.h * v.anchor - (y - v.camY) * v.s];
export const toWorld = (v: View, px: number, py: number): [number, number] => [(px - (v.ox ?? 0)) / v.s, v.camY + (v.h * v.anchor - py) / v.s];

function dark(hex: string, k: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c * k)));
  return `rgb(${f((n >> 16) & 255)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
/** How far apart two colors look (0 same … ~1.7 opposite). */
export function colorGap(a: string, b: string): number {
  const p = (h: string) => {
    const n = parseInt(h.replace("#", ""), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255] as const;
  };
  const [x, y] = [p(a), p(b)];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]) / 255;
}
function lum(hex: string): number {
  const n = parseInt(hex.replace("#", ""), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

/** A speckle tile laid over the grass so it doesn't look like flat paint (made once). */
let grain: HTMLCanvasElement | null = null;
function grainTile(): HTMLCanvasElement | null {
  if (grain || typeof document === "undefined") return grain;
  const t = document.createElement("canvas");
  t.width = t.height = 96;
  const g = t.getContext("2d");
  if (!g) return null;
  // Fixed pattern (no randomness needed at draw time): a cheap hash per cell.
  for (let y = 0; y < 96; y += 2)
    for (let x = 0; x < 96; x += 2) {
      const h = (Math.imul(x * 7919 + y * 104729, 2654435761) >>> 0) / 4294967296;
      if (h < 0.5) continue;
      g.fillStyle = h > 0.86 ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.05)";
      g.fillRect(x, y, 2, h > 0.93 ? 4 : 2);
    }
  grain = t;
  return t;
}

function field(c: CanvasRenderingContext2D, v: View, sim: PlaySim, kit: Kit, toGo: number) {
  const los = sim.o.los;
  const ox = v.ox ?? 0;
  const fw = FIELD_W * v.s;
  // Absolute yard (0 = own goal line) for a world row.
  const top = toWorld(v, 0, 0)[1] + los;
  const bottom = toWorld(v, 0, v.h)[1] + los;
  const yOf = (yd: number) => toScreen(v, 0, yd - los)[1];
  // Outside the field: the apron, then the wall and the stands past each end line.
  c.fillStyle = "#1b4f2b";
  c.fillRect(0, 0, v.w, v.h);
  // Mowed stripes.
  for (let yd = Math.max(0, Math.floor(bottom / 5) * 5 - 5); yd < Math.min(100, top + 5); yd += 5) {
    c.fillStyle = Math.floor(yd / 5) % 2 === 0 ? GRASS_A : GRASS_B;
    c.fillRect(ox, yOf(yd + 5), fw, 5 * v.s + 1);
  }
  // End zones: team paint, diagonal hatching, the name in block letters.
  for (const far of [true, false]) {
    const y0 = yOf(far ? 110 : 0);
    const hgt = 10 * v.s;
    if (y0 > v.h || y0 + hgt < 0) continue;
    const col = far ? kit.ez : (kit.own?.c ?? kit.oc);
    c.fillStyle = col;
    c.fillRect(ox, y0, fw, hgt + 1);
    c.save();
    c.beginPath();
    c.rect(ox, y0, fw, hgt);
    c.clip();
    c.strokeStyle = lum(col) > 0.6 ? "rgba(0,0,0,0.1)" : "rgba(255,255,255,0.1)";
    c.lineWidth = v.s * 0.9;
    for (let x = -hgt; x < fw + hgt; x += v.s * 2.6) {
      c.beginPath();
      c.moveTo(ox + x, y0 + hgt);
      c.lineTo(ox + x + hgt, y0);
      c.stroke();
    }
    c.restore();
    c.fillStyle = lum(col) > 0.6 ? "rgba(0,0,0,0.75)" : "rgba(255,255,255,0.92)";
    c.font = `900 ${Math.round(v.s * 4.2)}px system-ui, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    const name = (far ? kit.ezName : (kit.own?.name ?? "")).toUpperCase();
    const tw = c.measureText(name).width;
    c.save();
    c.translate(ox + fw / 2, y0 + hgt / 2);
    if (tw > fw * 0.86) c.scale((fw * 0.86) / tw, 1);
    txt(c, name, 0, 2);
    c.restore();
  }
  // Midfield logo.
  const my = yOf(50);
  if (kit.mid && my > -v.s * 6 && my < v.h + v.s * 6) {
    c.fillStyle = kit.mid.c;
    c.globalAlpha = 0.55;
    c.beginPath();
    c.arc(ox + fw / 2, my, v.s * 4.6, 0, Math.PI * 2);
    c.fill();
    c.globalAlpha = 1;
    c.strokeStyle = "rgba(255,255,255,0.7)";
    c.lineWidth = 2;
    c.stroke();
    c.fillStyle = lum(kit.mid.c) > 0.6 ? "rgba(0,0,0,0.7)" : "rgba(255,255,255,0.9)";
    c.font = `900 ${Math.round(v.s * 3.2)}px system-ui, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    txt(c, kit.mid.ab, ox + fw / 2, my + 1);
  }
  // Grass grain over the playing surface.
  const tile = grainTile();
  if (tile) {
    const pat = c.createPattern(tile, "repeat");
    if (pat) {
      c.save();
      c.translate(0, (v.camY * v.s) % 96);
      c.fillStyle = pat;
      c.fillRect(ox, -96, fw, v.h + 192);
      c.restore();
    }
  }
  // Yard lines, hashes, numbers with arrows toward the nearer goal.
  c.strokeStyle = LINE;
  c.textAlign = "center";
  c.textBaseline = "middle";
  for (let yd = Math.max(0, Math.ceil(bottom)); yd <= Math.min(100, Math.floor(top)); yd++) {
    const y = Math.round(yOf(yd)) + 0.5;
    if (yd % 5 === 0) {
      c.lineWidth = yd === 0 || yd === 100 ? 4 : 1.3;
      c.strokeStyle = yd === 0 || yd === 100 ? "#ffffff" : LINE;
      c.beginPath();
      c.moveTo(ox, y);
      c.lineTo(ox + fw, y);
      c.stroke();
      if (yd % 10 === 0 && yd > 0 && yd < 100) {
        const text = String(yd <= 50 ? yd : 100 - yd);
        c.fillStyle = "rgba(255,255,255,0.62)";
        c.font = `800 ${Math.round(v.s * 2.5)}px system-ui, sans-serif`;
        for (const nx of [6, FIELD_W - 6]) {
          txt(c, text, ox + nx * v.s, y);
          if (yd !== 50) {
            const up = yd > 50 ? -1 : 1; // toward the nearer goal line (down the screen for our own half)
            const ax = ox + nx * v.s + (nx < 20 ? -1 : 1) * v.s * 2.3;
            c.beginPath();
            c.moveTo(ax, y + up * v.s * 0.9);
            c.lineTo(ax - v.s * 0.45, y + up * v.s * 0.1);
            c.lineTo(ax + v.s * 0.45, y + up * v.s * 0.1);
            c.fill();
          }
        }
      }
    } else {
      c.lineWidth = 1;
      c.strokeStyle = LINE;
      for (const hx of [0.7, FIELD_W * 0.38, FIELD_W * 0.62, FIELD_W - 0.7]) {
        c.beginPath();
        c.moveTo(ox + hx * v.s - 3.5, y);
        c.lineTo(ox + hx * v.s + 3.5, y);
        c.stroke();
      }
    }
  }
  // Line of scrimmage and the first-down line (each with its marker on the sideline).
  const mark = (yd: number, col: string, text: string) => {
    const y = Math.round(yOf(yd)) + 0.5;
    c.lineWidth = 2.5;
    c.strokeStyle = col;
    c.beginPath();
    c.moveTo(ox, y);
    c.lineTo(ox + fw, y);
    c.stroke();
    c.fillStyle = col;
    c.beginPath();
    c.roundRect(ox - v.s * 1.5, y - v.s * 0.9, v.s * 1.3, v.s * 1.8, 3);
    c.fill();
    c.fillStyle = "#101418";
    c.font = `800 ${Math.round(v.s * 0.95)}px system-ui, sans-serif`;
    txt(c, text, ox - v.s * 0.85, y + 0.5);
  };
  mark(los, "rgba(90,170,255,0.95)", "");
  if (toGo > 0 && los + toGo < 100) mark(los + toGo, "rgba(255,214,64,0.98)", "1");
  // Sidelines, end lines, pylons, goalposts.
  c.strokeStyle = "#ffffff";
  c.lineWidth = Math.max(3, v.s * 0.4);
  c.strokeRect(ox, yOf(110), fw, 120 * v.s);
  for (const gy of [0, 100, -10, 110])
    for (const gx of [0, FIELD_W]) {
      c.fillStyle = "#ff7a1a";
      c.fillRect(ox + gx * v.s - v.s * 0.28, yOf(gy) - v.s * 0.28, v.s * 0.56, v.s * 0.56);
    }
  for (const far of [true, false]) {
    const gy = yOf(far ? 110 : -10);
    if (gy < -20 || gy > v.h + 20) continue;
    const cx = ox + fw / 2;
    const half = v.s * 3.1;
    c.strokeStyle = "#ffd21f";
    c.lineWidth = Math.max(3, v.s * 0.35);
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(cx - half, gy);
    c.lineTo(cx + half, gy);
    c.moveTo(cx, gy);
    c.lineTo(cx, gy + (far ? -1 : 1) * v.s * 1.4);
    c.stroke();
    c.fillStyle = "#ffd21f";
    for (const sx of [-half, half]) {
      c.beginPath();
      c.arc(cx + sx, gy, v.s * 0.32, 0, Math.PI * 2);
      c.fill();
    }
  }
  // Benches on the aprons between the 30s: your team on the left, theirs on the right.
  for (let yd = 32; yd <= 68; yd += 1.6) {
    const y = yOf(yd);
    if (y < -5 || y > v.h + 5) continue;
    for (const [bx, col] of [
      [ox - v.s * 0.85, kit.oc],
      [ox + fw + v.s * 0.85, kit.dc],
    ] as const) {
      c.fillStyle = col;
      c.beginPath();
      c.arc(bx, y, v.s * 0.42, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = "rgba(0,0,0,0.4)";
      c.lineWidth = 1;
      c.stroke();
    }
  }
  // Stands past the end lines: rows of fans in both teams' colors.
  for (const far of [true, false]) {
    const edge = yOf(far ? 111.2 : -11.2);
    if (far ? edge < -2 : edge > v.h + 2) continue;
    const dir = far ? -1 : 1;
    c.fillStyle = "#23262d";
    c.fillRect(0, far ? 0 : edge, v.w, far ? edge : v.h - edge);
    const cols = [kit.ez, kit.oc, "#d9dde3", "#2b2f37", kit.dc];
    const step = v.s * 1.15;
    for (let r = 0; r < 14; r++) {
      const y = edge + dir * (r + 0.7) * step;
      if (y < -step || y > v.h + step) break;
      for (let x = (r % 2) * step * 0.5; x < v.w; x += step) {
        const h = (Math.imul((Math.round(x / step) + 3) * 7919 + (r + (far ? 0 : 50)) * 104729, 2654435761) >>> 0) / 4294967296;
        c.fillStyle = cols[Math.floor(h * cols.length)] as string;
        c.beginPath();
        c.arc(x, y, step * 0.33, 0, Math.PI * 2);
        c.fill();
      }
    }
  }
}

/** Stadium lights: the corners fall off a little so the middle of the field pops. */
function lights(c: CanvasRenderingContext2D, v: View) {
  const g = c.createRadialGradient(v.w / 2, v.h * 0.5, v.h * 0.3, v.w / 2, v.h * 0.5, v.h * 0.85);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(0,0,0,0.3)");
  c.fillStyle = g;
  c.fillRect(0, 0, v.w, v.h);
}

// ---------------------------------------------------------------- effects

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  color: string;
  kind: "turf" | "spark" | "confetti" | "ring" | "flash";
}

/**
 * Small effects that sit on top of a down: turf kicked up on cuts and tackles,
 * a flash on a catch, confetti on a touchdown, the ball's trail. Purely for
 * show: it reads positions and never touches the play.
 */
/** Career: the words to flash when a badge fires, by "perk:player id". Empty outside a career game. */
export const PERK_TAGS: Record<string, string> = {};
/** Career: what a press did, in a word or two. `at`: his own man, or the player id in the event's second or third part. */
interface Callout {
  text: string | Record<string, string>;
  at: "me" | "x" | "y";
  big?: boolean;
}
const CALLOUT: Record<string, Callout | undefined> = {
  cut: { text: { perfect: "ON TIME", fake: "HEAD FAKE" }, at: "me" },
  step: { text: "GOT A STEP", at: "x" },
  stuck: { text: "HE STAYED ON YOU", at: "x" },
  lean: { text: "HE BIT", at: "y" },
  call: { text: "CALLING FOR IT", at: "x" },
  fit: { text: { "2": "LOCKED UP", "1": "GOT A PIECE" }, at: "me" },
  pancake: { text: "PANCAKE", at: "x", big: true },
  chop: { text: "TOOK HIS LEGS", at: "x", big: true },
  sold: { text: "HE'S CHASING YOU", at: "x" },
  whiff: { text: "TOO EARLY", at: "me" },
  won: { text: "BEAT HIM", at: "x", big: true },
  stuffed: { text: "STUFFED", at: "x" },
  jumpgo: { text: "JUMPED IT", at: "x" },
  burned: { text: "HE KEPT GOING", at: "x" },
  read: { text: { right: "RIGHT READ", wrong: "WRONG READ" }, at: "me" },
};

export class Fx {
  bits: Bit[] = [];
  /** Words that float up from a player (a star's ability showing up). */
  tags: { id: string; text: string; life: number; plain?: boolean; /** His takeover's name: the only word over him while it is there. */ take?: boolean }[] = [];
  /** A player mid-move the engine reported (a leaping, diving or one-handed catch): drawn for a beat. */
  acts = new Map<string, { kind: string; life: number; max: number }>();
  trail: [number, number, number][] = [];
  /** Where a runner at full speed has just been: drawn as streaks behind him. */
  streaks: { x: number; y: number; dx: number; dy: number; life: number }[] = [];
  private streakT = 0;
  private n = 0;
  /** A cheap repeating sequence (looks random; no need for real randomness in effects). */
  private r() {
    this.n = (Math.imul(this.n + 0x9e3779b9, 2654435761) >>> 0) % 100003;
    return this.n / 100003;
  }
  burst(kind: Bit["kind"], x: number, y: number, count: number, colors: string[], speed: number, life: number, size = 0.22) {
    for (let i = 0; i < count; i++) {
      const a = this.r() * Math.PI * 2;
      const sp = speed * (0.35 + this.r() * 0.75);
      this.bits.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life, max: life * (0.6 + this.r() * 0.5), size: size * (0.7 + this.r() * 0.7), color: colors[Math.floor(this.r() * colors.length)] as string, kind });
    }
    if (this.bits.length > 400) this.bits.splice(0, this.bits.length - 400);
  }
  /** Cameras going off in the stands along both sidelines, near the play. */
  flashes(y: number, count: number) {
    for (let i = 0; i < count; i++) {
      const left = this.r() < 0.5;
      const max = 0.16 + this.r() * 0.12;
      // A flash waits its turn: it is not drawn until its life drops to `max`.
      this.bits.push({ x: left ? -APRON * (0.25 + this.r() * 0.7) : FIELD_W + APRON * (0.25 + this.r() * 0.7), y: y + (this.r() - 0.5) * 46, vx: 0, vy: 0, life: max + this.r() * 1.3, max, size: 0.3 + this.r() * 0.3, color: "#ffffff", kind: "flash" });
    }
  }
  ring(x: number, y: number, color: string, life = 0.45) {
    this.bits.push({ x, y, vx: 0, vy: 0, life, max: life, size: 1, color, kind: "ring" });
  }
  /** React to something the sim reported. */
  on(event: string, sim: PlaySim, kit: Kit) {
    const b = sim.ball;
    const turf = ["#3f9a55", "#2a6a39", "#8a6a3a"];
    if (event.startsWith("star:")) {
      const e = sim.byId.get(event.slice(5));
      if (e?.ab) {
        this.ring(e.x, e.y, "#ffd21f", 0.7);
        this.burst("spark", e.x, e.y, 12, ["#ffd21f", "#fff3b0"], 7, 0.5, 0.15);
        this.tags.push({ id: e.id, text: ABILITY[e.ab].name.toUpperCase(), life: 1.5 });
      }
    } else if (event.startsWith("catch:")) {
      const [, kind = "", id = ""] = event.split(":");
      const e = sim.byId.get(id);
      const text = CATCH_TEXT[kind];
      if (e && text) {
        const life = kind === "dive" ? 0.7 : 0.5;
        this.acts.set(id, { kind, life, max: life });
        // (A perfect ball already has its words over him: one label at a time.)
        if (text[0] && !this.tags.some((t) => t.id === id && t.text === "PERFECT BALL")) this.tags.push({ id, text: text[0], life: 1.2, plain: true });
        if (kind === "dive") this.burst("turf", e.x, e.y, 12, turf, 6, 0.5);
        if (kind === "jump" || kind === "traffic") this.burst("spark", e.x, e.y, 8, ["#ffffff", "#ffe27a"], 6, 0.3, 0.14);
        if (kind === "toe") this.ring(e.x, e.y, "#ffffff", 0.6);
      }
    } else if (event.startsWith("perk:")) {
      // Career: one of the person's own badges just mattered (the screen lists which ones are his in PERK_TAGS).
      const [, k = "", id = ""] = event.split(":");
      const text = PERK_TAGS[`${k}:${id}`];
      const e = sim.byId.get(id);
      if (text && e && !this.tags.some((t) => t.id === id && t.text === text)) {
        this.tags.push({ id, text, life: 1.6 });
        this.ring(e.x, e.y, "#ffd21f", 0.6);
      }
    } else if (event.startsWith("placed:")) {
      const [, how = "", id = ""] = event.split(":");
      const e = sim.byId.get(id);
      this.tags.push({ id, text: how === "2" ? "PERFECT BALL" : "GOOD BALL", life: 1.4, plain: how !== "2" });
      if (e && how === "2") {
        this.ring(e.x, e.y, "#ffd21f", 0.7);
        this.burst("spark", e.x, e.y, 16, ["#ffd21f", "#fff3b0"], 8, 0.5, 0.16);
      }
    } else if (event.startsWith("shook:") || event.startsWith("jumped:") || event.startsWith("jam:")) {
      // The route battle, said out loud: who won the break (or the press at the line), over the man it happened to.
      const [kind, wr = "", cb = ""] = event.split(":");
      const d = sim.byId.get(cb);
      if (kind === "shook") {
        this.tags.push({ id: wr, text: "SHOOK HIM", life: 1.1, plain: true });
        if (d) this.burst("turf", d.x, d.y, 8, turf, 5, 0.4);
      } else if (kind === "jumped" && d) this.tags.push({ id: cb, text: "SITTING ON IT", life: 1.1, plain: true });
      // (Receiver against corner has its own words for it: jam:<him>:<corner>:hit or :miss.)
      else if (kind === "jam" && !cb) this.tags.push({ id: wr, text: "JAMMED", life: 0.9, plain: true });
    } else if (CALLOUT[event.split(":")[0] as string] !== undefined && sim.userOff !== null || (sim.solo !== null && CALLOUT[event.split(":")[0] as string] !== undefined)) {
      // Career: how the thing he just pressed went, over the man it happened to.
      const [kind = "", x = "", y = ""] = event.split(":");
      const mine = sim.userOff ?? sim.solo ?? "";
      const words = CALLOUT[kind] as Callout;
      const text = typeof words.text === "string" ? words.text : words.text[x];
      const id = words.at === "me" ? mine : words.at === "x" ? x : y;
      const e = sim.byId.get(id);
      if (text && e) {
        this.tags = this.tags.filter((t) => t.id !== id || !t.plain);
        this.tags.push({ id, text, life: 1.1, plain: !words.big });
        if (words.big) (this.ring(e.x, e.y, "#ffd21f", 0.5), this.burst("turf", e.x, e.y, 8, turf, 5, 0.4));
      }
    } else if (event === "catch") {
      this.ring(b.x, b.y, "#ffffff");
      if (b.y > 15) this.flashes(b.y, 10);
    }
    else if (event === "juke" || event === "ankles") this.burst("turf", b.x, b.y, 7, turf, 5, 0.4);
    else if (event === "truck" || event === "broken") this.burst("spark", b.x, b.y, 10, ["#ffffff", "#ffe27a"], 8, 0.35, 0.16);
    else if (event === "dive") this.burst("turf", b.x, b.y, 10, turf, 6, 0.5);
    else if (event === "sack" || event === "pick" || event === "fumble") {
      this.burst("spark", sim.qb.x, sim.qb.y, 14, ["#ffffff", "#ff6b5a"], 9, 0.45, 0.18);
      this.ring(event === "sack" ? sim.qb.x : b.x, event === "sack" ? sim.qb.y : b.y, "#ffffff", 0.5);
      this.flashes(b.y, 14);
    }
    else if (event === "pass" || event === "run") {
      // Tackled: turf where he went down.
      this.burst("turf", b.x, b.y, 12, turf, 6, 0.5);
    } else if (event === "td") {
      for (let i = 0; i < 5; i++) this.burst("confetti", b.x + (this.r() - 0.5) * 16, b.y + this.r() * 4, 22, [kit.oc, kit.oc2, "#ffffff", "#ffd21f"], 9, 1.6, 0.3);
      this.ring(b.x, b.y, "#ffd21f", 0.8);
      this.flashes(b.y, 40);
    }
  }
  step(dt: number, sim: PlaySim) {
    // Speed streaks: a ball carrier (or a returner) at full tilt leaves a few behind him.
    const run = sim.phase === "run" || sim.phase === "ret" ? sim.carrier() : undefined;
    this.streakT -= dt;
    if (run && !sim.result) {
      const sp = Math.hypot(run.vx, run.vy);
      if (sp > 6.2 && this.streakT <= 0) {
        this.streakT = 0.035;
        const side = (this.r() - 0.5) * 1.5;
        this.streaks.push({ x: run.x + (-run.vy / sp) * side, y: run.y + (run.vx / sp) * side, dx: -run.vx / sp, dy: -run.vy / sp, life: 0.28 });
        if (this.streaks.length > 26) this.streaks.shift();
      }
    }
    for (const k of this.streaks) k.life -= dt;
    this.streaks = this.streaks.filter((k) => k.life > 0);
    for (const p of this.bits) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.9;
      p.vy = p.vy * 0.9 - (p.kind === "confetti" ? 2.2 * dt : 0);
    }
    this.bits = this.bits.filter((p) => p.life > 0);
    for (const [id, a] of this.acts) {
      a.life -= dt;
      if (a.life <= 0) this.acts.delete(id);
    }
    for (const t of this.tags) t.life -= dt;
    this.tags = this.tags.filter((t) => t.life > 0);
    if (sim.ball.air) {
      this.trail.push([sim.ball.x, sim.ball.y, sim.ball.z]);
      if (this.trail.length > 14) this.trail.shift();
    } else if (this.trail.length) this.trail.shift();
  }
  draw(c: CanvasRenderingContext2D, v: View) {
    c.lineCap = "round";
    for (const k of this.streaks) {
      const [sx, sy] = toScreen(v, k.x, k.y);
      const [ex, ey] = toScreen(v, k.x + k.dx * 2.1, k.y + k.dy * 2.1);
      c.globalAlpha = Math.min(1, k.life / 0.28) * 0.5;
      c.strokeStyle = "#ffffff";
      c.lineWidth = Math.max(1, v.s * 0.13);
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(ex, ey);
      c.stroke();
    }
    c.lineCap = "butt";
    for (const p of this.bits) {
      // Not its turn yet (a camera flash waiting to go off).
      if (p.kind === "flash" && p.life > p.max) continue;
      const [px, py] = toScreen(v, p.x, p.y);
      const k = Math.max(0, p.life / p.max);
      c.globalAlpha = Math.min(1, k * 1.4);
      if (p.kind === "flash") {
        // A four-point twinkle with a soft halo.
        const r = v.s * p.size * (0.6 + k * 1.6);
        c.fillStyle = "rgba(255,255,255,0.35)";
        c.beginPath();
        c.arc(px, py, r * 1.5, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#ffffff";
        c.beginPath();
        c.moveTo(px, py - r * 2.2);
        c.quadraticCurveTo(px, py, px + r * 2.2, py);
        c.quadraticCurveTo(px, py, px, py + r * 2.2);
        c.quadraticCurveTo(px, py, px - r * 2.2, py);
        c.quadraticCurveTo(px, py, px, py - r * 2.2);
        c.fill();
      } else if (p.kind === "ring") {
        c.strokeStyle = p.color;
        c.lineWidth = 3 * k + 1;
        c.beginPath();
        c.arc(px, py, v.s * (1 + (1 - k) * 3.2), 0, Math.PI * 2);
        c.stroke();
      } else if (p.kind === "confetti") {
        c.fillStyle = p.color;
        c.save();
        c.translate(px, py);
        c.rotate(p.life * 9 + p.size * 40);
        c.fillRect(-v.s * p.size, -v.s * p.size * 0.45, v.s * p.size * 2, v.s * p.size * 0.9);
        c.restore();
      } else {
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(px, py, v.s * p.size * (p.kind === "spark" ? k : 1), 0, Math.PI * 2);
        c.fill();
      }
    }
    c.globalAlpha = 1;
  }
}

function routes(c: CanvasRenderingContext2D, v: View, sim: PlaySim) {
  c.lineJoin = "round";
  c.lineCap = "round";
  // A run: the path to the handoff and where it's designed to hit.
  const run = sim.runPath();
  if (run.length > 1) {
    c.strokeStyle = "rgba(255,226,89,0.95)";
    c.fillStyle = c.strokeStyle;
    c.lineWidth = 3.5;
    c.beginPath();
    run.forEach(([x, y], i) => {
      const [px, py] = toScreen(v, x, y);
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    });
    c.stroke();
    const [ax, ay] = toScreen(v, ...(run[run.length - 2] as [number, number]));
    const [bx, by] = toScreen(v, ...(run[run.length - 1] as [number, number]));
    const ang = Math.atan2(by - ay, bx - ax);
    c.beginPath();
    c.moveTo(bx + Math.cos(ang) * 9, by + Math.sin(ang) * 9);
    c.lineTo(bx + Math.cos(ang + 2.5) * 9, by + Math.sin(ang + 2.5) * 9);
    c.lineTo(bx + Math.cos(ang - 2.5) * 9, by + Math.sin(ang - 2.5) * 9);
    c.fill();
  }
  // Motion: a dotted line from where he lines up to where he'll be at the snap.
  if (sim.mover && sim.motion) {
    const [ax, ay] = toScreen(v, sim.mover.sx, sim.mover.sy);
    const [bx, by] = toScreen(v, sim.motion.to[0], sim.motion.to[1]);
    c.strokeStyle = "rgba(120,200,255,0.95)";
    c.lineWidth = 2.5;
    c.setLineDash([3, 5]);
    c.beginPath();
    c.moveTo(ax, ay);
    c.lineTo(bx, by);
    c.stroke();
    c.setLineDash([]);
    c.fillStyle = "rgba(120,200,255,0.95)";
    c.beginPath();
    c.arc(bx, by, 4, 0, Math.PI * 2);
    c.fill();
  }
  // Blockers: a short bar in front of each one.
  for (const r of sim.skill) {
    if (r === sim.runner || sim.targets.includes(r)) continue;
    const [px, py] = toScreen(v, r.x, r.y + 1.6);
    c.strokeStyle = "rgba(255,255,255,0.75)";
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(px, py + v.s * 1.1);
    c.lineTo(px, py);
    c.moveTo(px - 6, py);
    c.lineTo(px + 6, py);
    c.stroke();
  }
  for (const r of sim.targets) {
    const path = sim.routePath(r);
    if (path.length < 2) continue;
    const first = r.role === sim.o.play.read;
    c.strokeStyle = first ? "rgba(255,226,89,0.95)" : "rgba(255,255,255,0.75)";
    c.lineWidth = first ? 3 : 2;
    c.beginPath();
    path.forEach(([x, y], i) => {
      const [px, py] = toScreen(v, x, y);
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    });
    c.stroke();
    // Arrow head (or a stop bar for a sit-down route).
    const [ax, ay] = toScreen(v, ...(path[path.length - 2] as [number, number]));
    const [bx, by] = toScreen(v, ...(path[path.length - 1] as [number, number]));
    const ang = Math.atan2(by - ay, bx - ax);
    c.fillStyle = c.strokeStyle;
    c.beginPath();
    if (sim.routes[r.role as keyof typeof sim.routes]?.end === "sit") c.arc(bx, by, 4, 0, Math.PI * 2);
    else {
      c.moveTo(bx + Math.cos(ang) * 7, by + Math.sin(ang) * 7);
      c.lineTo(bx + Math.cos(ang + 2.5) * 7, by + Math.sin(ang + 2.5) * 7);
      c.lineTo(bx + Math.cos(ang - 2.5) * 7, by + Math.sin(ang - 2.5) * 7);
    }
    c.fill();
  }
}

const GLOVE = "#f1f2f4";

/** The direction each player is drawn facing: it eases toward where he's really facing so nobody snaps around. */
const facing = new WeakMap<Ent, number>();

/** A takeover's name waits until its picture is over (take-show.ts), and stands this long (seconds). */
export const TAG_WAITS = 1.3;
/** Seconds one of those pictures stands. (Here and not there: that file brings the 3D along.) */
export const SHOWS = 0.65;

/** What the screen says for each kind of catch ("" = the move is drawn but needs no words). */
const CATCH_TEXT: Record<string, [string]> = { dive: ["DIVING CATCH"], jump: ["GOES UP AND GETS IT"], onehand: ["ONE HAND"], toe: ["TOES IN"], traffic: ["IN TRAFFIC"], stride: [""] };

function figure(c: CanvasRenderingContext2D, v: View, e: Ent, kit: Kit, clock: number, hasBall: boolean, cele = false, act?: { kind: string; life: number; max: number }) {
  const [px0, py0] = toScreen(v, e.x, e.y);
  // 0 → 1 through the move.
  const at = act ? 1 - act.life / act.max : 0;
  const leap = act && (act.kind === "jump" || act.kind === "traffic" || act.kind === "onehand") ? Math.sin(at * Math.PI) * v.s * (act.kind === "jump" ? 1.1 : 0.6) : 0;
  const hop = cele ? Math.abs(Math.sin(clock * 9 + e.sx)) * v.s * 0.5 : leap;
  const px = px0;
  const py = py0 - hop;
  let face = facing.get(e) ?? e.dir;
  face += ((((e.dir - face) % (Math.PI * 2)) + Math.PI * 3) % (Math.PI * 2) - Math.PI) * 0.22;
  facing.set(e, face);
  if (py < -40 || py > v.h + 40) return;
  const big = e.role.startsWith("OL") || e.role.startsWith("DL");
  const R = v.s * (big ? 1.3 : 1.14);
  const off = e.side === "o";
  const col = kit.swap ? !off : off;
  const jersey = col ? kit.oc : "#f4f5f7";
  const trim = col ? kit.oc2 : kit.dc;
  const pants = col ? (lum(kit.oc2) > 0.75 ? "#e9eaee" : dark(kit.oc2, 0.9)) : dark(kit.dc, 0.8);
  const ink = lum(jersey) > 0.6 ? (col ? dark(kit.oc2, 0.6) : kit.dc) : "#ffffff";
  const speed = Math.hypot(e.vx, e.vy);
  const down = e.pose === "down";
  const stride = !down && speed > 1 ? Math.sin(clock * (8 + speed * 1.3) + e.sx) : 0;
  // Shadow.
  c.fillStyle = "rgba(0,0,0,0.3)";
  c.beginPath();
  c.ellipse(px + 2, py0 + R * 0.3, R * (1 - hop / (v.s * 2)), R * 0.78 * (1 - hop / (v.s * 2)), 0, 0, Math.PI * 2);
  c.fill();
  c.save();
  c.translate(px, py);
  c.rotate(down ? face + 1.3 : face);
  // Laid out: the body stretches along the ground toward the ball, then gathers.
  if (act?.kind === "dive") {
    const k = Math.sin(Math.min(1, at * 1.4) * Math.PI);
    c.translate(0, -R * 0.9 * k);
    c.scale(1 - 0.12 * k, 1 + 0.45 * k);
  } else if (leap > 0) c.scale(1 + leap / (v.s * 6), 1 + leap / (v.s * 6));
  // Legs and cleats, trading places as he runs.
  for (const side of [-1, 1]) {
    const f = stride * side * R * 0.42;
    c.fillStyle = pants;
    c.beginPath();
    c.roundRect(side * R * 0.3 - R * 0.17, R * 0.02 - f, R * 0.34, R * 0.62, R * 0.15);
    c.fill();
    c.fillStyle = "#16181c";
    c.beginPath();
    c.ellipse(side * R * 0.3, R * 0.02 - f + (f > 0 ? 0 : R * 0.62), R * 0.15, R * 0.2, 0, 0, Math.PI * 2);
    c.fill();
  }
  // Arms: pumping on the run, out front when blocking or rushing, cocked to throw, up for the catch.
  const arm = (side: number, ex: number, ey: number) => {
    c.strokeStyle = jersey;
    c.lineWidth = R * 0.3;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(side * R * 0.78, -R * 0.02);
    c.lineTo(ex, ey);
    c.stroke();
    c.strokeStyle = col ? dark(jersey, 0.6) : "rgba(20,30,40,0.5)";
    c.lineWidth = 1;
    c.fillStyle = GLOVE;
    c.beginPath();
    c.arc(ex, ey, R * 0.17, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  };
  if (act?.kind === "dive") {
    arm(-1, -R * 0.3, -R * 1.7);
    arm(1, R * 0.3, -R * 1.7);
  } else if (act?.kind === "onehand") {
    arm(-1, -R * 0.9, -R * 0.2);
    arm(1, R * 1.25, -R * 1.45);
  } else if (act?.kind === "jump" || act?.kind === "traffic") {
    arm(-1, -R * 0.4, -R * 1.5);
    arm(1, R * 0.4, -R * 1.5);
  } else if (act?.kind === "stride") {
    arm(-1, -R * 0.3, -R * 1.3);
    arm(1, R * 0.55, -R * 1.2);
  } else if (act?.kind === "toe") {
    arm(-1, -R * 0.5, -R * 1.2);
    arm(1, R * 0.5, -R * 1.2);
  } else if (cele) {
    // Arms up.
    arm(-1, -R * 1.0, -R * 0.95);
    arm(1, R * 1.0, -R * 0.95);
  } else if (e.pose === "block" || e.pose === "rush") {
    arm(-1, -R * 0.5, -R * 1.05);
    arm(1, R * 0.5, -R * 1.05);
  } else if (e.pose === "throw") {
    arm(-1, -R * 0.75, -R * 0.75);
    arm(1, R * 1.05, -R * 1.0);
  } else if (e.pose === "catch") {
    arm(-1, -R * 0.35, -R * 1.1);
    arm(1, R * 0.35, -R * 1.1);
  } else if (e.pose === "cover" && speed < 2) {
    arm(-1, -R * 1.15, -R * 0.35);
    arm(1, R * 1.15, -R * 0.35);
  } else if (hasBall) {
    arm(-1, -R * 0.95, -R * 0.1 - stride * R * 0.45);
  } else if (!down) {
    arm(-1, -R * 0.92, -R * 0.1 + stride * R * 0.5);
    arm(1, R * 0.92, -R * 0.1 - stride * R * 0.5);
  }
  // Jersey: shoulder pads tapering to the waist, lit from one side.
  const g = c.createLinearGradient(-R, 0, R, 0);
  g.addColorStop(0, col ? dark(jersey, 1.12) : "#ffffff");
  g.addColorStop(1, col ? dark(jersey, 0.8) : "#d5d9df");
  c.fillStyle = g;
  c.strokeStyle = col ? dark(jersey, 0.5) : "rgba(20,30,40,0.6)";
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(-R * 1.02, -R * 0.38);
  c.quadraticCurveTo(0, -R * 0.62, R * 1.02, -R * 0.38);
  c.quadraticCurveTo(R * 1.12, R * 0.1, R * 0.62, R * 0.2);
  c.quadraticCurveTo(R * 0.5, R * 0.5, 0, R * 0.52);
  c.quadraticCurveTo(-R * 0.5, R * 0.5, -R * 0.62, R * 0.2);
  c.quadraticCurveTo(-R * 1.12, R * 0.1, -R * 1.02, -R * 0.38);
  c.fill();
  c.stroke();
  // Shoulder stripes.
  c.strokeStyle = trim;
  c.lineWidth = R * 0.13;
  c.beginPath();
  c.moveTo(-R * 0.86, -R * 0.36);
  c.lineTo(-R * 0.7, R * 0.12);
  c.moveTo(R * 0.86, -R * 0.36);
  c.lineTo(R * 0.7, R * 0.12);
  c.stroke();
  // Number on his back.
  if (e.p.j && R > 9) {
    c.fillStyle = ink;
    c.font = `800 ${Math.round(R * 0.5)}px system-ui, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(e.p.j, 0, R * 0.26);
  }
  // Helmet: shell, shine, stripe, facemask.
  const hy = -R * 0.3;
  const hr = R * 0.42;
  const hg = c.createRadialGradient(-hr * 0.35, hy - hr * 0.35, hr * 0.1, 0, hy, hr);
  hg.addColorStop(0, dark(trim, 1.5));
  hg.addColorStop(0.45, trim);
  hg.addColorStop(1, dark(trim, 0.7));
  c.fillStyle = hg;
  c.strokeStyle = "rgba(0,0,0,0.5)";
  c.lineWidth = 1;
  c.beginPath();
  c.arc(0, hy, hr, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  c.strokeStyle = lum(trim) > 0.6 ? (col ? kit.oc : "rgba(0,0,0,0.55)") : col ? jersey : "rgba(255,255,255,0.9)";
  c.lineWidth = Math.max(1.2, R * 0.11);
  c.beginPath();
  c.moveTo(0, hy - hr * 0.5);
  c.lineTo(0, hy + hr * 0.95);
  c.stroke();
  c.strokeStyle = "rgba(215,220,226,0.95)";
  c.lineWidth = Math.max(1, R * 0.08);
  c.beginPath();
  c.arc(0, hy, hr * 1.08, -Math.PI * 0.82, -Math.PI * 0.18);
  c.moveTo(-hr * 0.55, hy - hr * 1.2);
  c.lineTo(hr * 0.55, hy - hr * 1.2);
  c.stroke();
  if (hasBall) {
    // Tucked under his right arm.
    c.fillStyle = "#8a4b22";
    c.strokeStyle = "#3d1f0c";
    c.lineWidth = 1;
    c.beginPath();
    c.ellipse(R * 0.9, -R * 0.25, R * 0.24, R * 0.4, 0.25, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    arm(1, R * 0.98, -R * 0.55);
  }
  c.restore();
}

function label(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, bg = "rgba(8,14,10,0.72)", ink = "#fff") {
  c.font = `700 ${size}px system-ui, sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  const w = c.measureText(text).width + 8;
  c.fillStyle = bg;
  c.beginPath();
  c.roundRect(x - w / 2, y - size * 0.75, w, size * 1.5, 4);
  c.fill();
  c.fillStyle = ink;
  txt(c, text, x, y + 0.5);
}
const GOLD = "#ffd21f";
/** A name tag; stars get a gold star and gold letters. */
const nameTag = (c: CanvasRenderingContext2D, e: { p: { n: string }; ab: unknown }, x: number, y: number, size: number, bg?: string) => label(c, e.ab ? `★ ${last(e.p.n)}` : last(e.p.n), x, y, size, bg, e.ab ? GOLD : "#fff");

const last = (n: string) => called(n, plainLast);
const plainLast = (n: string) => {
  const parts = n.split(" ");
  const tail = parts[parts.length - 1] ?? n;
  return /^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(tail) && parts.length > 2 ? (parts[parts.length - 2] as string) : tail;
};

export function drawFrame(c: CanvasRenderingContext2D, v: View, sim: PlaySim, kit: Kit, o: Overlay) {
  c.save();
  FLIP = !!o.flip;
  if (o.shake > 0.2) c.translate((Math.sin(o.clock * 90) * o.shake) | 0, (Math.cos(o.clock * 70) * o.shake) | 0);
  if (o.punch && o.punch > 0.02) {
    // Push in around the ball (where it is on the screen, whichever way the field is turned).
    const [bx0, by0] = toScreen(v, sim.ball.x, sim.ball.y);
    const px = FLIP ? v.w - bx0 : bx0;
    const py = clampN(FLIP ? v.h - by0 : by0, v.h * 0.2, v.h * 0.8);
    const k = 1 + o.punch * 0.055;
    c.translate(px, py);
    c.scale(k, k);
    c.translate(-px, -py);
  }
  if (FLIP) {
    c.translate(v.w, v.h);
    c.rotate(Math.PI);
  }
  field(c, v, sim, kit, o.toGo);
  const onD = o.side === "d";
  if (sim.phase === "pre" && !onD && !o.plain) routes(c, v, sim);
  // On defense: your job this down. The man you have (a line to him) or the zone you own (a circle).
  const me = onD && sim.userDef ? sim.byId.get(sim.userDef) : undefined;
  if (me && (sim.phase === "pre" || sim.phase === "motion" || sim.phase === "live")) {
    const [mx, my] = toScreen(v, me.x, me.y);
    c.strokeStyle = "rgba(120,200,255,0.9)";
    c.lineWidth = 2;
    c.setLineDash([5, 5]);
    const man = me.man ? sim.byId.get(me.man) : sim.rushes(me) ? sim.qb : undefined;
    const zone = sim.zoneOf(me);
    c.beginPath();
    if (man) {
      const [ax, ay] = toScreen(v, man.x, man.y);
      c.moveTo(mx, my);
      c.lineTo(ax, ay);
      c.stroke();
      c.beginPath();
      c.arc(ax, ay, v.s * 1.7, 0, Math.PI * 2);
    } else if (zone) {
      const [zx, zy] = toScreen(v, zone[0], zone[1]);
      c.ellipse(zx, zy, v.s * (zone[2] ? 6 : 5), v.s * (zone[2] ? 4 : 3), 0, 0, Math.PI * 2);
    }
    c.stroke();
    c.setLineDash([]);
  }

  // Rings under the receivers while the quarterback has it.
  if (sim.phase === "live" && !onD) {
    for (const r of sim.targets) {
      const ring = sim.rings[r.id] ?? 1;
      const [px, py] = toScreen(v, r.x, r.y);
      const R = v.s * (1.95 + (ring === 2 ? Math.sin(o.clock * 7) * 0.12 : 0));
      c.fillStyle = `${RING[ring]}33`;
      c.strokeStyle = RING[ring];
      c.lineWidth = ring === 2 ? 3.5 : ring === 1 ? 2.5 : 1.5;
      c.setLineDash(ring === 1 ? [6, 4] : ring === 0 ? [2, 5] : []);
      c.beginPath();
      c.arc(px, py, R, 0, Math.PI * 2);
      if (ring === 2) c.fill();
      c.stroke();
      c.setLineDash([]);
    }
  }
  // Where the ball is going to land.
  const air = sim.ball.air;
  if (air) {
    const [tx, ty] = toScreen(v, air.x1, air.y1);
    c.strokeStyle = "rgba(255,255,255,0.9)";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(tx, ty, v.s * 0.9 * (1.6 - Math.min(1, air.t / air.dur) * 0.6), 0, Math.PI * 2);
    c.stroke();
    if (onD) {
      // On defense the landing spot is the whole job for a second: a big ring that closes as the ball comes down,
      // and a line from your man to it.
      const k = 1 - Math.min(1, air.t / air.dur);
      c.strokeStyle = "#ffd21f";
      c.fillStyle = "rgba(255,210,31,0.16)";
      c.lineWidth = 3;
      c.beginPath();
      c.arc(tx, ty, v.s * (2.3 + k * 2.2), 0, Math.PI * 2);
      c.fill();
      c.stroke();
      if (me) {
        const [ux, uy] = toScreen(v, me.x, me.y);
        c.setLineDash([6, 5]);
        c.beginPath();
        c.moveTo(ux, uy);
        c.lineTo(tx, ty);
        c.stroke();
        c.setLineDash([]);
      }
    }
  }
  // On defense: the man with the ball is the target.
  const bc = onD && !sim.result && sim.phase !== "ret" ? sim.carrier() : undefined;
  if (bc) {
    const [bx, by] = toScreen(v, bc.x, bc.y);
    c.strokeStyle = "#ff5a4a";
    c.lineWidth = 3;
    c.beginPath();
    c.arc(bx, by, v.s * (1.9 + Math.sin(o.clock * 9) * 0.15), 0, Math.PI * 2);
    c.stroke();
    if (me) {
      const [ux, uy] = toScreen(v, me.x, me.y);
      c.setLineDash([6, 5]);
      c.beginPath();
      c.moveTo(ux, uy);
      c.lineTo(bx, by);
      c.stroke();
      c.setLineDash([]);
    }
  }

  // Players: far ones first so near ones overlap them.
  const order = [...sim.ents].sort((a, b) => (FLIP ? a.y - b.y : b.y - a.y));
  // Who you're controlling: a marker under the quarterback, then under whoever has the ball.
  const mine = onD ? (sim.phase === "done" ? undefined : me) : sim.phase === "live" ? sim.qb : sim.phase === "run" ? sim.carrier() : undefined;
  if (mine) {
    const [mx, my] = toScreen(v, mine.x, mine.y);
    c.strokeStyle = "rgba(255,255,255,0.9)";
    c.lineWidth = 2.5;
    c.beginPath();
    c.ellipse(mx, my + v.s * 0.25, v.s * 1.55, v.s * 1.25, 0, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = "rgba(255,255,255,0.14)";
    c.fill();
    if (onD) {
      // You: a second, brighter ring and a pointer over his head, so he's never lost in the crowd.
      c.strokeStyle = "#5ad1ff";
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(mx, my + v.s * 0.25, v.s * 1.95, v.s * 1.6, 0, 0, Math.PI * 2);
      c.stroke();
      const up = FLIP ? 1 : -1;
      const ty2 = my + up * v.s * (2.6 + Math.sin(o.clock * 6) * 0.2);
      c.fillStyle = "#5ad1ff";
      c.beginPath();
      c.moveTo(mx, ty2);
      c.lineTo(mx - v.s * 0.7, ty2 + up * v.s * 0.9);
      c.lineTo(mx + v.s * 0.7, ty2 + up * v.s * 0.9);
      c.closePath();
      c.fill();
    }
  }
  // Stars (players who have earned a signature ability, lib/rebuild/traits.ts hasSignature): a thin gold ring at their feet, so you always know where the difference-makers are.
  if (sim.phase !== "done") {
    c.strokeStyle = "rgba(255,210,31,0.75)";
    c.lineWidth = 1.6;
    for (const e of order) {
      if (!e.ab) continue;
      const [sx, sy] = toScreen(v, e.x, e.y);
      c.beginPath();
      c.ellipse(sx, sy + v.s * 0.3, v.s * 1.3, v.s * 1.0, 0, 0, Math.PI * 2);
      c.stroke();
    }
  }
  const lit = o.under && o.me && sim.phase !== "done" ? sim.byId.get(o.me) : undefined;
  if (lit && o.under) {
    const [sx, sy] = toScreen(v, lit.x, lit.y);
    const r = v.s * (2.7 + Math.sin(o.clock * 4) * 0.1);
    c.save();
    c.translate(sx, sy);
    if (o.flip) c.rotate(Math.PI);
    c.drawImage(o.under.canvas, -r, -r, r * 2, r * 2);
    c.restore();
  }
  const party = !!sim.result?.td;
  for (const e of order) figure(c, v, e, kit, o.clock, sim.ball.held === e.id && !sim.ball.air, party && e.side === "o", o.fx?.acts.get(e.id));

  // Numbers and names.
  for (const e of order) {
    const [px, py] = toScreen(v, e.x, e.y);
    const isT = sim.targets.includes(e);
    if (onD) {
      // Your side's names before the snap (the players you can take over), nobody's during the play.
      if (sim.phase === "pre" && e.side === "d" && (!e.role.startsWith("DL") || e.role === "DL0" || e.role === "DL3" || e.id === sim.userDef)) nameTag(c, e, px, py + (FLIP ? 1 : -1) * v.s * (e.id === sim.userDef ? 4.1 : 1.9), 10);
    } else if (sim.phase === "pre" && (sim.skill.includes(e) || e === sim.qb)) nameTag(c, e, px + (e.role === "RB" ? v.s * 2.6 : 0), py + (e.role === "RB" ? 0 : v.s * 1.9), 10);
    else if (isT && sim.phase === "live") nameTag(c, e, px, py + v.s * 2.05, 9, "rgba(8,14,10,0.55)");
  }

  // Slingshot: the pull, the flight path and where it comes down.
  if (o.aim && sim.phase === "live") {
    const [qx, qy] = toScreen(v, sim.qb.x, sim.qb.y);
    const [ax, ay] = toScreen(v, o.aim.x, o.aim.y);
    const lob = o.aim.kind !== "bullet";
    c.strokeStyle = "rgba(255,255,255,0.35)";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(o.aim.pull[0], o.aim.pull[1]);
    c.lineTo(o.aim.pull[2], o.aim.pull[3]);
    c.stroke();
    c.strokeStyle = lob ? "rgba(255,255,255,0.95)" : "rgba(255,214,64,0.98)";
    c.lineWidth = lob ? 3 : 4;
    c.setLineDash(lob ? [7, 6] : []);
    c.beginPath();
    c.moveTo(qx, qy);
    if (lob) {
      // A lob is drawn as an arc so it reads as going over people.
      const bulge = Math.min(70, Math.hypot(ax - qx, ay - qy) * 0.22);
      c.quadraticCurveTo((qx + ax) / 2 + (ax >= qx ? -1 : 1) * bulge, (qy + ay) / 2 - bulge * 0.4, ax, ay);
    } else c.lineTo(ax, ay);
    c.stroke();
    c.setLineDash([]);
    // The landing circle tightens as the aim settles.
    const rr = v.s * (1.1 + (1 - o.aim.settle) * 1.6);
    c.fillStyle = lob ? "rgba(255,255,255,0.18)" : "rgba(255,214,64,0.22)";
    c.beginPath();
    c.arc(ax, ay, rr, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    label(c, o.aim.kind === "lob" ? "Lob" : o.aim.kind === "touch" ? "Touch" : "Bullet", ax, ay - rr - 10, 11);
    // Locked onto a receiver: light him up.
    const on = o.aim.on ? sim.byId.get(o.aim.on) : undefined;
    if (on) {
      const [rx, ry] = toScreen(v, on.x, on.y);
      c.strokeStyle = "#ffffff";
      c.lineWidth = 3;
      c.beginPath();
      c.arc(rx, ry, v.s * 2.4, 0, Math.PI * 2);
      c.stroke();
    }
  }

  o.fx?.draw(c, v);
  for (const t of o.fx?.tags ?? []) {
    if (t.take && t.life > TAG_WAITS) continue;
    const e = sim.byId.get(t.id);
    if (!e) continue;
    const [tx, ty] = toScreen(v, e.x, e.y);
    c.globalAlpha = Math.min(1, t.life * 2.5);
    if (t.plain) label(c, t.text, clampN(tx, 70, v.w - 70), ty + (FLIP ? 1 : -1) * v.s * (2.2 + (1.2 - t.life) * 1.2), 11, "rgba(8,10,14,0.85)", "#ffffff");
    else label(c, `★ ${t.text}`, clampN(tx, 60, v.w - 60), ty + (FLIP ? 1 : -1) * v.s * (2.4 + (1.5 - t.life) * 1.4), 12, "rgba(20,16,4,0.88)", GOLD);
    c.globalAlpha = 1;
  }
  // The ball in the air: a fading trail, its shadow on the ground, the ball above it, bigger the higher it is.
  if (air) {
    const tr = o.fx?.trail ?? [];
    tr.forEach(([tx2, ty2, tz], i) => {
      const [sx2, sy2] = toScreen(v, tx2, ty2);
      c.fillStyle = `rgba(255,255,255,${(i / tr.length) * (air.kind === "bullet" ? 0.5 : 0.28)})`;
      c.beginPath();
      c.arc(sx2, sy2 - tz * v.s * 0.75, v.s * 0.2 * (0.4 + i / tr.length), 0, Math.PI * 2);
      c.fill();
    });
    const [bx, by] = toScreen(v, sim.ball.x, sim.ball.y);
    const z = sim.ball.z;
    c.fillStyle = "rgba(0,0,0,0.35)";
    c.beginPath();
    c.ellipse(bx, by, v.s * 0.45, v.s * 0.28, 0, 0, Math.PI * 2);
    c.fill();
    const ang = Math.atan2(-(air.y1 - air.y0), air.x1 - air.x0);
    c.save();
    c.translate(bx, by - z * v.s * 0.75);
    c.rotate(ang);
    const k = 1 + z * 0.07;
    c.fillStyle = "#8a4b22";
    c.strokeStyle = "#3d1f0c";
    c.lineWidth = 1;
    c.beginPath();
    c.ellipse(0, 0, v.s * 0.62 * k, v.s * 0.36 * k, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    // Spiral: the stripes and laces roll around the ball.
    const roll = Math.sin(o.clock * 34);
    c.strokeStyle = "#fff";
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(-v.s * 0.2 * k, roll * v.s * 0.22 * k);
    c.lineTo(v.s * 0.2 * k, roll * v.s * 0.22 * k);
    c.moveTo(-v.s * 0.4 * k, -v.s * 0.2 * k);
    c.lineTo(-v.s * 0.4 * k, v.s * 0.2 * k);
    c.moveTo(v.s * 0.4 * k, -v.s * 0.2 * k);
    c.lineTo(v.s * 0.4 * k, v.s * 0.2 * k);
    c.stroke();
    c.restore();
  }
  c.restore();
  lights(c, v);
  if (o.wash && o.wash.a > 0.01) {
    const a = Math.min(1, o.wash.a);
    const g = c.createRadialGradient(v.w / 2, v.h * 0.5, v.h * 0.12, v.w / 2, v.h * 0.5, v.h * 0.8);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(1, o.wash.color);
    c.globalAlpha = a * 0.55;
    c.fillStyle = g;
    c.fillRect(0, 0, v.w, v.h);
    c.globalAlpha = a * a * 0.16;
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, v.w, v.h);
    c.globalAlpha = 1;
  }

  // Pressure: the edges close in red.
  // (His pressure, not a receiver's: a career back or receiver keeps a clear view.)
  if (sim.phase === "live" && sim.pressure > 0.45 && !sim.userOff) {
    const a = Math.min(0.5, (sim.pressure - 0.45) * 0.9);
    const g = c.createRadialGradient(v.w / 2, v.h * 0.6, v.h * 0.25, v.w / 2, v.h * 0.6, v.h * 0.75);
    g.addColorStop(0, "rgba(220,30,30,0)");
    g.addColorStop(1, `rgba(220,30,30,${a})`);
    c.fillStyle = g;
    c.fillRect(0, 0, v.w, v.h);
  }
}

/** Uniforms and paint for a down: your jersey colors, a helmet color for the defense that can't be mistaken for yours, end zones and the midfield logo. */
export function kitFor(off: { c: string; c2: string; nick?: string; ab?: string } | undefined, def: { c: string; c2: string; nick: string; ab?: string } | undefined, home?: { c: string; ab: string } | undefined): Kit {
  // (A very light color against the other side's white wears the second one: lib/rebuild/team-colors.ts.)
  off = off && againstWhite({ ...off, c2: off.c2 ?? "#000000" });
  const oc = off?.c ?? "#1f4fd1";
  const dc = [def?.c, def?.c2, "#20242c"].find((x): x is string => !!x && colorGap(x, oc) > 0.45 && colorGap(x, "#f4f5f7") > 0.3) ?? "#20242c";
  return { oc, oc2: off?.c2 ?? "#ffffff", dc, ez: def?.c ?? "#7a1f1f", ezName: def?.nick ?? "", own: { c: oc, name: off?.nick ?? "" }, mid: home ? { c: home.c, ab: home.ab } : undefined, abs: [off?.ab, def?.ab] };
}

/** The same uniforms when you're the defense: you keep your colors, their offense wears white, and the end zone they're driving at is yours. */
export function kitForDefense(mine: { c: string; c2: string; nick: string; ab?: string } | undefined, theirs: { c: string; c2: string; nick: string; ab?: string } | undefined, home?: { c: string; ab: string } | undefined): Kit {
  const k = kitFor(mine, theirs, home);
  return { ...k, ez: mine?.c ?? k.ez, ezName: mine?.nick ?? "", own: { c: theirs?.c ?? "#7a1f1f", name: theirs?.nick ?? "" }, swap: true };
}

/** The same game with the ball in the other hands: what the stadium looks like then (its ends turn round; kitFor <-> kitForDefense). */
export const turned = (k: Kit): Kit => (k.own ? { ...k, ez: k.own.c, ezName: k.own.name, own: { c: k.ez, name: k.ezName }, swap: !k.swap } : k);

function clampN(x: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, x));
}
