import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { EyeOff } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { getQuietLineupEdits, setQuietLineupEdits } from "@/lib/site-settings.functions";

/**
 * Site Admin: when on, your commissioner lineup edits after lock don't show in the
 * league's activity feed or the commissioners' lineup change log, and aren't stamped
 * as edited by you. Only your own edits, only football lineups.
 */
export function QuietLineupSwitch() {
  const queryClient = useQueryClient();
  const load = useServerFn(getQuietLineupEdits);
  const save = useServerFn(setQuietLineupEdits);
  const { data, isLoading } = useQuery({ queryKey: ["admin", "quiet-lineup"], queryFn: () => load(), staleTime: 30_000 });
  const [busy, setBusy] = useState(false);
  const on = data?.enabled ?? false;

  const toggle = async () => {
    setBusy(true);
    try {
      await save({ data: { enabled: !on } });
      await queryClient.invalidateQueries({ queryKey: ["admin", "quiet-lineup"] });
      toast.success(on ? "Lineup edits are logged again" : "Quiet lineup edits on");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="panel space-y-3 p-4">
      <div className="flex items-center gap-2"><EyeOff className="h-4.5 w-4.5 text-primary" /><p className="font-bold">Quiet lineup edits</p></div>
      <p className="text-xs text-muted-foreground">
        {on
          ? "On: when you edit a lineup after lock as commissioner, nothing shows it: not the activity feed, the commissioners' change log, the edited-by mark or the win-chance timeline (rewritten as if the lineup was set all along)."
          : "Off: commissioner lineup edits after lock show in the league's activity feed as “Commissioner edited Team's lineup.”"}
      </p>
      <p className="text-[11px] text-muted-foreground">Only your own edits. Football lineups. Other commissioners' edits are always logged.</p>
      <Button type="button" variant={on ? "outline" : "default"} aria-pressed={on} disabled={isLoading || busy} onClick={() => void toggle()}>
        {on ? "Turn off" : "Turn on"}
      </Button>
    </div>
  );
}
