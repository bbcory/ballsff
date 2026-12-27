/**
 * Park · courts — a board that stands at a court and says what just happened: the score between calls, the call of the
 * moment ("SLAM DUNK") for a couple of seconds. One small picture, one draw, the same at both ends. A place gives it
 * its colors and where it stands; the Cage has its own on the fence.
 */
import * as THREE from "three";
import { canvas, css, Sheet, speed, star, word, type Keep } from "./kit";

export interface BoardLook {
  title: string;
  /** Top band (two colors, top to bottom), the letters on it, the dark of the board, the two scores' inks. */
  band: [THREE.Color, THREE.Color];
  letter: THREE.Color;
  dark: string;
  home: string;
  away: string;
  star: THREE.Color;
}

export class Board {
  readonly mesh: THREE.Mesh;
  private cv: HTMLCanvasElement;
  private t: THREE.CanvasTexture;
  private call: { text: string; mine: boolean } | null = null;
  private callT = 0;
  private pts: [number, number] = [0, 0];
  private key = "";
  /** Seconds the left number still stands large, after it went up (only where a place asks for it). */
  private up = 0;

  /** `at` = where each copy hangs: its bottom corners left to right as seen, and how tall it is. */
  constructor(
    private look: BoardLook,
    at: { a: [number, number, number]; b: [number, number, number]; h: number }[],
    keep: Keep,
    glow = 1,
  ) {
    const [cv] = canvas(512, 160);
    this.cv = cv;
    this.t = keep(new THREE.CanvasTexture(cv));
    this.t.colorSpace = THREE.SRGBColorSpace;
    this.t.anisotropy = 4;
    const s = new Sheet();
    const one = new THREE.Color(1, 1, 1);
    for (const p of at) s.put(p.a, p.b, p.h, [0, 0, 1, 1], one);
    const m = keep(
      new THREE.MeshBasicMaterial({ map: this.t, fog: false, side: THREE.DoubleSide }),
    );
    m.color.setScalar(glow);
    this.mesh = new THREE.Mesh(keep(s.build()), m);
    this.mesh.frustumCulled = false;
    this.paint();
  }

  private paint() {
    const c = this.cv.getContext("2d")!;
    const k = this.look;
    if (this.call) {
      const g = c.createLinearGradient(0, 0, 0, 160);
      g.addColorStop(0, this.call.mine ? css(k.band[0]) : "#5a6a88");
      g.addColorStop(1, this.call.mine ? css(k.band[1]) : k.dark);
      c.fillStyle = g;
      c.fillRect(0, 0, 512, 160);
      speed(c, 0, 0, 512, 160, "rgba(255,255,255,0.14)", 60, 0.5);
      // (A board whose own letters are dark shouts in pale ones: dark letters with a dark edge ran into one lump.)
      const pale = k.letter.r * 0.3 + k.letter.g * 0.6 + k.letter.b * 0.1 > 0.2;
      word(c, this.call.text, 256, 80, 104, this.call.mine && pale ? css(k.letter) : "#fffaf0", {
        max: 470,
        out: k.dark,
        outW: 0.2,
        drop: k.dark,
      });
    } else {
      c.fillStyle = k.dark;
      c.fillRect(0, 0, 512, 160);
      const g = c.createLinearGradient(0, 0, 0, 56);
      g.addColorStop(0, css(k.band[0]));
      g.addColorStop(1, css(k.band[1]));
      c.fillStyle = g;
      c.fillRect(0, 0, 512, 56);
      word(c, k.title, 256, 28, 38, css(k.letter), { max: 420 });
      word(c, String(this.pts[0]), 128, 108, this.up > 0 ? 106 : 86, this.up > 0 ? "#fffaf0" : k.home, { max: this.up > 0 ? 220 : 180, lean: 0 });
      word(c, String(this.pts[1]), 384, 108, 86, k.away, { max: 180, lean: 0 });
      star(c, 256, 108, 20, css(k.star));
    }
    c.strokeStyle = "rgba(255,255,255,0.3)";
    c.lineWidth = 6;
    c.strokeRect(3, 3, 506, 154);
    this.t.needsUpdate = true;
  }

  /** The words along its top (a down and distance, say): painted the next time it has nothing louder to show. */
  set title(text: string) {
    if (text === this.look.title) return;
    this.look = { ...this.look, title: text };
    if (!this.call) this.paint();
  }
  shout(text: string, mine = true) {
    this.call = { text, mine };
    this.callT = 2.4;
    this.paint();
  }
  /** `jump`: the left number stands large and pale for a moment when it has gone up. */
  setScore(home: number, away: number, jump = false) {
    const key = `${home}|${away}`;
    if (key === this.key) return;
    if (jump && this.key !== "" && home > this.pts[0]) this.up = 0.34;
    this.key = key;
    this.pts = [home, away];
    if (!this.call) this.paint();
  }
  /** How much of a call is still up, 0 to 1 (for whatever pulses with it). */
  tick(dt: number) {
    if (this.callT > 0 && (this.callT -= dt) <= 0) {
      this.call = null;
      this.paint();
    }
    if (this.up > 0 && (this.up -= dt) <= 0 && !this.call) this.paint();
    return Math.min(1, Math.max(0, this.callT));
  }
}
