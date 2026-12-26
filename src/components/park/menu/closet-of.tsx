/** The closet for one of his own career players, from his career's own page: the same closet as Park's, with him in it. */
import { useEffect, useState } from "react";
import type { CareerSport } from "@/lib/career/contract";
import { heroLook } from "@/lib/career/hero-look";
import { Closet, type Me, meOf } from "./closet";

async function manOf(sport: CareerSport, slot: number): Promise<Me> {
  if (sport === "nba") return meOf((await (await import("@/lib/park/game/squad")).parkSquadFor(slot))[0]!);
  const p = await (await import("@/lib/park/football/you")).lotYou(slot);
  return { id: p.id, ht: p.ht, wt: p.wt, num: p.j, ...(p.look ? { look: { skin: p.look.skin, hair: p.look.hair, hero: heroLook(p.look) } as NonNullable<Me["look"]> } : {}) };
}
export function ClosetOf({ sport, slot, onClose }: { sport: CareerSport; slot: number; onClose: () => void }) {
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => {
    let gone = false;
    manOf(sport, slot).then(
      (m) => !gone && setMe(m),
      (e: unknown) => {
        console.error("closet", e);
        if (!gone) onClose();
      },
    );
    return () => void (gone = true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sport, slot]);
  return me ? <Closet me={me} onClose={onClose} /> : null;
}
