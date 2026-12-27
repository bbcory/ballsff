/**
 * The catch hits (BB Players/FEEL.md), feels B and C: in the picture of the touch a burst of light round his hands, and the game stands still for three pictures (five for
 * a perfect one) while the camera comes in, the light opens and the ball is pressed together. The picture never stands, only the men do. Timed perfectly it is brighter and says so; over a man it says MOSSED. A miss is quiet: a thin mark over JUMP shows early or late.
 * It shows what the rules have said (AirEnd) and decides nothing. Its own clock is the wall's: the stop doesn't stop it. A plain ball on his feet with nobody near has the light and no stop.
 */
import type { AirEnd } from "@/lib/rebuild/play/air-practice";

export interface Hit {
  perfect: boolean;
  over: boolean;
}
export const HIT = {
  /** The game stands still for so long (seconds: three pictures at sixty a second), a perfect one longer (five). Then full speed at once. */
  stop: 0.055, stopPerfect: 0.088,
  /** The camera is in after this long, and out again. */
  in: 0.1, stays: 0.06, out: 0.32,
  /** How far in it comes (the stage's `punch`). */
  punch: 1.7, perfect: 2.6,
  light: 0.42, word: 0.5, wordOut: 0.14, mark: 0.9,
} as const;
const smooth = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));

/** The ring is closed at this share of the time until he can grab (RUNS.lunge.tells): the last good moment is as it closes, after it a cut is worth less and less. */
export const CLOSES = 0.78;
/**
 * The corner throws himself forward: "cut now". A ring in the grass round his feet that closes in `tells` seconds. One colour from
 * the first picture on: any moment of it is the right one. `at` = his feet on the picture
 * (x, y, pixels a yard, in sight), `t` = seconds into it.
 */
export function lungeRing(c: CanvasRenderingContext2D, at: readonly [number, number, number, boolean], t: number, tells: number, /** For his legs: jump it. Gold, and two of them. */ low = false) {
  if (!at[3] || t < 0 || t > tells + 0.12) return;
  const u = Math.min(1, t / tells), r = Math.max(26, at[2] * (2.1 - 1.2 * u));
  c.save();
  c.globalAlpha = t > tells ? 1 - (t - tells) / 0.12 : 1;
  for (const k of low ? [1, 0.62] : [1])
    for (const [wide, col] of [[8.5, "rgba(5, 9, 20, 0.6)"], [5, low ? "#ffd447" : "#ff5a3c"]] as const) {
      c.beginPath();
      [c.lineWidth, c.strokeStyle] = [wide, col];
      c.ellipse(at[0], at[1], r * k, r * k * 0.36, 0, 0, Math.PI * 2);
      c.stroke();
    }
  c.restore();
}

/** He covers: the ring at his feet, bright gold as long as he is right on his man, thin and pale when he isn't. As the ball is thrown it stays as it was then. */
export function closeRing(c: CanvasRenderingContext2D, at: readonly [number, number, number, boolean], on: boolean) {
  if (!at[3]) return;
  const r = Math.max(22, at[2] * 0.95);
  c.save();
  for (const [wide, col] of on ? ([[9, "rgba(5, 9, 20, 0.55)"], [5.5, "#ffd447"]] as const) : ([[5, "rgba(5, 9, 20, 0.35)"], [2.5, "rgba(255, 255, 255, 0.6)"]] as const)) {
    c.beginPath();
    [c.lineWidth, c.strokeStyle] = [wide, col];
    c.ellipse(at[0], at[1], r, r * 0.36, 0, 0, Math.PI * 2);
    c.stroke();
  }
  c.restore();
}

/** The ball wasn't his: his own timing if it was that, else who won it, else that he never got there. One of the three, always the same words (Cory, Dec 27). */
export const lostWord = (e: Pick<AirEnd, "timed" | "kind" | "front">): string | null =>
  e.kind === "caught" || e.kind === "saved" ? null : e.timed === "early" ? "TOO EARLY" : e.timed === "late" ? "TOO LATE" : e.front ? "HE WAS IN FRONT" : e.kind === "picked" ? "PICKED OFF" : e.kind === "knocked" ? "KNOCKED AWAY" : "OUT OF REACH";

