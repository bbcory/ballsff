/**
 * In-app draft pop-up for the active league, mounted once in the league shell:
 *  - "scheduled": once per draft time (and again if it moves) — when, countdown, queue/mock.
 *  - "starting": the last 15 minutes — open the draft room.
 *  - "live": the draft is running and you're not in the room.
 * Each phase shows once per draft time per device (localStorage).
 */
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate } from "@tanstack/react-router";
import { CalendarClock, Radio } from "lucide-react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useActiveLeague } from "@/lib/active-league";
import { draftStateQuery, leagueSettingsQuery } from "@/lib/engine-queries";
import { countdownText, draftTimeLabel, popupPhase } from "@/lib/draft-schedule";
import { useNow } from "./draft-time-card";

const QUIET = /^\/(draft|mock-room|live-draft|login|start|onboarding)/;

function seenKey(leagueId: string, at: string | null, phase: string) {
  return `bb-draft-pop:${leagueId}:${at ?? "live"}:${phase}`;
}
function wasSeen(key: string) {
  try { return window.localStorage.getItem(key) === "1"; } catch { return false; }
}
function markSeen(key: string) {
  try { window.localStorage.setItem(key, "1"); } catch { /* storage off: shows again next time */ }
}

export function DraftTimePopup() {
  const { activeLeagueId, activeLeague } = useActiveLeague();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const settings = useQuery({ ...leagueSettingsQuery(activeLeagueId), enabled: Boolean(activeLeagueId) });
  const draft = useQuery({ ...draftStateQuery(activeLeagueId), enabled: Boolean(activeLeagueId) });
  const scheduledAt = settings.data?.settings.draft.scheduled_at ?? null;
  const autoStart = Boolean(settings.data?.settings.draft.auto_start);
  const at = scheduledAt ? Date.parse(scheduledAt) : null;
  const now = useNow(at);
  const draftRow = draft.data?.draft as { id?: string; status?: string } | null | undefined;
  const status = draftRow?.status ?? null;
  const phase = activeLeagueId && !QUIET.test(pathname) ? popupPhase(at, now, status) : null;
  const key = activeLeagueId && phase ? seenKey(activeLeagueId, phase === "live" ? draftRow?.id ?? null : scheduledAt, phase) : null;
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    if (key && !wasSeen(key)) setOpen(key);
  }, [key]);

  if (!open || open !== key || !phase) return null;
  const close = () => { markSeen(open); setOpen(null); };
  const go = (to: "/draft" | "/dynasty-mock" | "/mock-draft" | "/") => { markSeen(open); setOpen(null); if (to === "/draft" && activeLeagueId) void navigate({ to: "/draft", search: { league: activeLeagueId } }); else void navigate({ to }); };
  const league = activeLeague?.name ?? "Your league";
  const left = at != null ? at - now : 0;

  return (
    <Dialog open onOpenChange={(o) => !o && close()}>
      <DialogContent className="mx-auto max-w-sm overflow-hidden rounded-2xl border-dynasty/50 bg-background p-0">
        <div className="bg-gradient-to-b from-dynasty/20 to-transparent px-5 pb-2 pt-5 text-center">
          <span className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl border border-dynasty/50 bg-dynasty/15 text-dynasty">
            {phase === "live" ? <Radio className="bb-pulse h-6 w-6" /> : <CalendarClock className="h-6 w-6" />}
          </span>
          <DialogHeader>
            <DialogTitle className="text-center font-display text-2xl font-black uppercase leading-tight">
              {phase === "live" ? "Your draft is live" : phase === "starting" ? "Draft starting soon" : "Draft day is set"}
            </DialogTitle>
          </DialogHeader>
          <p className="mt-1 text-xs font-bold uppercase tracking-[0.18em] text-dynasty">{league}</p>
        </div>
        <div className="space-y-3 px-5 pb-5 text-center">
          {phase !== "live" && scheduledAt && (
            <>
              <p className="text-lg font-bold">{draftTimeLabel(scheduledAt)}</p>
              <p className="num font-display text-4xl font-black text-dynasty">{left > 0 ? countdownText(left) : "Now"}</p>
              <p className="text-xs text-muted-foreground">
                {phase === "starting"
                  ? autoStart ? "It starts by itself at that time. Head in now." : "The commissioner will start it any minute."
                  : "Set your queue so autopick drafts your way if you're late. You'll get reminders 24 hours, 1 hour and 10 minutes before."}
              </p>
            </>
          )}
          {phase === "live" && <p className="text-sm text-muted-foreground">Picks are running on the clock. If your clock runs out, your queue picks for you.</p>}
          {phase === "scheduled" ? (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button type="button" onClick={() => go(activeLeague?.isDynasty ? "/dynasty-mock" : "/mock-draft")} className="h-11 rounded-xl border border-border bg-surface-2 text-sm font-bold">Mock draft</button>
              <button type="button" onClick={() => go("/")} className="h-11 rounded-xl bg-dynasty text-sm font-black uppercase text-background">Set my queue</button>
            </div>
          ) : (
            <button type="button" onClick={() => go("/draft")} className="h-12 w-full rounded-xl bg-dynasty text-sm font-black uppercase tracking-wide text-background">Open draft room</button>
          )}
          <button type="button" onClick={close} className="w-full text-xs font-semibold text-muted-foreground">{phase === "scheduled" ? "Got it" : "Not now"}</button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
