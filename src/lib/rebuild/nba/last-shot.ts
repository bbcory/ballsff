/**
 * "Last shot" (387, Dec 31, 2026): the real five on five, started late. Fourth quarter, 12 seconds, down by 1, his ball. Three tries.
 * A try is won only by being ahead at the end of it: score with time left and they get their trip. A practice: nothing is saved but
 * the best of three, on the phone. New look only, behind its own switch.
 */
import { arcadeOn } from "../arcade";
import { HoopSim, HZ, type PPlayer, type SimOptions } from "./play/sim";

/** The switch: turning the drill off is this one line. */
const ON = true;
export const lastShotOn = (): boolean => ON && arcadeOn();

export const LAST = { q: 4, left: 12, me: 99, them: 100, tries: 3 } as const;

/** One try: the game picked up with 12 seconds left. It ends at the horn (a tie too: no overtime). */
export function lastShotSim(teams: [PPlayer[], PPlayer[]], seed: number, more: Partial<SimOptions> = {}): HoopSim {
  return new HoopSim({
    human: [true, false],
    ...more,
    seed,
    off: [],
    teams,
    mode: "game",
    quarter: 12,
    // (Both sides in the bonus: a foul on him is two free throws.)
    start: { q: LAST.q, left: LAST.left, score: [LAST.me, LAST.them], fouls: [4, 4], off: 0, pf: [[], []], energy: [[], []] },
  });
}

export interface TryResult {
  won: boolean;
  line: string;
}

/** Watches one try: ask it after every step, and it says when the try is decided. */
export class LastTry {
  /** He was ahead at some point, and with how many seconds left the first time. */
  private led: number | null = null;

  see(sim: Pick<HoopSim, "score" | "gclock" | "phase" | "offTeam" | "box">): TryResult | null {
    const [me, them] = sim.score;
    if (me! > them! && this.led === null) this.led = sim.gclock / HZ;
    const horn = sim.phase === "final";
    // (Their ball and he isn't ahead: nothing left to win.)
    if (!horn && !(sim.offTeam === 1 && me! <= them!)) return null;
    if (me! > them!) return { won: true, line: this.led! <= 0.5 ? "Buzzer beater." : "You won it." };
    if (this.led !== null) return { won: false, line: "Too early, they answered." };
    if (me === them) return { won: false, line: "Tied. A tie isn't a win." };
    if (sim.box[0].some((b) => b.fga + b.fta > 0)) return { won: false, line: "Missed." };
    return { won: false, line: horn ? "The buzzer beat you." : "Turned it over." };
  }
}
