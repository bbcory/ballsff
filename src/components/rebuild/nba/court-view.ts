/**
 * Rebuild NBA — the court you watch a game on. A canvas half court with ten players and a ball,
 * drawn from the engine's play list: it shows what already happened in a possession and never
 * changes it. Framework-free; nba-live.tsx owns it.
 */
import type { PlayEvent } from "@/lib/rebuild/nba/engine";

export interface Tok {
  id: string;
  j: string;
  n: string;
}
interface Man extends Tok {
  x: number;
  y: number;
  tx: number;
  ty: number;
}
export interface Kit {
  c: string;
  c2: string;
  ink: string;
}

interface Seg {
  ms: number;
  on?: () => void;
  /** Ball flight during this segment. */
  fly?: { from: () => [number, number]; to: () => [number, number]; arc: number };
}

const W = 500;
const H = 440;
const HOOP: [number, number] = [250, 52];

/** Five-out, horns, two-out and post looks: [x, y] by lineup slot, smallest player first. */
const SETS: [number, number][][] = [
  [[250, 330], [440, 215], [62, 215], [40, 60], [300, 130]],
  [[250, 345], [452, 70], [48, 70], [165, 235], [335, 235]],
  [[165, 320], [345, 320], [455, 110], [45, 110], [215, 125]],
  [[250, 320], [430, 240], [72, 240], [455, 62], [195, 105]],
];

const hash = (n: number) => {
  let x = (n + 1) * 2654435761;
  x ^= x >>> 15;
  x = Math.imul(x, 2246822519);
  x ^= x >>> 13;
  return (x >>> 0) / 4294967296;
};

export class CourtView {
  private ctx: CanvasRenderingContext2D;
  private men: [Man[], Man[]] = [[], []];
  private ball = { x: 250, y: 300, z: 0 };
  private holder: { s: 0 | 1; i: number } | null = null;
  private segs: Seg[] = [];
  private t = 0;
  private flying: Seg["fly"] | null = null;
  private pop: { t: string; x: number; y: number; life: number; c: string } | null = null;
  private spot: { s: 0 | 1; i: number } | null = null;
  private wood: HTMLCanvasElement | null = null;
  private scale = 1;
  private salt = 0;
  speed = 1;
  /** Called for each event as it happens on screen. */
  onEvent: ((e: PlayEvent) => void) | null = null;

  constructor(
    private cv: HTMLCanvasElement,
    private kits: [Kit, Kit],
    private label: string,
  ) {
    this.ctx = cv.getContext("2d")!;
    this.resize();
  }

