import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Database } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { rebuildProjectionEngine } from "@/lib/projection.functions";
import { pffPublicQuery } from "@/lib/site-settings";
import { setPffPublic } from "@/lib/site-settings.functions";

/**
 * Site Admin switch for PFF data. On: PFF feeds public projections and the
 * PFF stats on Lab Trends/Graphs. Off: PFF stays only in admin tools.
 */
export function PffSwitch() {
  const queryClient = useQueryClient();
  const { data: on = true, isLoading } = useQuery(pffPublicQuery);
  const save = useServerFn(setPffPublic);
  const rebuild = useServerFn(rebuildProjectionEngine);
  const [busy, setBusy] = useState<"" | "saving" | "rebuilding">("");

  const flip = async () => {
    const next = !on;
    setBusy("saving");
    try {
      await save({ data: { enabled: next } });
      await queryClient.invalidateQueries({ queryKey: ["site-settings"] });
      setBusy("rebuilding");
      // Rebuild this week's projections so the change shows now, not at the next scheduled rebuild.
      await rebuild({ data: {} }).catch(() => toast.message("Saved. Projections pick it up at the next rebuild."));
      await queryClient.invalidateQueries();
      toast.success(next ? "PFF is back on public pages and projections" : "PFF is now admin-only");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not save");
    } finally {
      setBusy("");
    }
  };

  return (
    <div className="panel space-y-3 p-4">
      <div className="flex items-center gap-2"><Database className="h-4.5 w-4.5 text-primary" /><p className="font-bold">PFF data on public pages</p></div>
      <p className="text-xs text-muted-foreground">
        {on
          ? "On. PFF feeds two small projection adjustments (route changes, line and coverage matchups) and the PFF stats on Lab Trends and Graphs, and is part of the Lab data sent to every visitor's browser."
          : "Off. PFF is only used in your admin tools (Trade Lab). Public projections, Lab Trends and Graphs, and the Lab data sent to browsers leave it out."}
      </p>
      <p className="text-xs text-muted-foreground">A regular PFF subscription is for personal use only. Turn this off if you don't have a PFF license that covers showing it in the app. Turning it on or off rebuilds this week's projections.</p>
      <Button type="button" variant={on ? "outline" : "default"} aria-pressed={!on} disabled={isLoading || busy !== ""} onClick={flip}>
        {busy === "saving" ? "Saving…" : busy === "rebuilding" ? "Rebuilding projections…" : on ? "Make PFF admin-only" : "Use PFF on public pages again"}
      </Button>
    </div>
  );
}
