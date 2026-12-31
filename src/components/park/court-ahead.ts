/**
 * Park basketball's menu: the court and the men's paint in street clothes are built ahead while he looks at the menu, the way
 * football's menu does it for the Lot (warm.ts lotAhead). Building those paints is the long wait under "Loading the court…"
 * (seconds on the phone's graphics chip); built once here, in a picture nobody sees, the phone has them when the game asks
 * again. The court made here is thrown away: the game makes its own. A tap that comes before it is through loses nothing.
 * Once a visit of the app: coming back to the menu builds nothing again.
 * Returns what stops it: call it at his tap, and when the menu goes. Never on a phone that has asked to save data.
 */
import { asked } from "@/lib/early";
import type { CourtKit } from "@/components/rebuild/nba/gameday/court3d";
import type { HoopSim } from "@/lib/rebuild/nba/play/sim";
import type { Outfit } from "./clothes/wear";

export interface CourtAhead {
  /** Names the court as the game will (lib/park/court.ts); `off` takes it back. */
  place(): void;
  off(): void;
  /** The game as it would be made: its men, who wears what, and the two sides' colors. Null: not to be had now. */
  game(): Promise<{ sim: HoopSim; kits: [CourtKit, CourtKit]; outfits: Record<string, Outfit | undefined> } | null>;
}
/** A game is open: nothing is built ahead under it. */
let busy = 0;
export const aheadHeld = () => busy > 0;
export function holdAhead(): () => void {
  busy++;
  let done = false;
  return () => void (done || ((done = true), busy--));
}

/** Built once a visit of the app: the phone keeps what it has made, and each court thrown away would still be counted against it. */
let built = false;

export function courtAhead(o: CourtAhead): () => void {
  let over = false;
  let stop = () => void (over = true);
  if (built || typeof window === "undefined" || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return stop;
  void (async () => {
    // (Only once the phone has nothing else to do: somebody passing through the page pays nothing for it.)
    await new Promise<void>((ok) => ("requestIdleCallback" in window ? void requestIdleCallback(() => ok(), { timeout: 2000 }) : void setTimeout(ok, 600)));
    if (over || busy) return;
    const [courts, athlete, hero, wear, wardrobes, places] = await Promise.all([
      import("@/components/rebuild/nba/gameday/court3d"),
      import("@/components/rebuild/athlete/athlete"),
      import("@/components/rebuild/athlete/hero"),
      import("./clothes/wear"),
      import("./clothes/wardrobes"),
      import("@/lib/park/court"),
    ]);
    const made = await o.game();
    // (A court somewhere is named already: not this one's business.)
    if (over || busy || built || !made || places.parkCourt() || !courts.canCourt()) return;
    o.place();
    const worn = wear.dressGame(made.outfits, wardrobes.roundUp);
    worn.on();
    let court: InstanceType<typeof courts.Court3D> | null = null;
    stop = () => {
      if (over) return;
      over = true;
      court?.dispose();
      worn.off();
      o.off();
    };
    // (The men, their clothes and the court's own code come down side by side, as the game waits for them.)
    await Promise.all([athlete.loadAthletes("nba"), hero.loadHero(2), wear.loadStreet(1), wear.loadStreet(2), courts.arcadeReady(false)]);
    if (over) return;
    // (courtmark=1: it counts only once it is built, so a tap in the middle of it doesn't end it for the whole visit.)
    if (!asked("courtmark")) built = true;
    const canvas = document.createElement("canvas");
    court = new courts.Court3D(canvas, made.kits[0], made.kits[1], () => "standard", false);
    court.resize(Math.max(320, window.innerWidth), Math.max(240, window.innerHeight));
    // (The paints are built off the frame: `built` says when. Then a few pictures, for what is only made as it is first drawn. Never longer than half a minute.)
    for (let i = 0; i < 300 && !over; i++) {
      if (court.built(made.sim, made.kits)) {
        built = true;
        break;
      }
      await new Promise((ok) => setTimeout(ok, 100));
    }
    for (let i = 0; i < 3 && !over; i++) {
      court.frame(made.sim, made.kits, 1 / 60, made.sim.handler()?.i ?? 0);
      await new Promise((ok) => setTimeout(ok, 50));
    }
    // (Half a minute and still not built: not tried again.)
    if (!over) built = true;
    stop();
  })().catch(() => stop());
  return () => stop();
}
