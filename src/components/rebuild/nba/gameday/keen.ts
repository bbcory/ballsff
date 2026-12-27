/**
 * Turning as fast as the rules do. In the park the man under the thumb is turned faster than anybody else (ARC.face, AHEAD.face), and the picture has to keep up with that: at
 * its ordinary pace his chest came round a sixth of a second after his legs had gone, and he was seen running backwards for that long. Who that is it sees from the turning.
 */
/** Radians in ONE step of the rules: everybody else is turned by 0.22 at most; more than `most` is no turning but the floor changing ends. So long it goes on after the last one (seconds). */
export const KEEN = { least: 0.24, most: 0.6, on: 0.2 } as const;
const between = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

export class Keen {
  private dir = 0;
  private n = 0;
  private left = 0;
  /**
   * Once a picture: where the rules have him looking, the step they are at (a slow phone shows every second or third one, a quick one shows some of them twice), and whether he may.
   * True: the picture turns him as fast as they do.
   */
  step(dir: number, n: number | undefined, dt: number, may: boolean): boolean {
    const steps = n === undefined ? Math.max(1, Math.round(dt * 60)) : n - this.n, by = steps > 0 ? between(dir, this.dir) / steps : 0;
    this.dir = dir;
    this.n = n ?? 0;
    this.left = may && by > KEEN.least && by < KEEN.most ? KEEN.on : Math.max(0, this.left - dt);
    return this.left > 0;
  }
}
