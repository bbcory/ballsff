import { Empty } from "../ui";
import type { NbaUpdate, NbaWork } from "./use-nba-save";
import type { NbaSave } from "@/lib/rebuild/nba/save";

/** Replaced in phase 3. */
export function ScoutTab(_props: { save: NbaSave; update: NbaUpdate; work: NbaWork; busy: string | null; openPlayer: (id: string) => void; view: string | undefined; setView: (v: string) => void }) {
  return <Empty title="Scouting opens in a later step" />;
}
