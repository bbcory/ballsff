import { NbSection } from "./nba-ui";
import type { NbaUpdate } from "./use-nba-save";
import type { NbaSave } from "@/lib/rebuild/nba/save";
import { systemOf } from "@/lib/rebuild/nba/systems";

/** Replaced in phase 4. */
export function StaffView({ save }: { save: NbaSave; update: NbaUpdate }) {
  const c = save.fo[save.team]!.coach;
  return (
    <NbSection title="Head coach">
      <p className="text-sm font-semibold">{c.n}</p>
      <p className="text-[12px] text-muted-foreground">{systemOf(c.sys).name}</p>
    </NbSection>
  );
}
