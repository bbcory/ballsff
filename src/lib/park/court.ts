/** Which Park court the next game is played on. Empty = the arena. Kept apart from the courts so asking costs nothing. */
export interface ParkCourt {
  id: "cage" | "shore" | "gym";
  /** The lighter build, for a weak phone. */
  lite: boolean;
  /** Whose court it is (the boss team): the place wears their name and colors. Nobody = the home team's, as in the arena. */
  owner?: ParkOwner;
}
export interface ParkOwner {
  name: string;
  ab: string;
  c: string;
  c2: string;
}
let on: ParkCourt | null = null;
export const parkCourt = () => on;
export const setParkCourt = (id: ParkCourt["id"] | null, lite = false, owner?: ParkOwner) =>
  void (on = id ? { id, lite, ...(owner ? { owner } : {}) } : null);
