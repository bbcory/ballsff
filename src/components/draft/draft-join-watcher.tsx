/**
 * Puts everyone in their league's draft room when it's time — from any screen, any
 * league they're looking at, mocks included:
 *  - the draft time comes (or the draft goes live): a short "Draft time" screen, then
 *    straight into that league's room (/draft?league=…), once per reason per device;
 *  - leave a live draft and a bar stays at the top until you go back.
 * Checks every minute, every 5 s around a draft time or while a draft runs.
 */
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate, useRouterState } from "@tanstack/react-router";
import { Radio } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth";
import { useActiveLeague } from "@/lib/active-league";
import { getMyLeagueDrafts, nudgeScheduledDraftFn } from "@/lib/draft-join.functions";
import { joinReason, joinTarget, liveElsewhere, pollMs, type JoinTarget } from "@/lib/draft-join";
import { haptic } from "@/lib/haptics";

const NEVER = /^\/(login|onboarding|reset-password|privacy|terms|support)/;

function seen(key: string) {
  try { return window.localStorage.getItem(key) === "1"; } catch { return false; }
}
function markSeen(key: string) {
  try { window.localStorage.setItem(key, "1"); } catch { /* storage off */ }
}

export function DraftJoinWatcher() {
  const { user } = useAuth();
  const { activeLeagueId } = useActiveLeague();
  const { pathname } = useLocation();
  const searchLeague = useRouterState({ select: (s) => (s.location.search as { league?: string }).league ?? null });
  const navigate = useNavigate();
  const [now, setNow] = useState(() => Date.now());
  const q = useQuery({
    queryKey: ["my-league-drafts"],
    queryFn: () => getMyLeagueDrafts(),
    enabled: Boolean(user),
    refetchInterval: (query) => pollMs(query.state.data?.leagues ?? [], Date.now()),
    refetchIntervalInBackground: false,
    staleTime: 4_000,
  });
  const leagues = q.data?.leagues ?? [];

  // Tick so a draft time is noticed on the second, not at the next fetch.
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 2_000);
    return () => clearInterval(t);
  }, []);

  // Backup for the server's minute job: when a draft time has come and the draft hasn't
  // started, ask the server to start it (it only does if "Start automatically" is on).
  const nudged = useRef<Record<string, number>>({});
  const errShown = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!user) return;
    for (const l of leagues) {
      if (l.status || joinReason(l, now) !== "time") continue;
      if (now - (nudged.current[l.leagueId] ?? 0) < 15_000) continue;
      nudged.current[l.leagueId] = now;
      void nudgeScheduledDraftFn({ data: { leagueId: l.leagueId } })
        .then((r) => {
          if (r.started) void q.refetch();
          else if (r.error && !errShown.current.has(`${l.leagueId}:${r.error}`)) {
            errShown.current.add(`${l.leagueId}:${r.error}`);
            toast.error(`${l.name}: the draft couldn't start by itself. ${r.error}`, { duration: 12_000 });
          }
        })
        .catch(() => null);
    }
  }, [user, leagues, now]); // eslint-disable-line react-hooks/exhaustive-deps

  const inRoomFor = pathname === "/draft" ? searchLeague ?? activeLeagueId : null;
  const blocked = !user || NEVER.test(pathname);
  const [going, setGoing] = useState<JoinTarget | null>(null);
  const goingRef = useRef<string | null>(null);

  useEffect(() => {
    if (blocked || going) return;
    const t = joinTarget(leagues, now, { inRoomFor, seen });
    if (!t || goingRef.current === t.key) return;
    goingRef.current = t.key;
    markSeen(t.key);
    haptic("success");
    setGoing(t);
  }, [blocked, going, leagues, now, inRoomFor]);

  useEffect(() => {
    if (!going) return;
    const t = setTimeout(() => {
      void navigate({ to: "/draft", search: { league: going.league.leagueId } });
      setGoing(null);
    }, 2200);
    return () => clearTimeout(t);
  }, [going, navigate]);

  if (blocked) return null;

  if (going) {
    return (
      <div className="fixed inset-0 z-[140] flex flex-col items-center justify-center bg-background/95 px-8 text-center backdrop-blur-sm animate-in fade-in duration-200" role="alertdialog" aria-live="assertive">
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-primary/15 text-primary bb-pulse"><Radio className="h-7 w-7" /></span>
        <p className="mt-4 text-[11px] font-bold uppercase tracking-[0.25em] text-muted-foreground">{going.reason === "live" ? "Your draft is live" : "It's draft time"}</p>
        <p className="mt-1 font-display text-3xl uppercase leading-tight">{going.league.name}</p>
        <p className="mt-2 text-sm text-muted-foreground">Taking you to the draft room…</p>
        <button
          type="button"
          onClick={() => { void navigate({ to: "/draft", search: { league: going.league.leagueId } }); setGoing(null); }}
          className="mt-6 h-12 w-full max-w-xs rounded-xl bg-primary text-sm font-bold text-primary-foreground"
        >
          Go now
        </button>
      </div>
    );
  }

  const live = liveElsewhere(leagues, now, inRoomFor);
  const first = live[0];
  if (!first) return null;
  return (
    <button
      type="button"
      onClick={() => void navigate({ to: "/draft", search: { league: first.leagueId } })}
      className="fixed inset-x-3 top-[max(0.5rem,var(--safe-top))] z-[95] flex items-center gap-2 rounded-2xl border border-primary/50 bg-surface-1/95 px-3 py-2.5 text-left shadow-lg backdrop-blur"
    >
      <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-destructive bb-pulse" />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-bold">{first.name} draft is live</span>
        <span className="block text-[11px] text-muted-foreground">Tap to go back to the draft room</span>
      </span>
      <span className="shrink-0 rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-primary-foreground">Join</span>
    </button>
  );
}
