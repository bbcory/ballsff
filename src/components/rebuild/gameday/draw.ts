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
  /** Slingshot: where the throw is aimed (yards), its kind and how settled the aim is (0–1). */
  aim?: { x: number; y: number; kind: "bullet" | "lob"; settle: number; pull: [number, number, number, number]; /** Receiver the throw is locked onto, if any. */ on?: string | null } | undefined;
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

function figure(c: CanvasRenderingContext2D, v: View, e: Ent, kit: Kit, clock: number, hasBall: boolean) {
  const [px, py] = toScreen(v, e.x, e.y);
  if (py < -40 || py > v.h + 40) return;
  const big = e.role.startsWith("OL") || e.role.startsWith("DL");
  const R = v.s * (big ? 1.3 : 1.14);
  const off = e.side === "o";
  const jersey = off ? kit.oc : "#f4f5f7";
  const trim = off ? kit.oc2 : kit.dc;
  const pants = off ? (lum(kit.oc2) > 0.75 ? "#e9eaee" : dark(kit.oc2, 0.9)) : dark(kit.dc, 0.8);
  const ink = lum(jersey) > 0.6 ? (off ? dark(kit.oc2, 0.6) : kit.dc) : "#ffffff";
  const speed = Math.hypot(e.vx, e.vy);
  const down = e.pose === "down";
  const stride = !down && speed > 1 ? Math.sin(clock * (8 + speed * 1.3) + e.sx) : 0;
  // Shadow.
  c.fillStyle = "rgba(0,0,0,0.3)";
  c.beginPath();
  c.ellipse(px + 2, py + R * 0.3, R * 1.0, R * 0.78, 0, 0, Math.PI * 2);
  c.fill();
  c.save();
  c.translate(px, py);
  c.rotate(down ? e.dir + 1.3 : e.dir);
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
    c.strokeStyle = off ? dark(jersey, 0.6) : "rgba(20,30,40,0.5)";
    c.lineWidth = 1;
    c.fillStyle = GLOVE;
    c.beginPath();
    c.arc(ex, ey, R * 0.17, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  };
  if (e.pose === "block" || e.pose === "rush") {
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
  g.addColorStop(0, off ? dark(jersey, 1.12) : "#ffffff");
  g.addColorStop(1, off ? dark(jersey, 0.8) : "#d5d9df");
  c.fillStyle = g;
  c.strokeStyle = off ? dark(jersey, 0.5) : "rgba(20,30,40,0.6)";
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
  c.strokeStyle = lum(trim) > 0.6 ? (off ? kit.oc : "rgba(0,0,0,0.55)") : off ? jersey : "rgba(255,255,255,0.9)";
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
  }

  // Players: far ones first so near ones overlap them.
  const order = [...sim.ents].sort((a, b) => b.y - a.y);
  for (const e of order) figure(c, v, e, kit, o.clock, sim.ball.held === e.id && !sim.ball.air);

  // Numbers and names.
  for (const e of order) {
    const [px, py] = toScreen(v, e.x, e.y);
    const isT = sim.targets.includes(e);
    if (sim.phase === "pre" && (sim.skill.includes(e) || e === sim.qb)) label(c, last(e.p.n), px + (e.role === "RB" ? v.s * 2.6 : 0), py + (e.role === "RB" ? 0 : v.s * 1.9), 10);
    else if (isT && sim.phase === "live") label(c, last(e.p.n), px, py + v.s * 2.05, 9, "rgba(8,14,10,0.55)");
  }

  // Slingshot: the pull, the flight path and where it comes down.
  if (o.aim && sim.phase === "live") {
    const [qx, qy] = toScreen(v, sim.qb.x, sim.qb.y);
    const [ax, ay] = toScreen(v, o.aim.x, o.aim.y);
    const lob = o.aim.kind === "lob";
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
    label(c, lob ? "Lob" : "Bullet", ax, ay - rr - 10, 11);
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

/** Uniforms for a down: your jersey colors, and a helmet color for the defense that can't be mistaken for yours. */
export function kitFor(off: { c: string; c2: string } | undefined, def: { c: string; c2: string; nick: string } | undefined, endZone = def): Kit {
  const oc = off?.c ?? "#1f4fd1";
  const dc = [def?.c, def?.c2, "#20242c"].find((x): x is string => !!x && colorGap(x, oc) > 0.45 && colorGap(x, "#f4f5f7") > 0.3) ?? "#20242c";
  return { oc, oc2: off?.c2 ?? "#ffffff", dc, ez: endZone?.c ?? "#7a1f1f", ezName: (endZone as { nick?: string } | undefined)?.nick ?? "" };
}