export class CatchHits {
  private t = 99;
  private hit: Hit | null = null;
  private stop = 0;
  private says: { text: string; gold: boolean; t: number } | null = null;
  private mark: { off: number; t: number } | null = null;

  /** The ball is decided. `his` = the thumb's man has it. Gives what the touch is called; null: no touch of his. */
  end(e: Pick<AirEnd, "timed" | "off" | "over">, his: boolean, /** What it is called when he covers: a hand on it, or his. */ word?: string, /** Not his: why, in a word or two (lostWord). */ lost?: string | null): Hit | null {
    if (e.timed === "early" || e.timed === "late") this.mark = { off: e.off, t: 0 };
    if (!his && lost) this.says = { text: lost, gold: false, t: 0 };
    if (!his) return null;
    this.t = 0;
    this.hit = { perfect: e.timed === "perfect", over: e.over };
    this.stop = this.hit.perfect ? HIT.stopPerfect : e.timed === null && !e.over ? 0 : HIT.stop;
    if (word) (this.says = { text: this.hit.perfect ? `PERFECT ${word}` : word, gold: this.hit.perfect, t: 0 }), (this.stop = Math.max(this.stop, HIT.stop));
    else if (this.hit.over || this.hit.perfect) this.says = { text: this.hit.over ? (this.hit.perfect ? "PERFECT MOSS" : "MOSSED") : "PERFECT", gold: this.hit.perfect, t: 0 };
    return this.hit;
  }
  /** Over the line with it. (What the catch was is said to its end first: one after the other, each to be read.) */
  touchdown() {
    const s = { text: "TOUCHDOWN", gold: true, t: 0 };
    if (this.says && this.says.t < HIT.word) this.then = s;
    else this.says = s;
  }
  private then: { text: string; gold: boolean; t: number } | null = null;
  /** What it says now, for a test and for who looks on. */
  get word(): string | null {
    return this.says?.text ?? null;
  }
  /** A new world, or another feel: nothing of the last one. */
  clear() {
    this.t = 99;
    this.hit = this.says = this.then = this.mark = null;
  }
  /** Once a drawn picture, in the wall's seconds. */
  step(dt: number) {
    this.t += dt;
    if (this.says && (this.says.t += dt) > (this.then ? HIT.word : HIT.word + HIT.wordOut)) (this.says = this.then), (this.then = null);
    if (this.mark && (this.mark.t += dt) > HIT.mark) this.mark = null;
  }
  /** The game stands still just now. */
  get stopped(): boolean {
    return this.t < this.stop;
  }
  /** How far the ball is pressed together in his hands (0 to 1). */
  get squeeze(): number {
    const u = this.t / Math.max(0.06, this.stop + 0.04);
    return this.hit && u < 1 ? Math.sin(Math.PI * Math.min(1, u * 0.8 + 0.2)) : 0;
  }
  /** How far the camera is in. */
  get punch(): number {
    if (!this.hit) return 0;
    const t = this.t, k = t < HIT.in ? smooth(t / HIT.in) : 1 - smooth((t - HIT.in - HIT.stays) / HIT.out);
    return k * (this.hit.perfect ? HIT.perfect : HIT.punch);
  }

