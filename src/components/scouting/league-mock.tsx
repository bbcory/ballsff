/**
 * Scouting hub: Mock Draft (Phase 4). "Run it" drafts this league's rookie draft on the phone,
 * with the real pick order and every team leaning toward its own needs: Quick run does the
 * whole thing, You pick stops at each of your picks. "Projected" is the single written mock
 * that was already in the app (with its reasons).
 */
import { Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Dice5, Hand, RotateCcw, Share2 } from "lucide-react";
import { toast } from "sonner";

import { Headshot } from "@/components/draft-night/parts";
import { RookieMockTab } from "@/components/draft-night/scouting-screen";
import { LoadingLine } from "@/components/loading";
import { GradeBadge } from "@/components/prospects/prospect-bits";
import { useActiveLeague } from "@/lib/active-league";
import { haulGrade, rng, runMock } from "@/lib/rookie-mock-sim";
import { shareHaul } from "./haul-image";
import { Top } from "./my-picks";
import { useLeagueSims, type LeagueSims } from "./use-mock";

type Mode = "quick" | "you";

export function LeagueMock({ onBack }: { onBack: () => void }) {
  const { activeLeagueId, activeLeague } = useActiveLeague();
  const [tab, setTab] = useState<"run" | "projected">("run");
  const { sims, loading } = useLeagueSims();
  return (
    <div className="space-y-3">
      <Top title="Mock Draft" sub={`${activeLeague?.name ?? "Your league"} rookie draft`} onBack={onBack} />
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-surface-2 p-1">
        {([["run", "Run it"], ["projected", "Projected"]] as const).map(([k, label]) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={`h-9 rounded-lg text-[11px] font-bold uppercase tracking-wide ${tab === k ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{label}</button>
        ))}
      </div>
      {tab === "projected" ? (activeLeagueId ? <RookieMockTab leagueId={activeLeagueId} leagueName={activeLeague?.name ?? ""} sport="nfl" /> : null)
        : loading ? <LoadingLine>Setting up the draft…</LoadingLine>
        : !sims ? <p className="panel p-4 text-sm text-muted-foreground">This league has no rookie picks to mock yet, or the class isn't loaded.</p>
        : <Runner sims={sims} leagueName={activeLeague?.name ?? "Rookie draft"} year={sims.year} />}
    </div>
  );
}

function Runner({ sims, leagueName, year }: { sims: LeagueSims; leagueName: string; year: number | null }) {
  const [mode, setMode] = useState<Mode | null>(null);
  const [seed, setSeed] = useState(() => (Date.now() % 2147483647) | 1);
  const [forced, setForced] = useState<Record<number, string>>({});
  const myIdx = useMemo(() => sims.order.map((o, i) => (o.mine ? i : -1)).filter((i) => i >= 0), [sims.order]);
  const start = (m: Mode) => { setMode(m); setForced({}); setSeed((Date.now() % 2147483647) | 1); };

  // In "You pick" the draft stops at your first pick you haven't made yet.
  const waiting = mode === "you" ? myIdx.find((i) => !(i in forced)) ?? null : null;
  const taken = useMemo(
    () => (mode ? runMock(sims.order, sims.players, sims.lean, rng(seed), { forced, ...(waiting != null ? { upTo: waiting } : {}) }) : []),
    [mode, sims, seed, forced, waiting],
  );
  const byBoard = useMemo(() => sims.players.map((p) => p.score), [sims.players]);
  const done = mode != null && waiting == null;
  const mine = myIdx.filter((i) => taken[i]).map((i) => ({ pickIndex: i, row: sims.byId.get(taken[i]!)! })).filter((x) => x.row);
  const grade = done ? haulGrade(mine.map((m) => ({ pickIndex: m.pickIndex, score: m.row.league })), byBoard) : null;

  if (!mode) {
    return (
      <div className="space-y-2">
        <p className="px-1 text-[12px] leading-snug text-muted-foreground">Uses your league's real pick order ({sims.order.length} picks). Every team picks from the board ranked for this league, leaning toward the positions it is short at, with a little randomness so no two runs match.</p>
        <button type="button" onClick={() => start("quick")} className="flex w-full items-center gap-3 rounded-2xl border border-primary/50 bg-primary/10 p-3.5 text-left">
          <Dice5 className="h-6 w-6 shrink-0 text-primary" />
          <span className="min-w-0 flex-1"><span className="block font-display text-xl uppercase leading-none">Quick run</span><span className="mt-1 block text-[11px] text-muted-foreground">The whole draft in one tap, your picks made for you</span></span>
        </button>
        <button type="button" disabled={!myIdx.length} onClick={() => start("you")} className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card p-3.5 text-left disabled:opacity-50">
          <Hand className="h-6 w-6 shrink-0 text-primary" />
          <span className="min-w-0 flex-1"><span className="block font-display text-xl uppercase leading-none">You pick</span><span className="mt-1 block text-[11px] text-muted-foreground">{myIdx.length ? `You make your ${myIdx.length} ${myIdx.length === 1 ? "pick" : "picks"}; the other teams pick for themselves` : "You don't hold a pick in this draft"}</span></span>
        </button>
      </div>
    );
  }

  const takenSet = new Set(taken.filter(Boolean) as string[]);
  const choices = waiting != null ? sims.rows.filter((r) => !takenSet.has(r.id)).sort((a, b) => a.rank.mine - b.rank.mine).slice(0, 14) : [];
  const rounds = [...new Set(sims.order.map((o) => o.round))];
  const share = async () => {
    const text = [`${leagueName} rookie mock${grade ? `: my haul graded ${grade.letter}` : ""}`, ...mine.map((m) => `${sims.order[m.pickIndex]!.label} ${m.row.name}, ${m.row.pos}`)].join("\n");
    const how = await shareHaul({ league: leagueName, year, grade: grade?.letter ?? null, ratio: grade?.ratio ?? null, picks: mine.map((m) => ({ label: sims.order[m.pickIndex]!.label, name: m.row.name, pos: m.row.pos, school: m.row.school, rank: m.row.rank.league })) }, text);
    if (how === "saved") toast.success("Image saved");
    else if (how === "text") toast.success("Shared as text");
  };

  return (
    <div className="space-y-3">
      {waiting != null && (
        <section className="overflow-hidden rounded-2xl border border-primary/60 bg-card">
          <header className="flex items-center gap-3 border-b border-border bg-primary/10 px-3 py-2.5">
            <span className="font-display text-3xl leading-none tabular-nums text-primary">{sims.order[waiting]!.label}</span>
            <span className="min-w-0 flex-1 text-[12px] font-semibold">You're on the clock. Best left for your team:</span>
          </header>
          <ul className="divide-y divide-border">
            {choices.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => setForced((f) => ({ ...f, [waiting]: r.id }))} className="flex w-full items-center gap-2.5 px-3 py-2 text-left active:bg-surface-2">
                  <span className="num flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-surface-2 text-[11px] font-extrabold">{r.rank.mine}</span>
                  <Headshot src={r.headshot} name={r.name} className="h-9 w-9 text-xs" />
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{r.name}</span><span className="block truncate text-[11px] text-muted-foreground">{r.pos} · {r.school} · league #{r.rank.league}</span></span>
                  <span className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide ${r.tag === "Need" ? "bg-success/15 text-success" : r.tag === "Luxury" ? "bg-destructive/10 text-destructive" : "bg-surface-2 text-muted-foreground"}`}>{r.tag}</span>
                  {r.letter && <GradeBadge letter={r.letter} className="h-7 w-8 text-base" />}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {done && (
        <section className="rounded-2xl border border-primary/50 bg-primary/5 p-3">
          <div className="flex items-center gap-3">
            {grade && <GradeBadge letter={grade.letter} className="h-14 w-16 text-3xl" />}
            <div className="min-w-0 flex-1">
              <p className="font-display text-xl uppercase leading-none">Your haul</p>
              <p className="mt-1 text-[11px] leading-snug text-muted-foreground">{mine.length ? (grade ? `Worth ${Math.round(grade.ratio * 100)}% of what those picks usually return.` : "") : "You don't hold a pick in this draft."}</p>
            </div>
          </div>
          {mine.length > 0 && (
            <ul className="mt-2 space-y-1">
              {mine.map((m) => (
                <li key={m.pickIndex}>
                  <Link to="/trades" search={{ hub: "player", p: m.row.id } as never} className="flex items-center gap-2 text-sm">
                    <span className="num w-10 shrink-0 font-display text-base text-primary">{sims.order[m.pickIndex]!.label}</span>
                    <span className="min-w-0 flex-1 truncate font-bold">{m.row.name} <span className="font-normal text-muted-foreground">{m.row.pos} · league #{m.row.rank.league}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 grid grid-cols-3 gap-1.5">
            <button type="button" onClick={() => start("quick")} className="flex h-9 items-center justify-center gap-1 rounded-lg border border-border text-[11px] font-bold uppercase"><RotateCcw className="h-3.5 w-3.5" />Again</button>
            <button type="button" disabled={!myIdx.length} onClick={() => start("you")} className="flex h-9 items-center justify-center gap-1 rounded-lg border border-border text-[11px] font-bold uppercase disabled:opacity-50"><Hand className="h-3.5 w-3.5" />You pick</button>
            <button type="button" disabled={!mine.length} onClick={() => void share()} className="flex h-9 items-center justify-center gap-1 rounded-lg bg-primary text-[11px] font-bold uppercase text-primary-foreground disabled:opacity-50"><Share2 className="h-3.5 w-3.5" />Share</button>
          </div>
        </section>
      )}
      {rounds.map((round) => {
        const picks = sims.order.map((o, i) => ({ o, i })).filter(({ o, i }) => o.round === round && i < taken.length);
        if (!picks.length) return null;
        return (
          <section key={round} className="overflow-hidden rounded-2xl border border-border bg-card">
            <p className="border-b border-border bg-surface-2 px-3 py-1.5 text-[9px] font-black uppercase tracking-[0.16em] text-muted-foreground">Round {round}</p>
            <ul className="divide-y divide-border">
              {picks.map(({ o, i }) => {
                const r = taken[i] ? sims.byId.get(taken[i]!) : null;
                const diff = r ? r.rank.league - (i + 1) : 0;
                return (
                  <li key={o.pickId} className={`flex items-center gap-2 px-3 py-2 ${o.mine ? "bg-primary/10" : ""}`}>
                    <span className={`num w-10 shrink-0 font-display text-base ${o.mine ? "text-primary" : "text-foreground/80"}`}>{o.label}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-bold">{r ? r.name : "No one left"} {r && <span className="font-normal text-muted-foreground">{r.pos}</span>}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">{o.mine ? "You" : o.teamName}{r ? ` · league #${r.rank.league}` : ""}</span>
                    </span>
                    {r && Math.abs(diff) >= 3 && <span className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide ${diff < 0 ? "bg-success/15 text-success" : "bg-destructive/10 text-destructive"}`}>{diff < 0 ? "Value" : "Reach"}</span>}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
      {!done && <button type="button" onClick={() => setMode(null)} className="mx-auto block text-[11px] font-bold uppercase text-muted-foreground">Stop this mock</button>}
    </div>
  );
}
