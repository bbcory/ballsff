import type { NbaPack } from "@/lib/rebuild/nba/pack";
import type { NbaSaveMeta } from "@/lib/rebuild/nba/store";

/** More ways to play (past eras, one-player story, leagues with friends). Replaced in phases 7–9. */
export function NbaExtras(_props: { pack: NbaPack | null; saves: (NbaSaveMeta | null)[] | null; onStarted: (slot: number) => void; reload: () => void }) {
  return null;
}
