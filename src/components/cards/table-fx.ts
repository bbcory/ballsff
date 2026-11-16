/**
 * The tell before a big card (Cards 3.0 test): what happens in the room while
 * the card hovers face down, so you know what's coming before it turns.
 * Every finish has its own: light bleeding out from under the card in its
 * color, and a scene around it — silver sparks for Chrome, a fan of spectrum
 * for Prism, team-color laser lines for Etch, colored shards and beams for
 * Stained Glass, a jump to warp for Nebula, the table cracking open with lava
 * for Molten, gold dust rising for Gold, a turning rainbow vortex and shock
 * rings for Apex, and for a Black 1/1 the room goes black and two gold
 * heartbeats crack gold veins across the dark. After the flip, a burst.
 *
 * Plain 2D canvas, two layers (behind the cards and in front of them), driven
 * by the table's own clock so the whole sequence can be stepped headless.
 */
export type FxKind = "chrome" | "prism" | "etch" | "glass" | "nebula" | "molten" | "gold" | "apex" | "black";

/** How long the tell plays before the card turns (seconds). */
export const FX_SEC: Record<FxKind, number> = { chrome: 0.7, prism: 1.0, etch: 1.3, glass: 1.5, nebula: 1.6, molten: 1.7, gold: 1.5, apex: 2.3, black: 2.6 };
/** The color the light under the card bleeds out in. */
export const FX_COLOR: Record<FxKind, string> = { chrome: "#e8f0ff", prism: "#c9b6ff", etch: "#ffffff", glass: "#ffb347", nebula: "#b18cff", molten: "#ff5a0a", gold: "#ffd766", apex: "#fff0b0", black: "#e7c778" };
export const BURST: Record<FxKind, string[]> = {
  chrome: ["#ffffff", "#cfd8e2", "#9fb2c8"], prism: ["#ff5e8a", "#ffd25e", "#5effa1", "#5ec8ff", "#b45eff"], etch: ["#ffffff", "#d9d9e0"],
  glass: ["#ffb347", "#ff4d6d", "#3f7bff", "#2fe07a", "#fff3c4"], nebula: ["#b18cff", "#ff4fd8", "#5ee7ff", "#ffffff"], molten: ["#ff6a1a", "#ffb000", "#ff2d00", "#fff1b0"],
  gold: ["#ffe9a0", "#e7c778", "#b8913a", "#fff6dc"], apex: ["#ff5e8a", "#ffd25e", "#5effa1", "#5ec8ff", "#b45eff", "#ffffff", "#ffe9a0"], black: ["#e7c778", "#fff1c4", "#b8913a", "#ffffff"],
};

interface Part { x: number; y: number; vx: number; vy: number; life: number; age: number; size: number; color: string; kind: number; rot: number; vr: number }

