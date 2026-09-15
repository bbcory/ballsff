import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { DoorOpen, Plus, X } from "lucide-react";

import { leaveLeague } from "@/lib/engine.functions";
import { useActiveLeague } from "@/lib/active-league";
import { ConfirmButton } from "@/components/league/confirm-button";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const PROMPT_KEY = (leagueId: string) => `bb-leave-prompt-${leagueId}`;
const BANNER_KEY = (leagueId: string) => `bb-leave-banner-${leagueId}`;

/** Leaves the league, drops the stored active-league pointer and goes to the leagues hub. */
export function useLeaveLeague() {
  const leave = useServerFn(leaveLeague);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(leagueId: string) {
    setBusy(true);
    setError("");
    try {
      await leave({ data: { leagueId } });
      if (typeof window !== "undefined") {
        if (window.localStorage.getItem("bb-active-league") === leagueId) {
          window.localStorage.removeItem("bb-active-league");
        }
      }
      await queryClient.invalidateQueries({ queryKey: ["engine"] });
      void navigate({ to: "/leagues" });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not leave the league.");
    }
    setBusy(false);
  }

  return { run, busy, error };
}

/** One-time popup for plain members: stay, start your own league, or leave. */
export function LeaveLeaguePrompt() {
  const { activeLeague, loading } = useActiveLeague();
  const navigate = useNavigate();
  const { run, busy, error } = useLeaveLeague();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (loading || !activeLeague || activeLeague.role !== "member") return;
    if (typeof window === "undefined") return;
    if (window.localStorage.getItem(PROMPT_KEY(activeLeague.id))) return;
    setOpen(true);
  }, [loading, activeLeague]);

  if (!activeLeague) return null;

  function dismiss() {
    if (activeLeague) window.localStorage.setItem(PROMPT_KEY(activeLeague.id), "1");
    setOpen(false);
  }

  return (
    <Dialog open={open} onOpenChange={(v) => (v ? setOpen(true) : dismiss())}>
      <DialogContent className="max-w-[22rem] rounded-2xl">
        <DialogHeader>
          <DialogTitle>You're in {activeLeague.name}</DialogTitle>
          <DialogDescription>
            Want to stay here, start a league of your own, or leave this one?
          </DialogDescription>
        </DialogHeader>
        {error && <p className="text-sm text-red-400">{error}</p>}
        <div className="space-y-2">
          <Button className="h-11 w-full" onClick={dismiss} disabled={busy}>
            Stay in {activeLeague.name}
          </Button>
          <Button
            variant="outline"
            className="h-11 w-full"
            disabled={busy}
            onClick={() => {
              dismiss();
              void navigate({ to: "/leagues" });
            }}
          >
            <Plus className="mr-1.5 h-4 w-4" /> Start my own league
          </Button>
          <ConfirmButton
            variant="ghost"
            size="default"
            className="h-11 w-full text-muted-foreground"
            title={`Leave ${activeLeague.name}?`}
            description="Your team becomes an open team someone else can claim. Your chat messages stay. You can rejoin later with the invite code."
            confirmLabel="Leave league"
            disabled={busy}
            onConfirm={() => {
              dismiss();
              void run(activeLeague.id);
            }}
          >
            <DoorOpen className="mr-1.5 h-4 w-4" /> Leave {activeLeague.name}
          </ConfirmButton>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Dismissible Home banner for plain members, pointing at the same choices. */
export function LeaveLeagueBanner() {
  const { activeLeague, loading } = useActiveLeague();
  const { run, busy, error } = useLeaveLeague();
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    if (!activeLeague || typeof window === "undefined") return;
    setDismissed(Boolean(window.localStorage.getItem(BANNER_KEY(activeLeague.id))));
  }, [activeLeague]);

  if (loading || !activeLeague || activeLeague.role !== "member" || dismissed) return null;

  return (
    <div className="mb-4 rounded-xl border border-border bg-surface-2 px-3.5 py-3">
      <div className="flex items-start gap-2">
        <DoorOpen className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p className="min-w-0 flex-1 text-sm">
          Just visiting {activeLeague.name}? You can start your own league — or leave this one.
        </p>
        <button
          type="button"
          aria-label="Dismiss"
          className="shrink-0 p-1 text-muted-foreground"
          onClick={() => {
            window.localStorage.setItem(BANNER_KEY(activeLeague.id), "1");
            setDismissed(true);
          }}
        >
          <X className="h-4 w-4" />
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
      <div className="mt-2.5 flex gap-2 pl-6">
        <Button size="sm" variant="outline" className="h-9" asChild>
          <a href="/leagues">Start a league</a>
        </Button>
        <ConfirmButton
          size="sm"
          variant="ghost"
          className="h-9 text-muted-foreground"
          title={`Leave ${activeLeague.name}?`}
          description="Your team becomes an open team someone else can claim. Your chat messages stay."
          confirmLabel="Leave league"
          disabled={busy}
          onConfirm={() => void run(activeLeague.id)}
        >
          Leave league
        </ConfirmButton>
      </div>
    </div>
  );
}
