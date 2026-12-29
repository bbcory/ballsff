import { nightIn } from "./hour";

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
/** A team's court is under the team's one name, wherever it is painted: the board, the floor, the banners. */
export const ownerOf = (t: ParkOwner): ParkOwner => ({ name: t.name, ab: t.ab, c: t.c, c2: t.c2 });
let on: ParkCourt | null = null;
export { setParkNight } from "./hour";
export const parkCourt = () => on;
export const setParkCourt = (id: ParkCourt["id"] | null, lite = false, owner?: ParkOwner, row = 0) =>
  void (on = id ? { id, lite, ...(owner ? { owner } : {}), ...(row > 0 ? { row } : {}), ...(id === "shore" && nightIn(false) ? { night: true } : {}) } : null);
