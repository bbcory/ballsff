/**
 * Park · scripted thumbs for tests and for measuring who wins (no screen). They are the game's own test players (bot.ts):
 * they press what a person presses and know only what the screen shows. All this adds is the one thing the park asks that the
 * full-court game doesn't: taking the ball back past the arc.
 */
import type { Rng } from "@/lib/games/rng";
import { WholeThumb, type DefStyle, type OffStyle } from "@/lib/rebuild/nba/play/bot";
import { CT, rimDist } from "@/lib/rebuild/nba/play/court";
import type { ParkGame } from "./game";

/** "good" reads the cue in about 260 ms and makes some mistakes; "average" is slower and misses half of them; "masher" throws his thumbs at everything; "lazy" never defends. */
export type Skill = "good" | "average" | "masher" | "lazy";
const KIND: Record<Skill, [OffStyle, DefStyle]> = { good: ["sharp", "sharp"], average: ["slower", "ordinary"], masher: ["wild", "wild"], lazy: ["ordinary", "lazy"] };

/** The thumbs of the first seat. */
export class ParkThumb {
  private readonly inner: WholeThumb;
  constructor(
    readonly game: ParkGame,
    rng: Rng,
    readonly skill: Skill,
    /** Keeps a thumb on the stick on defense, as most people do. */
    steers = false,
  ) {
    this.inner = new WholeThumb(game.sim, 0, rng, ...KIND[skill]);
    this.inner.steers = steers;
  }
  /** Call before every step. */
  press() {
    const sim = this.game.sim;
    const me = this.game.manOf(0);
    // (A check: he waits for it like anybody. His thumbs go through the game underneath, which the check doesn't hear.)
    if (this.game.checking) return;
    if (me && sim.phase === "live" && !this.game.cleared && this.game.has(0) && this.skill !== "masher") {
      // Out past the arc with it, away from whoever is nearest.
      const r = rimDist(me.x, me.y) || 1;
      let [ux, uy] = [(me.x - CT.rimX) / r, (me.y - CT.rimY) / r];
      if (uy < 0.25) [ux, uy] = [ux * 0.8, 0.6];
      const d = sim.ents[me.man];
      if (d) {
        const [dx, dy] = [d.x - me.x, d.y - me.y];
        const l = Math.hypot(dx, dy);
        if (l < 6 && dx * ux + dy * uy > 0) [ux, uy] = [ux - (dx / l) * 0.6, uy - (dy / l) * 0.6];
      }
      const l = Math.hypot(ux, uy) || 1;
      return sim.stick(0, ux / l, uy / l);
    }
    this.inner.press();
    // (He sees the line: with the ball he doesn't walk over it.)
    if (me && sim.park?.rules.court && this.skill !== "masher" && this.game.has(0)) {
      const [sx, sy] = [sim.sx[0], sim.sy[0]];
      const x = (me.x < 2.5 && sx < 0) || (me.x > CT.w - 2.5 && sx > 0) ? 0 : sx;
      const y = me.y < 2.5 && sy < 0 ? 0 : sy;
      if (x !== sx || y !== sy) sim.stick(0, x, y);
    }
  }
}
