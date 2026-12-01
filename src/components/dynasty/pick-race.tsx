/**
 * Race to the first pick (football dynasty): every team's standing for next year's rookie draft under the
 * league's own order rule, updated as this week's scores come in. Logic is lib/pick-race.ts; this only draws it.
 * `compact` is the league-home version: the top three, your team, and a link to the full race.
 */
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowUp, ChevronRight, Flag } from "lucide-react";

import { TeamLogo } from "@/components/league/identity";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { pickRaceQuery, pickRaceTeamQuery } from "@/lib/dynasty-queries";
import { PlayerAvatar } from "@/components/league/player-avatar";
import { HomeTile } from "@/components/league/home/home-tile";
import type { PickRaceRow } from "@/lib/pick-race";

const slot = (pick: number) => `1.${String(pick).padStart(2, "0")}`;
/** A chance as text: never "0%" for something that can still happen, never "100%" for something that isn't locked. */
const pct = (v: number) => (v <= 0 ? "0%" : v < 1 ? "<1%" : v > 99 && v < 100 ? ">99%" : `${Math.round(v)}%`);

function Move({ n }: { n: number }) {
  if (!n) return null;
  const up = n > 0;
  return (
    <span className={`inline-flex items-center text-[10px] font-bold ${up ? "text-success" : "text-destructive"}`} aria-label={up ? `Up ${n} this week` : `Down ${-n} this week`}>
      {up ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />}
      {Math.abs(n)}
    </span>
  );
}

function Row({ r, mine, lead, onOpen }: { r: PickRaceRow; mine: boolean; lead: boolean; onOpen: (teamId: string) => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(r.teamId)}
        className={`grid w-full grid-cols-[2.5rem_1.75rem_minmax(0,1fr)_auto] items-center gap-2 px-3 py-2 text-left active:bg-surface-2 ${mine ? "bg-primary/10" : ""}`}
      >
        <span className={`num text-[13px] font-bold ${lead ? "text-dynasty" : "text-muted-foreground"}`}>{slot(r.pick)}</span>
        <TeamLogo name={r.name} path={r.logo} size={28} />
        <span className="min-w-0">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-[13px] font-semibold">{r.name}</span>
            {mine ? <span className="shrink-0 rounded bg-primary/20 px-1 text-[9px] font-bold uppercase text-primary">You</span> : null}
            <Move n={r.move} />
          </span>
          <span className="block truncate text-[11px] text-muted-foreground">
            {r.inPlayoffSpot
              ? [r.record, r.miss !== null && r.miss >= 0.5 ? `${pct(r.miss)} to miss the playoffs` : `would pick ${r.ifOut ? slot(r.ifOut) : "earlier"} if they miss`].join(" · ")
              : [r.value === r.record || r.liveAdd !== null ? null : r.record, r.liveAdd !== null ? `+${r.liveAdd.toFixed(1)} this week` : null, r.left !== null ? (r.left > 0 ? `${r.left} left` : "week done") : null].filter(Boolean).join(" · ") || "\u00a0"}
          </span>
        </span>
        <span className="text-right">
          {r.first !== null ? (
            <>
              <span className={`num block text-[15px] font-bold leading-5 ${r.first >= 25 ? "text-dynasty" : ""}`}>{pct(r.first)}</span>
              <span className="num block text-[10px] text-muted-foreground">{r.value}</span>
            </>
          ) : (
            <>
              <span className="num block text-[13px] font-bold">{r.value}</span>
              <span className="num block text-[10px] text-muted-foreground">{r.inPlayoffSpot ? "" : lead ? "leads" : r.gap}</span>
            </>
          )}
        </span>
      </button>
    </li>
  );
}

/** Home tile: where you'd pick right now and your chance at the 1.01. Opens the full race. */
export function PickRaceTile({ leagueId, myTeamId }: { leagueId: string | null; myTeamId: string | null }) {
  const { data } = useQuery(pickRaceQuery(leagueId));
  if (!data?.enabled) return null;
  const all = [...data.race, ...data.playoff];
  if (!all.length) return null;
  const mine = all.find((r) => r.teamId === myTeamId) ?? null;
  const lead = data.race[0] ?? null;
  const value = mine && !mine.inPlayoffSpot ? slot(mine.pick) : lead ? slot(1) : "—";
  const sub = mine && !mine.inPlayoffSpot
    ? (mine.first !== null ? `${pct(mine.first)} at the first pick` : "Your pick right now")
    : lead ? `${lead.name} leads` : "Every team is in a playoff spot";
  return <HomeTile to="/pick-race" label="Race to the 1.01" value={value} tone="text-dynasty" sub={sub} />;
}

