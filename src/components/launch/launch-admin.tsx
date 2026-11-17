/**
 * Site admin: the launch pop-up's controls (Cards → Packs admin row → Launch).
 * Pick the box size, preview the pop-up yourself, then switch it live for
 * everyone. Shows how many people have claimed the box.
 */
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Megaphone, Minus, Plus } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { useAdminIntent } from "@/lib/admin-intent";
import { LAUNCHES } from "@/lib/launches";
import { getLaunchAdmin, saveLaunchAdmin } from "@/lib/launches.functions";
import { openLaunch } from "./launch-popup";

export function LaunchAdminEntry() {
  const [open, setOpen] = useState(false);
  useAdminIntent("launch-popup", () => setOpen(true));
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center justify-between gap-2 rounded-xl border border-primary/40 bg-primary/5 px-3 py-2 text-left" aria-label="Launch pop-up">
        <span className="min-w-0">
          <span className="block text-[11px] font-bold uppercase tracking-wide text-primary">Launch</span>
          <span className="block truncate text-[11px] text-muted-foreground">Pop-up and free box</span>
        </span>
        <Megaphone className="h-4 w-4 shrink-0 text-primary" />
      </button>
      <LaunchAdminSheet open={open} onOpenChange={setOpen} />
    </>
  );
}

function LaunchAdminSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["launch-admin"], queryFn: () => getLaunchAdmin(), enabled: open, staleTime: 10_000 });
  const s = q.data?.settings;
  const [size, setSize] = useState(5);
  useEffect(() => { if (s) setSize(s.boxSize); }, [s?.boxSize]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = useMutation({
    mutationFn: (next: { live: boolean; boxSize: number }) => saveLaunchAdmin({ data: { id: s?.id ?? "cards3", ...next } }),
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: ["launch-admin"] });
      void qc.invalidateQueries({ queryKey: ["launch"] });
      toast.success(r.live ? "The launch pop-up is live for everyone." : "Saved. Only you can see the pop-up (Preview).");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const def = s?.id ? LAUNCHES[s.id] : null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[90dvh] overflow-y-auto pb-[max(1.25rem,var(--safe-bottom))]">
        <SheetHeader><SheetTitle className="font-display text-2xl uppercase">Launch pop-up</SheetTitle></SheetHeader>
        {!s || !def ? (
          <p className="py-6 text-center text-sm text-muted-foreground">{q.isError ? "Couldn't load the launch settings." : "Loading…"}</p>
        ) : (
          <div className="mt-3 space-y-3">
            <div className="rounded-2xl border border-border bg-surface-2 p-3">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">Launch</p>
              <p className="font-display text-2xl uppercase leading-none">{def.name}</p>
              <p className="mt-1 text-[12px] text-muted-foreground">Shows {def.where === "cards" ? "the first time each person opens Cards" : "on any screen"}, once. Then a claim banner stays in Packs until they claim.</p>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface-2 p-3">
              <span>
                <span className="block text-sm font-bold">Packs in each person's box</span>
                <span className="block text-[12px] text-muted-foreground">{size > 0 ? `Everyone gets their own ${size}-pack box. They pick NBA or NFL when they open it.` : "No box. Just the announcement."}</span>
              </span>
              <span className="flex items-center gap-1.5">
                <Button type="button" size="icon" variant="secondary" className="h-9 w-9" aria-label="Fewer packs" onClick={() => setSize((n) => Math.max(0, n - 1))}><Minus className="h-4 w-4" /></Button>
                <span className="w-8 text-center font-display text-2xl">{size}</span>
                <Button type="button" size="icon" variant="secondary" className="h-9 w-9" aria-label="More packs" onClick={() => setSize((n) => Math.min(30, n + 1))}><Plus className="h-4 w-4" /></Button>
              </span>
            </div>
            {size !== s.boxSize && (
              <Button type="button" className="w-full" disabled={save.isPending} onClick={() => save.mutate({ live: s.live, boxSize: size })}>Save box size</Button>
            )}

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-primary/50 bg-primary/5 p-3">
              <span>
                <span className="block text-sm font-bold">Live for everyone</span>
                <span className="block text-[12px] text-muted-foreground">{s.live ? `Live${s.liveSince ? ` since ${new Date(s.liveSince).toLocaleDateString()}` : ""}.` : "Off. Only you can see it, with Preview."}</span>
              </span>
              <Switch checked={s.live} disabled={save.isPending} onCheckedChange={(on) => save.mutate({ live: on, boxSize: size })} aria-label="Launch pop-up live" />
            </label>

            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-2xl bg-surface-2 p-3"><p className="font-display text-3xl leading-none">{q.data?.claims ?? 0}</p><p className="mt-1 text-[11px] uppercase tracking-wide text-muted-foreground">People who claimed their box</p></div>
              <Button type="button" variant="secondary" className="h-full" onClick={() => { onOpenChange(false); openLaunch({ preview: true }); }}>Preview it</Button>
            </div>

            {!q.data?.ready && <p className="rounded-xl bg-warning/10 p-3 text-[12px] text-warning">The database update for launch boxes hasn't run yet. Publish in Lovable first; until then the box can't be claimed.</p>}
            {q.data?.ready && !q.data.setLive && <p className="rounded-xl bg-warning/10 p-3 text-[12px] text-warning">No card set is live, so the box can't be filled. The pop-up shows without the gift until a set is live.</p>}
            {def.id === "cards3" && (
              <p className="rounded-xl bg-surface-2 p-3 text-[12px] text-muted-foreground">
                The pop-up walks through what's new (Player Cards earning BB Points, tiers, the new packs, the five tabs), then the gifts. Switching it live also gives everyone a second free Player Card (two in total), for good. Claiming in Preview gives you a real box (once); the second free card only unlocks once it's live.
              </p>
            )}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
