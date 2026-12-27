/**
 * Park · the town's code, for the page it runs in (public/park-town.html). Park's screen asks only for `where` (this small file's own
 * address) and hands it to the page; the page then loads this file for itself and calls `start`, and only then is the town fetched,
 * inside the page, so that all of it goes when the page goes.
 */
export const where: string = import.meta.url;
/** The town itself: Coral Street first, the basketball part behind it. (Run inside the town's page only: it draws on that page's canvas.) */
export const start = (): Promise<unknown> => import("../../../../scripts/city/town-page");
