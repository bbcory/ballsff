import { useMemo, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart3, Brain, Clover, Flame, ListOrdered, Target, Trophy, Users } from "lucide-react";

import { TeamLogo } from "@/components/league/identity";
import { PlayerAvatar } from "@/components/league/player-avatar";
import { SectionCard } from "@/components/league/section-card";
import { leagueFantasyStatsQuery } from "@/lib/fantasy-stats.functions";
import type { Leaderboard, PlayerNote, TeamStats, WeekLine } from "@/lib/fantasy-stats";
import { useOpenPlayer } from "@/lib/player-sheet";

const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
const pct = (v: number | null) => (v == null ? "–" : `${Math.round(v * 100)}%`);
const f1 = (v: number) => v.toFixed(1);
const signed = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)}`;

/** Fantasy Stats for a league: one team's season in detail, or the league's leaderboards. */
export function FantasyStatsView({ leagueId, myTeamId }: { leagueId: string | null; myTeamId: string | null }) {
  const q = useQuery(leagueFantasyStatsQuery(leagueId));
  const [tab, setTab] = useState<"team" | "league">("team");
  const [picked, setPicked] = useState<string | null>(null);
  const data = q.data;
  const teamId = picked ?? myTeamId ?? data?.teams[0]?.teamId ?? null;
  const team = useMemo(() => data?.teams.find((t) => t.teamId === teamId) ?? null, [data, teamId]);

  if (q.isLoading) {
    return (
      <div className="space-y-3" aria-busy="true">
        <div className="h-44 animate-pulse rounded-2xl bg-surface-2/60" />
        <div className="h-28 animate-pulse rounded-2xl bg-surface-2/60" />
        <div className="h-28 animate-pulse rounded-2xl bg-surface-2/60" />
      </div>
    );
  }
  if (q.isError || !data) {
    return <Note>Fantasy Stats didn't load. Pull down to try again.</Note>;
  }
  if (data.empty === "sport") return <Note>Fantasy Stats covers football leagues for now.</Note>;
  if (data.empty === "no_weeks" || !data.teams.length) return <Note>Nothing to show yet. Stats start once this league has finished a week.</Note>;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="grid flex-1 grid-cols-2 rounded-full border border-border bg-surface-2/60 p-1 text-xs font-bold uppercase" role="tablist">
          {(["team", "league"] as const).map((k) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`rounded-full px-3 py-2 transition-colors ${tab === k ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
              {k === "team" ? "Team" : "League leaders"}
            </button>
          ))}
        </div>
      </div>

      {tab === "team" && (
        <>
          <label className="flex items-center gap-2 rounded-2xl border border-border bg-card px-3 py-2">
            <Users className="h-4 w-4 shrink-0 text-primary" aria-hidden />
            <span className="sr-only">Team</span>
            <select value={teamId ?? ""} onChange={(e) => setPicked(e.target.value)} className="min-w-0 flex-1 appearance-none truncate bg-transparent text-sm font-semibold" aria-label="Choose a team">
              {data.teams.map((t) => <option key={t.teamId} value={t.teamId}>{t.name}{t.teamId === myTeamId ? " (you)" : ""}</option>)}
            </select>
            <span className="shrink-0 text-[11px] text-muted-foreground">Change</span>
          </label>
          {team ? <TeamStatsBody team={team} teams={data.teams.length} lineupsFrom={data.lineupsFrom} /> : null}
        </>
      )}

      {tab === "league" && (
        <>
          {(data.notes.best || data.notes.worst) && (
            <div className="grid gap-2 sm:grid-cols-2">
              {data.notes.best && <Callout tone="good" title={`Lineup of the year · Week ${data.notes.best.week}`} who={data.notes.best.name} text={data.notes.best.text} />}
              {data.notes.worst && <Callout tone="bad" title={`Biggest whiff · Week ${data.notes.worst.week}`} who={data.notes.worst.name} text={data.notes.worst.text} />}
            </div>
          )}
          {data.leaders.map((b) => <Board key={b.key} board={b} myTeamId={myTeamId} onPick={(id) => { setPicked(id); setTab("team"); }} />)}
          {data.lineupsFrom ? <p className="px-1 text-[11px] leading-snug text-muted-foreground">Lineup numbers start in Week {data.lineupsFrom}. Lineups from earlier weeks weren't kept as a record.</p> : null}
        </>
      )}
    </div>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-border bg-card px-3 py-3 text-xs text-muted-foreground">{children}</p>;
}

