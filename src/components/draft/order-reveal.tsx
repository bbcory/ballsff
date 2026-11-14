/** NBA-style envelope reveal of a drawn draft order. Plays live once per manager, replayable anytime. */
import { useEffect, useMemo, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Crown, Play, X } from "lucide-react";

import { TeamLogo } from "@/components/league/identity";
import { useActiveLeague } from "@/lib/active-league";
import { getLatestReveal, type DraftReveal } from "@/lib/draft-reveal.functions";
import { REVEAL_METHOD_LABELS, revealSequence, slotMove, type RevealEntry } from "@/lib/draft-reveal";

const SEEN_KEY = "bb-reveal-seen";

function seenIds(): string[] {
  try {
    return JSON.parse(window.localStorage.getItem(SEEN_KEY) ?? "[]") as string[];
  } catch {
    return [];
  }
}
function markSeen(id: string) {
  try {
    window.localStorage.setItem(SEEN_KEY, JSON.stringify([...seenIds(), id].slice(-50)));
  } catch {
    /* ignore */
  }
}

export function useLatestReveal() {
  const { activeLeagueId } = useActiveLeague();
  const fn = useServerFn(getLatestReveal);
  return useQuery({
    queryKey: ["draft-reveal", activeLeagueId],
    queryFn: () => fn({ data: { leagueId: activeLeagueId! } }),
    enabled: !!activeLeagueId,
    refetchInterval: 60_000,
  });
}

/**
 * Mounted in the league layout: the first time each manager opens the app
 * after a lottery, it plays the reveal once, for every league they're in (not
 * just the one that's open), checking again every minute while the app is open.
 */
export function DraftRevealAuto() {
  const { leagues, activeLeagueId } = useActiveLeague();
  const fn = useServerFn(getLatestReveal);
  const ids = useMemo(() => {
    const all = leagues.map((l) => l.id);
    return activeLeagueId ? [activeLeagueId, ...all.filter((id) => id !== activeLeagueId)] : all;
  }, [leagues, activeLeagueId]);
  const results = useQueries({
    queries: ids.slice(0, 12).map((id) => ({
      queryKey: ["draft-reveal", id],
      queryFn: () => fn({ data: { leagueId: id } }),
      refetchInterval: 60_000,
    })),
  });
  const [open, setOpen] = useState<{ reveal: DraftReveal; leagueName: string | null } | null>(null);
  const stamp = results.map((r) => r.data?.id ?? "").join(",");
  useEffect(() => {
    if (open) return;
    for (const [i, r] of results.entries()) {
      const data = r.data;
      if (!data) continue;
      const fresh = Date.now() - new Date(data.createdAt).getTime() < 14 * 86400_000;
      if (fresh && !seenIds().includes(data.id)) {
        const id = ids[i];
        setOpen({ reveal: data, leagueName: leagues.length > 1 ? leagues.find((l) => l.id === id)?.name ?? null : null });
        return;
      }
    }
  }, [stamp]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;
  return (
    <RevealShow
      reveal={open.reveal}
      leagueName={open.leagueName}
      onClose={() => {
        markSeen(open.reveal.id);
        setOpen(null);
      }}
    />
  );
}

export function ReplayRevealButton({ className = "" }: { className?: string }) {
  const { data } = useLatestReveal();
  const [open, setOpen] = useState(false);
  if (!data) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`inline-flex h-10 items-center gap-1.5 rounded-xl border border-dynasty/50 bg-dynasty/10 px-3 text-xs font-bold uppercase tracking-widest text-dynasty ${className}`}
      >
        <Play className="h-3.5 w-3.5" /> Replay lottery
      </button>
      {open && <RevealShow reveal={data} onClose={() => { markSeen(data.id); setOpen(false); }} />}
    </>
  );
}

type Phase = "intro" | "suspense" | "envelope" | "open" | "board";

