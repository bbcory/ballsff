/**
 * While he is on Park's menu choosing a team, what the game and the closet will ask for is fetched quietly, one
 * thing at a time and only when the phone has nothing else to do: the players' bodies and moves, the court's own
 * code, then the closet's finer player and clothes. About 4 MB the first time, nothing after that (the files are
 * kept for good under their own names). A first open on a poor line waited seven seconds for these at the closet.
 * Never on a phone that has asked to save data. Nothing here is drawn or built: it is only the fetching.
 */
let begun = false;
export function warmPark(): void {
  if (begun || typeof window === "undefined") return;
  begun = true;
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  const idle = (f: () => void) =>
    "requestIdleCallback" in window
      ? void requestIdleCallback(f, { timeout: 3000 })
      : void setTimeout(f, 900);
  const steps: (() => Promise<unknown>)[] = [
    // The game first: that is what he came for.
    () => import("@/components/rebuild/athlete/athlete").then((m) => m.loadAthletes("nba")),
    () => import("@/components/rebuild/athlete/hero").then((m) => m.loadHero(2)),
    () => import("@/lib/rebuild/nba/store").then((m) => m.loadNbaPack()),
    () => import("@/components/rebuild/nba/gameday/court3d"),
    () => import("@/components/park/courts/park-scene"),
    // Then the closet: the code, the player made finely, what hangs in it.
    () => import("@/components/park/menu/closet"),
    () => import("@/components/park/menu/squad-stage-view"),
    () => import("@/components/rebuild/athlete/hero").then((m) => m.loadHero(0)),
    () => import("@/components/park/clothes/wear").then((m) => m.loadStreet(0)),
  ];
  const next = (i: number) => {
    const step = steps[i];
    if (step)
      idle(
        () =>
          void step().then(
            () => next(i + 1),
            () => next(i + 1),
          ),
      );
  };
  next(0);
}