function Callout({ tone, title, who, text }: { tone: "good" | "bad"; title: string; who: string; text: string }) {
  return (
    <div className={`rounded-2xl border px-3 py-2.5 ${tone === "good" ? "border-success/40 bg-success/10" : "border-destructive/40 bg-destructive/10"}`}>
      <p className="text-[10px] font-bold uppercase text-muted-foreground">{title}</p>
      <p className="mt-0.5 truncate text-sm font-bold">{who}</p>
      <p className="text-xs leading-snug text-muted-foreground">{text}</p>
    </div>
  );
}

/** The accuracy ring: one number, big. */
function Ring({ value, size = 112 }: { value: number | null; size?: number }) {
  const r = (size - 14) / 2;
  const c = 2 * Math.PI * r;
  const v = Math.max(0, Math.min(1, value ?? 0));
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={10} className="stroke-surface-2" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={10} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v)} className="stroke-primary transition-[stroke-dashoffset] duration-700" />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-display text-3xl leading-none tabular-nums">{pct(value)}</span>
        <span className="mt-0.5 text-[9px] font-bold uppercase text-muted-foreground">Start/sit</span>
      </div>
    </div>
  );
}

function Rank({ rank, of }: { rank: number | null; of: number }) {
  if (!rank) return null;
  const top = rank <= Math.max(1, Math.round(of / 3));
  const bottom = rank > of - Math.max(1, Math.round(of / 3));
  return <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${top ? "bg-success/15 text-success" : bottom ? "bg-destructive/15 text-destructive" : "bg-surface-2 text-muted-foreground"}`}>{ord(rank)} of {of}</span>;
}

function Tile({ label, value, sub, rank, of }: { label: string; value: string; sub?: string | undefined; rank?: number | null; of?: number }) {
  return (
    <div className="min-w-0 rounded-xl border border-border bg-surface-2/50 px-2.5 py-2">
      <p className="truncate text-[10px] font-bold uppercase text-muted-foreground">{label}</p>
      <p className="mt-0.5 truncate font-display text-xl leading-none tabular-nums">{value}</p>
      <div className="mt-1 flex min-h-[16px] items-center gap-1">
        {rank && of ? <Rank rank={rank} of={of} /> : null}
        {sub ? <span className="min-w-0 truncate text-[10px] text-muted-foreground">{sub}</span> : null}
      </div>
    </div>
  );
}

function PlayerLine({ label, note, value }: { label: string; note: PlayerNote | null; value: (n: PlayerNote) => string }) {
  const open = useOpenPlayer();
  if (!note) return null;
  return (
    <button type="button" onClick={() => open(note.id)} className="flex w-full items-center gap-2.5 rounded-xl border border-border bg-surface-2/40 px-2.5 py-2 text-left">
      <PlayerAvatar headshot={note.headshot} name={note.name} position={note.position} size={38} />
      <span className="min-w-0 flex-1">
        <span className="block text-[10px] font-bold uppercase text-muted-foreground">{label}{note.week ? ` · Week ${note.week}` : ""}</span>
        <span className="block truncate text-sm font-bold">{note.name} <span className="font-normal text-muted-foreground">{note.position}</span></span>
        {note.detail ? <span className="block text-[11px] leading-snug text-muted-foreground">{note.detail}</span> : null}
      </span>
      <span className="shrink-0 font-display text-lg tabular-nums">{value(note)}</span>
    </button>
  );
}

/** Week by week: a bar for start/sit accuracy, the result under it. Tap a week for its numbers. */
function WeekStrip({ weeks }: { weeks: WeekLine[] }) {
  const [sel, setSel] = useState<number | null>(null);
  const cur = weeks.find((w) => w.week === sel) ?? null;
  return (
    <div>
      <div className="flex items-end gap-1 overflow-x-auto pb-1" role="list">
        {weeks.map((w) => {
          const acc = w.lineup ? w.lineup.right / Math.max(1, w.lineup.spots) : null;
          const on = sel === w.week;
          return (
            <button key={w.week} type="button" role="listitem" onClick={() => setSel(on ? null : w.week)} aria-pressed={on} className={`flex min-w-[30px] flex-1 flex-col items-center gap-1 rounded-lg px-0.5 py-1 ${on ? "bg-surface-2" : ""}`}>
              <span className="flex h-16 w-full items-end justify-center">
                <span className={`w-3.5 rounded-t ${acc == null ? "bg-surface-2" : w.lineup!.perfect ? "bg-success" : acc >= 0.75 ? "bg-primary" : "bg-destructive/70"}`} style={{ height: `${acc == null ? 8 : Math.max(10, acc * 100)}%` }} />
              </span>
              <span className={`text-[10px] font-bold ${w.result === "W" ? "text-success" : w.result === "L" ? "text-destructive" : "text-muted-foreground"}`}>{w.result ?? "–"}</span>
              <span className="text-[9px] tabular-nums text-muted-foreground">{w.week}</span>
            </button>
          );
        })}
      </div>
      {cur ? (
        <div className="mt-2 rounded-xl border border-border bg-surface-2/40 px-3 py-2 text-xs">
          <p className="font-bold">Week {cur.week}{cur.opp ? ` · ${cur.result === "W" ? "beat" : cur.result === "L" ? "lost to" : "tied"} ${cur.opp} ${f1(cur.points)}–${f1(cur.oppPoints ?? 0)}` : ` · ${f1(cur.points)} points`}</p>
          {cur.lineup ? (
            <p className="mt-0.5 leading-snug text-muted-foreground">
              {cur.lineup.right} of {cur.lineup.spots} spots right. Best possible {f1(cur.lineup.best)}, {cur.lineup.perfect ? "a perfect lineup" : `${f1(cur.lineup.left)} left on the bench`}
              {cur.lineup.lineupLoss ? ". The best lineup would have won this one" : ""}
              {cur.lineup.gut ? `. Went against the projections in ${cur.lineup.gut.swaps} spot${cur.lineup.gut.swaps === 1 ? "" : "s"}: ${signed(cur.lineup.gut.net)}` : ""}.
            </p>
          ) : <p className="mt-0.5 text-muted-foreground">No lineup on record for this week.</p>}
        </div>
      ) : (
        <p className="mt-1 text-[10px] text-muted-foreground">Bars show start/sit accuracy each week. Green is a perfect lineup. Tap a week.</p>
      )}
    </div>
  );
}

function TeamStatsBody({ team, teams, lineupsFrom }: { team: TeamStats; teams: number; lineupsFrom: number | null }) {
  const lu = team.lineup;
  const luck = team.luck.luck;
  const maxPos = Math.max(1, ...team.positions.map((p) => Math.max(p.perWeek, p.leagueAvg)));
  return (
    <div className="space-y-3">
      {/* Headline: start/sit accuracy */}
      <div className="panel overflow-hidden rounded-2xl border border-primary/40 p-3 shadow-[var(--shadow-glow)]">
        <div className="flex items-center gap-3">
          <Ring value={lu.accuracy} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <TeamLogo name={team.name} path={team.logo} size={22} />
              <p className="min-w-0 truncate text-sm font-extrabold uppercase">{team.name}</p>
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">{team.record.w}-{team.record.l}{team.record.t ? `-${team.record.t}` : ""} · {f1(team.scoring.avg)} a week</p>
            {lu.accuracy != null ? (
              <>
                <p className="mt-2 text-sm font-semibold leading-snug">Right player in {lu.right} of {lu.spots} lineup spots</p>
                <div className="mt-1"><Rank rank={team.ranks.accuracy} of={teams} /></div>
              </>
            ) : <p className="mt-2 text-xs leading-snug text-muted-foreground">No lineups on record yet for this team.</p>}
          </div>
        </div>
        {lu.accuracy != null && (
          <div className="mt-3 grid grid-cols-3 gap-2">
            <Tile label="Left on bench" value={f1(lu.leftPerWeek)} sub="a week" rank={team.ranks.left} of={teams} />
            <Tile label="Perfect lineups" value={String(lu.perfectWeeks)} sub={`of ${lu.weeks} weeks`} />
            <Tile label="Lineup losses" value={String(lu.lineupLosses)} sub={lu.lineupLosses ? "best lineup wins" : "none"} />
          </div>
        )}
      </div>

      <SectionCard title="Week by week" icon={BarChart3}>
        <WeekStrip weeks={team.weeks} />
      </SectionCard>

      {lu.accuracy != null && (
        <SectionCard title="Your calls" icon={Brain}>
          <div className="space-y-2">
            {lu.gut.weeks > 0 ? (
              <div className="rounded-xl border border-border bg-surface-2/40 px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-bold uppercase text-muted-foreground">Gut vs the projections</p>
                  <Rank rank={team.ranks.gut} of={teams} />
                </div>
                <p className="mt-1 font-display text-2xl leading-none tabular-nums">{lu.gut.ahead}-{lu.gut.behind} <span className={`text-base ${lu.gut.net >= 0 ? "text-success" : "text-destructive"}`}>{signed(lu.gut.net)} pts</span></p>
                <p className="mt-1 text-xs leading-snug text-muted-foreground">Set a lineup the projections disagreed with in {lu.gut.weeks} week{lu.gut.weeks === 1 ? "" : "s"}: came out ahead {lu.gut.ahead} time{lu.gut.ahead === 1 ? "" : "s"}.</p>
              </div>
            ) : (
              <p className="rounded-xl border border-border bg-surface-2/40 px-3 py-2 text-xs text-muted-foreground">Started the projections' lineup every week on record.</p>
            )}
            <PlayerLine label="Best call" note={lu.bestCall} value={(n) => `+${f1(n.value)}`} />
            <PlayerLine label="Worst sit" note={lu.worstSit} value={(n) => `-${f1(n.value)}`} />
            <p className="text-[11px] leading-snug text-muted-foreground">Lineup efficiency {pct(lu.efficiency)}: your starters' points against the best lineup you could have set. {f1(lu.left)} left on the bench in all.</p>
          </div>
        </SectionCard>
      )}

      <SectionCard title="Scoring" icon={Flame}>
        <div className="grid grid-cols-3 gap-2">
          <Tile label="Points for" value={f1(team.scoring.pf)} rank={team.ranks.pf} of={teams} />
          <Tile label="Best week" value={team.scoring.high ? f1(team.scoring.high.points) : "–"} sub={team.scoring.high ? `Week ${team.scoring.high.week}` : undefined} />
          <Tile label="Worst week" value={team.scoring.low ? f1(team.scoring.low.points) : "–"} sub={team.scoring.low ? `Week ${team.scoring.low.week}` : undefined} />
          <Tile label="Swing" value={`±${f1(team.scoring.swing)}`} rank={team.ranks.swing} of={teams} />
          <Tile label="Top score" value={String(team.scoring.topWeeks)} sub={`week${team.scoring.topWeeks === 1 ? "" : "s"}`} />
          <Tile label="Low score" value={String(team.scoring.bottomWeeks)} sub={`week${team.scoring.bottomWeeks === 1 ? "" : "s"}`} />
        </div>
        {team.scoring.projectionWeeks > 0 && (
          <p className="mt-2 text-xs leading-snug text-muted-foreground">Beat its own projection in {team.scoring.beatProjection} of {team.scoring.projectionWeeks} weeks, {signed(team.scoring.vsProjection)} a week on average.</p>
        )}
      </SectionCard>

      <SectionCard title="Luck" icon={Clover}>
        <div className="rounded-xl border border-border bg-surface-2/40 px-3 py-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase text-muted-foreground">{luck > 0.25 ? "Running lucky" : luck < -0.25 ? "Running unlucky" : "About what was earned"}</p>
            <Rank rank={team.ranks.luck} of={teams} />
          </div>
          <p className={`mt-1 font-display text-2xl leading-none tabular-nums ${luck > 0.25 ? "text-success" : luck < -0.25 ? "text-destructive" : ""}`}>{signed(luck)} wins</p>
          <p className="mt-1 text-xs leading-snug text-muted-foreground">Won {team.record.w}. Scoring like this against everyone, every week, earns {f1(team.luck.expectedWins)}.</p>
        </div>
        <div className="mt-2 grid grid-cols-3 gap-2">
          <Tile label="All-play" value={`${team.luck.allPlay.w}-${team.luck.allPlay.l}`} rank={team.ranks.allPlay} of={teams} />
          <Tile label="Close games" value={`${team.luck.close.w}-${team.luck.close.l}`} sub="within 10" />
          <Tile label="Points against" value={f1(team.scoring.pa)} />
          <Tile label="Biggest win" value={team.luck.biggestWin ? `+${f1(team.luck.biggestWin.margin)}` : "–"} sub={team.luck.biggestWin ? `Wk ${team.luck.biggestWin.week}` : undefined} />
          <Tile label="Worst loss" value={team.luck.worstLoss ? f1(team.luck.worstLoss.margin) : "–"} sub={team.luck.worstLoss ? `Wk ${team.luck.worstLoss.week}` : undefined} />
          <Tile label="Streaks" value={`W${team.luck.longestWin} L${team.luck.longestLoss}`} sub="longest" />
        </div>
      </SectionCard>

      {team.positions.length > 0 && (
        <SectionCard title="Position groups" icon={Target}>
          <div className="space-y-2">
            {team.positions.map((p) => (
              <div key={p.position}>
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-bold">{p.position} <span className="font-normal tabular-nums text-muted-foreground">{f1(p.perWeek)} a week</span></span>
                  <Rank rank={p.rank} of={p.of} />
                </div>
                <div className="relative mt-1 h-2 rounded-full bg-surface-2">
                  <div className="h-2 rounded-full bg-primary" style={{ width: `${Math.min(100, (p.perWeek / maxPos) * 100)}%` }} />
                  <span className="absolute top-[-2px] h-3 w-0.5 bg-foreground/70" style={{ left: `${Math.min(100, (p.leagueAvg / maxPos) * 100)}%` }} aria-hidden />
                </div>
              </div>
            ))}
            <p className="text-[10px] text-muted-foreground">Starter points a week. The line marks the league average.</p>
          </div>
        </SectionCard>
      )}

      {lu.accuracy != null && (
        <SectionCard title="Players" icon={Trophy}>
          <div className="space-y-2">
            <PlayerLine label="Team MVP" note={team.players.mvp} value={(n) => f1(n.value)} />
            <PlayerLine label="Best game" note={team.players.bestGame} value={(n) => f1(n.value)} />
            <PlayerLine label="Bench MVP" note={team.players.benchMvp} value={(n) => f1(n.value)} />
            <div className="grid grid-cols-2 gap-2">
              <Tile label="Boom games" value={String(team.players.booms)} sub="starter with 25+" />
              <Tile label="Bust games" value={String(team.players.busts)} sub="starter under 5" />
            </div>
          </div>
        </SectionCard>
      )}

      {lineupsFrom ? <p className="px-1 text-[11px] leading-snug text-muted-foreground">Lineup numbers start in Week {lineupsFrom}. Lineups from earlier weeks weren't kept as a record. Scores, luck and records count every week.</p> : null}
    </div>
  );
}

function Board({ board, myTeamId, onPick }: { board: Leaderboard; myTeamId: string | null; onPick: (teamId: string) => void }) {
  const [all, setAll] = useState(false);
  const mine = board.rows.findIndex((r) => r.teamId === myTeamId);
  const shown = all ? board.rows : board.rows.slice(0, 3);
  return (
    <SectionCard title={board.label} icon={ListOrdered}>
      <p className="-mt-1 mb-2 text-[11px] text-muted-foreground">{board.hint}</p>
      <ol className="space-y-1">
        {shown.map((r, i) => <BoardRow key={r.teamId} place={i + 1} row={r} mine={r.teamId === myTeamId} onPick={onPick} />)}
        {!all && mine >= 3 ? <BoardRow place={mine + 1} row={board.rows[mine]!} mine onPick={onPick} /> : null}
      </ol>
      {board.rows.length > 3 && (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-2 w-full rounded-lg border border-border py-1.5 text-[11px] font-semibold text-muted-foreground">
          {all ? "Show top 3" : `Show all ${board.rows.length}`}
        </button>
      )}
    </SectionCard>
  );
}

function BoardRow({ place, row, mine, onPick }: { place: number; row: Leaderboard["rows"][number]; mine: boolean; onPick: (teamId: string) => void }) {
  return (
    <li>
      <button type="button" onClick={() => onPick(row.teamId)} className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs ${mine ? "bg-primary/15 ring-1 ring-primary/40" : place === 1 ? "bg-surface-2/60" : ""}`}>
        <span className={`w-5 shrink-0 text-center font-display text-sm tabular-nums ${place === 1 ? "text-primary" : "text-muted-foreground"}`}>{place}</span>
        <span className="min-w-0 flex-1 truncate font-semibold">{row.name}</span>
        <span className="shrink-0 tabular-nums text-muted-foreground">{row.display}</span>
      </button>
    </li>
  );
}
