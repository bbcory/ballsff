/**
 * Football's hour and weather. Which one a game has comes from the two teams' names, so it keeps its evening from kick-off to the end and two phones see the same (the picture: components/rebuild/gameday/arcade-hours.ts).
 * And what rain and snow do to it (Dec 31, 2026): nobody can turn as sharply. Only in games a person plays against the computer, begun since (`PlayOptions.grip`). Pure.
 */
export type HourId = "golden" | "dusk" | "night" | "overcast" | "rain" | "snow";

export const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  return (h ^ (h >>> 16)) >>> 0;
};
/** Mostly nights and evenings, when the lights are the show; now and then weather. */
const OFTEN: readonly (readonly [HourId, number])[] = [
  ["night", 34],
  ["dusk", 26],
  ["golden", 16],
  ["rain", 9],
  ["snow", 7],
  ["overcast", 8],
];
export function hourOf(a: string, b: string): HourId {
  let n = hash([a, b].sort().join("|")) % 100;
  for (const [id, k] of OFTEN) if ((n -= k) < 0) return id;
  return "night";
}


/** THE SWITCH for games that begin now, in the new look. */
export const SLIPPERY = { on: true };
export type Wet = "rain" | "snow";
/** How much of a man's sharpness is left when he changes direction. Straight ahead, starting and stopping included, he is as fast as ever. */
export const GRIP: Record<Wet, number> = { rain: 0.8, snow: 0.68 };
/**
 * The defense slips only this share of it: whoever has to answer a cut loses more than whoever makes it, and with both alike a run brought 7.2 yards in snow for 6.0 on a dry field, a pass 12.3 for 10.4.
 * Like this 5.8 to 6.1 and 10.3. (1,500 downs of each, Dec 31.)
 */
export const CHASER = { slips: 0.25 };
export const wetOf = (a: string, b: string): Wet | null => {
  const h = SLIPPERY.on ? hourOf(a.toUpperCase(), b.toUpperCase()) : "night";
  return h === "rain" || h === "snow" ? h : null;
};
/** Said once, before the first snap. */
export const WET_WORD: Record<Wet, string> = { rain: "Rain tonight. Cuts are slippery.", snow: "Snow tonight. Cuts are slippery." };
