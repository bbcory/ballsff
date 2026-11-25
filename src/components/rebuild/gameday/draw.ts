/**
 * Jump In — drawing one frame of a down on a 2D canvas. Reads the sim, changes
 * nothing. Field and ring colors are fixed (a canvas can't use the app's theme
 * tokens); jerseys use the two teams' own colors.
 */
import { FIELD_W } from "@/lib/rebuild/play/design";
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
}

export interface Overlay {
  /** Receiver the finger is on, how long it's been down, and the lead in yards. */
  hold?: { id: string; t: number; lead: [number, number] } | undefined;
  /** Quarterback drag: from and to, in pixels. */
  stick?: { x0: number; y0: number; x1: number; y1: number } | undefined;
  /** Seconds since the screen opened (for small animations). */
  clock: number;
  /** Camera shake in pixels. */
  shake: number;
  /** First-down marker, yards past the line (0 = none). */
  toGo: number;
}

const RING: Record<Ring, string> = { 0: "#f04a4a", 1: "#f5c542", 2: "#3ddc84" };
const GRASS_A = "#2f7d43";
const GRASS_B = "#2a733d";
const LINE = "rgba(255,255,255,0.78)";

export const toScreen = (v: View, x: number, y: number): [number, number] => [x * v.s, v.h * v.anchor - (y - v.camY) * v.s];
export const toWorld = (v: View, px: number, py: number): [number, number] => [px / v.s, v.camY + (v.h * v.anchor - py) / v.s];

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

function field(c: CanvasRenderingContext2D, v: View, sim: PlaySim, kit: Kit, toGo: number) {
  const los = sim.o.los;
  // Absolute yard (0 = own goal line) for a world row.
  const top = toWorld(v, 0, 0)[1] + los;
  const bottom = toWorld(v, 0, v.h)[1] + los;
  c.fillStyle = "#1d5a2f";
  c.fillRect(0, 0, v.w, v.h);
  for (let yd = Math.floor(bottom / 5) * 5 - 5; yd < top + 5; yd += 5) {
    const y1 = toScreen(v, 0, yd + 5 - los)[1];
    const inEnd = yd >= 100 || yd < 0;
    if (yd >= 110 || yd < -10) continue;
    c.fillStyle = inEnd ? kit.ez : Math.floor(yd / 5) % 2 === 0 ? GRASS_A : GRASS_B;
    c.fillRect(0, y1, v.w, 5 * v.s + 1);
  }
  // Yard lines, hashes, numbers.
  c.strokeStyle = LINE;
  c.fillStyle = "rgba(255,255,255,0.5)";
  c.textAlign = "center";
  c.textBaseline = "middle";
  for (let yd = Math.max(0, Math.ceil(bottom)); yd <= Math.min(100, Math.floor(top)); yd++) {
    const y = Math.round(toScreen(v, 0, yd - los)[1]) + 0.5;
    if (yd % 5 === 0) {
      c.lineWidth = yd === 0 || yd === 100 ? 3 : 1.2;
      c.beginPath();
      c.moveTo(0, y);
      c.lineTo(v.w, y);
      c.stroke();
      if (yd % 10 === 0 && yd > 0 && yd < 100) {
        const label = String(yd <= 50 ? yd : 100 - yd);
        c.font = `700 ${Math.round(v.s * 2.1)}px system-ui, sans-serif`;
        c.fillText(label, v.s * 5.5, y);
        c.fillText(label, v.w - v.s * 5.5, y);
      }
    } else {
      c.lineWidth = 1;
      for (const hx of [0.6, FIELD_W * 0.38, FIELD_W * 0.62, FIELD_W - 0.6]) {
        c.beginPath();
        c.moveTo(hx * v.s - 3, y);
        c.lineTo(hx * v.s + 3, y);
        c.stroke();
      }
    }
  }
  // End-zone name.
  const ezY = toScreen(v, 0, 105 - los)[1];
  if (ezY > -40 && ezY < v.h + 40) {
    c.fillStyle = "rgba(255,255,255,0.85)";
    c.font = `800 ${Math.round(v.s * 3.4)}px system-ui, sans-serif`;
    c.fillText(kit.ezName.toUpperCase(), v.w / 2, ezY);
  }
  // Line of scrimmage and the first-down line.
  const ly = Math.round(toScreen(v, 0, 0)[1]) + 0.5;
  c.lineWidth = 2;
  c.strokeStyle = "rgba(90,170,255,0.9)";
  c.beginPath();
  c.moveTo(0, ly);
  c.lineTo(v.w, ly);
  c.stroke();
  if (toGo > 0 && los + toGo < 100) {
    const fy = Math.round(toScreen(v, 0, toGo)[1]) + 0.5;
    c.strokeStyle = "rgba(255,214,64,0.95)";
    c.beginPath();
    c.moveTo(0, fy);
    c.lineTo(v.w, fy);
    c.stroke();
  }
  // Sidelines.
  c.strokeStyle = "rgba(255,255,255,0.9)";
  c.lineWidth = 3;
  c.strokeRect(1.5, -10, v.w - 3, v.h + 20);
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
    if (sim.o.play.routes[r.role as keyof typeof sim.o.play.routes]?.end === "sit") c.arc(bx, by, 4, 0, Math.PI * 2);
    else {
      c.moveTo(bx + Math.cos(ang) * 7, by + Math.sin(ang) * 7);
      c.lineTo(bx + Math.cos(ang + 2.5) * 7, by + Math.sin(ang + 2.5) * 7);
      c.lineTo(bx + Math.cos(ang - 2.5) * 7, by + Math.sin(ang - 2.5) * 7);
    }
    c.fill();
  }
}

