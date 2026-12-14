/**
 * Where the app talks about a real draft. Quiet all year: none of these render
 * (or ask the server anything) outside a sport's draft weeks. In draft week they
 * show on Scores and on dynasty league homes, and a one-time slide-in appears
 * when a draft goes live.
 */
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, X } from "lucide-react";

import { PRO_DRAFT_LABEL, draftWindowSports, isProDraftSport, type DraftPulse } from "@/lib/pro-draft";
import { draftPulsesQuery } from "@/lib/pro-draft-queries";
import { cn } from "@/lib/utils";

const KIND_LABEL: Record<DraftPulse["kind"], string> = { live: "Live now", soon: "Coming up", recap: "Results" };

function line(p: DraftPulse) {
  if (p.kind === "live") return p.next ? `Pick ${p.next.overall}: ${p.next.team} on the clock` : "Picks are coming in";
  if (p.kind === "recap") return p.last ? "Every pick, with the fantasy read on each landing spot" : "See how it went";
  return p.next ? `${p.next.team} pick first. See who's likely to go where.` : "See who's likely to go where";
}

function Strip({ p, scene, to, search, title }: { p: DraftPulse; scene: "night" | "war"; to: string; search: Record<string, unknown>; title: string }) {
  return (
    <div className={cn(scene === "night" ? "dn-night" : "dn-war", "rounded-[22px] bg-transparent")}>
      <Link to={to as never} search={search as never} className="dn-stage flex items-center gap-3 px-3.5 py-3" data-live={p.kind === "live" ? "true" : "false"}>
        {p.next?.logo ? <img loading="lazy" decoding="async" src={p.next.logo} alt="" className="h-10 w-10 shrink-0 object-contain" /> : null}
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            {p.kind === "live" && <span className="dn-live-dot" />}
            <span className={cn("dn-stencil", p.kind === "live" ? "text-destructive" : "text-primary")}>{title} · {KIND_LABEL[p.kind]}</span>
          </span>
          <span className="block truncate font-display text-2xl uppercase leading-tight text-foreground">{p.title}</span>
          <span className="block truncate text-[12px] text-muted-foreground">{line(p)}</span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
      </Link>
    </div>
  );
}

/** Scores home: the selected sport's draft, or any draft that is live right now. */
export function DraftNightBanner({ sport }: { sport: string }) {
  const { data } = useQuery(draftPulsesQuery());
  const p = (data ?? []).find((x) => x.sport === sport) ?? (data ?? []).find((x) => x.kind === "live");
  if (!p) return null;
  return <Strip p={p} scene="night" to="/draft-night" search={{ sport: p.sport }} title="Draft Night" />;
}

/** Dynasty league home: the league's sport is drafting its next rookie class. */
export function DraftDeskCard({ leagueId, sport }: { leagueId: string; sport: string }) {
  const { data } = useQuery({ ...draftPulsesQuery(), enabled: draftWindowSports().length > 0 && isProDraftSport(sport) });
  const p = (data ?? []).find((x) => x.sport === sport);
  if (!p) return null;
  return <Strip p={p} scene="war" to="/draft-desk" search={{ league: leagueId }} title="Draft Desk" />;
}

const QUIET = /^\/(draft-night|draft-desk|draft|mock-room|login|signup|reset)/;
const seenKey = (p: DraftPulse) => `bb-draft-night:${p.sport}:${new Date().toISOString().slice(0, 10)}`;

/** One slide-in per draft per day, the first time the app sees it live. Mounted in the root. */
export function DraftNightPrompt() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { data } = useQuery(draftPulsesQuery());
  const live = (data ?? []).find((x) => x.kind === "live") ?? null;
  const [show, setShow] = useState<DraftPulse | null>(null);
  useEffect(() => {
    if (!live || QUIET.test(pathname)) return;
    try {
      if (window.localStorage.getItem(seenKey(live))) return;
      window.localStorage.setItem(seenKey(live), "1");
    } catch {
      return;
    }
    setShow(live);
    const t = setTimeout(() => setShow(null), 10_000);
    return () => clearTimeout(t);
    // Only the sport going live should re-run this, not every poll.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live?.sport, live?.kind]);
  if (!show || QUIET.test(pathname)) return null;
  return (
    <div className="dn-night pointer-events-none fixed inset-x-0 top-0 z-[94] flex justify-center bg-transparent px-3 pt-[calc(var(--safe-top,0px)+8px)]">
      <div className="dn-stage dn-reveal pointer-events-auto flex w-full max-w-md items-center gap-3 px-3.5 py-3" data-live="true">
        <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => { setShow(null); void navigate({ to: "/draft-night" as never, search: { sport: show.sport } as never }); }}>
          <span className="dn-live-dot shrink-0" />
          <span className="min-w-0 flex-1">
            <span className="dn-stencil block text-destructive">{PRO_DRAFT_LABEL[show.sport]} Draft · live</span>
            <span className="block truncate text-[15px] font-semibold text-foreground">{show.next ? `${show.next.team} on the clock at pick ${show.next.overall}` : show.title}</span>
            <span className="block text-[12px] text-muted-foreground">Tap to watch it pick by pick.</span>
          </span>
        </button>
        <button type="button" aria-label="Dismiss" onClick={() => setShow(null)} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted-foreground"><X className="h-4 w-4" /></button>
      </div>
    </div>
  );
}
