/** Which Park court the next game is played on. Empty = the arena. Kept apart from the courts so asking costs nothing. */
export interface ParkCourt {
  id: "cage" | "shore" | "gym";
  /** The lighter build, for a weak phone. */
  lite: boolean;
  /** Whose court it is (the boss team): the place wears their name and colors. Nobody = the home team's, as in the arena. */
  owner?: ParkOwner;
  /** ONE ON ONE at the Cage: how many he has won in a row as this game opens. The place notices (courts/cage.ts); nothing else reads it. */
  row?: number;
  /** The Shore after dark (courts/shore.ts). The other two have one hour each. */
  night?: boolean;
}
export interface ParkOwner {
  name: string;
  ab: string;
  c: string;
  c2: string;
}
let on: ParkCourt | null = null;
let dark = false;
/** What hour it is outside, for courts asked for from now on: somebody who comes in from a street at night plays at night. */
export const setParkNight = (night: boolean) => void (dark = night);
export const parkCourt = () => on;
export const setParkCourt = (id: ParkCourt["id"] | null, lite = false, owner?: ParkOwner, row = 0) =>
  void (on = id ? { id, lite, ...(owner ? { owner } : {}), ...(row > 0 ? { row } : {}), ...(dark && id === "shore" ? { night: true } : {}) } : null);
