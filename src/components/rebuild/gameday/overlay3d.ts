/**
 * Jump In — words and thin lines over the 3D field (stage3d.ts): name tags, the aim arc,
 * sparks and confetti, floating call-outs, and the washes of color on a score or under
 * pressure. A plain 2D canvas that sits on top of the 3D one and reads the sim only.
 * Colors are fixed paint (a canvas can't use the app's theme tokens).
 */
import { called } from "@/lib/rebuild/called";
import type { PlaySim } from "@/lib/rebuild/play/sim";

import { TAG_WAITS, type Kit, type Overlay } from "./draw";
import type { Stage } from "./stage3d";

const GOLD = "#ffd21f";

function label(c: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, bg = "rgba(8,14,10,0.72)", ink = "#fff") {
  c.font = `700 ${size}px Barlow, system-ui, sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  const w = c.measureText(text).width + size * 0.9;
  const h = size * 1.55;
  c.fillStyle = bg;
  c.beginPath();
  c.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
  c.fill();
  c.fillStyle = ink;
  c.fillText(text, x, y + 0.5);
}

/** The stick and the buttons have the two bottom corners: a word that would lie on them goes up above them. */
export const clearOfThumbs = (x: number, y: number, w: number, h: number): number => (x < 190 || x > w - 290 ? Math.min(y, h - 150) : Math.min(y, h - 20));

const last = (n: string) => called(n, plainLast);
const plainLast = (n: string) => {
  const parts = n.trim().split(/\s+/);
  const tail = parts[parts.length - 1] ?? n;
  return /^(jr\.?|sr\.?|ii|iii|iv|v)$/i.test(tail) && parts.length > 2 ? (parts[parts.length - 2] as string) : tail;
};

const clampN = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

export function drawOverlay3d(c: CanvasRenderingContext2D, st: Stage, w: number, h: number, sim: PlaySim, _kit: Kit, o: Overlay) {
  c.clearRect(0, 0, w, h);
  const onD = o.side === "d";

  // Names: over the helmet, so they never sit on the player.
  const tag = (id: string, size: number, star: boolean, bg?: string) => {
    const e = sim.byId.get(id);
    const p = st.headOf(id);
    if (!e || !p || !p[3]) return;
    // (Out of the picture he needs no name there: a close camera piled them all up at the edge.)
    if (sim.oo && (p[0] < 4 || p[0] > w - 4)) return;
    const text = star ? `★ ${last(e.p.n)}` : last(e.p.n);
    void bg;
    // Plain type with a dark edge, the way a broadcast tags a player: a dozen pills hid the field.
    const [x, y] = [clampN(p[0], 34, w - 34), p[1] - size * 0.85];
    c.font = `700 ${size + 0.5}px Barlow, system-ui, sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineJoin = "round";
    c.lineWidth = 3.2;
    c.strokeStyle = "rgba(5,9,7,0.82)";
    c.strokeText(text, x, y);
    c.fillStyle = star ? GOLD : "#ffffff";
    c.fillText(text, x, y);
  };
  // One man played (career, Park): a teammate whose name would sit on his goes without it before the snap (the man who snaps to him).
  const mine = o.me && !onD ? st.headOf(o.me) : null;
  const onMine = (id: string) => {
    const p = id !== o.me && mine?.[3] ? st.headOf(id) : null;
    return !!p && !!mine && Math.abs(p[0] - mine[0]) < 44 && Math.abs(p[1] - mine[1]) < 40;
  };
  if (!o.plain) for (const e of sim.ents) {
    const isT = sim.targets.includes(e);
    if (sim.phase === "pre" && onMine(e.id)) continue;
    if (onD) {
      if (sim.phase === "pre" && e.side === "d" && (!e.role.startsWith("DL") || e.role === "DL0" || e.role === "DL3" || e.id === sim.userDef)) tag(e.id, e.id === sim.userDef ? 12 : 10, !!e.ab);
    } else if (sim.phase === "pre" && (sim.skill.includes(e) || e === sim.qb)) tag(e.id, 11, !!e.ab);
    else if (isT && sim.phase === "live") tag(e.id, 10, !!e.ab, "rgba(8,14,10,0.5)");
  }
  // Whoever is running with it, and the man you play on defense, keep their names after the snap.
  if (st.arcade && !o.plain && sim.phase === "run" && sim.ball.held) tag(sim.ball.held, 14, !!sim.byId.get(sim.ball.held)?.ab);
  if (st.arcade && !o.plain && onD && sim.userDef && sim.userDef !== sim.ball.held && (sim.phase === "live" || sim.phase === "air" || sim.phase === "run")) tag(sim.userDef, 12, false);
  // Career: a pointer over the one man the person is playing, on offense too.
  if (o.me && !onD && sim.phase !== "done") {
    const p = st.headOf(o.me);
    if (p?.[3]) {
      // (Before the snap his name is over his head: the pointer goes above it, not on it.)
      const y = p[1] - 14 - (sim.phase === "pre" ? 15 : 0) - Math.sin(o.clock * 6) * 3;
      c.fillStyle = "#ffffff";
      c.beginPath();
      c.moveTo(p[0], y + 9);
      c.lineTo(p[0] - 8, y - 4);
      c.lineTo(p[0] + 8, y - 4);
      c.closePath();
      c.fill();
    }
  }
  // You, on defense: a pointer over your man so he's never lost in the crowd.
  if (onD && sim.userDef && sim.phase !== "done" && sim.phase !== "pre") {
    const p = st.headOf(sim.userDef);
    if (p?.[3]) {
      // (His name sits right over the helmet in the arcade look, so the pointer goes above it.)
      const y = p[1] - (st.arcade ? 32 : 14) - Math.sin(o.clock * 6) * 3;
      c.fillStyle = "#5ad1ff";
      c.beginPath();
      c.moveTo(p[0], y + 9);
      c.lineTo(p[0] - 8, y - 4);
      c.lineTo(p[0] + 8, y - 4);
      c.closePath();
      c.fill();
    }
  }

  // The slingshot: the pull under your thumb and the ball's real arc through the air.
  if (o.aim && sim.phase === "live") {
    const lob = o.aim.kind !== "bullet";
    c.strokeStyle = "rgba(255,255,255,0.4)";
    c.lineWidth = 3;
    c.lineCap = "round";
    c.beginPath();
    c.moveTo(o.aim.pull[0], o.aim.pull[1]);
    c.lineTo(o.aim.pull[2], o.aim.pull[3]);
    c.stroke();
    const dist = Math.hypot(o.aim.x - sim.qb.x, o.aim.y - sim.qb.y);
    // The same arc the ball will fly (sim.launch), so the line is the throw.
    const peak = (o.aim.kind === "bullet" ? 0.9 + dist * 0.035 : o.aim.kind === "touch" ? 1.6 + dist * 0.09 : 2.6 + dist * 0.15) * 1.15;
    c.strokeStyle = lob ? "rgba(255,255,255,0.95)" : "rgba(255,214,64,0.98)";
    c.lineWidth = lob ? 3 : 4;
    c.setLineDash(lob ? [8, 7] : []);
    c.beginPath();
    for (let i = 0; i <= 20; i++) {
      const k = i / 20;
      const [px, py] = st.project(sim.qb.x + (o.aim.x - sim.qb.x) * k, sim.qb.y + (o.aim.y - sim.qb.y) * k, 2.4 * (1 - k) + 1.2 * k + Math.sin(k * Math.PI) * peak);
      if (i === 0) c.moveTo(px, py);
      else c.lineTo(px, py);
    }
    c.stroke();
    c.setLineDash([]);
    const [ax, ay, ppy] = st.project(o.aim.x, o.aim.y, 0);
    const to = o.aim.on ? sim.byId.get(o.aim.on) : undefined;
    const lx = clampN(ax, 60, w - 60);
    const how = o.aim.kind === "lob" ? "Lob" : o.aim.kind === "touch" ? "Touch" : "Bullet";
    // Locked on a man: say who. Pointing at grass: say so, it's a throw to a spot.
    label(c, o.aim.free ? `Free ${how.toLowerCase()}` : to ? `${how} to ${called(to.p.n, (n) => n.split(" ").slice(-1)[0]!)}` : `${how} to the spot`, lx, clearOfThumbs(lx, ay - ppy * 2.2 - 10, w, h), 11);
  }

  // The catch prompt, right where the ball is coming down.
  const up = sim.ball.air;
  if (up && !onD) {
    const left = up.dur - up.t;
    const [tx, ty, tp, ok] = st.project(up.x1, up.y1, 0);
    // An open man just catches it. The prompt is only for a ball somebody is going to fight him for.
    // (Receiver against corner says it in its own words.)
    if (ok && !sim.catchIsOpen && up.to !== sim.oo?.me) label(c, left <= 0.5 ? "TAP!" : "CONTESTED: tap as it gets there", clampN(tx, 90, w - 90), ty - tp * 2.6 - 14, left <= 0.5 ? 18 : 11, left <= 0.5 ? "rgba(20,120,60,0.92)" : "rgba(8,14,10,0.7)");
  }

  // Effects: streaks behind a sprinter, turf, sparks, confetti, catch rings, camera flashes.
  const fx = o.fx;
  if (fx) {
    c.lineCap = "round";
    for (const k of fx.streaks) {
      const [sx, sy, ppy, ok] = st.project(k.x, k.y, 1.2);
      const [ex, ey] = st.project(k.x + k.dx * 2.1, k.y + k.dy * 2.1, 1.2);
      if (!ok) continue;
      c.globalAlpha = Math.min(1, k.life / 0.28) * 0.22;
      c.strokeStyle = "#ffffff";
      c.lineWidth = Math.max(1, Math.min(2.5, ppy * 0.05));
      c.beginPath();
      c.moveTo(sx, sy);
      c.lineTo(ex, ey);
      c.stroke();
    }
    c.lineCap = "butt";
    for (const p of fx.bits) {
      if (p.kind === "flash" && p.life > p.max) continue;
      // (The arcade stage throws its own paper and turf, behind and in front of people as it should be.)
      if (st.arcade && (p.kind === "confetti" || p.kind === "turf")) continue;
      const k = Math.max(0, p.life / p.max);
      // Bits fly up as well as out: height comes from how far through its life each one is.
      const up = p.kind === "confetti" ? 5 * k + 1 : p.kind === "turf" || p.kind === "spark" ? 1.6 * Math.sin((1 - k) * Math.PI) + 0.3 : 0;
      // Flashes go off up in the stands.
      const fy = p.kind === "flash" ? 6 + ((p.x * 13.7 + p.y * 7.1) % 14 + 14) % 14 : up;
      const fxw = p.kind === "flash" ? (p.x < 20 ? -16 - (fy - 6) * 1.3 : 56 + (fy - 6) * 1.3) : p.x;
      const [px, py, ppy, ok] = st.project(fxw, p.y, fy);
      if (!ok) continue;
      c.globalAlpha = Math.min(1, k * 1.4);
      if (p.kind === "flash") {
        const r = Math.max(1.5, ppy * p.size * (0.6 + k * 1.6));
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
        // A ring that spreads on the grass: drawn as the ellipse the camera sees.
        const R = 1 + (1 - k) * 3.2;
        const [, ny] = st.project(p.x, p.y + R, 0);
        const [ex] = st.project(p.x + R, p.y, 0);
        c.strokeStyle = p.color;
        c.lineWidth = 3 * k + 1;
        c.beginPath();
        c.ellipse(px, py, Math.abs(ex - px), Math.max(2, Math.abs(ny - py)), 0, 0, Math.PI * 2);
        c.stroke();
      } else if (p.kind === "confetti") {
        c.fillStyle = p.color;
        c.save();
        c.translate(px, py);
        c.rotate(p.life * 9 + p.size * 40);
        const cs = Math.min(7, ppy * p.size);
        c.fillRect(-cs, -cs * 0.45, cs * 2, cs * 0.9);
        c.restore();
      } else {
        c.fillStyle = p.color;
        c.beginPath();
        c.arc(px, py, Math.max(0.8, Math.min(3.2, ppy * p.size * (p.kind === "spark" ? k * 0.6 : 0.5))), 0, Math.PI * 2);
        c.fill();
      }
    }
    c.globalAlpha = 1;
    // The ball's trail.
    const air = sim.ball.air;
    if (air) {
      fx.trail.forEach(([tx, ty, tz], i) => {
        const [sx, sy, ppy, ok] = st.project(tx, ty, 1.86 + tz * 1.15);
        if (!ok) return;
        c.fillStyle = `rgba(255,255,255,${(i / fx.trail.length) * (air.kind === "bullet" ? 0.5 : 0.3)})`;
        c.beginPath();
        c.arc(sx, sy, Math.max(1, ppy * 0.2 * (0.4 + i / fx.trail.length)), 0, Math.PI * 2);
        c.fill();
      });
    }
    for (const t of fx.tags) {
      if (t.take && t.life > TAG_WAITS) continue;
      const p = st.headOf(t.id);
      if (!p?.[3]) continue;
      c.globalAlpha = Math.min(1, t.life * 2.5);
      const rise = (1.4 - Math.min(1.4, t.life)) * 22;
      if (t.plain) label(c, t.text, clampN(p[0], 70, w - 70), p[1] - 26 - rise, 12, "rgba(8,10,14,0.85)", "#ffffff");
      else label(c, `★ ${t.text}`, clampN(p[0], 60, w - 60), p[1] - 28 - rise, 13, "rgba(20,16,4,0.88)", GOLD);
      c.globalAlpha = 1;
    }
  }

  // Stadium lights: the corners fall off a little so the middle of the field pops.
  const vg = c.createRadialGradient(w / 2, h * 0.55, h * 0.3, w / 2, h * 0.55, h * 0.85);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(0,0,0,0.34)");
  c.fillStyle = vg;
  if (!st.arcade) c.fillRect(0, 0, w, h);
  if (o.wash && o.wash.a > 0.01) {
    const a = Math.min(1, o.wash.a);
    const g = c.createRadialGradient(w / 2, h * 0.5, h * 0.12, w / 2, h * 0.5, h * 0.8);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(1, o.wash.color);
    c.globalAlpha = a * 0.55;
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
    c.globalAlpha = a * a * 0.16;
    c.fillStyle = "#ffffff";
    c.fillRect(0, 0, w, h);
    c.globalAlpha = 1;
  }
  // Pressure: the edges close in red.
  // (His pressure, not a receiver's: a career back or receiver keeps a clear view.)
  if (sim.phase === "live" && sim.pressure > 0.45 && !sim.userOff) {
    const a = Math.min(0.5, (sim.pressure - 0.45) * 0.9);
    const g = c.createRadialGradient(w / 2, h * 0.6, h * 0.25, w / 2, h * 0.6, h * 0.75);
    g.addColorStop(0, "rgba(220,30,30,0)");
    g.addColorStop(1, `rgba(220,30,30,${a})`);
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  }
}
