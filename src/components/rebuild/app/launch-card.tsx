/** The site admin's launch switch, in Rebuild's More tab. */
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Megaphone } from "lucide-react";
import { toast } from "sonner";

import { askConfirm } from "@/components/confirm-host";
import { openRebuildLaunch } from "@/components/launch/rebuild-launch";
import { rebuildPublicQuery } from "@/lib/rebuild-flag";
import { setRebuildPublic } from "@/lib/rebuild-flag.functions";

/** Site admin only: the one switch that opens Rebuild to everyone, with a look at the launch pop-up first. */
export function LaunchCard() {
  const qc = useQueryClient();
  const live = useQuery(rebuildPublicQuery).data ?? false;
  const save = useServerFn(setRebuildPublic);
  const [busy, setBusy] = useState(false);
  const flip = async (enabled: boolean) => {
    const ok = await askConfirm(
      enabled
        ? { title: "Open Rebuild to everyone?", description: "Rebuild takes the Games spot in the main tabs, the daily games move to Levels, online and ranked open to every member, and each one sees the launch pop-up once. The rest of this month is ranked preseason. You can hide it again from here.", confirmLabel: "Go live" }
        : { title: "Hide Rebuild again?", description: "Only you and your beta testers will be able to open it. Franchise saves stay on people's phones.", confirmLabel: "Hide it" },
    );
    if (!ok) return;
    setBusy(true);
    try {
      await save({ data: { enabled } });
      qc.setQueryData(rebuildPublicQuery.queryKey, enabled);
      toast.success(enabled ? "Rebuild is live for everyone." : "Rebuild is hidden again.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't change it. Try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className={`mt-3 rounded-2xl border p-3.5 ${live ? "border-success/60 bg-success/10" : "border-dashed border-primary/60 bg-primary/5"}`}>
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface-2">
          <Megaphone className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">{live ? "Rebuild is live for everyone" : "Launch: Rebuild is hidden"}</div>
          <div className="text-xs text-muted-foreground">{live ? "It has its own spot in the main tabs, and online and ranked are open." : "Only you and your beta testers can open it or see the new layout. Only you see this card."}</div>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button type="button" onClick={() => openRebuildLaunch()} className="rx-alt">
          See the launch pop-up
        </button>
        <button type="button" disabled={busy} onClick={() => void flip(!live)} className={live ? "rx-alt" : "rx-cta !min-h-12 !text-[1.15rem]"}>
          {live ? "Hide it again" : "Go live for everyone"}
        </button>
      </div>
    </section>
  );
}
