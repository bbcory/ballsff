import { createMiddleware } from "@tanstack/react-start";

/** Header that tells the server which league the person is looking at right now. */
export const ACTIVE_LEAGUE_HEADER = "x-bb-league";

/**
 * Sends the league picked on this device with every server call, so the server
 * never falls back to an older or different league (like another sport's).
 */
export const attachActiveLeague = createMiddleware({ type: "function" }).client(async ({ next }) => {
  let id: string | null = null;
  try {
    id = typeof window === "undefined" ? null : window.localStorage.getItem("bb-active-league");
  } catch {
    id = null;
  }
  return next({ headers: id ? { [ACTIVE_LEAGUE_HEADER]: id } : {} });
});
