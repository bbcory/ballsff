/**
 * Career — the face tiles as HE would look with each of them: his own hair, beard, skin and jersey. Drawn one at a time off the page while the
 * faces are open, and thrown away with them. Until one is drawn its tile is plain (never
 * somebody else); a phone that can't draw them gets the ready-made ones.
 */
import { useEffect, useState } from "react";
import type { CareerPlayer } from "@/lib/career/contract";

export function useHisFaces(player: Pick<CareerPlayer, "id" | "last" | "num" | "body" | "look" | "gear" | "sport">, colors: { c: string; c2: string; word: string }, heads: readonly string[], on: boolean): Record<string, string> | undefined {
  const { head: _, ...look } = player.look;
  /** Everything but the face itself: when it changes, all of them are drawn again. */
  const key = JSON.stringify([player.sport, player.num, player.body.ht, player.body.wt, look, player.gear["home"], colors]);
  const [pics, setPics] = useState<Record<string, string>>({});
  const [cant, setCant] = useState(false);
  useEffect(() => {
    if (!on || typeof window === "undefined") return;
    let gone = false;
    let end = () => {};
    // (Not while a color slider is still moving.)
    const wait = window.setTimeout(async () => {
      try {
        const { PlayerView, lookPatch } = await import("./player3d-view");
        if (gone) return;
        const view = new PlayerView(document.createElement("canvas"), 176);
        end = () => view.dispose();
        const gear = player.gear["home"] ?? {};
        for (const head of heads) {
          const p = { ...player, look: { ...player.look, head } };
          const pic = await view.snap({ id: p.id, last: p.last || "", num: p.num || "", ht: p.body.ht, wt: p.body.wt, look: lookPatch(p, gear), colors, sport: p.sport, wear: gear }, "face", 0.72);
          if (gone) return;
          if (pic) setPics((was) => ({ ...was, [head]: pic }));
          // The man himself keeps moving in between.
          await new Promise((ok) => window.setTimeout(ok, 60));
        }
        view.dispose();
        end = () => {};
      } catch {
        if (!gone) setCant(true);
      }
    }, 350);
    return () => {
      gone = true;
      window.clearTimeout(wait);
      end();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, on]);
  // (Old ones stay up while new ones come: right face, yesterday's hair, for a moment.)
  return on && !cant ? pics : undefined;
}