  resize() {
    const r = this.cv.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width * dpr));
    this.cv.width = w;
    this.cv.height = Math.round((w * H) / W);
    this.scale = w / W;
    this.wood = null;
  }

  get idle() {
    return this.segs.length === 0;
  }

  setFives(home: Tok[], away: Tok[]) {
    [home, away].forEach((five, s) => {
      const old = this.men[s as 0 | 1];
      this.men[s as 0 | 1] = five.map((p, i) => {
        const was = old.find((m) => m.id === p.id);
        // A new man walks on from the bench.
        if (was) return { ...was, ...p };
        // Opening tip: everyone around the circle. Later: a new man walks on from the bench.
        const a = ((i + (s ? 0.5 : 0)) / 5) * Math.PI * 2;
        const [tx, ty] = [250 + Math.cos(a) * 96, 300 + Math.sin(a) * 74];
        return old.length ? { ...p, x: s ? 520 : -20, y: 330 + i * 12, tx, ty } : { ...p, x: tx, y: ty, tx, ty };
      });
    });
    this.holder = null;
  }

  private pos(s: 0 | 1, i: number): [number, number] {
    const m = this.men[s][i];
    return m ? [m.x, m.y] : [250, 300];
  }
  private move(s: 0 | 1, i: number, x: number, y: number) {
    const m = this.men[s][i];
    if (!m) return;
    m.tx = Math.max(20, Math.min(W - 20, x));
    m.ty = Math.max(16, Math.min(H - 14, y));
  }
  /** Defenders sit between their man and the rim. */
  private guard(os: 0 | 1, tight = 0.2) {
    const ds = (1 - os) as 0 | 1;
    this.men[os].forEach((m, i) => this.move(ds, i, m.tx + (HOOP[0] - m.tx) * tight, m.ty + (HOOP[1] + 14 - m.ty) * tight));
  }

  /** Queue one possession. `find` maps a play's player index to his place in the five. */
  play(events: PlayEvent[], os: 0 | 1, find: (s: 0 | 1, p: number | undefined) => number) {
    this.salt++;
    const r = (k: number) => hash(this.salt * 31 + k);
    const add = (s: Seg) => this.segs.push(s);
    const live = events.some((e) => e.k === "make" || e.k === "miss" || e.k === "tov" || e.k === "foul");
    let shotAt: [number, number] = [250, 200];
    let started = false;
    const setUp = () => {
      if (started || !live) return;
      started = true;
      const set = SETS[Math.floor(r(1) * SETS.length)]!;
      const flip = r(2) < 0.5;
      add({
        ms: 620,
        on: () => {
          set.forEach(([x, y], i) => this.move(os, i, (flip ? W - x : x) + (r(10 + i) - 0.5) * 34, y + (r(20 + i) - 0.5) * 26));
          this.guard(os);
          this.holder = { s: os, i: 0 };
          this.spot = null;
        },
      });
    };
    const pass = (to: number) => {
      add({
        ms: 260,
        fly: { from: () => [this.ball.x, this.ball.y], to: () => this.pos(os, to), arc: 5 },
        on: () => {
          this.holder = null;
          this.men[os].forEach((m, i) => i !== to && this.move(os, i, m.tx + (r(40 + i + to) - 0.5) * 70, m.ty + (r(50 + i + to) - 0.5) * 46));
          this.guard(os);
        },
      });
      add({ ms: 120, on: () => void (this.holder = { s: os, i: to }) });
    };
    const toShooter = (who: number, helper: number, z: number) => {
      setUp();
      const first = helper >= 0 ? helper : r(3) < 0.6 ? Math.floor(r(4) * 5) : -1;
      if (first > 0 && first !== who) pass(first);
      const side = r(5) < 0.5 ? -1 : 1;
      const ang = (r(6) * 1.15 + 0.2) * side;
      const rad = z === 0 ? 22 + r(7) * 22 : z === 1 ? 120 + r(7) * 60 : 252 + r(7) * 14;
      shotAt = z === 2 && r(8) < 0.3 ? [side < 0 ? 22 : 478, 62 + r(9) * 40] : [HOOP[0] + Math.sin(ang) * rad, HOOP[1] + Math.cos(ang) * rad + (z === 0 ? 8 : 0)];
      const spot = shotAt;
      add({
        ms: z === 0 ? 120 : 260,
        on: () => {
          if (z !== 0) this.move(os, who, spot[0], spot[1]);
          this.guard(os, 0.17);
        },
      });
      if (first !== who && !(first === -1 && who === 0)) pass(who);
      add({
        ms: z === 0 ? 420 : 170,
        on: () => {
          this.holder = { s: os, i: who };
          this.spot = { s: os, i: who };
          this.move(os, who, spot[0], spot[1]);
          this.guard(os, 0.13);
        },
      });
    };
    let shooter = -1;
    events.forEach((e, k) => {
      const say = () => this.onEvent?.(e);
      const next = events[k + 1];
      switch (e.k) {
        case "make":
        case "miss": {
          const who = find(e.s, e.p);
          shooter = who;
          const three = e.z === 2;
          toShooter(who, e.k === "make" ? find(e.s, e.p2) : -1, e.z ?? 1);
          const blocked = e.k === "miss" && e.p2 !== undefined;
          const at = shotAt;
          add({
            ms: blocked ? 170 : e.z === 0 ? 260 : three ? 620 : 480,
            on: () => void (this.holder = null),
            fly: { from: () => [at[0], at[1]], to: () => (blocked ? [at[0] + (HOOP[0] - at[0]) * 0.25, at[1] + (HOOP[1] - at[1]) * 0.25] : HOOP), arc: blocked ? 16 : e.z === 0 ? 14 : three ? 74 : 48 },
          });
          if (e.k === "make")
            add({
              ms: 520,
              on: () => {
                say();
                this.flash(three ? "+3" : "+2", HOOP[0], HOOP[1] + 40, this.kits[e.s].ink);
              },
            });
          else {
            const off: [number, number] = [HOOP[0] + (r(60 + k) - 0.5) * 150, HOOP[1] + 30 + r(61 + k) * 80];
            add({
              ms: 300,
              on: () => {
                say();
                if (blocked) this.flash("Blocked", at[0], at[1] - 26, this.kits[(1 - e.s) as 0 | 1].ink);
              },
              fly: { from: () => [this.ball.x, this.ball.y], to: () => off, arc: 22 },
            });
          }
          break;
        }
        case "reb": {
          const who = find(e.s, e.p);
          add({
            ms: 240,
            on: () => {
              say();
              this.move(e.s, who, this.ball.x, this.ball.y);
              if (e.v) this.flash("Second chance", this.ball.x, this.ball.y - 30, this.kits[e.s].ink);
            },
          });
          add({ ms: 160, on: () => void (this.holder = { s: e.s, i: who }) });
          break;
        }
        case "tov": {
          setUp();
          const who = find(e.s, e.p);
          if (who > 0) pass(who);
          const st = e.p2 !== undefined ? find((1 - e.s) as 0 | 1, e.p2) : -1;
          add({
            ms: 620,
            on: () => {
              say();
              const [x, y] = this.pos(e.s, Math.max(0, who));
              this.flash(st >= 0 ? "Steal" : "Turnover", x, y - 28, this.kits[(1 - e.s) as 0 | 1].ink);
              if (st >= 0) {
                this.move((1 - e.s) as 0 | 1, st, x, y + 30);
                this.holder = { s: (1 - e.s) as 0 | 1, i: st };
              } else this.holder = null;
            },
          });
          break;
        }
        case "foul":
          setUp();
          add({
            ms: next?.k === "ft" ? 420 : 340,
            on: () => {
              say();
              const [x, y] = this.pos(e.s, Math.max(0, find(e.s, e.p)));
              this.flash("Foul", x, y - 28, "#f5c451");
            },
          });
          break;
        case "ft": {
          const who = find(e.s, e.p);
          if (events[k - 1]?.k !== "ft")
            add({
              ms: 380,
              on: () => {
                this.spot = { s: e.s, i: who };
                this.holder = { s: e.s, i: who };
                let a = 0;
                let b = 0;
                this.men[e.s].forEach((_, i) => (i === who ? this.move(e.s, i, 250, 196) : this.move(e.s, i, a++ % 2 ? 352 : 148, 112 + Math.floor(a / 2) * 44)));
                this.men[(1 - e.s) as 0 | 1].forEach((_, i) => this.move((1 - e.s) as 0 | 1, i, b++ % 2 ? 352 : 148, 84 + Math.floor(b / 2) * 50));
              },
            });
          add({ ms: 330, on: () => void (this.holder = null), fly: { from: () => [250, 190], to: () => HOOP, arc: 46 } });
          add({
            ms: 230,
            on: () => {
              say();
              this.flash(e.v ? "+1" : "Miss", HOOP[0], HOOP[1] + 40, e.v ? this.kits[e.s].ink : "#9aa0aa");
              if (next?.k === "ft") this.holder = { s: e.s, i: who };
            },
          });
          break;
        }
        default:
          add({ ms: e.k === "to" ? 500 : e.k === "per" ? 300 : 40, on: say });
      }
    });
    void shooter;
  }

  /** Finish whatever is queued at once (events still fire, in order). */
  flush() {
    const l = this.segs;
    this.segs = [];
    this.flying = null;
    this.t = 0;
    for (const s of l) if (!(s as { ran?: 1 }).ran) s.on?.();
    this.pop = null;
    for (const side of this.men) for (const m of side) [m.x, m.y] = [m.tx, m.ty];
  }

  private flash(t: string, x: number, y: number, c: string) {
    this.pop = { t, x, y, life: 1, c };
  }

  frame(dt: number) {
    let ms = Math.min(60, dt) * this.speed;
    const ease = 1 - Math.exp(-ms / 150);
    for (const side of this.men)
      for (const m of side) {
        m.x += (m.tx - m.x) * ease;
        m.y += (m.ty - m.y) * ease;
      }
    while (ms > 0 && this.segs.length) {
      const s = this.segs[0]! as Seg & { ran?: 1; a?: [number, number] };
      if (!s.ran) {
        s.ran = 1;
        s.on?.();
        if (s.fly) s.a = s.fly.from();
        this.flying = s.fly ?? null;
      }
      const use = Math.min(ms, s.ms - this.t);
      this.t += use;
      ms -= use;
      if (s.fly && s.a) {
        const u = Math.min(1, this.t / s.ms);
        const b = s.fly.to();
        this.ball.x = s.a[0] + (b[0] - s.a[0]) * u;
        this.ball.y = s.a[1] + (b[1] - s.a[1]) * u;
        this.ball.z = Math.sin(u * Math.PI) * s.fly.arc;
      }
      if (this.t >= s.ms) {
        this.segs.shift();
        this.t = 0;
        this.flying = null;
      }
    }
    if (!this.flying) {
      this.ball.z *= 0.8;
      if (this.holder) {
        const [x, y] = this.pos(this.holder.s, Math.max(0, this.holder.i));
        this.ball.x += (x + 13 - this.ball.x) * Math.min(1, ease * 2.4);
        this.ball.y += (y + 5 - this.ball.y) * Math.min(1, ease * 2.4);
      }
    }
    if (this.pop) {
      this.pop.life -= (Math.min(60, dt) * Math.min(2, this.speed)) / 900;
      if (this.pop.life <= 0) this.pop = null;
    }
    this.draw();
  }

  private floor(): HTMLCanvasElement {
    if (this.wood) return this.wood;
    const c = document.createElement("canvas");
    c.width = this.cv.width;
    c.height = this.cv.height;
    const g = c.getContext("2d")!;
    g.scale(this.scale, this.scale);
    // Boards.
    for (let i = 0; i < 40; i++) {
      const v = hash(i * 7 + 3);
      g.fillStyle = `hsl(31 ${34 + v * 8}% ${49 + v * 7}%)`;
      g.fillRect(i * 12.5, 0, 12.6, H);
      g.fillStyle = "rgba(60,32,10,.13)";
      for (let k = 0; k < 4; k++) g.fillRect(i * 12.5, hash(i * 13 + k) * H, 12.5, 1);
      g.fillRect(i * 12.5, 0, 0.7, H);
    }
    const kit = this.kits[0];
    g.globalAlpha = 0.86;
    g.fillStyle = kit.c;
    g.fillRect(170, 0, 160, 190);
    g.globalAlpha = 1;
    g.strokeStyle = "rgba(255,255,255,.88)";
    g.lineWidth = 3;
    g.strokeRect(1.5, 1.5, W - 3, H + 40);
    g.strokeRect(170, 0, 160, 190);
    const path = (f: (p: CanvasRenderingContext2D) => void, dash: number[] = []) => {
      g.setLineDash(dash);
      g.beginPath();
      f(g);
      g.stroke();
      g.setLineDash([]);
    };
    path((p) => p.arc(250, 190, 60, 0, Math.PI));
    path((p) => p.arc(250, 190, 60, Math.PI, 0), [9, 9]);
    path((p) => {
      p.moveTo(30, 0);
      p.lineTo(30, 140);
      const a = Math.atan2(140 - HOOP[1], 30 - HOOP[0]);
      p.arc(HOOP[0], HOOP[1], Math.hypot(220, 88), a, Math.PI - a, true);
      p.lineTo(470, 0);
    });
    path((p) => p.arc(250, 52, 40, 0, Math.PI));
    // Center-court logo at the bottom edge.
    g.globalAlpha = 0.9;
    g.fillStyle = kit.c;
    g.beginPath();
    g.arc(250, H + 34, 92, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
    path((p) => p.arc(250, H + 34, 92, 0, Math.PI * 2));
    g.fillStyle = "rgba(255,255,255,.92)";
    g.font = "34px 'Bebas Neue', Impact, sans-serif";
    g.textAlign = "center";
    g.fillText(this.label, 250, H - 10);
    // Light falling off toward the corners.
    const v = g.createRadialGradient(250, 170, 120, 250, 200, 400);
    v.addColorStop(0, "rgba(255,240,215,.10)");
    v.addColorStop(1, "rgba(8,5,2,.50)");
    g.fillStyle = v;
    g.fillRect(0, 0, W, H);
    this.wood = c;
    return c;
  }

  private draw() {
    const g = this.ctx;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.floor(), 0, 0);
    g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    const all = ([0, 1] as const).flatMap((s) => this.men[s].map((m, i) => ({ m, s, i }))).sort((a, b) => a.m.y - b.m.y);
    for (const { m, s, i } of all) {
      const k = this.kits[s];
      const has = (this.holder?.s === s && this.holder.i === i) || (this.spot?.s === s && this.spot.i === i);
      g.fillStyle = "rgba(0,0,0,.34)";
      g.beginPath();
      g.ellipse(m.x, m.y + 11, 15, 6, 0, 0, Math.PI * 2);
      g.fill();
      if (has) {
        g.strokeStyle = "rgba(255,255,255,.9)";
        g.lineWidth = 2.5;
        g.beginPath();
        g.arc(m.x, m.y, 19.5, 0, Math.PI * 2);
        g.stroke();
      }
      g.fillStyle = s === 0 ? "#f6f4ee" : k.c;
      g.beginPath();
      g.arc(m.x, m.y, 15, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = s === 0 ? k.c : k.c2;
      g.lineWidth = 3.5;
      g.stroke();
      g.fillStyle = s === 0 ? k.c : "#ffffff";
      g.font = "18px 'Bebas Neue', Impact, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(m.j || "–", m.x, m.y + 1);
      if (has) {
        g.font = "600 14px Barlow, system-ui, sans-serif";
        const w = g.measureText(m.n).width + 12;
        const x = Math.max(w / 2 + 3, Math.min(W - w / 2 - 3, m.x));
        const y = m.y + 31;
        g.fillStyle = "rgba(10,10,12,.82)";
        g.fillRect(x - w / 2, y - 9, w, 18);
        g.fillStyle = "#fff";
        g.fillText(m.n, x, y);
      }
    }
    // Backboard and rim sit above the players.
    g.strokeStyle = "#fff";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(220, 38);
    g.lineTo(280, 38);
    g.stroke();
    g.strokeStyle = "#ef6a2c";
    g.lineWidth = 3.5;
    g.beginPath();
    g.arc(HOOP[0], HOOP[1], 9, 0, Math.PI * 2);
    g.stroke();
    // Ball and its shadow.
    const b = this.ball;
    const r = 6.5 + b.z * 0.035;
    g.fillStyle = "rgba(0,0,0,.3)";
    g.beginPath();
    g.ellipse(b.x + b.z * 0.18, b.y + 6 + b.z * 0.12, 6, 3, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#e8792f";
    g.beginPath();
    g.arc(b.x, b.y - b.z, r, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#5b2a0c";
    g.lineWidth = 1.2;
    g.stroke();
    g.beginPath();
    g.moveTo(b.x - r, b.y - b.z);
    g.lineTo(b.x + r, b.y - b.z);
    g.stroke();
    if (this.pop) {
      const p = this.pop;
      g.globalAlpha = Math.min(1, p.life * 2.2);
      g.font = `${p.t.startsWith("+") ? 54 : 32}px 'Bebas Neue', Impact, sans-serif`;
      g.textAlign = "center";
      const y = p.y - (1 - p.life) * 18;
      g.lineWidth = 7;
      g.strokeStyle = "rgba(8,8,10,.85)";
      g.strokeText(p.t, p.x, y);
      g.fillStyle = p.c;
      g.fillText(p.t, p.x, y);
      g.globalAlpha = 1;
    }
  }
}