export function PickRace({ leagueId, myTeamId, compact = false }: { leagueId: string | null; myTeamId: string | null; compact?: boolean }) {
  const query = useQuery(pickRaceQuery(leagueId));
  const { data } = query;
  const [how, setHow] = useState(false);
  // League home: the full race opens right here in a sheet, so it never waits on another screen loading.
  const [full, setFull] = useState(false);
  // Tap a team: its best possible lineup, week by week.
  const [openTeam, setOpenTeam] = useState<string | null>(null);
  // The full card says what it's doing instead of leaving a blank spot. (The home card stays out of the way.)
  if (!compact && !data) {
    return (
      <section className="rounded-2xl border border-dynasty/30 bg-card px-3 py-3">
        <h2 className="flex items-center gap-2 text-sm font-bold"><Flag className="h-4 w-4 text-dynasty" />Race to the 1.01</h2>
        {query.isError ? (
          <p className="mt-1.5 text-xs text-muted-foreground">
            Couldn't load the race. <button type="button" className="font-semibold text-dynasty underline" onClick={() => void query.refetch()}>Try again</button>
          </p>
        ) : (
          <p className="mt-1.5 text-xs text-muted-foreground">Loading…</p>
        )}
      </section>
    );
  }
  // League home while it loads (or if it failed): a one-line bar that still opens the race screen, never a gap.
  if (compact && !data) {
    return (
      <Link to={"/pick-race" as never} className="flex items-center gap-2 rounded-2xl border border-dynasty/30 bg-card px-3 py-2.5 active:bg-surface-2">
        <Flag className="h-4 w-4 shrink-0 text-dynasty" />
        <span className="flex-1 text-sm font-bold">Race to the 1.01</span>
        <span className="text-[11px] text-muted-foreground">{query.isError ? "Tap to open" : "Loading…"}</span>
        <ChevronRight className="h-4 w-4 text-muted-foreground" />
      </Link>
    );
  }
  if (!data?.enabled || data.race.length + data.playoff.length === 0) return null;
  const all = [...data.race, ...data.playoff];
  const mine = all.find((r) => r.teamId === myTeamId) ?? null;
  const shown = compact ? [...data.race.slice(0, 3), ...(mine && !data.race.slice(0, 3).includes(mine) ? [mine] : [])] : data.race;
  const hasOdds = all.some((r) => r.first !== null);
  const status = data.decided ? "Regular season is over" : data.liveNow ? "Live" : data.live ? `Through Week ${data.week} so far` : `Through Week ${Math.max(0, data.week - 1)}`;

  return (
    <section className="overflow-hidden rounded-2xl border border-dynasty/30 bg-card">
      <header className="flex items-center gap-2 border-b border-border px-3 py-2.5">
        <Flag className="h-4 w-4 shrink-0 text-dynasty" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-bold">Race to the 1.01</h2>
          <p className="truncate text-[11px] text-muted-foreground">{data.classSeason} rookie draft · {data.basis}</p>
        </div>
        <span className={`flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${data.liveNow ? "border-destructive/50 text-destructive" : "border-border text-muted-foreground"}`}>
          {data.liveNow ? <span className="bb-pulse h-1.5 w-1.5 rounded-full bg-destructive" /> : null}
          {status}
        </span>
      </header>

      {data.building && (data.rule === "max_pf" || data.rule === "points") ? (
        <p className="border-b border-border bg-surface-2 px-3 py-1.5 text-[11px] text-muted-foreground">
          Quick view by points scored. {data.rule === "max_pf" ? "The exact max potential numbers are" : "The exact numbers are"} still adding up and will swap in on their own.
        </p>
      ) : null}
      {hasOdds ? (
        <div className="flex items-center justify-between border-b border-border px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
          <span>Standing right now</span>
          <span>Chance at the 1.01</span>
        </div>
      ) : null}
      {data.race.length === 0 ? (
        <p className="px-3 py-3 text-xs text-muted-foreground">Every team is in a playoff spot.</p>
      ) : (
        <ul className="divide-y divide-border/60">
          {shown.map((r) => <Row key={r.teamId} r={r} mine={r.teamId === myTeamId} lead={r.pick === 1} onOpen={setOpenTeam} />)}
        </ul>
      )}

      {compact ? (
        <>
          <button type="button" onClick={() => setFull(true)} className="flex w-full items-center justify-between border-t border-border px-3 py-2.5 text-left text-xs font-semibold text-dynasty active:bg-surface-2">
            Full race, every team <ChevronRight className="h-4 w-4" />
          </button>
          <Sheet open={full} onOpenChange={setFull}>
            <SheetContent side="bottom" className="max-h-[90vh] overflow-y-auto rounded-t-3xl border-border bg-card px-3 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
              <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-border" />
              <SheetHeader className="sr-only">
                <SheetTitle>Race to the 1.01</SheetTitle>
                <SheetDescription>Every team's standing for next year's first rookie pick.</SheetDescription>
              </SheetHeader>
              {full ? <PickRace leagueId={leagueId} myTeamId={myTeamId} /> : null}
            </SheetContent>
          </Sheet>
        </>
      ) : (
        <>
          {data.playoff.length > 0 && (
            <>
              <h3 className="border-y border-border bg-surface-2 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-muted-foreground">
                {data.decided ? "Playoff teams · pick by how they finish" : "In a playoff spot right now · they pick after the race"}
              </h3>
              <ul className="divide-y divide-border/60">
                {data.playoff.map((r) => <Row key={r.teamId} r={r} mine={r.teamId === myTeamId} lead={false} onOpen={setOpenTeam} />)}
              </ul>
            </>
          )}
          <button type="button" onClick={() => setHow(!how)} className="flex w-full items-center justify-between border-t border-border px-3 py-2.5 text-left text-xs font-semibold active:bg-surface-2" aria-expanded={how}>
            How it's decided <ChevronRight className={`h-4 w-4 transition-transform ${how ? "rotate-90" : ""}`} />
          </button>
          {how && (
            <div className="space-y-1.5 px-3 pb-3 text-[11px] leading-4 text-muted-foreground">
              <p>{data.how}</p>
              {data.decided ? (
                <p>The regular season is over, so the teams that missed the playoffs are locked in this order.</p>
              ) : (
                <>
                  <p>Teams outside the playoff spots pick first, in this order. Teams in a playoff spot pick after them by how they finish, and each one shows the pick it would hold if it dropped out today.</p>
                  <p>This week's scores count as they stand right now and the list refreshes on its own while games are on. Arrows show spots gained or lost since the week began.</p>
                  <p><span className="font-semibold text-foreground">Chance at the 1.01.</span> The standing only counts what's been scored, so a team whose players are done looks further along than one with six still to play. The chance fixes that: the rest of the season is played out 3,000 times. Each run finishes this week from every roster's projections for the players still to play, then plays every remaining week on the real schedule. A roster's expected week is half its season average and half what today's roster projects, so injuries and players coming back count. Each run settles who makes the playoffs and orders the rest by your league's rule.</p>
                </>
              )}
            </div>
          )}
        </>
      )}
      <TeamBreakdownSheet leagueId={leagueId} teamId={openTeam} onClose={() => setOpenTeam(null)} />
    </section>
  );
}


