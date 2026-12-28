/** City · what stands out of a wall and lies on it (Round 6). `?walls=0` leaves it off, so its cost and look can be measured apart. */
export const WALLS = new URLSearchParams(globalThis.location?.search ?? "").get("walls") !== "0";