function figure(c: CanvasRenderingContext2D, v: View, e: Ent, kit: Kit, clock: number, hasBall: boolean) {
  const [px, py] = toScreen(v, e.x, e.y);
  if (py < -30 || py > v.h + 30) return;
  const big = e.role.startsWith("OL") || e.role.startsWith("DL");
  const R = v.s * (big ? 1.08 : 0.96);
  const off = e.side === "o";
  const jersey = off ? kit.oc : "#f4f5f7";
  const trim = off ? kit.oc2 : kit.dc;
  const speed = Math.hypot(e.vx, e.vy);
  const down = e.pose === "down";
  // Shadow.
  c.fillStyle = "rgba(0,0,0,0.28)";
  c.beginPath();
  c.ellipse(px + 1.5, py + R * 0.35, R * 1.05, R * 0.8, 0, 0, Math.PI * 2);
  c.fill();
  c.save();
  c.translate(px, py);
  c.rotate(down ? e.dir + 1.2 : e.dir);
  // Legs: two feet trading places while he runs.
  if (!down && speed > 1) {
    const sw = Math.sin(clock * (9 + speed)) * R * 0.5;
    c.fillStyle = dark(jersey, 0.55);
    c.beginPath();
    c.ellipse(-R * 0.34, sw * 0.9 + R * 0.25, R * 0.22, R * 0.34, 0, 0, Math.PI * 2);
    c.ellipse(R * 0.34, -sw * 0.9 + R * 0.25, R * 0.22, R * 0.34, 0, 0, Math.PI * 2);
    c.fill();
  }
  // Shoulder pads: a wide rounded bar with a cap on each side.
  const padW = R * (down ? 1.2 : 1.12);
  const padH = R * (down ? 0.5 : 0.56);
  c.fillStyle = jersey;
  c.strokeStyle = off ? dark(jersey, 0.55) : "rgba(20,30,40,0.55)";
  c.lineWidth = 1.5;
  c.beginPath();
  c.roundRect(-padW, -padH, padW * 2, padH * 2, padH * 0.9);
  c.fill();
  c.stroke();
  c.fillStyle = off ? dark(jersey, 0.78) : trim;
  c.beginPath();
  c.roundRect(-padW, -padH, padW * 0.42, padH * 2, [padH * 0.9, 0, 0, padH * 0.9]);
  c.roundRect(padW * 0.58, -padH, padW * 0.42, padH * 2, [0, padH * 0.9, padH * 0.9, 0]);
  c.fill();
  // Arms out when blocking, rushing, throwing or reaching for a catch.
  if (e.pose === "block" || e.pose === "rush" || e.pose === "catch" || e.pose === "throw") {
    c.strokeStyle = off ? dark(jersey, 0.78) : "#dfe3e8";
    c.lineWidth = R * 0.3;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(-padW * 0.8, -padH * 0.6);
    c.lineTo(-R * 0.62, -R * 1.05);
    c.moveTo(padW * 0.8, -padH * 0.6);
    c.lineTo(R * (e.pose === "throw" ? 1.25 : 0.62), -R * (e.pose === "throw" ? 0.55 : 1.05));
    c.stroke();
  }
  // Helmet, a touch forward of the pads, with a center stripe and a facemask.
  const hy = -R * 0.2;
  const hr = R * 0.4;
  c.fillStyle = trim;
  c.beginPath();
  c.arc(0, hy, hr, 0, Math.PI * 2);
  c.fill();
  c.strokeStyle = "rgba(0,0,0,0.35)";
  c.lineWidth = 1;
  c.stroke();
  c.strokeStyle = lum(trim) > 0.6 ? "rgba(0,0,0,0.5)" : "rgba(255,255,255,0.9)";
  c.lineWidth = Math.max(1, R * 0.1);
  c.beginPath();
  c.moveTo(0, hy - hr * 0.55);
  c.lineTo(0, hy + hr * 0.9);
  c.stroke();
  c.strokeStyle = "rgba(225,228,232,0.95)";
  c.lineWidth = Math.max(1.2, R * 0.11);
  c.beginPath();
  c.arc(0, hy, hr * 1.02, -Math.PI * 0.8, -Math.PI * 0.2);
  c.stroke();
  if (hasBall) {
    c.fillStyle = "#8a4b22";
    c.beginPath();
    c.ellipse(R * 0.62, -R * 0.2, R * 0.22, R * 0.36, 0.3, 0, Math.PI * 2);
    c.fill();
  }
  c.restore();
}

