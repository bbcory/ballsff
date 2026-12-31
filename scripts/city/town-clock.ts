/**
 * City · which hour the town begins at, and what it keeps. It begins at the phone's own hour and runs on from there, twenty minutes a day (town-day.ts). Whoever comes back
 * within an hour finds it where he left it; after that the phone's clock counts again. Pure but for the phone's memory.
 */
const KEPT = "park-city-hour", BACK = 60 * 60 * 1000;
export interface Left {
  /** The town's hour (0 to 24) as he left, and when that was. */
  hour: number;
  at: number;
}
export const beginsAt = (left: Left | null, now: Date): number => {
  const ago = left ? now.getTime() - left.at : -1;
  return left && ago >= 0 && ago < BACK && left.hour >= 0 && left.hour < 24 ? left.hour : now.getHours() + now.getMinutes() / 60;
};
export function lastLeft(): Left | null {
  try {
    const l = JSON.parse(localStorage.getItem(KEPT) ?? "null") as Left | null;
    return l && Number.isFinite(l.hour) && Number.isFinite(l.at) ? { hour: l.hour, at: l.at } : null;
  } catch {
    return null;
  }
}
export function leaveAt(hour: number): void {
  try {
    localStorage.setItem(KEPT, JSON.stringify({ hour: +hour.toFixed(3) % 24, at: Date.now() }));
  } catch {
    // (A phone that keeps nothing: next time its own clock says.)
  }
}
