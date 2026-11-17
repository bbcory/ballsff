import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Play, Swords, Trophy, Users } from "lucide-react";
import { toast } from "sonner";

import { APP_NAME } from "@/lib/app-config";
import { useAuth } from "@/lib/auth";
import { freshSeed } from "@/lib/games/rng";
import { applySpin, replaySpin, spinResult, SpinError, SPIN_RESPINS, type SpinAction } from "@/lib/games/spin";
import type { PackIndex } from "@/lib/games/pack";
import { spinBoardQuery, submitSpinScore } from "@/lib/games-spin.functions";
import { GamesShell, PackGate, sfx } from "@/components/games/kit";
import { clearSaved, useSaved } from "@/components/games/run";
import { SpinReveal, SpinTable, scrollToTop } from "@/components/games/spin-draft";
import { askConfirm } from "@/components/confirm-host";

export const Route = createFileRoute("/games/spin")({
  head: () => ({
    meta: [
      { title: `Spin Draft · Games | ${APP_NAME}` },
      { name: "description", content: "Spin a random NFL team and season, draft a fantasy team with the stats hidden, then see who really scored." },
      { property: "og:title", content: `Spin Draft | ${APP_NAME} Games` },
      { property: "og:description", content: "Random team, random season, no stats. Draft your fantasy team on knowledge alone." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SpinScreen,
});

const BEST_KEY = "bb-spin-best";
const SAVE_KEY = "spin-solo-v2";

function SpinScreen() {
  return (
    <GamesShell title="Spin Draft">
      <PackGate sport="nfl">{(index) => <Solo index={index} />}</PackGate>
    </GamesShell>
  );
}

interface Save {
  seed: number;
  actions: SpinAction[];
  /** Draft started (past the intro). */
  started: boolean;
  /** Reveal watched to the end: leaving now starts fresh next time. */
  watched: boolean;
}

const fresh = (started = false): Save => ({ seed: freshSeed(), actions: [], started, watched: false });

function Solo({ index }: { index: PackIndex }) {
  const { user } = useAuth();
  const [save, setSave] = useSaved<Save>(SAVE_KEY, () => fresh());
  const [best, setBest] = useState<number>(() => {
    try { return Number(localStorage.getItem(BEST_KEY) ?? 0) || 0; } catch { return 0; }
  });
  const [prevBest, setPrevBest] = useState(best);
  const [rank, setRank] = useState<number | null>(null);
  const sent = useRef<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  // A finished game never comes back: leaving it (or reopening after it) starts at the intro.
  const finishedRef = useRef(false);
  useEffect(() => {
    if (save.watched) setSave(fresh());
    return () => { if (finishedRef.current) clearSaved(SAVE_KEY); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const state = useMemo(() => {
    try { return replaySpin(index, save.seed, 1, save.actions); } catch { return replaySpin(index, save.seed, 1, []); }
  }, [index, save.seed, save.actions]);
  const result = useMemo(() => (state.done ? spinResult(index, save.seed, 1, save.actions) : null), [index, state.done, save.seed, save.actions]);
  finishedRef.current = Boolean(result);
  const total = result?.totals[0] ?? 0;

  useEffect(() => {
    if (!result) return;
    if (total > best) {
      try { localStorage.setItem(BEST_KEY, String(total)); } catch { /* private mode */ }
      setBest(total);
    }
    if (user && sent.current !== save.seed) {
      sent.current = save.seed;
      submitSpinScore({ data: { seed: save.seed, actions: save.actions as never } })
        .then((r) => setRank(r.weekRank))
        .catch(() => undefined);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  const act = (a: SpinAction) => {
    try {
      applySpin(index, state, a);
      setSave((s) => ({ ...s, actions: [...s.actions, a] }));
    } catch (e) {
      toast.error(e instanceof SpinError ? e.message : "That pick doesn't work.");
    }
  };
  const start = () => { sfx("horn"); setPrevBest(best); setRank(null); setSave(fresh(true)); scrollToTop(rootRef.current); };
  const quit = async () => {
    const ok = await askConfirm({ title: "Quit this draft?", description: "This draft will be erased.", confirmLabel: "Quit", cancelLabel: "Keep drafting", destructive: true });
    if (ok) { setSave(fresh()); scrollToTop(rootRef.current); }
  };

  if (!save.started && save.actions.length === 0) return <div ref={rootRef}><Intro best={best} onStart={start} /></div>;

  return (
    <div ref={rootRef}>
      {result ? (
        <SpinReveal
          index={index}
          result={result}
          names={["You"]}
          seat={0}
          startAtSummary={save.watched}
          onSummary={() => { if (!save.watched) setSave((s) => ({ ...s, watched: true })); }}
          board={<SpinBoard rank={rank} newBest={total > prevBest} />}
          footer={
            <div className="space-y-2 pb-4">
              <button type="button" className="g-btn w-full" onClick={start}><Play className="h-4 w-4" /> New draft</button>
              <Link to="/games/play" search={{ kind: "spin", code: undefined }} className="g-btn-ghost w-full"><Swords className="h-4 w-4" /> Challenge a friend</Link>
            </div>
          }
        />
      ) : (
        <SpinTable index={index} state={state} seat={0} names={["You"]} onAction={act} busy={false} onQuit={() => void quit()} />
      )}
    </div>
  );
}

function Intro({ best, onStart }: { best: number; onStart: () => void }) {
  return (
    <div className="space-y-3">
      <section className="g-panel p-4">
        <p className="g-title text-4xl g-chrome">Spin Draft</p>
        <ul className="mt-2 space-y-1.5 text-[13px] leading-snug g-dim">
          <li>Every round lands on a random NFL team and season (1999–2025).</li>
          <li>Draft one player for QB, 2 RB, 2 WR, TE and FLEX. No stats, just the roster.</li>
          <li>{SPIN_RESPINS} re-spins per draft, plus a free one when nobody fits.</li>
          <li>The reveal scores each player's real PPR season with that team. Hurt years count.</li>
          <li>You get a letter grade against the best team your spins allowed.</li>
        </ul>
        <button type="button" className="g-btn mt-4 w-full" onClick={onStart}><Play className="h-5 w-5" /> Start a draft</button>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <Link to="/games/play" search={{ kind: "spin", code: undefined }} className="g-btn-ghost !min-h-11"><Swords className="h-4 w-4" /> 1v1</Link>
          <Link to="/games/play" search={{ kind: "spin", code: undefined }} className="g-btn-ghost !min-h-11"><Users className="h-4 w-4" /> Room up to 8</Link>
        </div>
        {best > 0 && <p className="mt-2 text-center text-[12px] g-dim">Your best: {best.toFixed(1)} pts</p>}
      </section>
      <SpinBoard rank={null} newBest={false} />
    </div>
  );
}

/** Best teams drafted, this week or all time (one per person). Tap a team to see it. */
function SpinBoard({ rank, newBest }: { rank: number | null; newBest: boolean }) {
  const { user } = useAuth();
  const [period, setPeriod] = useState<"week" | "all">("week");
  const [open, setOpen] = useState<string | null>(null);
  const q = useQuery({ ...spinBoardQuery(period), enabled: Boolean(user) });
  if (!user) return null;
  const rows = (q.data ?? []).slice(0, 10);
  return (
    <div className="g-panel p-3">
      <div className="mb-2 flex items-center justify-between">
        <p className="flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-[0.2em] g-dim"><Trophy className="h-3.5 w-3.5" /> Best teams drafted</p>
        <div className="flex gap-1">
          {(["week", "all"] as const).map((p) => (
            <button key={p} type="button" onClick={() => setPeriod(p)} className={`h-7 rounded-full px-2.5 text-[11px] font-extrabold ${period === p ? "g-btn !min-h-7 !rounded-full" : "g-panel-2"}`}>{p === "week" ? "Week" : "All time"}</button>
          ))}
        </div>
      </div>
      {(rank !== null || newBest) && <p className="mb-2 text-center text-[12px] font-bold g-accent">{newBest ? "New personal best. " : ""}{rank !== null ? `#${rank} this week.` : ""}</p>}
      {rows.length === 0 && <p className="py-3 text-center text-[12px] g-dim">{q.isLoading ? "Loading…" : "No teams yet. Be the first."}</p>}
      <ul className="space-y-1">
        {rows.map((r) => (
          <li key={r.userId}>
            <button type="button" onClick={() => setOpen(open === r.userId ? null : r.userId)} className={`flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-left ${r.me ? "g-panel ring-1 ring-[color:var(--ga)]" : "g-panel-2"}`}>
              <span className="w-5 font-display text-lg g-dim">{r.rank}</span>
              <span className="min-w-0 flex-1 truncate text-[13px] font-bold">{r.me ? "You" : r.name}</span>
              <span className="font-display text-base g-dim">{r.grade}</span>
              <span className="w-14 text-right font-display text-lg tabular-nums">{r.total.toFixed(1)}</span>
            </button>
            {open === r.userId && (
              <div className="mx-2 mt-1 space-y-0.5 rounded-xl g-panel-2 px-2.5 py-1.5">
                {r.picks.map((p, i) => (
                  <p key={i} className="flex items-center gap-2 text-[12px]">
                    <span className="w-8 text-[10px] font-extrabold g-dim">{p.slot === "FLEX" ? "FLX" : p.slot.replace(/\d/, "")}</span>
                    <span className="min-w-0 flex-1 truncate">{p.name} <span className="g-dim">{p.season} {p.abbr}</span></span>
                    <span className="tabular-nums">{p.pts.toFixed(1)}</span>
                  </p>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
