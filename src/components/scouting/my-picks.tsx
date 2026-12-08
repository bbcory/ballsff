/**
 * Scouting hub: My Picks and Teams (Phase 3). My Picks is one card per rookie pick you hold:
 * who the league mock has there, your best targets who should still be available, and where
 * the pick stands in value. Teams is every team's picks and thin positions, in draft order.
 * Data: lib/scouting-hub.server hubLeague. Personal boards and watchlists are never shown.
 */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import { ArrowLeft, ArrowLeftRight, ChevronDown } from "lucide-react";

import { Headshot } from "@/components/draft-night/parts";
import { LoadingLine } from "@/components/loading";
import { GradeBadge, Problem } from "@/components/prospects/prospect-bits";
import { useActiveLeague } from "@/lib/active-league";
import { hubLeagueQuery } from "@/lib/dynasty-queries";
import { FIT_POS } from "@/lib/rookie-fit";
import { simTargets } from "@/lib/rookie-mock-sim";
import { useLeagueSims } from "./use-mock";

const ord = (n: number) => (n === 1 ? "1st" : n === 2 ? "2nd" : n === 3 ? "3rd" : `${n}th`);
const TAG_TONE: Record<string, string> = { Need: "bg-success/15 text-success", Fit: "bg-surface-2 text-muted-foreground", Luxury: "bg-destructive/10 text-destructive" };
const ROOM_TONE: Record<string, string> = { thin: "border-destructive/50 bg-destructive/10 text-destructive", set: "border-border bg-surface-2 text-foreground/80", full: "border-success/40 bg-success/10 text-success" };
const ROOM_WORD: Record<string, string> = { thin: "Short", set: "Set", full: "Deep" };

export function Top({ title, sub, onBack }: { title: string; sub: string; onBack: () => void }) {
  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={onBack} aria-label="Back to Scouting" className="-ml-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted-foreground active:bg-surface-2"><ArrowLeft className="h-5 w-5" /></button>
      <div className="min-w-0 flex-1">
        <h1 className="font-display text-2xl uppercase leading-none">{title}</h1>
        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">{sub}</p>
      </div>
    </div>
  );
}
const Label = ({ children }: { children: ReactNode }) => <p className="text-[9px] font-black uppercase tracking-[0.16em] text-muted-foreground">{children}</p>;

