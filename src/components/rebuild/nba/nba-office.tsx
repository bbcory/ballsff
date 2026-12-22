import { Empty } from "../ui";
import type { NbaUpdate, NbaWork } from "./use-nba-save";
import type { NbaSave } from "@/lib/rebuild/nba/save";

export type OfficeView = "cap" | "contracts" | "trade" | "agents" | "moves";
export const OFFICE_VIEWS: OfficeView[] = ["cap", "contracts", "trade", "agents", "moves"];

/** Replaced in phase 2. */
export function OfficeTab(_props: { save: NbaSave; view: OfficeView; setView: (v: OfficeView) => void; update: NbaUpdate; work: NbaWork; busy: string | null; openPlayer: (id: string) => void; openTeam: (t: number) => void; deal: string | undefined; setDeal: (d: string | undefined) => void }) {
  return <Empty title="The front office opens in the next step" />;
}