const SLOT_NAME: Record<string, string> = { SUPERFLEX: "SF", WRRB: "W/R", WRTE: "W/T", FLEX: "FLEX" };

/**
 * One team's max potential points, week by week: the best lineup its roster could have set
 * (starters + bench; IR and taxi never count), spot by spot, next to what it really scored.
 * Spots nobody on the roster could fill show the waiver-level points the race counts there.
 */
function TeamBreakdownSheet({ leagueId, teamId, onClose }: { leagueId: string | null; teamId: string | null; onClose: () => void }) {
  const q = useQuery(pickRaceTeamQuery(leagueId, teamId));
  const d = q.data;
  const name = (id: string | null) => (id && d?.players[id]) || null;
  const weeks = d ? [...(d.current ? [d.current] : []), ...d.weeks] : [];
  return (
    <Sheet open={Boolean(teamId)} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="bottom" className="max-h-[88vh] overflow-y-auto rounded-t-2xl">
        <SheetHeader className="text-left">
          <SheetTitle>{d?.team?.name ?? "Best possible lineups"}</SheetTitle>
          <SheetDescription>
            {d?.rule === "max_pf"
              ? "Max potential points: the best lineup this roster could have set each week. This is what the race counts."
              : "The best lineup this roster could have set each week, next to what it really scored."}
          </SheetDescription>
        </SheetHeader>
        {!d ? (
          <p className="py-6 text-center text-sm text-muted-foreground">{q.isError ? "Couldn't load this team." : "Loading…"}</p>
        ) : d.building ? (
          <p className="py-6 text-center text-sm text-muted-foreground">The exact numbers are still adding up. Check back in a minute.</p>
        ) : (
          <div className="space-y-3 pb-4 pt-2">
            {d.totals ? (
              <div className="grid grid-cols-3 gap-2 text-center">
                {[["Max potential", d.totals.maxPf], ["Points scored", d.totals.pf], ["Left on bench", Math.round((d.totals.maxPf - d.totals.pf) * 10) / 10]].map(([label, v]) => (
                  <div key={label as string} className="rounded-xl border border-border bg-surface-2 px-2 py-2">
                    <p className="num font-display text-lg leading-none">{Number(v).toFixed(1)}</p>
                    <p className="mt-1 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{label}</p>
                  </div>
                ))}
              </div>
            ) : null}
            {d.totals ? <p className="text-[11px] text-muted-foreground">Season totals count finished weeks only.</p> : null}
            {weeks.length === 0 ? <p className="text-sm text-muted-foreground">No finished weeks yet.</p> : null}
            {weeks.map((w) => {
              const started = new Set(w.started);
              const live = "live" in w && w.live;
              return (
                <section key={w.week} className="overflow-hidden rounded-xl border border-border">
                  <header className="flex items-center justify-between bg-surface-2 px-3 py-2">
                    <span className="text-xs font-bold uppercase tracking-wide">Week {w.week}{live ? " · so far" : ""}</span>
                    <span className="text-[11px] text-muted-foreground">
                      Best <span className="num font-bold text-foreground">{w.best.toFixed(1)}</span> · scored <span className="num font-bold text-foreground">{w.actual.toFixed(1)}</span>
                    </span>
                  </header>
                  <ul className="divide-y divide-border/60">
                    {w.picks.map((p, i) => {
                      const pl = name(p.playerId);
                      const was = p.playerId ? started.has(p.playerId) : false;
                      return (
                        <li key={`${p.slot}-${i}`} className="grid grid-cols-[2.6rem_1.75rem_minmax(0,1fr)_auto] items-center gap-2 px-3 py-1.5">
                          <span className="rounded bg-primary/15 py-0.5 text-center text-[9px] font-bold uppercase text-primary">{SLOT_NAME[p.slot] ?? p.slot}</span>
                          {p.playerId && pl ? <PlayerAvatar playerId={p.playerId} headshot={(pl as { headshot?: string | null }).headshot ?? null} name={pl.name} position={pl.position} proTeam={pl.team} size={26} /> : <span className="h-[26px] w-[26px] rounded-full border border-dashed border-border" />}
                          <span className="min-w-0">
                            <span className="block truncate text-[13px] font-semibold">{p.waiver ? "Waiver-level player" : pl?.name ?? "Nobody"}</span>
                            <span className="block truncate text-[10px] text-muted-foreground">
                              {p.waiver
                                ? "Nobody on the roster played here, so the race counts a waiver pickup's points"
                                : pl
                                  ? `${pl.position} · ${pl.team || "FA"} · ${was ? "started" : "was on the bench"}`
                                  : "Nobody on the roster could fill this spot"}
                            </span>
                          </span>
                          <span className={`num text-[14px] font-bold ${p.playerId && !was ? "text-dynasty" : ""}`}>{p.pts.toFixed(1)}</span>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
            <p className="text-[11px] text-muted-foreground">Gold numbers are bench points the best lineup would have used. Only players who logged a game that week can fill a spot.</p>
            {teamId ? <Link to="/roster" search={{ team: teamId } as never} onClick={onClose} className="block text-center text-xs font-semibold text-dynasty">Open this team's roster</Link> : null}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
