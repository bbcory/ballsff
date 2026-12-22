import { shortPlaySentence } from "@/lib/catch-up-play";
import { useHiddenGames } from "@/lib/hidden-games";
import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Flame, Sparkles, Trophy } from "lucide-react";

import { advanceCareerMoments, getCareerMoments, getTopPlaysToday } from "@/lib/career-moments.functions";
import { playScoreTone } from "@/lib/play-score";
import type { SportKey } from "@/lib/sports-config";

export function PlayScoreBadge({ score, className = "" }: { score: number; className?: string }) {
  return (
    <span title="Play Score (0–10)" className={`inline-flex h-5 min-w-[1.9rem] shrink-0 items-center justify-center rounded border px-1 font-display text-[11px] font-bold tabular-nums leading-none ${playScoreTone(score)} ${className}`}>
      {score.toFixed(1)}
    </span>
  );
}

const FILTERS = [
  { key: "all", label: "Career" },
  { key: "post", label: "Playoffs" },
  { key: "reg", label: "Regular" },
  { key: "season", label: "This season" },
] as const;

const fmtDate = (d: string) => (d ? new Date(`${d}T12:00:00Z`).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "");

export function CareerMoments({ sport, athleteId }: { sport: SportKey; athleteId: string }) {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["key"]>("all");
  const qc = useQueryClient();
  const key = ["career-moments", sport, athleteId, filter];
  const career = useQuery({ queryKey: key, queryFn: () => getCareerMoments({ data: { sport, athleteId, filter } }), staleTime: 30_000 });
  const running = useRef(false);
  const [progress, setProgress] = useState<{ status: string; total: number; done: number } | null>(null);

  // Keep grading the career in small batches while the tab is open.
  const activeKey = useRef("");
  useEffect(() => {
    const myKey = `${sport}:${athleteId}`;
    activeKey.current = myKey;
    if (running.current) return () => { activeKey.current = ""; };
    running.current = true;
    void (async () => {
      try {
        for (let i = 0; i < 200; i++) {
          const res = await advanceCareerMoments({ data: { sport, athleteId } });
          setProgress(res);
          void qc.invalidateQueries({ queryKey: ["career-moments", sport, athleteId] });
          if (res.status === "done") break;
          if (res.status === "running") await new Promise((r) => setTimeout(r, 4000));
          // Strict-mode remounts restore the key; a real unmount clears it.
          await new Promise((r) => setTimeout(r, 50));
          if (activeKey.current !== myKey) break;
        }
      } catch {
        /* a failed batch just stops; the next visit resumes */
      } finally {
        running.current = false;
      }
    })();
    return () => { activeKey.current = ""; };
  }, [sport, athleteId, qc]);

  const status = progress ?? career.data?.status;
  const building = status && status.status !== "done";
  const plays = career.data?.plays ?? [];
  const games = career.data?.games ?? [];
  const ufc = sport === "ufc";
  const label = (k: string, l: string) => (ufc ? ({ post: "Title fights", reg: "Non-title", season: "This year" } as Record<string, string>)[k] ?? l : l);

  return (
    <section className="space-y-3">
      <div className="flex gap-1 overflow-x-auto [scrollbar-width:none]">
        {FILTERS.map((f) => (
          <button key={f.key} type="button" onClick={() => setFilter(f.key)} className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${filter === f.key ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground"}`}>
            {label(f.key, f.label)}
          </button>
        ))}
      </div>

      {building ? (
        <div className="rounded-lg border border-border bg-surface-2/60 px-3 py-2">
          <p className="flex items-center gap-1.5 text-[11px] font-semibold text-muted-foreground"><Sparkles className="h-3.5 w-3.5 animate-pulse text-primary" />{ufc ? "Grading every fight…" : "Building career moments… playoffs first"}</p>
          {status.total > 0 ? (
            <>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-border"><div className="h-full bg-primary transition-all" style={{ width: `${Math.round((status.done / status.total) * 100)}%` }} /></div>
              <p className="mt-1 text-[10px] tabular-nums text-muted-foreground">{status.done} of {status.total} {ufc ? "fights" : "games"} graded</p>
            </>
          ) : <p className="mt-1 text-[10px] text-muted-foreground">Finding every game of their career…</p>}
        </div>
      ) : null}

      <div>
        <h3 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase text-muted-foreground"><Trophy className="h-3.5 w-3.5 text-primary" />{ufc ? "Signature fights" : "Signature games"}</h3>
        {games.length === 0 ? <Empty building={Boolean(building)} what={ufc ? "signature fights" : "signature games"} /> : (
          <ul className="space-y-1.5">
            {games.map((g) => (
              <li key={g.id}>
                <Link to="/live/$gameId" params={{ gameId: g.gameId }} search={{ sport } as never} className="flex items-start gap-2.5 rounded-lg border border-border bg-card px-3 py-2.5 active:bg-surface-2">
                  <PlayScoreBadge score={g.score} className="mt-0.5" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-bold uppercase leading-tight">{g.title}</span>
                    <span className="block truncate text-[10px] font-semibold uppercase text-primary">{[g.stakes, ufc ? `vs ${g.opp}` : `${g.team} vs ${g.opp}`, fmtDate(g.date)].filter(Boolean).join(" · ")}</span>
                    {g.statLine ? <span className="mt-0.5 block truncate text-[11px] tabular-nums text-foreground">{g.statLine}</span> : null}
                    <span className="block truncate text-[11px] text-muted-foreground">{g.summary}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div>
        <h3 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase text-muted-foreground"><Flame className="h-3.5 w-3.5 text-primary" />{ufc ? "Top fights" : "Top plays"}</h3>
        {plays.length === 0 ? <Empty building={Boolean(building)} what={ufc ? "top fights" : "top plays"} /> : (
          <ol className="space-y-1">
            {plays.map((p, i) => (
              <li key={p.id}>
                <Link to="/live/$gameId" params={{ gameId: p.gameId }} search={{ sport } as never} className="flex items-start gap-2 rounded-md border border-border/70 bg-card px-2.5 py-2 active:bg-surface-2">
                  <span className="w-4 shrink-0 pt-0.5 text-[10px] font-semibold tabular-nums text-muted-foreground">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-[12px] leading-snug">{p.text}</span>
                    <span className="mt-0.5 block truncate text-[10px] uppercase text-muted-foreground">
                      {[p.stakes, ufc ? "" : `vs ${p.opp}`, p.when, fmtDate(p.date)].filter(Boolean).join(" · ")}
                    </span>
                    {p.tags.length ? <span className="mt-0.5 flex flex-wrap gap-1">{p.tags.filter((t) => t !== "playoffs").map((t) => <span key={t} className="rounded bg-primary/10 px-1 text-[9px] font-bold uppercase text-primary">{t}</span>)}</span> : null}
                  </span>
                  <PlayScoreBadge score={p.score} />
                </Link>
              </li>
            ))}
          </ol>
        )}
      </div>
      <p className="text-[10px] text-muted-foreground">Play Score grades every play 0–10 from what happened, clutch time, win-chance swing and playoff stakes.</p>
    </section>
  );
}

function Empty({ building, what }: { building: boolean; what: string }) {
  return <p className="rounded-lg border border-border bg-surface-2/50 p-3 text-[12px] text-muted-foreground">{building ? `Their ${what} will appear as games are graded.` : `No ${what} found yet.`}</p>;
}

/** Scores home: best plays for the league you're looking at. */
export function TopPlaysRail({ sport, competition = "" }: { sport: SportKey; competition?: string }) {
  const { data } = useQuery({ queryKey: ["top-plays-today", sport, competition], queryFn: () => getTopPlaysToday({ data: { sport, competition } }), staleTime: 30_000, refetchInterval: 60_000 });
  const { hidden } = useHiddenGames();
  const plays = (data?.plays ?? []).filter((p) => !hidden.includes(p.gameId));
  if (!plays.length) return null;
  return (
    <section className="mb-2">
      <div className="mb-1.5 flex items-center gap-1.5"><Flame className="h-3.5 w-3.5 text-primary" /><h2 className="text-[11px] font-semibold uppercase text-muted-foreground">Top moments today</h2></div>
      <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {plays.map((p) => (
          <Link key={`${p.sport}-${p.gameId}-${p.text}`} to="/live/$gameId" params={{ gameId: p.gameId }} search={{ sport: p.sport, ...(p.competition ? { competition: p.competition } : {}) } as never} className="flex w-56 shrink-0 items-start gap-2 rounded-lg border border-border bg-card px-2.5 py-2 active:bg-surface-2">
            <PlayScoreBadge score={p.score} />
            <span className="min-w-0">
              <span className="block truncate text-[12px] font-bold">{p.athleteName}</span>
              <span className="line-clamp-2 text-[10px] leading-snug text-muted-foreground">{shortPlaySentence(p.text)}</span>
              <span className="block truncate text-[9px] font-semibold uppercase text-primary">{p.sport.toUpperCase()} · {p.team}{p.when ? ` · ${p.when}` : ""}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
