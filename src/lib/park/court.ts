/** Which Park court the next game is played on. Empty = the arena. Kept apart from the courts so asking costs nothing. */
export interface ParkCourt {
  id: "cage" | "shore" | "gym";
  /** The lighter build, for a weak phone. */
  lite: boolean;
}
let on: ParkCourt | null = null;
export const parkCourt = () => on;
export const setParkCourt = (id: ParkCourt["id"] | null, lite = false) => void (on = id ? { id, lite } : null);