function rng(seed: number) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
function rgba(hex: string, a: number) { const n = parseInt(hex.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }

export class TableFx {
  private back: HTMLCanvasElement;
  private front: HTMLCanvasElement;
  private bg: CanvasRenderingContext2D | null;
  private fg: CanvasRenderingContext2D | null;
  private w = 0;
  private h = 0;
  private kind: FxKind | null = null;
  private t0 = 0;
  private dur = 1;
  private cx = 0;
  private cy = 0;
  private cw = 0;
  private ch = 0;
  private team = "#ffffff";
  private parts: Part[] = [];
  private cracks: Array<Array<[number, number]>> = [];
  private stars: Array<{ a: number; z: number; s: number; h: number }> = [];
  private shards: Array<{ x: number; y: number; tx: number; ty: number; rot: number; s: number; c: string }> = [];
  private ring: { t0: number; color: string } | null = null;
  private flash: { t0: number; color: string; d: number } | null = null;
  private rnd = rng(9);
  private lastT = 0;
  /** 0…1: how dark the room should be while a tell runs (the table reads it). */
  dim = 0;

  constructor(backLayer: HTMLCanvasElement, frontLayer: HTMLCanvasElement) {
    this.back = backLayer; this.front = frontLayer;
    this.bg = backLayer.getContext("2d"); this.fg = frontLayer.getContext("2d");
  }

  resize(w: number, h: number) {
    this.w = w; this.h = h;
    const d = Math.min(2, window.devicePixelRatio || 1);
    for (const c of [this.back, this.front]) { c.width = Math.round(w * d); c.height = Math.round(h * d); c.getContext("2d")?.setTransform(d, 0, 0, d, 0, 0); }
  }

  /** Start the tell for a card centered at (cx, cy), cw × ch on screen. */
  start(kind: FxKind, t: number, cx: number, cy: number, cw: number, ch: number, team: string) {
    this.kind = kind; this.t0 = t; this.dur = FX_SEC[kind]; this.cx = cx; this.cy = cy; this.cw = cw; this.ch = ch; this.team = /^#[0-9a-f]{6}$/i.test(team) ? team : "#ffffff";
    this.rnd = rng(kind.length * 131 + Math.floor(cx));
    const r = this.rnd;
    this.parts = [];
    this.stars = Array.from({ length: 320 }, () => ({ a: r() * Math.PI * 2, z: 0.05 + r(), s: 0.5 + r() * 1.4, h: r() }));
    this.cracks = [];
    for (let i = 0; i < 11; i += 1) { let x = cx, y = cy + ch * 0.1, a = (i / 11) * Math.PI * 2 + r() * 0.4; const pts: Array<[number, number]> = [[x, y]]; for (let k = 0; k < 16; k += 1) { a += (r() - 0.5) * 0.9; const st = 16 + r() * 26; x += Math.cos(a) * st; y += Math.sin(a) * st; pts.push([x, y]); } this.cracks.push(pts); }
    const cols = ["#c8102e", "#1a3fb8", "#f2a516", "#13803a", "#6b1fa0", "#0aa3b8"];
    this.shards = Array.from({ length: 46 }, (_, i) => { const a = r() * Math.PI * 2; const d = Math.max(this.w, this.h) * (0.6 + r() * 0.4); return { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, tx: cx + Math.cos(a) * (cw * 0.65 + r() * cw * 0.5), ty: cy + Math.sin(a) * (ch * 0.6 + r() * ch * 0.4), rot: r() * 6, s: 9 + r() * 16, c: cols[i % cols.length]! }; });
    this.ring = null; this.flash = null;
  }

  /** The card turned: a flash, a ring and a burst of particles. */
  burst(kind: FxKind | null, t: number, cx: number, cy: number, big: boolean) {
    const colors = kind ? BURST[kind] : ["#ffffff"];
    const r = rng(Math.floor(t * 1000));
    const n = big ? 160 : kind ? 70 : 0;
    for (let i = 0; i < n; i += 1) {
      const a = r() * Math.PI * 2, sp = (big ? 260 : 170) * (0.3 + r() * 1.1);
      this.parts.push({ x: cx + Math.cos(a) * this.cw * 0.3, y: cy + Math.sin(a) * this.ch * 0.3, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60, life: 0.8 + r() * 1.2, age: 0, size: 1.2 + r() * (big ? 3.4 : 2.4), color: colors[i % colors.length]!, kind: r() < 0.3 ? 1 : 0, rot: r() * 6, vr: (r() - 0.5) * 12 });
    }
    if (kind) { this.ring = { t0: t, color: colors[0]! }; this.flash = { t0: t, color: kind === "black" ? "#fff1c4" : "#ffffff", d: big ? 0.5 : 0.25 }; }
    this.kind = null;
  }

  stop() { this.kind = null; this.dim = 0; }
  clear() { this.stop(); this.parts = []; this.ring = null; this.flash = null; }
  busy() { return !!this.kind || this.parts.length > 0 || !!this.ring || !!this.flash; }

  /** Card shake for the tell, in px (the table adds it to the card's pose). */
  shake(t: number): [number, number] {
    if (!this.kind) return [0, 0];
    const u = Math.min(1, (t - this.t0) / this.dur);
    const amp = (this.kind === "apex" || this.kind === "black" ? 3.4 : this.kind === "molten" || this.kind === "nebula" ? 2.2 : 1.2) * u * u;
    return [Math.sin(t * 61) * amp, Math.cos(t * 53) * amp * 0.6];
  }

  /** Progress of the tell (0…1), or −1 when none is running. */
  progress(t: number) { return this.kind ? Math.min(1, (t - this.t0) / this.dur) : -1; }

  draw(t: number) {
    const b = this.bg, f = this.fg;
    if (!b || !f) return;
    const dt = Math.max(0, Math.min(0.05, t - this.lastT)); this.lastT = t;
    b.clearRect(0, 0, this.w, this.h); f.clearRect(0, 0, this.w, this.h);
    const { w: W, h: H, cx, cy, cw, ch } = this;
    const kind = this.kind;
    if (kind) {
      const u = Math.min(1, (t - this.t0) / this.dur); const T = t - this.t0;
      const col = FX_COLOR[kind];
      this.dim = kind === "black" ? Math.min(1, u * 3) : kind === "apex" ? Math.min(0.9, u * 2) : Math.min(0.6, u * 1.5);
      b.save();
      if (kind === "nebula") {
        b.globalCompositeOperation = "lighter";
        const speed = 0.25 + u * u * 3.2;
        for (const s0 of this.stars) {
          s0.z -= speed * dt * 0.9; if (s0.z < 0.02) s0.z += 1;
          const k = 1 / s0.z; const x = cx + Math.cos(s0.a) * 30 * k, y = cy + Math.sin(s0.a) * 30 * k; const len = Math.min(300, speed * 22 * k);
          b.strokeStyle = `hsla(${250 + s0.h * 80},90%,${70 + s0.h * 20}%,${Math.min(1, 0.15 + (1 - s0.z)) * Math.min(1, u * 3)})`; b.lineWidth = s0.s * Math.min(2.5, k * 0.35);
          b.beginPath(); b.moveTo(x, y); b.lineTo(x - Math.cos(s0.a) * len, y - Math.sin(s0.a) * len); b.stroke();
        }
      } else if (kind === "molten") {
        b.globalCompositeOperation = "lighter"; b.lineCap = "round"; b.lineJoin = "round";
        for (const c of this.cracks) {
          const n = Math.floor(c.length * Math.min(1, u * 1.25));
          if (n < 2) continue;
          b.beginPath(); for (let i = 0; i < n; i += 1) i ? b.lineTo(c[i]![0], c[i]![1]) : b.moveTo(c[i]![0], c[i]![1]);
          b.strokeStyle = "rgba(255,80,10,0.35)"; b.lineWidth = 14; b.stroke();
          b.strokeStyle = "rgba(255,140,30,0.8)"; b.lineWidth = 4.5; b.stroke();
          b.strokeStyle = "#fff0b0"; b.lineWidth = 1.6; b.stroke();
        }
        if (this.rnd() < 0.9) this.parts.push({ x: cx + (this.rnd() - 0.5) * cw * 1.6, y: cy + ch * 0.5 + this.rnd() * 30, vx: (this.rnd() - 0.5) * 30, vy: -60 - this.rnd() * 140, life: 1 + this.rnd(), age: 0, size: 1 + this.rnd() * 2.4, color: this.rnd() < 0.5 ? "#ff7a1a" : "#ffc04a", kind: 2, rot: 0, vr: 0 });
      } else if (kind === "glass") {
        b.globalCompositeOperation = "lighter";
        b.translate(cx, cy); b.rotate(T * 0.35);
        for (let i = 0; i < 12; i += 1) { b.rotate(Math.PI / 6); const g = b.createLinearGradient(0, 0, 0, -H); const hc = ["#ff4d6d", "#ffb347", "#3f7bff", "#2fe07a"][i % 4]!; g.addColorStop(0, rgba(hc, 0.30 * u)); g.addColorStop(1, rgba(hc, 0)); b.fillStyle = g; b.beginPath(); b.moveTo(0, 0); b.lineTo(-34, -H); b.lineTo(34, -H); b.closePath(); b.fill(); }
        b.setTransform(1, 0, 0, 1, 0, 0); b.scale(this.back.width / Math.max(1, W), this.back.height / Math.max(1, H));
        b.globalCompositeOperation = "source-over";
        const e = 1 - Math.pow(1 - Math.min(1, u * 1.2), 3);
        for (const sh of this.shards) { const x = sh.x + (sh.tx - sh.x) * e, y = sh.y + (sh.ty - sh.y) * e; b.save(); b.translate(x, y); b.rotate(sh.rot * (1 - e) + T * 0.2); b.globalAlpha = 0.9; b.fillStyle = sh.c; b.strokeStyle = "#0b0b0d"; b.lineWidth = 2.5; b.beginPath(); b.moveTo(0, -sh.s); b.lineTo(sh.s * 0.9, sh.s * 0.6); b.lineTo(-sh.s * 0.8, sh.s * 0.7); b.closePath(); b.fill(); b.stroke(); b.globalAlpha = 0.45; b.fillStyle = "#fff"; b.beginPath(); b.moveTo(0, -sh.s); b.lineTo(sh.s * 0.3, -sh.s * 0.2); b.lineTo(-sh.s * 0.2, -sh.s * 0.1); b.closePath(); b.fill(); b.restore(); }
      } else if (kind === "prism") {
        b.globalCompositeOperation = "lighter";
        b.translate(cx, cy);
        for (let i = 0; i < 14; i += 1) { const a = -Math.PI / 2 + (i - 6.5) * 0.11 + Math.sin(T * 1.6) * 0.15; b.save(); b.rotate(a); const g = b.createLinearGradient(0, 0, H * 0.9, 0); const hc = `hsla(${(i / 14) * 330 + T * 90},95%,62%,`; g.addColorStop(0, hc + `${0.55 * u})`); g.addColorStop(1, hc + "0)"); b.fillStyle = g; b.beginPath(); b.moveTo(0, -3); b.lineTo(H * 0.9, -22); b.lineTo(H * 0.9, 22); b.lineTo(0, 3); b.closePath(); b.fill(); b.restore(); }
      } else if (kind === "etch") {
        b.globalCompositeOperation = "lighter";
        const tc = this.team;
        for (let i = 0; i < 6; i += 1) { const y = cy - ch * 0.75 + ((T * 0.9 + i / 6) % 1) * ch * 1.5; const g = b.createLinearGradient(0, y, W, y); g.addColorStop(0, rgba(tc, 0)); g.addColorStop(0.5, rgba(tc, 0.75 * u)); g.addColorStop(1, rgba(tc, 0)); b.fillStyle = g; b.fillRect(0, y - 1, W, 2); b.fillStyle = rgba("#ffffff", 0.5 * u); b.fillRect(W * 0.3, y - 0.5, W * 0.4, 1); }
        if (this.rnd() < 0.8) { const side = this.rnd() < 0.5 ? -1 : 1; this.parts.push({ x: cx + side * cw * 0.5, y: cy + (this.rnd() - 0.5) * ch, vx: side * (60 + this.rnd() * 160), vy: -40 - this.rnd() * 80, life: 0.4 + this.rnd() * 0.4, age: 0, size: 1 + this.rnd() * 1.4, color: this.rnd() < 0.5 ? tc : "#ffffff", kind: 3, rot: 0, vr: 0 }); }
      } else if (kind === "gold") {
        b.globalCompositeOperation = "lighter";
        b.translate(cx, cy); b.rotate(T * 0.18);
        for (let i = 0; i < 18; i += 1) { b.rotate(Math.PI / 9); const g = b.createLinearGradient(0, 0, 0, -H * 0.8); g.addColorStop(0, rgba("#ffd766", 0.22 * u)); g.addColorStop(1, rgba("#ffd766", 0)); b.fillStyle = g; b.beginPath(); b.moveTo(0, 0); b.lineTo(-22, -H * 0.8); b.lineTo(22, -H * 0.8); b.closePath(); b.fill(); }
        for (let k = 0; k < 3; k += 1) if (this.rnd() < 0.9) this.parts.push({ x: cx + (this.rnd() - 0.5) * W * 0.9, y: cy + ch * 0.6 + this.rnd() * 80, vx: (this.rnd() - 0.5) * 20, vy: -40 - this.rnd() * 110, life: 1.3 + this.rnd(), age: 0, size: 0.8 + this.rnd() * 2.2, color: this.rnd() < 0.6 ? "#ffd766" : "#fff3c4", kind: 4, rot: 0, vr: 0 });
      } else if (kind === "apex") {
        b.globalCompositeOperation = "lighter";
        b.translate(cx, cy);
        const spin = T * (1.2 + u * 5);
        for (let arm = 0; arm < 7; arm += 1) {
          b.beginPath();
          for (let k = 0; k < 60; k += 1) { const rr = 8 + k * 7 * (0.5 + u); const a = spin + arm * ((Math.PI * 2) / 7) + k * 0.12; const x = Math.cos(a) * rr, y = Math.sin(a) * rr * 1.1; k ? b.lineTo(x, y) : b.moveTo(x, y); }
          b.strokeStyle = `hsla(${arm * 51 + T * 120},95%,62%,${0.55 * u})`; b.lineWidth = 6 + u * 10; b.stroke();
        }
        for (let i = 0; i < 24; i += 1) { b.save(); b.rotate(i * (Math.PI / 12) - spin * 0.25); const g = b.createLinearGradient(0, 0, 0, -H); g.addColorStop(0, rgba("#fff0b0", 0.25 * u)); g.addColorStop(1, rgba("#fff0b0", 0)); b.fillStyle = g; b.beginPath(); b.moveTo(0, 0); b.lineTo(-12, -H); b.lineTo(12, -H); b.closePath(); b.fill(); b.restore(); }
        for (const beat of [0.35, 0.62, 0.84]) { const k = (u - beat) / 0.2; if (k > 0 && k < 1) { b.strokeStyle = `hsla(${beat * 400},95%,70%,${0.8 * (1 - k)})`; b.lineWidth = 3 + 7 * (1 - k); b.beginPath(); b.ellipse(0, 0, 30 + k * W * 0.7, (30 + k * W * 0.7) * 1.15, 0, 0, Math.PI * 2); b.stroke(); } }
      } else if (kind === "black") {
        b.globalCompositeOperation = "lighter";
        for (const beat of [0.3, 0.62]) {
          const k = (u - beat) / 0.28;
          if (k > 0 && k < 1) { b.strokeStyle = rgba("#e7c778", 0.7 * (1 - k)); b.lineWidth = 2 + 6 * (1 - k); b.beginPath(); b.arc(cx, cy, 40 + k * W * 0.6, 0, Math.PI * 2); b.stroke(); }
        }
        b.lineCap = "round";
        const grow = Math.max(0, (u - 0.3) / 0.6);
        for (const c of this.cracks) { const n = Math.floor(c.length * Math.min(1, grow)); if (n < 2) continue; b.beginPath(); for (let i = 0; i < n; i += 1) i ? b.lineTo(c[i]![0], c[i]![1]) : b.moveTo(c[i]![0], c[i]![1]); b.strokeStyle = "rgba(231,199,120,0.25)"; b.lineWidth = 7; b.stroke(); b.strokeStyle = "#f1d27a"; b.lineWidth = 1.6; b.stroke(); }
      } else if (kind === "chrome") {
        b.globalCompositeOperation = "lighter";
        if (this.rnd() < 0.9) for (let k = 0; k < 2; k += 1) { const a = this.rnd() * Math.PI * 2; this.parts.push({ x: cx + Math.cos(a) * cw * 0.55, y: cy + Math.sin(a) * ch * 0.55, vx: Math.cos(a) * (80 + this.rnd() * 140), vy: Math.sin(a) * (80 + this.rnd() * 140), life: 0.4 + this.rnd() * 0.3, age: 0, size: 1 + this.rnd(), color: "#ffffff", kind: 3, rot: 0, vr: 0 }); }
      }
      b.restore();
      // the light bleeding out from under the card, in every tell
      b.save(); b.globalCompositeOperation = "lighter";
      const pulse = 0.75 + 0.25 * Math.sin(T * (6 + u * 10));
      const spread = cw * (0.3 + u * 0.95);
      const g = b.createRadialGradient(cx, cy, Math.min(cw, ch) * 0.4, cx, cy, Math.max(cw, ch) * 0.5 + spread);
      g.addColorStop(0, rgba(col, Math.min(1, 1.1 * u * pulse))); g.addColorStop(0.45, rgba(col, 0.35 * u * pulse)); g.addColorStop(1, rgba(col, 0));
      b.fillStyle = g; b.fillRect(0, 0, W, H);
      b.restore();
      // tight edge glow drawn over the card's outline
      f.save(); f.globalCompositeOperation = "lighter"; f.shadowColor = col; f.shadowBlur = 22 + u * 30; f.strokeStyle = rgba(col, Math.min(1, 0.9 * u * pulse)); f.lineWidth = 2.5 + u * 3.5;
      const k2 = 1.08, ew = cw * k2, eh = ch * k2, rr = ew * 0.056; f.beginPath(); f.roundRect(cx - ew / 2, cy - eh / 2, ew, eh, rr); f.stroke(); f.restore();
    } else this.dim = Math.max(0, this.dim - dt * 1.8);

    // particles (in front)
    f.save(); f.globalCompositeOperation = "lighter";
    const keep: Part[] = [];
    for (const p of this.parts) {
      p.age += dt; if (p.age >= p.life) continue;
      p.vy += (p.kind === 2 || p.kind === 4 ? -10 : 120) * dt; p.vx *= 1 - dt * 0.8; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      const a = 1 - p.age / p.life;
      if (p.kind === 1) { f.save(); f.translate(p.x, p.y); f.rotate(p.rot); f.fillStyle = rgba(p.color, a); f.fillRect(-p.size * 1.6, -p.size * 0.5, p.size * 3.2, p.size); f.restore(); }
      else if (p.kind === 3) { f.strokeStyle = rgba(p.color, a); f.lineWidth = p.size; f.beginPath(); f.moveTo(p.x, p.y); f.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); f.stroke(); }
      else { const tw = p.kind === 4 ? 0.5 + 0.5 * Math.sin(p.age * 14 + p.x) : 1; f.fillStyle = rgba(p.color, a * tw); f.beginPath(); f.arc(p.x, p.y, p.size, 0, Math.PI * 2); f.fill(); }
      keep.push(p);
    }
    this.parts = keep;
    if (this.ring) {
      const k = (t - this.ring.t0) / 0.7;
      if (k >= 1) this.ring = null;
      else { f.strokeStyle = rgba(this.ring.color, 0.8 * (1 - k)); f.lineWidth = 2 + 10 * (1 - k); f.beginPath(); f.ellipse(this.cx, this.cy, 40 + k * W * 0.75, (40 + k * W * 0.75) * 1.1, 0, 0, Math.PI * 2); f.stroke(); }
    }
    f.restore();
    if (this.flash) {
      const k = (t - this.flash.t0) / this.flash.d;
      if (k >= 1) this.flash = null; else { f.fillStyle = rgba(this.flash.color, 0.55 * (1 - k) * (1 - k)); f.fillRect(0, 0, W, H); }
    }
  }
}