function label(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, bg = "rgba(8,14,10,0.72)") {
  c.font = `700 ${size}px system-ui, sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  const w = c.measureText(text).width + 8;
  c.fillStyle = bg;
  c.beginPath();
  c.roundRect(x - w / 2, y - size * 0.75, w, size * 1.5, 4);
  c.fill();
  c.fillStyle = "#fff";
  c.fillText(text, x, y + 0.5);
}

const last = (n: string) => {
  const parts = n.split(" ");
  const tail = parts[parts.length - 1] ?? n;
  return /^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(tail) && parts.length > 2 ? (parts[parts.length - 2] as string) : tail;
};

export function drawFrame(c: CanvasRenderingContext2D, v: View, sim: PlaySim, kit: Kit, o: Overlay) {
  c.save();
  if (o.shake > 0.2) c.translate((Math.sin(o.clock * 90) * o.shake) | 0, (Math.cos(o.clock * 70) * o.shake) | 0);
  field(c, v, sim, kit, o.toGo);
  if (sim.phase === "pre") routes(c, v, sim);

  // Rings under the receivers while the quarterback has it.
  if (sim.phase === "live") {
    for (const r of sim.targets) {
      const ring = sim.rings[r.id] ?? 1;
      const [px, py] = toScreen(v, r.x, r.y);
      const R = v.s * (1.75 + (ring === 2 ? Math.sin(o.clock * 7) * 0.12 : 0));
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
  }

  // Players: far ones first so near ones overlap them.
  const order = [...sim.ents].sort((a, b) => b.y - a.y);
  for (const e of order) figure(c, v, e, kit, o.clock, sim.ball.held === e.id && !sim.ball.air);

  // Numbers and names.
  for (const e of order) {
    const [px, py] = toScreen(v, e.x, e.y);
    const isT = sim.targets.includes(e);
    if (sim.phase === "pre" && (sim.skill.includes(e) || e === sim.qb)) label(c, last(e.p.n), px + (e.role === "RB" ? v.s * 2.6 : 0), py + (e.role === "RB" ? 0 : v.s * 1.9), 10);
    else if (isT && sim.phase === "live" && e.p.j) label(c, e.p.j, px, py + v.s * 1.75, 10, "rgba(8,14,10,0.6)");
  }

  // The throw being lined up: a ring that fills from bullet to touch to lob.
  if (o.hold && sim.phase === "live") {
    const r = sim.byId.get(o.hold.id);
    if (r) {
      const [px, py] = toScreen(v, r.x, r.y);
      const k = Math.min(1, o.hold.t / 0.6);
      c.strokeStyle = "#ffffff";
      c.lineWidth = 4;
      c.beginPath();
      c.arc(px, py, v.s * 2.3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * k);
      c.stroke();
      label(c, o.hold.t < 0.18 ? "Bullet" : o.hold.t < 0.45 ? "Touch" : "Lob", px, py - v.s * 3.1, 11);
      if (Math.hypot(o.hold.lead[0], o.hold.lead[1]) > 0.4) {
        const [ax, ay] = toScreen(v, r.x + o.hold.lead[0], r.y + o.hold.lead[1]);
        c.setLineDash([4, 4]);
        c.lineWidth = 2;
        c.beginPath();
        c.moveTo(px, py);
        c.lineTo(ax, ay);
        c.stroke();
        c.setLineDash([]);
        c.beginPath();
        c.arc(ax, ay, 5, 0, Math.PI * 2);
        c.stroke();
      }
    }
  }
  // Quarterback drag.
  if (o.stick) {
    c.strokeStyle = "rgba(255,255,255,0.5)";
    c.lineWidth = 2;
    c.beginPath();
    c.arc(o.stick.x0, o.stick.y0, 26, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = "rgba(255,255,255,0.55)";
    c.beginPath();
    c.arc(o.stick.x1, o.stick.y1, 12, 0, Math.PI * 2);
    c.fill();
  }

  // The ball in the air: shadow on the ground, ball above it, bigger the higher it is.
  if (air) {
    const [bx, by] = toScreen(v, sim.ball.x, sim.ball.y);
    const z = sim.ball.z;
    c.fillStyle = "rgba(0,0,0,0.35)";
    c.beginPath();
    c.ellipse(bx, by, v.s * 0.45, v.s * 0.28, 0, 0, Math.PI * 2);
    c.fill();
    const ang = Math.atan2(-(air.y1 - air.y0), air.x1 - air.x0);
    c.save();
    c.translate(bx, by - z * v.s * 0.75);
    c.rotate(ang + Math.sin(o.clock * 40) * 0.08);
    const k = 1 + z * 0.07;
    c.fillStyle = "#8a4b22";
    c.strokeStyle = "#3d1f0c";
    c.lineWidth = 1;
    c.beginPath();
    c.ellipse(0, 0, v.s * 0.62 * k, v.s * 0.36 * k, 0, 0, Math.PI * 2);
    c.fill();
    c.stroke();
    c.strokeStyle = "#fff";
    c.lineWidth = 1.5;
    c.beginPath();
    c.moveTo(-v.s * 0.2 * k, 0);
    c.lineTo(v.s * 0.2 * k, 0);
    c.stroke();
    c.restore();
  }
  c.restore();

  // Pressure: the edges close in red.
  if (sim.phase === "live" && sim.pressure > 0.45) {
    const a = Math.min(0.5, (sim.pressure - 0.45) * 0.9);
    const g = c.createRadialGradient(v.w / 2, v.h * 0.6, v.h * 0.25, v.w / 2, v.h * 0.6, v.h * 0.75);
    g.addColorStop(0, "rgba(220,30,30,0)");
    g.addColorStop(1, `rgba(220,30,30,${a})`);
    c.fillStyle = g;
    c.fillRect(0, 0, v.w, v.h);
  }
}
