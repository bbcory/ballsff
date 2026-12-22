import type { NbaUpdate } from "./use-nba-save";
import type { NbaSave } from "@/lib/rebuild/nba/save";

/** Replaced in phase 5. */
export function LiveGame(_props: { save: NbaSave; update: NbaUpdate; mode: "watch" | "coach"; onClose: () => void; openBox: (id: number) => void }) {
  return null;
}
