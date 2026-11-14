/**
 * Draft time: the commissioner sets (or moves / clears) when the draft starts,
 * with an optional automatic start; everyone else sees the time and a countdown.
 * Setting it notifies the whole league right away (setDraftTime → notifyDraftScheduled).
 */
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CalendarClock } from "lucide-react";
import { toast } from "sonner";

import { Switch } from "@/components/ui/switch";
import { askConfirm } from "@/components/confirm-host";
import { setDraftTime } from "@/lib/engine.functions";
import { countdownText, draftTimeLabel, fromLocalInput, toLocalInput } from "@/lib/draft-schedule";

/** Re-renders on a timer: every second in the last hour, every 30 s before that. */
export function useNow(target: number | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (target == null) return;
    const left = target - Date.now();
    const id = setInterval(() => setNow(Date.now()), left < 3600_000 ? 1000 : 30_000);
    return () => clearInterval(id);
  }, [target, now < (target ?? 0) - 3600_000]);
  return now;
}

export function DraftTimeCard({ leagueId, isCommish, scheduledAt, autoStart, football }: { leagueId: string; isCommish: boolean; scheduledAt: string | null; autoStart: boolean; football: boolean }) {
  const qc = useQueryClient();
  const save = useServerFn(setDraftTime);
  const at = scheduledAt ? Date.parse(scheduledAt) : null;
  const now = useNow(at);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(toLocalInput(scheduledAt));
  const [auto, setAuto] = useState(autoStart);
  const [busy, setBusy] = useState(false);

  useEffect(() => { setValue(toLocalInput(scheduledAt)); setAuto(autoStart); }, [scheduledAt, autoStart]);

  const submit = async (clear = false) => {
    const iso = clear ? null : fromLocalInput(value);
    if (!clear && !iso) { toast.error("Pick a date and time."); return; }
    if (clear && !(await askConfirm({ title: "Remove the draft time?", description: "Everyone is told the time was removed.", confirmLabel: "Remove" }))) return;
    setBusy(true);
    try {
      await save({ data: { leagueId, at: iso, autoStart: football && auto } });
      await qc.invalidateQueries({ queryKey: ["engine", "settings", leagueId] });
      toast.success(clear ? "Draft time removed. Everyone was told." : scheduledAt ? "Draft moved. Everyone was notified." : "Draft time set. Everyone was notified.");
      setEditing(false);
    } catch (e) {
      toast.error((e as Error).message || "Couldn't save the draft time.");
    } finally {
      setBusy(false);
    }
  };

  const left = at != null ? at - now : null;

  return (
    <section className="overflow-hidden rounded-2xl border border-dynasty/40 bg-gradient-to-br from-dynasty/15 via-card to-card">
      <div className="flex items-start gap-3 px-4 py-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-dynasty/40 bg-dynasty/10 text-dynasty"><CalendarClock className="h-5 w-5" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-dynasty">Draft time</p>
          {at != null ? (
            <>
              <p className="font-display text-xl font-black uppercase leading-tight">{draftTimeLabel(scheduledAt!)}</p>
              <p className="num text-sm font-bold">{left != null && left > 0 ? `Starts in ${countdownText(left)}` : "Starting now"}</p>
              <p className="text-[11px] text-muted-foreground">{autoStart ? "Starts automatically at this time." : "The commissioner starts it."} Reminders go out 24 hours, 1 hour and 10 minutes before.</p>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">{isCommish ? "Not set yet. Set it and everyone gets a notification and reminders." : "The commissioner hasn't set a time yet."}</p>
          )}
        </div>
      </div>
      {isCommish && (
        <div className="space-y-3 border-t border-border px-4 py-3">
          {editing || at == null ? (
            <>
              <label className="block">
                <span className="mb-1 block text-xs text-muted-foreground">Date and time (your time zone)</span>
                <input type="datetime-local" value={value} onChange={(e) => setValue(e.target.value)} className="h-11 w-full rounded-xl border border-border bg-surface-2 px-3 text-sm" />
              </label>
              {football && (
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block text-sm">Start automatically</span>
                    <span className="block text-[11px] text-muted-foreground">Uses your draft settings. Empty teams autopick. If it can't start, you get a notification.</span>
                  </span>
                  <Switch aria-label="Start automatically" checked={auto} onCheckedChange={setAuto} />
                </div>
              )}
              <div className="flex gap-2">
                <button type="button" disabled={busy || !value} onClick={() => void submit()} className="h-11 flex-1 rounded-xl bg-dynasty text-sm font-black uppercase text-background disabled:opacity-50">
                  {busy ? "Saving…" : at == null ? "Set & notify everyone" : "Save & notify everyone"}
                </button>
                {at != null && <button type="button" disabled={busy} onClick={() => setEditing(false)} className="h-11 rounded-xl border border-border bg-surface-2 px-4 text-sm font-bold">Cancel</button>}
              </div>
            </>
          ) : (
            <div className="flex gap-2">
              <button type="button" onClick={() => setEditing(true)} className="h-10 flex-1 rounded-xl border border-dynasty/40 bg-dynasty/10 text-sm font-bold text-dynasty">Change time</button>
              <button type="button" disabled={busy} onClick={() => void submit(true)} className="h-10 rounded-xl border border-border bg-surface-2 px-4 text-sm font-semibold text-muted-foreground">Remove</button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
