/**
 * The clock of a pull (kick-by-hand.tsx's ring and the run-up behind it). In a stutter it waits instead of jumping ahead: the ring is
 * where he sees it, and a kick isn't lost to a picture that came late. On a phone that is slow all along it keeps its own time.
 */
export function pullClock(): (dt: number) => number {
  let usual = 1 / 60;
  return (dt) => {
    const step = Math.min(Math.max(0, dt), Math.max(1 / 30, usual * 1.5));
    usual += (Math.min(dt, 0.07) - usual) * 0.1;
    return step;
  };
}
