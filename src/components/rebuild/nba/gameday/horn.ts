/**
 * What a horn means, asked here and nowhere else (Dec 31, 2026). A franchise or career game is played in stretches (sim.ts `start`), and every stretch that reaches the end of
 * a quarter says "period" and "final" both: once the arena said FINAL and the winners danced after the first quarter. New look.
 */
import type { Ev, HoopSim } from "@/lib/rebuild/nba/play/sim";

export interface Horn {
  /** The game is over: FINAL, and the winners. */
  show: boolean;
  /** The words over the floor. */
  say: string | null;
  /** Halftime's card (one person against the computer; career has its own break, another phone would play on). */
  half: boolean;
}

/** `online`: what the screen was handed (other-phone.ts): nothing at all in Play Now. */
export function hornOf(ev: Ev, sim: Pick<HoopSim, "over" | "game">, online?: { alone: boolean; career?: unknown } | null): Horn | null {
  if (ev.k === "final") return { show: sim.over, say: null, half: false };
  if (ev.k !== "period") return null;
  // (No words over the winners. And none in career: its own break says END OF THE FIRST, and these came back up whenever he came off the bench.)
  return { show: false, say: sim.over || online?.career ? null : quarterWord(ev.q), half: ev.q === 2 && sim.game && (!online || (online.alone && !online.career)) };
}
export const quarterWord = (q: number) => (q > 4 ? "END OF OVERTIME" : q === 4 ? "END OF REGULATION" : `END OF Q${q}`);
