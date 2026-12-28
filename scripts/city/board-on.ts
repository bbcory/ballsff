/**
 * City · is the skateboard there? THE switch: true, and everybody who gets into the City has it (the button, the board, the rail and the bench on Coral Street).
 * ?board=1 and ?board=0 in the page's address win over it, for tests and for a look.
 */
export const BOARD_ON = false;
export function boardOn(search: string = typeof location === "undefined" ? "" : location.search, on: boolean = BOARD_ON): boolean {
  const asked = new URLSearchParams(search).get("board");
  return asked === "1" ? true : asked === "0" ? false : on;
}
