/**
 * City · the court behind the Cage's gate, made ready while he walks up to it: the game's own court with the same two men in the same clothes is built
 * off the page, drawn once and let go. What stays with the browser is its shaders, which were most of the wait after "Go in". Nothing of the row or
 * the game is written: the game begins at the tap, as before.
 *
 * Its price: making the men is one piece of work the page stands still for (about 2.5 s on a processor four times slower), while he is still walking
 * up. `?warm=0` leaves it out. To cut it into pieces the game's own court (court3d.ts) would have to make its players one at a time.
 */
import { oneOutfits } from "@/components/park/clothes/one-outfits";
import { myOutfit } from "@/components/park/clothes/mine";
import { dressGame, loadStreet } from "@/components/park/clothes/wear";
import { roundUp } from "@/components/park/clothes/wardrobes";
import { loadAthletes } from "@/components/rebuild/athlete/athlete";
import { loadHero } from "@/components/rebuild/athlete/hero";
import { setParkCourt, setParkNight } from "@/lib/park/court";
import { ParkGame } from "@/lib/park/game/game";
import { oneSetup } from "@/lib/park/game/one";
import { parkSquadFor } from "@/lib/park/game/squad";
import { nextMan } from "./hoops-boss";

/** `taken`: he has tapped, the game has the court now. `stop`: he has walked away. */
export function warmCage(night: boolean): { taken(): void; stop(): void; done: Promise<void> } {
  let [dead, his] = [false, false];
  const run = async () => {
    const t0 = performance.now();
    const [m, squad] = await Promise.all([import("@/components/rebuild/nba/gameday/court3d"), parkSquadFor(null), loadAthletes("nba"), loadHero(1), loadHero(2), loadStreet(1), loadStreet(2)]);
    if (dead || his) return;
    const man = nextMan(), me = squad[0]!, t = man.team;
    setParkNight(night);
    setParkCourt("cage", false, { name: man.player.n, ab: t.ab, c: t.c, c2: t.c2 }, man.number - 1);
    await m.arcadeReady(false);
    if (dead || his) return;
    const sim = new ParkGame(oneSetup(me, man.number, 1)).sim;
    const kits = [{ c: "#1d4ed8", c2: "#f8fafc", ab: "YOU", city: "Home court", name: "You" }, { c: t.c, c2: t.c2, ab: t.ab, city: t.name, name: t.name }] as const;
    const worn = dressGame(oneOutfits(man, myOutfit(), me.id), roundUp);
    const cv = document.createElement("canvas");
    worn.on();
    const court = new m.Court3D(cv, kits[0], kits[1]);
    try {
      court.resize(window.innerWidth, window.innerHeight);
      let ready = court.built(sim, [...kits]);
      worn.off();
      while (!ready && !dead && !his) {
        await new Promise((ok) => requestAnimationFrame(ok));
        ready = court.built(sim, [...kits]);
      }
      // (One picture of it as well: its shadows and its finish have shaders of their own.)
      if (ready && !dead && !his) (worn.on(), court.frame(sim, [...kits], 1 / 60, 0, true), worn.off());
    } finally {
      worn.off();
      court.dispose();
      if (!his) (setParkCourt(null), setParkNight(false));
      (window as unknown as { WARMED?: number }).WARMED = Math.round(performance.now() - t0);
    }
  };
  return { taken: () => void (his = true), stop: () => void (dead = true), done: run().catch((e) => console.warn("warming the court", e)) };
}