export function RevealShow({ reveal, onClose, leagueName = null }: { reveal: DraftReveal; onClose: () => void; leagueName?: string | null }) {
  const seq = useMemo(() => revealSequence(reveal.entries), [reveal]);
  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState<Phase>("intro");
  const [shown, setShown] = useState<RevealEntry[]>([]);
  const cur = seq[idx];

  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const big = cur ? cur.pick <= 3 : false;
    if (phase === "intro") t = setTimeout(() => setPhase(big ? "suspense" : "envelope"), 2600);
    else if (phase === "suspense") t = setTimeout(() => setPhase("envelope"), 2400);
    else if (phase === "envelope") t = setTimeout(() => setPhase("open"), big ? 2200 : 1100);
    else if (phase === "open")
      t = setTimeout(() => {
        if (cur) setShown((s) => [cur, ...s]);
        if (idx + 1 >= seq.length) setPhase("board");
        else {
          const next = seq[idx + 1]!;
          setIdx(idx + 1);
          setPhase(next.pick <= 3 ? "suspense" : "envelope");
        }
      }, big ? 3200 : 1900);
    return () => clearTimeout(t);
  }, [phase, idx, cur, seq]);

  const title = reveal.kind === "rookie" ? "Rookie Draft Lottery" : "Draft Order Reveal";

  return (
    <div className="fixed inset-0 z-[100] flex flex-col overflow-hidden bg-background text-foreground">
      <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(ellipse at top, color-mix(in oklab, var(--color-dynasty) 24%, transparent), transparent 62%)" }} />
      <header className="relative flex items-center justify-between px-4 pb-2 pt-[max(env(safe-area-inset-top),12px)]">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-dynasty">{leagueName ? `${leagueName} · ` : "Live · "}{REVEAL_METHOD_LABELS[reveal.method]}</p>
          <h1 className="font-display text-lg font-black uppercase tracking-wider">{title}</h1>
        </div>
        <button type="button" onClick={onClose} aria-label="Close" className="rounded-full border border-border bg-surface-2 p-2">
          <X className="h-4 w-4" />
        </button>
      </header>

      {phase === "board" ? (
        <Board entries={reveal.entries} onClose={onClose} />
      ) : (
        <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto px-6">
          {phase === "intro" && (
            <div className="reveal-pop text-center">
              <Crown className="mx-auto h-12 w-12 text-dynasty" />
              <p className="mt-4 font-display text-3xl font-black uppercase tracking-wider">The envelopes are sealed</p>
              <p className="mt-2 text-sm text-muted-foreground">{seq.length} picks · revealed from #{seq.length} down to #1</p>
            </div>
          )}
          {phase === "suspense" && cur && (
            <div className="reveal-pulse text-center">
              <p className="text-xs font-bold uppercase tracking-[0.35em] text-muted-foreground">Up next</p>
              <p className="mt-3 font-display text-5xl font-black uppercase text-dynasty">Pick #{cur.pick}</p>
              {cur.pick === 1 && <p className="mt-2 text-sm font-semibold uppercase tracking-widest">First overall</p>}
            </div>
          )}
          {(phase === "envelope" || phase === "open") && cur && (
            <Envelope entry={cur} open={phase === "open"} />
          )}

          {shown.length > 0 && (
            <ul className="mt-5 w-full max-w-[340px] space-y-1 pb-[max(env(safe-area-inset-bottom),16px)]">
              {shown.slice(0, 3).map((e) => (
                <li key={e.teamId} className="flex items-center gap-2 rounded-lg border border-border bg-surface-2/70 px-3 py-1.5 text-xs">
                  <span className="num w-7 font-bold text-dynasty">#{e.pick}</span>
                  <span className="min-w-0 flex-1 truncate font-semibold">{e.teamName}</span>
                  <span className="max-w-[40%] truncate text-muted-foreground">{e.ownerName ?? "Open team"}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function Envelope({ entry, open }: { entry: RevealEntry; open: boolean }) {
  const move = slotMove(entry);
  return (
    <div key={entry.teamId} className="reveal-slide-in relative w-full max-w-[340px]" style={{ minHeight: 300 }}>
      {/* Sealed envelope: sinks away as the card comes out, so nothing covers the card. */}
      <div
        className={`absolute inset-x-2 top-12 transition-all duration-500 ${open ? "translate-y-10 scale-95 opacity-0" : "opacity-100"}`}
        aria-hidden={open}
      >
        <div className="relative h-52 overflow-hidden rounded-2xl border border-dynasty/60 bg-surface-2 shadow-2xl">
          <div className="absolute inset-x-0 top-0 h-28 border-b border-dynasty/40 bg-surface" style={{ clipPath: "polygon(0 0, 100% 0, 50% 100%)" }} />
          <div className="absolute left-1/2 top-[5.25rem] flex h-16 w-16 -translate-x-1/2 items-center justify-center rounded-full border-2 border-dynasty bg-background shadow-lg">
            <Crown className="h-7 w-7 text-dynasty" />
          </div>
          <p className="absolute inset-x-0 bottom-4 text-center font-display text-3xl font-black text-dynasty">Pick #{entry.pick}</p>
        </div>
      </div>
      {/* The card: fully on top once opened. */}
      <div
        className={`relative z-10 transition-all duration-700 ${open ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-16 opacity-0"}`}
      >
        <div className="rounded-[22px] p-[2px] shadow-2xl" style={{ background: "linear-gradient(145deg, color-mix(in oklab, var(--color-dynasty) 95%, white), color-mix(in oklab, var(--color-dynasty) 35%, transparent) 45%, var(--color-dynasty))" }}>
          <div className="relative overflow-hidden rounded-[20px] bg-surface px-5 pb-5 pt-4 text-center">
            <div className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(ellipse at top, color-mix(in oklab, var(--color-dynasty) 22%, transparent), transparent 70%)" }} />
            <div className="relative flex items-center justify-between">
              <span className="rounded-full border border-dynasty/60 bg-dynasty/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.2em] text-dynasty">{entry.pick === 1 ? "First overall" : "Pick"}</span>
              <span className="num font-display text-4xl font-black leading-none text-dynasty">#{entry.pick}</span>
            </div>
            <div className="relative mx-auto mt-3 w-fit rounded-full p-1 ring-2 ring-dynasty/50">
              <TeamLogo name={entry.teamName} path={entry.logoUrl} size={84} />
            </div>
            <p className="relative mt-3 line-clamp-2 font-display text-2xl font-black uppercase leading-tight tracking-wide">{entry.teamName}</p>
            <div className="relative mx-auto mt-3 h-px w-24 bg-gradient-to-r from-transparent via-dynasty/70 to-transparent" />
            <p className="relative mt-3 text-[10px] font-bold uppercase tracking-[0.25em] text-muted-foreground">Manager</p>
            <p className="relative mt-0.5 break-words text-lg font-bold leading-snug">{entry.ownerName ?? "Open team"}</p>
            {(entry.oddsTop > 0 || move !== 0) && (
              <div className="relative mt-3 flex flex-wrap justify-center gap-1.5">
                {entry.oddsTop > 0 && <span className="rounded-full bg-surface-2 px-2.5 py-1 text-[11px] font-semibold text-muted-foreground">{entry.oddsTop}% odds at #1</span>}
                {move !== 0 && <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${move > 0 ? "bg-primary/15 text-primary" : "bg-destructive/15 text-destructive"}`}>{move > 0 ? `▲ Jumped ${move}` : `▼ Slid ${-move}`}</span>}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Board({ entries, onClose }: { entries: RevealEntry[]; onClose: () => void }) {
  const sorted = [...entries].sort((a, b) => a.pick - b.pick);
  return (
    <div className="relative flex min-h-0 flex-1 flex-col px-4 pb-[max(env(safe-area-inset-bottom),16px)]">
      <p className="mb-2 text-center text-xs font-bold uppercase tracking-[0.25em] text-muted-foreground">Official order</p>
      <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto">
        {sorted.map((e, i) => {
          const move = slotMove(e);
          return (
            <li key={e.teamId} className="reveal-slide-in flex items-center gap-3 rounded-xl border border-border bg-surface-2 px-3 py-2" style={{ animationDelay: `${i * 60}ms` }}>
              <span className={`num w-8 text-lg font-black ${e.pick === 1 ? "text-dynasty" : ""}`}>{e.pick}</span>
              <TeamLogo name={e.teamName} path={e.logoUrl} size={30} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{e.teamName}</span>
                <span className="block truncate text-[11px] text-muted-foreground">{e.ownerName ?? "Open team"}</span>
              </span>
              {move !== 0 && <span className={`text-xs font-bold ${move > 0 ? "text-primary" : "text-destructive"}`}>{move > 0 ? `▲${move}` : `▼${-move}`}</span>}
            </li>
          );
        })}
      </ul>
      <button type="button" onClick={onClose} className="mt-3 h-12 w-full rounded-xl bg-primary text-sm font-bold uppercase tracking-widest text-primary-foreground">
        Done
      </button>
    </div>
  );
}
