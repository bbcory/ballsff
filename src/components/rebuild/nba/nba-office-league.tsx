import { Empty } from "../ui";
import type { NbaUpdate } from "./use-nba-save";
import type { NbaSave } from "@/lib/rebuild/nba/save";

/** Replaced in phase 6. */
export function LeagueOffice(_props: { save: NbaSave; update: NbaUpdate }) {
  return <Empty title="Nothing on the league's agenda" hint="Expansion and rule votes show up here." />;
}