export function MyPicks({ onBack, canTrade }: { onBack: () => void; canTrade: boolean }) {
  const { activeLeagueId, activeLeague } = useActiveLeague();
  const q = useQuery(hubLeagueQuery(activeLeagueId));
  const { sims } = useLeagueSims();
  const d = q.data;
  return (
    <div className="space-y-3">
      <Top title="My Picks" sub={d?.year ? `${d.year} rookie draft · ${activeLeague?.name ?? ""}` : "Your rookie picks"} onBack={onBack} />
      {q.isLoading ? <LoadingLine>Loading your picks…</LoadingLine> : q.error ? <Problem error={q.error} /> : !d || (!d.mine.length && !d.away.length) ? (
        <p className="panel p-4 text-sm text-muted-foreground">You don't hold a pick in the next rookie draft.</p>
      ) : (
        <>
          {d.mine.length === 0 && <p className="panel p-4 text-sm text-muted-foreground">You don't hold a pick in the next rookie draft.</p>}
          {d.mine.map((p) => {
            // With the 200 mock runs in hand, targets are the players you want most who are
            // still there in at least 35% of runs; before that, the single league mock's list.
            const at = sims ? sims.order.findIndex((o) => o.pickId === p.pickId) : -1;
            const fromRuns = sims && at >= 0
              ? simTargets(sims.sum, at, sims.rows.map((r) => ({ id: r.id, rank: r.rank.mine }))).map((t) => { const r = sims.byId.get(t.id)!; return { id: r.id, name: r.name, pos: r.pos, school: r.school, rank: t.rank, tag: r.tag, letter: r.letter, headshot: r.headshot, mockPick: r.mockPick, mockTeam: r.mockTeam, why: r.why.mine[0]?.text ?? r.why.league[0]?.text ?? null, pct: t.pct as number | null }; })
              : [];
            const targets = fromRuns.length ? fromRuns : p.targets.map((t) => ({ ...t, pct: null as number | null }));
            const mockPct = sims && at >= 0 && p.mock?.prospectId ? sims.sum.there.get(p.mock.prospectId)?.[at] ?? null : null;
            return (
            <section key={p.pickId} className="overflow-hidden rounded-2xl border border-border bg-card">
              <header className="flex items-center gap-3 border-b border-border bg-primary/5 px-3 py-2.5">
                <span className="font-display text-3xl leading-none tabular-nums text-primary">{p.label}</span>
                <span className="min-w-0 flex-1 text-[11px] leading-snug text-muted-foreground">
                  <span className="block">{p.final ? "Slot is set" : "Projected from the standings"}{p.from ? ` · from ${p.from}` : ""}</span>
                  {p.value && <span className="block text-foreground/85">{ord(p.value.place)} most valuable of {p.value.of} picks{p.grade ? ` · ${p.grade.tier.toLowerCase()} level` : ""}</span>}
                </span>
                {p.grade && (
                  <span className="shrink-0 text-center">
                    <span className="num block rounded-lg border border-primary/50 bg-primary/10 px-2 py-1 font-display text-xl leading-none text-primary">{p.grade.n}</span>
                    <span className="mt-0.5 block text-[8px] font-bold uppercase tracking-wide text-muted-foreground">Value</span>
                  </span>
                )}
                {canTrade && (
                  <Link to="/trades" search={{ tab: "build", pick: p.pickId } as never} className="flex shrink-0 items-center gap-1 rounded-lg border border-primary/50 px-2 py-1.5 text-[10px] font-bold uppercase tracking-wide text-primary"><ArrowLeftRight className="h-3 w-3" />Shop</Link>
                )}
              </header>
              <div className="space-y-2.5 p-3">
                <div>
                  <Label>The mock has you taking</Label>
                  {p.mock ? (
                    <PlayerLink id={p.mock.prospectId} className="mt-1.5 flex items-center gap-2.5">
                      <Headshot src={p.mock.headshot} name={p.mock.name} className="h-11 w-11 text-sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold">{p.mock.name} <span className="font-normal text-muted-foreground">{p.mock.pos}</span></span>
                        <span className="block truncate text-[11px] text-muted-foreground">{[p.mock.school, p.mock.nflPick ? `NFL mock: pick ${p.mock.nflPick}${p.mock.nflTeam ? `, ${p.mock.nflTeam}` : ""}` : null].filter(Boolean).join(" · ")}</span>
                        {p.mock.fillsNeed && <span className="mt-0.5 inline-block rounded bg-success/15 px-1.5 text-[9px] font-black uppercase leading-4 tracking-wide text-success">Fills a need</span>}
                      </span>
                      {p.mock.letter && <GradeBadge letter={p.mock.letter} className="h-9 w-10 text-xl" />}
                    </PlayerLink>
                  ) : <p className="mt-1 text-[12px] text-muted-foreground">The mock doesn't reach this pick yet.</p>}
                  {mockPct != null && <p className="mt-1.5 text-[11px] font-semibold text-foreground/85">Still there at this pick in {Math.round(mockPct * 100)}% of 200 mock runs.</p>}
                  {p.mock?.landing && <p className="mt-1.5 text-[11px] leading-snug text-muted-foreground">{p.mock.landing}</p>}
                </div>
                {targets.length > 0 && (
                  <div>
                    <Label>Your best targets who should be there</Label>
                    <ul className="mt-1 divide-y divide-border">
                      {targets.map((t) => (
                        <li key={t.id}>
                          <PlayerLink id={t.id} className="flex items-center gap-2 py-1.5">
                            <span className="num flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-surface-2 text-[11px] font-extrabold">{t.rank}</span>
                            <Headshot src={t.headshot} name={t.name} className="h-9 w-9 text-xs" />
                            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{t.name}</span><span className="block truncate text-[11px] text-muted-foreground">{[t.pos, t.school, t.mockPick ? `mock pick ${t.mockPick}` : null].filter(Boolean).join(" · ")}</span>{t.why && <span className="block truncate text-[11px] text-foreground/75">{t.why}</span>}</span>
                            <span className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-black uppercase tracking-wide ${TAG_TONE[t.tag]}`}>{t.tag}</span>
                            {t.pct != null ? <span className="shrink-0 text-right"><span className="num block font-display text-lg leading-none text-primary">{Math.round(t.pct * 100)}%</span><span className="block text-[8px] font-bold uppercase tracking-wide text-muted-foreground">there</span></span> : t.letter && <GradeBadge letter={t.letter} className="h-7 w-8 text-base" />}
                          </PlayerLink>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-1 text-[10px] text-muted-foreground">{targets[0]?.pct != null ? "The number on the left is his rank on your My team board. The percent is how often he is still there at this pick across 200 runs of your league's mock." : "Numbers are each player's rank on your My team board. Players the mock takes before this pick are left out."}</p>
                  </div>
                )}
              </div>
            </section>
            );
          })}
          {d.away.length > 0 && (
            <section className="panel p-3">
              <Label>Picks you traded away</Label>
              <ul className="mt-1.5 space-y-1 text-[12px] text-muted-foreground">
                {d.away.map((a) => <li key={`${a.label}${a.to}`}><span className="font-bold line-through">{a.label}</span> now with {a.to}</li>)}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function PlayerLink({ id, className, children }: { id: string | null; className?: string; children: ReactNode }) {
  if (!id) return <span className={className}>{children}</span>;
  return <Link to="/trades" search={{ hub: "player", p: id } as never} className={className}>{children}</Link>;
}

export function HubTeams({ onBack }: { onBack: () => void }) {
  const { activeLeagueId, activeLeague } = useActiveLeague();
  const q = useQuery(hubLeagueQuery(activeLeagueId));
  const [open, setOpen] = useState<string | null>(null);
  const d = q.data;
  return (
    <div className="space-y-3">
      <Top title="Teams" sub={`Picks and needs · ${activeLeague?.name ?? ""}`} onBack={onBack} />
      {q.isLoading ? <LoadingLine>Reading every roster…</LoadingLine> : q.error ? <Problem error={q.error} /> : !d?.teams.length ? (
        <p className="panel p-4 text-sm text-muted-foreground">No teams to show yet.</p>
      ) : (
        <>
          <p className="px-1 text-[11px] leading-snug text-muted-foreground">In rookie draft order. "Short" means fewer starting-level players at that position than the league starts.</p>
          <div className="overflow-hidden rounded-2xl border border-border bg-card">
            {d.teams.map((t, i) => {
              const isOpen = open === t.teamId;
              return (
                <div key={t.teamId} className={i > 0 ? "border-t border-border" : ""}>
                  <button type="button" onClick={() => setOpen(isOpen ? null : t.teamId)} className="flex w-full items-center gap-2.5 px-3 py-2.5 text-left active:bg-surface-2">
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5"><span className="truncate text-sm font-bold">{t.name}</span>{t.mine && <span className="shrink-0 rounded bg-primary/15 px-1 text-[8px] font-black uppercase leading-4 text-primary">You</span>}</span>
                      <span className="mt-0.5 block truncate text-[11px] text-muted-foreground">{t.picks.length ? t.picks.map((p) => p.label).join(" · ") : "No picks in this draft"}</span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1">
                      {t.needs.length ? t.needs.map((n) => <span key={n} className="rounded border border-destructive/50 bg-destructive/10 px-1.5 py-0.5 text-[10px] font-black text-destructive">{n}</span>) : <span className="text-[10px] font-bold text-muted-foreground">No holes</span>}
                    </span>
                    <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`} />
                  </button>
                  {isOpen && (
                    <div className="space-y-2.5 border-t border-border bg-surface-2/50 px-3 py-2.5">
                      <div className="grid grid-cols-4 gap-1.5">
                        {FIT_POS.map((pos) => {
                          const r = t.rooms[pos];
                          return (
                            <div key={pos} className={`rounded-lg border px-1 py-1.5 text-center ${ROOM_TONE[r.state]}`}>
                              <p className="text-[10px] font-black">{pos}</p>
                              <p className="font-display text-lg leading-none">{ROOM_WORD[r.state]}</p>
                              <p className="mt-0.5 text-[9px] leading-tight opacity-80">{r.count} starting-level{r.age != null ? ` · age ${r.age}` : ""}</p>
                            </div>
                          );
                        })}
                      </div>
                      {t.age != null && <p className="text-[11px] text-muted-foreground">Starters average {t.age} years old.</p>}
                      {t.picks.some((p) => p.mock) && (
                        <div>
                          <Label>In the league mock</Label>
                          <ul className="mt-1 space-y-0.5 text-[12px]">
                            {t.picks.filter((p) => p.mock).map((p) => <li key={p.label}><span className="num font-bold text-primary">{p.label}</span> <span className="text-foreground/90">{p.mock}</span></li>)}
                          </ul>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
