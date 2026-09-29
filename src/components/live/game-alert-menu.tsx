import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { BellRing, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { getGameAlertPrefs, saveGameAlertPrefs } from "@/lib/game-alerts.functions";
import { alertOptionsFor, DEFAULT_GAME_ALERTS, type GameAlertEvent } from "@/lib/game-alert-events";

/** "Alert me" drop-down: pick exactly which moments of this game send you a push. */
export function GameAlertMenu({ sport, competition = "", externalGameId, compact }: { sport: string; competition?: string; externalGameId: string; compact?: boolean | undefined }) {
  const getPrefs = useServerFn(getGameAlertPrefs);
  const savePrefs = useServerFn(saveGameAlertPrefs);
  const options = alertOptionsFor(sport);
  const [saved, setSaved] = useState<GameAlertEvent[] | null>(null);
  const [draft, setDraft] = useState<GameAlertEvent[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState<boolean | null>(null);
  const [hasDevice, setHasDevice] = useState<boolean | null>(null);

  useEffect(() => {
    let live = true;
    void getPrefs({ data: { sport, competition, externalGameId } })
      .then((r) => { if (live) { setSaved((r.events as GameAlertEvent[] | null) ?? null); setReady(r.ready); setHasDevice(r.hasDevice); } })
      .catch(() => undefined);
    return () => { live = false; };
  }, [getPrefs, sport, competition, externalGameId]);

  const on = Boolean(saved && saved.length > 0);

  const onOpenChange = (o: boolean) => {
    setOpen(o);
    if (o) setDraft(saved && saved.length ? saved : DEFAULT_GAME_ALERTS.filter((e) => options.some((x) => x.id === e)));
  };

  const commit = async (events: GameAlertEvent[]) => {
    setBusy(true);
    try {
      await savePrefs({ data: { sport, competition, externalGameId, events } });
      setSaved(events);
      setOpen(false);
      toast.success(events.length ? `You'll get ${events.length} kind${events.length === 1 ? "" : "s"} of alerts for this game.` : "Alerts off for this game.");
    } catch {
      toast.error("Couldn't save your alerts.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant={on ? "secondary" : "outline"}
          size={compact ? "sm" : "default"}
          onClick={(e) => e.stopPropagation()}
          className={compact ? "h-8 gap-1.5 text-[10px] uppercase" : "gap-2"}
        >
          <BellRing className="h-3.5 w-3.5" />
          {on ? `Alerts · ${saved!.length}` : "Alert me"}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-64 p-2" onClick={(e) => e.stopPropagation()}>
        <p className="px-2 pb-1 pt-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Notify me about</p>
        {ready === false && (
          <p className="mx-2 mb-2 rounded-md border border-warning/35 bg-warning/10 px-2 py-1.5 text-[11px] leading-snug text-warning">
            {hasDevice === false ? "Enable notifications on this phone so these alerts can arrive." : "Game alerts are off in Notification settings."}
          </p>
        )}
        <ul>
          {options.map((o) => {
            const checked = draft.includes(o.id);
            return (
              <li key={o.id}>
                <button
                  type="button"
                  onClick={() => setDraft((d) => (checked ? d.filter((x) => x !== o.id) : [...d, o.id]))}
                  className="flex min-h-10 w-full items-center gap-2 rounded-md px-2 text-left text-sm hover:bg-surface-2"
                >
                  <span className={`flex h-5 w-5 items-center justify-center rounded border ${checked ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}>
                    {checked && <Check className="h-3.5 w-3.5" />}
                  </span>
                  {o.label}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="mt-2 flex gap-2">
          {on && (
            <Button variant="ghost" size="sm" className="flex-1" disabled={busy} onClick={() => void commit([])}>
              Turn off
            </Button>
          )}
          <Button size="sm" className="flex-1" disabled={busy} onClick={() => void commit(draft)}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Save"}
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
