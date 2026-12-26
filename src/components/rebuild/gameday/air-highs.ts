/**
 * The ball at the top of a jump (highs.ts, pack nfl-high): both hands beyond it over his helmet, held up there while he hangs, and down along his side. From behind it is in
 * sight all the way. Arms and all are the drawing's, on the clock of the rules: the ball goes into its hands. It decides nothing.
 */
import type { Man } from "@/lib/rebuild/play/air";
import type { Contact } from "@/lib/rebuild/play/contact";
import { HIGHS } from "./highs";

/** Down again, and tucked away (frames, thirty a second). */
const DOWN = 22.5;
/** Frames of it in one picture, at the most. */
const MOST = 1;

/** Which, for a contact in a jump that is his: only one over his head, with both hands. `side` = which side he took the last one on. */
export function highFor(c: Contact | null, side: boolean): { id: string; flip: boolean } | null {
  if (!c || c.stance !== "jump" || c.ends !== "caught" || c.spot !== "over" || c.hands !== "both" || c.at3.high < 1 || Math.abs(c.at3.right) > 0.3 || c.at3.ahead > 0.3) return null;
  // (Drawn with the ball to his left.)
  return { id: c.body.speed < 2.2 ? "hiUp" : "hiRun", flip: Math.abs(c.at3.right) > 0.04 ? c.at3.right > 0 : !side };
}
/** Where he is in it, `t` seconds after the press; `lead` = from the press to the ball, `len` = to the grass. */
export function highFrame(id: string, t: number, lead: number, len: number): number {
  const h = HIGHS[id]!, at = Math.max(0.05, Math.min(lead, len - 0.06)), stay = Math.min(at + 0.15, at + (len - at) * 0.55);
  const pts = [[0, 0], [at, h.contact], [stay, h.until], [len, DOWN]] as const;
  for (let i = 1; i < pts.length; i++) {
    const [t0, f0] = pts[i - 1]!, [t1, f1] = pts[i]!;
    if (t <= t1) return f0 + ((f1 - f0) * Math.max(0, t - t0)) / (t1 - t0);
  }
  return Math.min(h.frames - 1, DOWN + (t - len) * 30);
}
interface HighRig {
  readonly doing: string;
  show(id: string, o: { flip?: boolean; in?: number; out?: number; hold?: boolean }): boolean;
  seek?(u: number): void;
  /** Which arm he has it in from now on (0 left, 1 right). */
  tuck?(s: 0 | 1): void;
  quit(out?: number): void;
}
export class HighShow {
  f = 0;
  private lead: number;
  constructor(readonly id: string, readonly flip: boolean, private readonly at: number, private readonly len: number, c: Contact, now: number) {
    this.lead = c.t - at;
    this.f = Math.max(0, highFrame(id, now - at, this.lead, len) - 1);
  }
  begin(r: HighRig) {
    r.show(this.id, { flip: this.flip, in: 0.06, out: 0.2, hold: true });
    r.seek?.(this.f / (HIGHS[this.id]!.frames - 1));
  }
  /** How much of the ball is still in his hands and not yet tucked away (1 to 0). */
  get e(): number {
    const u = Math.max(0, Math.min(1, (this.f - 18.5) / 4.5));
    return 1 - u * u * (3 - 2 * u);
  }
  /** Once a picture. False: it is over, or something else has him. */
  step(r: HighRig, m: Man, t: number, his: boolean): boolean {
    if (r.doing !== this.id) return false;
    const c = m.contact;
    // (It isn't going to be his after all: his hands don't close on nothing up there.)
    if (c && t < c.t && c.press !== null) {
      if (c.ends !== "caught") return r.quit(0.16), false;
      this.lead = c.t - this.at;
    }
    if (his) r.tuck?.(this.flip ? 1 : 0);
    this.f = Math.max(this.f, Math.min(this.f + MOST, highFrame(this.id, t - this.at, this.lead, this.len)));
    r.seek?.(this.f / (HIGHS[this.id]!.frames - 1));
    if (m.leap) return true;
    if (this.f >= HIGHS[this.id]!.frames - 1.01 || Math.hypot(m.vx, m.vy) > 1.8 || Math.hypot(...m.stick) > 0.15) return r.quit(0.12), false;
    return true;
  }
}
