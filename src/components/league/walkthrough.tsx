import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  MessageCircle,
  Menu,
  Search,
  Swords,
  UserSquare2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth";
import { getWalkthroughSeen, markWalkthroughSeen } from "@/lib/walkthrough.functions";

const REPLAY_EVENT = "bb:walkthrough-replay";
export const OPEN_MENU_EVENT = "bb:open-league-menu";

/** Play the tour again from anywhere inside the league shell. */
export function replayWalkthrough() {
  window.dispatchEvent(new Event(REPLAY_EVENT));
}

const STEPS = [
  {
    icon: LayoutDashboard,
    title: "Home",
    to: "/",
    body: "Your week at a glance — matchup, league news, trades and what's live right now.",
  },
  {
    icon: Swords,
    title: "Scores",
    to: "/scores",
    body: "Live matchup scoring for every team, updating as the games go.",
  },
  {
    icon: UserSquare2,
    title: "My Team",
    to: "/roster",
    body: "Set your lineup here. Tap a starter, swap in a bench guy. Slots lock at kickoff.",
  },
  {
    icon: Search,
    title: "Players",
    to: "/players",
    body: "Search anyone, add free agents, put in waiver claims and drop who you're done with.",
  },
  {
    icon: Menu,
    title: "League",
    to: null, // opens the League menu instead of a tab
    body: "The menu: rosters, standings, schedule, playoffs, trades, rules and settings.",
  },
  {
    icon: MessageCircle,
    title: "Chat",
    to: "/chat",
    body: "Talk trash with the league, or DM one owner. Turn alerts on in Settings.",
  },
] as const;

export function Walkthrough() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const check = useServerFn(getWalkthroughSeen);
  const markSeen = useServerFn(markWalkthroughSeen);

  // First open after this update, for anyone already signed in too.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void check({})
      .then((res) => {
        if (!cancelled && !res.seen) {
          setStep(0);
          setOpen(true);
          // Record it right away so a reload mid-tour never replays it.
          void markSeen({}).catch(() => null);
        }
      })
      .catch(() => null);
    return () => {
      cancelled = true;
    };
  }, [user, check, markSeen]);

  useEffect(() => {
    const replay = () => {
      setStep(0);
      setOpen(true);
    };
    window.addEventListener(REPLAY_EVENT, replay);
    return () => window.removeEventListener(REPLAY_EVENT, replay);
  }, []);

  const finish = useCallback(() => {
    setOpen(false);
    void markSeen({}).catch(() => null);
  }, [markSeen]);

  // Optional: jump to the tab being described, only when the user taps it.
  const visit = useCallback(() => {
    const target = STEPS[step]!.to;
    setOpen(false);
    void markSeen({}).catch(() => null);
    if (target) void navigate({ to: target });
    else window.dispatchEvent(new Event(OPEN_MENU_EVENT));
  }, [step, navigate, markSeen]);

  if (!open) return null;

  const current = STEPS[step]!;
  const Icon = current.icon;
  const last = step === STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-background px-4 pb-[max(1.5rem,var(--safe-bottom))] pt-[max(1.5rem,var(--safe-top))]">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface-1 p-5 shadow-xl">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface-2">
            <Icon className="h-5 w-5 text-primary" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Step {step + 1} of {STEPS.length}
            </p>
            <h2 className="font-display text-lg uppercase leading-tight">{current.title}</h2>
          </div>
        </div>

        <p className="mt-3 text-sm text-muted-foreground">{current.body}</p>

        <button
          type="button"
          onClick={visit}
          className="mt-3 text-[12px] font-semibold uppercase tracking-wide text-primary"
        >
          Take me there
        </button>


        <div className="mt-4 flex items-center gap-1.5">
          {STEPS.map((s, i) => (
            <span
              key={s.title}
              className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-primary" : "bg-surface-2"}`}
            />
          ))}
        </div>

        <div className="mt-5 flex items-center gap-2">
          <Button variant="ghost" className="h-11 px-3 text-muted-foreground" onClick={finish}>
            Skip
          </Button>
          {step > 0 && (
            <Button variant="outline" className="h-11 px-4" onClick={() => setStep((s) => s - 1)}>
              Back
            </Button>
          )}
          <Button
            className="h-11 flex-1"
            onClick={() => (last ? finish() : setStep((s) => s + 1))}
          >
            {last ? "Got it" : "Next"}
          </Button>
        </div>
      </div>
    </div>
  );
}