  /** Over the picture. `ball` = where the ball is on it (x, y, pixels a yard, in sight), `jump` = the middle of the top of the JUMP button. */
  draw(c: CanvasRenderingContext2D, w: number, h: number, ball: readonly [number, number, number, boolean], jump: readonly [number, number]) {
    c.save();
    if (this.hit && this.t < HIT.light && ball[3]) this.burst(c, ball[0], ball[1], Math.max(24, Math.min(64, ball[2] * 1.05)));
    const s = this.says;
    if (s) {
      const pop = 1 + 0.35 * (1 - smooth(s.t / 0.09)), size = Math.min(h * 0.17, (w * 0.62) / Math.max(5, s.text.length * 0.56)) * pop;
      c.globalAlpha = Math.min(1, 0.7 + s.t / 0.06) * (1 - smooth((s.t - HIT.word) / HIT.wordOut));
      c.font = `${size}px ${getComputedStyle(c.canvas).getPropertyValue("--font-display") || "Impact, sans-serif"}`;
      [c.textAlign, c.textBaseline, c.lineJoin, c.lineWidth] = ["center", "middle", "round", size * 0.16];
      c.strokeStyle = "rgba(5, 9, 20, 0.9)";
      c.strokeText(s.text, w / 2, h * 0.2);
      c.fillStyle = s.gold ? "#ffd447" : "#ffffff";
      c.fillText(s.text, w / 2, h * 0.2);
    }
    const m = this.mark;
    if (m) {
      // (Left of the middle: too early. Right of it: too late.)
      const half = 46, [x, y] = jump, at = Math.max(-1, Math.min(1, -m.off / 0.25)) * half;
      c.globalAlpha = 1 - smooth((m.t - HIT.mark + 0.25) / 0.25);
      c.lineCap = "round";
      for (const [a, b, wide, col] of [[-half, half, 7, "rgba(5, 9, 20, 0.75)"], [-half, half, 3, "rgba(255, 255, 255, 0.55)"], [-6, 6, 4, "#5fe08a"]] as const) {
        c.beginPath();
        [c.lineWidth, c.strokeStyle] = [wide, col];
        c.moveTo(x + a, y), c.lineTo(x + b, y);
        c.stroke();
      }
      c.beginPath();
      [c.lineWidth, c.strokeStyle] = [4, "#ff7a59"];
      c.moveTo(x + at, y - 9), c.lineTo(x + at, y + 9);
      c.stroke();
    }
    c.restore();
  }
  private burst(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
    // (A plain one has the light and the ring, no rays, so that the big ones are big: rays over a man, golden ones for a perfect one.)
    const u = this.t / HIT.light, gold = this.hit!.perfect, plain = !gold && !this.hit!.over, big = r * (gold ? 3.6 : plain ? 2.4 : 2.7), k = (1 - smooth(u));
    const g = c.createRadialGradient(x, y, 0, x, y, big * (0.55 + 0.45 * smooth(u * 2)));
    // (Open in the middle: his hands and the ball are to be seen, the light is round them.)
    g.addColorStop(0, "rgba(255, 255, 255, 0.12)");
    g.addColorStop(0.12, "rgba(255, 255, 255, 0.3)");
    g.addColorStop(0.24, gold ? "rgba(255, 240, 170, 0.95)" : "rgba(240, 248, 255, 0.85)");
    g.addColorStop(0.45, gold ? "rgba(255, 205, 60, 0.6)" : "rgba(170, 215, 255, 0.4)");
    g.addColorStop(1, "rgba(255, 220, 120, 0)");
    c.globalAlpha = k;
    // (Light on light: added to the picture, not laid over him.)
    c.globalCompositeOperation = "lighter";
    c.fillStyle = g;
    c.fillRect(x - big, y - big, big * 2, big * 2);
    // Sparks straight out of it, and a ring that is gone at once.
    const n = gold ? 14 : plain ? 0 : 9, from = r * (0.7 + 2.2 * smooth(u * 1.4)), long = r * (gold ? 1.3 : 0.8) * (1 - u);
    [c.lineCap, c.lineWidth, c.strokeStyle] = ["round", gold ? 6 : 4.5, gold ? "#ffe27a" : "#ffffff"];
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const a = ((i + (i % 2) * 0.3) / n) * Math.PI * 2 + 0.4;
      c.moveTo(x + Math.cos(a) * from, y + Math.sin(a) * from), c.lineTo(x + Math.cos(a) * (from + long), y + Math.sin(a) * (from + long));
    }
    c.stroke();
    c.beginPath();
    c.globalAlpha = k * 0.4;
    c.lineWidth = 7 * (1 - u);
    c.arc(x, y, r * (0.8 + 2.4 * smooth(u * 1.2)), 0, Math.PI * 2);
    c.stroke();
  }
}
