/**
 * Season finale entry points: a card on the league home for 60 days after the
 * title game, and a one-time pop when someone opens the app with an Awards
 * Night they haven't watched.
 */
import { useOnePopup } from "@/components/use-one-popup";
import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Sparkles, Trophy, X } from "lucide-react";

import { AwardArt } from "@/components/finale/award-art";
import { useActiveLeague } from "@/lib/active-league";
import { useAuth } from "@/lib/auth";
import { myFinalesQuery } from "@/lib/season-finale.functions";

const DAY = 86_400_000;

export function SeasonFinaleCard() {
  const { user, ready } = useAuth();
  const { activeLeagueId } = useActiveLeague();
  const q = useQuery({ ...myFinalesQuery(), enabled: ready && !!user });
  const f = (q.data ?? []).find((x) => x.leagueId === activeLeagueId && Date.now() - Date.parse(x.finalizedAt) < 60 * DAY);
  if (!f) return null;
  return (
    <div className="panel relative mb-4 overflow-hidden border-primary/40 p-3">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_100%_0%,var(--color-primary)_0%,transparent_60%)] opacity-15" />
      <div className="relative flex items-center gap-3">
        <AwardArt awardKey="champion" tier="champion" size={46} />
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-widest text-primary">The {f.season} season is in the books</p>
          <p className="text-[15px] font-black">{f.champion ? "You're the champion." : "Awards Night is live."}</p>
        </div>
        {(!f.awardsSeen || !f.wrappedSeen) && <span className="rounded-full bg-primary px-2 py-0.5 text-[10px] font-bold text-primary-foreground">NEW</span>}
      </div>
      <div className="relative mt-3 grid grid-cols-2 gap-2">
        <Link to="/awards-night/$leagueId" params={{ leagueId: f.leagueId }} className="flex h-10 items-center justify-center gap-1 rounded-lg bg-primary text-[13px] font-bold text-primary-foreground"><Trophy className="h-4 w-4" />Awards Night</Link>
        <Link to="/wrapped/$leagueId" params={{ leagueId: f.leagueId }} className="flex h-10 items-center justify-center gap-1 rounded-lg border border-border text-[13px] font-semibold"><Sparkles className="h-4 w-4" />Your Wrapped</Link>
      </div>
    </div>
  );
}

const DISMISS_KEY = "bb-finale-prompt";

/** One-time pop for an unwatched Awards Night (finalized in the last 21 days). Mounted in the root layout. */
export function SeasonFinalePrompt() {
  const { user, ready } = useAuth();
  const path = useRouterState({ select: (s) => s.location.pathname });
  // Wait until the app has settled after launch so this never competes with the first screen.
  const [idle, setIdle] = useState(false);
  useEffect(() => { const t = setTimeout(() => setIdle(true), 4000); return () => clearTimeout(t); }, []);
  const q = useQuery({ ...myFinalesQuery(), enabled: ready && !!user && idle });
  const [dismissed, setDismissed] = useState<string[]>([]);
  useEffect(() => {
    try { setDismissed(JSON.parse(localStorage.getItem(DISMISS_KEY) ?? "[]") as string[]); } catch { /* storage off */ }
  }, []);
  const quiet = /^\/(awards-night|wrapped|login|live-draft|draft|mock-room)/.test(path);
  const f = (q.data ?? []).find((x) => !x.awardsSeen && Date.now() - Date.parse(x.finalizedAt) < 21 * DAY && !dismissed.includes(`${x.leagueId}:${x.season}`));
  const mine = useOnePopup("awards", Boolean(f) && !quiet);
  if (!f || quiet || !mine) return null;
  const close = () => {
    const next = [...dismissed, `${f.leagueId}:${f.season}`].slice(-30);
    setDismissed(next);
    try { localStorage.setItem(DISMISS_KEY, JSON.stringify(next)); } catch { /* storage off */ }
  };
  return (
    <div className="fixed inset-0 z-[80] flex items-end justify-center bg-background/70 p-3 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-label="Awards Night">
      <div className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-primary/40 bg-surface p-5 pb-[max(1.25rem,var(--safe-bottom))] text-center">
        <button type="button" onClick={close} aria-label="Close" className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-surface-2 text-muted-foreground"><X className="h-4 w-4" /></button>
        <AwardArt awardKey="champion" tier="champion" size={110} className="mx-auto bb-finale-float" />
        <p className="mt-3 text-[11px] font-extrabold uppercase tracking-[0.25em] text-primary">{f.leagueName} · {f.season}</p>
        <h2 className="mt-1 font-display text-[34px] uppercase leading-[0.95]">{f.champion ? "You won it all" : "Awards Night is live"}</h2>
        <p className="mt-2 text-[14px] text-muted-foreground">Every award revealed one by one, then your Season Wrapped.</p>
        <div className="mt-4 grid gap-2">
          <Link to="/awards-night/$leagueId" params={{ leagueId: f.leagueId }} onClick={close} className="flex h-12 items-center justify-center rounded-xl bg-primary text-[15px] font-bold text-primary-foreground">Watch Awards Night</Link>
          <button type="button" onClick={close} className="h-10 text-[13px] font-semibold text-muted-foreground">Later</button>
        </div>
      </div>
    </div>
  );
}
