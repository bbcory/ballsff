/**
 * Bracket entry points: a strip on a sport's Scores page while that sport has a
 * bracket or pick'em going, and a one-time pop for featured events (college
 * football bowls/CFP, March Madness) when you haven't filled one out.
 */
import { useOnePopup } from "@/components/use-one-popup";
import { useEffect, useState } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Trophy, X } from "lucide-react";

import { EventRow } from "@/components/brackets/event-row";
import { useAuth } from "@/lib/auth";
import { bracketEventsQuery } from "@/lib/brackets.functions";

export function BracketsStrip({ sport }: { sport: string }) {
  const { user, ready } = useAuth();
  const q = useQuery({ ...bracketEventsQuery(sport), enabled: ready && !!user });
  const items = (q.data ?? []).filter((e) => e.status === "open" || e.status === "locked");
  if (!items.length) return null;
  return <div className="mb-2 space-y-2">{items.map((e) => <EventRow key={e.slug} e={e} />)}</div>;
}

const KEY = "bb-bracket-prompt";

export function BracketPrompt() {
  const { user, ready } = useAuth();
  const path = useRouterState({ select: (s) => s.location.pathname });
  // Wait until the app has settled after launch so this never competes with the first screen.
  const [idle, setIdle] = useState(false);
  useEffect(() => { const t = setTimeout(() => setIdle(true), 6000); return () => clearTimeout(t); }, []);
  const q = useQuery({ ...bracketEventsQuery(), enabled: ready && !!user && idle });
  const [seen, setSeen] = useState<Record<string, string>>({});
  useEffect(() => { try { setSeen(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Record<string, string>); } catch { /* storage off */ } }, []);
  const today = new Date().toISOString().slice(0, 10);
  const quiet = /^\/(brackets|login|live-draft|draft|mock-room|awards-night|wrapped|onboarding)/.test(path);
  const ev = (q.data ?? []).find((e) => e.promo && e.status === "open" && !e.mine?.complete && (!e.lockAt || Date.parse(e.lockAt) > Date.now()) && seen[e.slug] !== today);
  const mine = useOnePopup("bracket", Boolean(ev) && !quiet);
  if (!ev || quiet || !mine) return null;
  const close = () => {
    const next = { ...seen, [ev.slug]: today };
    setSeen(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* storage off */ }
  };
  const march = ev.sport === "ncaam" || ev.sport === "ncaaw";
  return (
    <div className="fixed inset-0 z-[78] flex items-end justify-center bg-background/70 p-3 backdrop-blur-sm sm:items-center" role="dialog" aria-modal="true" aria-label={ev.name}>
      <div className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-primary/40 bg-surface p-5 pb-[max(1.25rem,var(--safe-bottom))] text-center">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_50%_0%,var(--color-primary)_0%,transparent_60%)] opacity-15" />
        <button type="button" onClick={close} aria-label="Close" className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full bg-surface-2 text-muted-foreground"><X className="h-4 w-4" /></button>
        <Trophy className="relative mx-auto h-12 w-12 text-primary" />
        <p className="relative mt-3 text-[11px] font-extrabold uppercase tracking-[0.25em] text-primary">{march ? "It's tournament time" : ev.kind === "pickem" ? "Bowl season" : "Playoff bracket"}</p>
        <h2 className="relative mt-1 font-display text-[34px] uppercase leading-[0.95]">{ev.name}</h2>
        <p className="relative mt-2 text-[14px] text-muted-foreground">
          {ev.mine ? "You started one. Finish it before the lock." : ev.kind === "pickem" ? "Pick the winner of every bowl. Each game locks at kickoff." : "Fill out your bracket before the first game. It locks at tip-off and you're ranked on how many you get right."}
        </p>
        <div className="relative mt-4 grid gap-2">
          <Link to="/brackets/$slug" params={{ slug: ev.slug }} onClick={close} className="flex h-12 items-center justify-center rounded-xl bg-primary text-[15px] font-bold text-primary-foreground">{ev.mine ? "Finish my bracket" : ev.kind === "pickem" ? "Make my picks" : "Fill out my bracket"}</Link>
          <button type="button" onClick={close} className="h-10 text-[13px] font-semibold text-muted-foreground">Not now</button>
        </div>
      </div>
    </div>
  );
}
