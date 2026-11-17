/**
 * Playoff League bracket (league home): every round with scores, the third-place
 * and consolation games, and the Most points race. Data from playoffBracketView
 * (playoff-league.server); rules in playoff-league.ts.
 */
import { useQuery } from "@tanstack/react-query";
import { Crown, Trophy } from "lucide-react";

import { PLAYOFF_WEEK_NAME, type PlayoffWeek } from "@/lib/playoff-league";
import { playoffBracketQuery } from "@/lib/playoff-league.functions";
import type { BracketView } from "@/lib/playoff-league.server";

type M = BracketView["matchups"][number];

function weeksLabel(weeks: PlayoffWeek[]) {
  return weeks.map((w) => PLAYOFF_WEEK_NAME[w]).join(" + ");
}

function Side({ id, seed, points, view, won, lost }: { id: string; seed: number; points: number; view: BracketView; won: boolean; lost: boolean }) {
  const t = view.teams.find((x) => x.id === id);
  return (
    <div className={`flex items-center gap-2 px-3 py-2 ${lost ? "opacity-50" : ""}`}>
      <span className="num w-5 shrink-0 text-[11px] font-bold text-muted-foreground">{seed}</span>
      <span className={`min-w-0 flex-1 truncate text-[13px] ${won ? "font-bold" : "font-semibold"} ${t?.mine ? "text-primary" : ""}`}>{t?.name ?? "Team"}</span>
      <span className={`num shrink-0 text-[14px] ${won ? "font-bold" : ""}`}>{points.toFixed(1)}</span>
    </div>
  );
}

function Game({ m, view }: { m: M; view: BracketView }) {
  return (
    <div className={`overflow-hidden rounded-xl border bg-surface-2/60 ${m.live ? "border-primary/60" : "border-border"}`}>
      <div className="flex items-center justify-between border-b border-border/60 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
        <span>{weeksLabel(m.weeks)}</span>
        {m.live ? <span className="text-primary">Live this week</span> : m.winner ? <span>Final</span> : <span>Up next</span>}
      </div>
      <Side id={m.home} seed={m.homeSeed} points={m.homePoints} view={view} won={m.winner === m.home} lost={Boolean(m.winner) && m.winner !== m.home} />
      <Side id={m.away} seed={m.awaySeed} points={m.awayPoints} view={view} won={m.winner === m.away} lost={Boolean(m.winner) && m.winner !== m.away} />
    </div>
  );
}

export function PlayoffBracket({ leagueId }: { leagueId: string | null }) {
  const q = useQuery(playoffBracketQuery(leagueId));
  const v = q.data;
  if (!v) return null;
  const rounds = [...new Set(v.matchups.filter((m) => m.kind === "bracket").map((m) => m.round))];
  const name = (id: string | null) => v.teams.find((t) => t.id === id)?.name ?? "";
  const third = v.matchups.find((m) => m.kind === "third");
  const consolation = v.matchups.filter((m) => m.kind === "consolation" && m.weeks.includes(v.current));
  const race = [...v.teams].sort((a, b) => b.total - a.total).slice(0, 5);

  return (
    <section className="panel mb-3 overflow-hidden p-4">
      <p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.22em] text-primary"><Trophy className="h-4 w-4" /> Playoff bracket</p>
      {v.champion ? (
        <p className="mt-1 flex items-center gap-2 font-display text-2xl uppercase leading-none"><Crown className="h-6 w-6 text-primary" /> {name(v.champion)} wins it all</p>
      ) : (
        <p className="mt-1 font-display text-2xl uppercase leading-none">{PLAYOFF_WEEK_NAME[v.current]} week</p>
      )}

      {Object.entries(v.byes).map(([round, ids]) => (
        <p key={round} className="mt-2 text-[12px] text-muted-foreground">{round} byes: {ids.map((id) => name(id)).join(", ")}</p>
      ))}

      <div className="mt-3 space-y-4">
        {rounds.map((r) => (
          <div key={r}>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">{r}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {v.matchups.filter((m) => m.kind === "bracket" && m.round === r).map((m) => <Game key={m.key} m={m} view={v} />)}
            </div>
          </div>
        ))}
        {third && (
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Third place</p>
            <Game m={third} view={v} />
          </div>
        )}
        {consolation.length > 0 && (
          <div>
            <p className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Consolation · this week</p>
            <div className="grid gap-2 sm:grid-cols-2">{consolation.map((m) => <Game key={m.key} m={m} view={v} />)}</div>
          </div>
        )}
      </div>

      <div className="mt-4 rounded-xl border border-border bg-surface-2/40 p-3">
        <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">Most points{v.mostPoints ? ` · ${name(v.mostPoints)} wins` : " race"}</p>
        <ol className="mt-1.5 space-y-1">
          {race.map((t, i) => (
            <li key={t.id} className="flex items-center gap-2 text-[13px]">
              <span className="num w-4 text-muted-foreground">{i + 1}</span>
              <span className={`min-w-0 flex-1 truncate ${t.mine ? "font-bold text-primary" : "font-semibold"}`}>{t.name}</span>
              <span className="num">{t.total.toFixed(1)}</span>
            </li>
          ))}
        </ol>
      </div>
      <p className="mt-2 text-[11px] text-muted-foreground">Ties go to the higher seed. The final adds the Conference round and the Super Bowl. Scores update every few minutes; your matchup screen is live.</p>
    </section>
  );
}

/**
 * Matchup screen strip for a Playoff League: round, seeds, and for two-week
 * rounds the running total across both weeks (the screen below shows one week).
 */
export function PlayoffLeagueMatchBanner({ leagueId, week, homeId }: { leagueId: string | null; week: number; homeId: string }) {
  const q = useQuery(playoffBracketQuery(leagueId));
  const v = q.data;
  if (!v) return null;
  const m = v.matchups.find((x) => x.weeks.includes(week as PlayoffWeek) && (x.home === homeId || x.away === homeId));
  if (!m) return null;
  const name = (id: string) => v.teams.find((t) => t.id === id)?.name ?? "Team";
  const title = m.kind === "bracket" ? `${m.round} · #${m.homeSeed} vs #${m.awaySeed}` : m.round;
  const two = m.weeks.length > 1;
  const final = m.kind === "bracket" && m.round === "Championship";
  const line = m.winner
    ? `${name(m.winner)} ${m.kind === "consolation" ? "won" : final ? "won the title" : "moved on"}.`
    : m.kind === "consolation" ? "For pride and the Most points race." : m.kind === "third" ? "Winner finishes third." : final ? "Winner takes the title." : "Win or go home.";
  return (
    <div className={`mb-2 overflow-hidden rounded-xl border ${final ? "border-primary/60 bg-primary/10" : "border-primary/30 bg-surface"} px-3 py-2 text-center`}>
      <p className="text-[11px] font-extrabold uppercase tracking-[0.22em] text-primary">{title}</p>
      <p className="mt-0.5 text-[12px] font-semibold">{line}</p>
      {two && (
        <p className="mt-1 text-[12px] text-muted-foreground">
          Two weeks ({weeksLabel(m.weeks)}). Total so far: {name(m.home)} <span className="num font-bold text-foreground">{m.homePoints.toFixed(1)}</span> · {name(m.away)} <span className="num font-bold text-foreground">{m.awayPoints.toFixed(1)}</span>
        </p>
      )}
    </div>
  );
}
