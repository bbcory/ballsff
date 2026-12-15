/**
 * Site admin: who else may watch the Agent HQ (Dec 15, 2026). Opened from the profile menu; lazy, so its
 * code loads only when opened. Viewers get a look-only copy built and stripped on the server.
 */
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { getHqSharing, setHqSharing } from "@/lib/agent-hq.functions";

type Mode = "off" | "everyone" | "list";
const MODES: { m: Mode; label: string; sub: string }[] = [
  { m: "off", label: "Only me", sub: "Nobody else can open it." },
  { m: "list", label: "People I pick", sub: "Only the usernames below." },
  { m: "everyone", label: "Everyone with an account", sub: "Anyone signed in can watch." },
];

export default function HqSharingSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "hq-sharing"], queryFn: () => getHqSharing(), enabled: open, staleTime: 60_000 });
  const [mode, setMode] = useState<Mode>("off");
  const [names, setNames] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    if (q.data) { setMode(q.data.mode); setNames(q.data.usernames.join(", ")); }
  }, [q.data]);
  const save = async () => {
    setSaving(true); setNote("");
    try {
      const r = await setHqSharing({ data: { mode, usernames: names.split(/[\s,]+/).filter(Boolean) } });
      setNames(r.usernames.join(", "));
      setNote(r.missing.length ? `Saved. No account found for: ${r.missing.join(", ")}.` : "Saved.");
      await qc.invalidateQueries({ queryKey: ["admin", "hq-sharing"] });
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Couldn't save that.");
    } finally { setSaving(false); }
  };
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="rounded-t-2xl pb-[calc(var(--safe-bottom,0px)+1rem)]">
        <SheetHeader><SheetTitle>Who can watch Agent HQ</SheetTitle></SheetHeader>
        <p className="mt-1 text-xs text-muted-foreground">Viewers can look around the room and see each agent's light and its jobs. They can't mark, run or open anything, and never see error details, flags, feedback, security or card-economy numbers.</p>
        <div className="mt-3 space-y-2">
          {MODES.map((o) => (
            <button key={o.m} type="button" onClick={() => setMode(o.m)}
              className={`flex w-full flex-col rounded-xl border px-3 py-2.5 text-left ${mode === o.m ? "border-primary bg-primary/10" : "border-border bg-surface-2"}`}>
              <span className="text-sm font-semibold">{o.label}</span>
              <span className="text-xs text-muted-foreground">{o.sub}</span>
            </button>
          ))}
          {mode === "list" && (
            <textarea value={names} onChange={(e) => setNames(e.target.value)} rows={3} placeholder="Usernames, separated by commas"
              className="w-full rounded-xl border border-border bg-surface-2 px-3 py-2 text-base" />
          )}
          <Button className="w-full" disabled={saving || q.isLoading} onClick={() => void save()}>{saving ? "Saving…" : "Save"}</Button>
          {note ? <p className="text-xs text-muted-foreground">{note}</p> : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
