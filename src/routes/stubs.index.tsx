import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarHeart, ChevronRight, MapPin, Plus, Radio, Ticket, Medal, Stamp } from "lucide-react";

import { APP_NAME } from "@/lib/app-config";
import { onThisDay, recordText, stubPassport, stubResult, stubStats, stubWinner, teamKey, type Stub } from "@/lib/stubs";
import { easternDayKey } from "@/lib/sports-config";
import { Button } from "@/components/ui/button";
import { StubBadgeProgress, StubHighlights } from "@/components/stubs/stubs-extras";
import { sportLabel, StubCard, StubSkeleton, StubsShell, stubsQuery } from "@/components/stubs/stubs-ui";

export const Route = createFileRoute("/stubs/")({
  head: () => ({
    meta: [
      { title: `Stubs — Every Game You've Been To | ${APP_NAME}` },
      { name: "description", content: "Log every game you attend and track your record, stadiums and teams seen." },
      { property: "og:title", content: `Stubs | ${APP_NAME}` },
      { property: "og:description", content: "Your personal log of games you were at in person." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: StubsHome,
});

function factFor(stub: Stub, all: Stub[]) {
  const r = stubResult(stub);
  const lead = stub.leaders[0];
  if (lead && stub.status === "post") return `${lead.player} · ${lead.stat}`;
  const team = stub.side === "home" ? stub.home_team : stub.side === "away" ? stub.away_team : null;
  if (team) {
    const k = teamKey(team, stub.side === "home" ? stub.home_code : stub.away_code);
    const n = all.filter((s) => teamKey(s.home_team, s.home_code) === k || teamKey(s.away_team, s.away_code) === k).length;
    if (n > 1) return `Your ${n}${n === 2 ? "nd" : n === 3 ? "rd" : "th"} time seeing ${team}`;
  }
  const w = stubWinner(stub);
  if (w && r === null) return w === "Tie" ? "Ended in a tie" : `${w} won`;
  return undefined;
}

function StubsHome() {
  const { data, isLoading } = useQuery(stubsQuery());
  const stubs = data?.stubs ?? [];
  const stats = useMemo(() => stubStats(stubs), [stubs]);
  const last = stubs.find((s) => s.status === "post") ?? stubs[0];
  const live = stubs.filter((s) => s.status === "in");
  const memories = useMemo(() => onThisDay(stubs, easternDayKey()), [stubs]);
  const passport = useMemo(() => stubPassport(stubs), [stubs]);

  return (
    <StubsShell title="Stubs" subtitle="Every game you've been in the building for">
      {/* Fan career header */}
      <section className="relative overflow-hidden rounded-2xl border border-border bg-surface-1 p-4">
        <div aria-hidden className="pointer-events-none absolute -right-6 -top-6 h-32 w-32 rounded-full bg-primary/10 blur-2xl" />
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-primary">Your fan career</p>
            {isLoading ? (
              <div className="mt-2 h-10 w-32 animate-pulse rounded bg-surface-2" />
            ) : (
              <p className="mt-1 font-display text-5xl leading-none tabular-nums">{stats.games}<span className="ml-2 text-sm uppercase tracking-wider text-muted-foreground">{stats.games === 1 ? "game" : "games"}</span></p>
            )}
          </div>
          <Ticket className="h-9 w-9 -rotate-12 text-primary/70" />
        </div>
        <div className="mt-4 grid grid-cols-4 gap-1.5">
          <Stat label="Record" value={recordText(stats.w, stats.l, stats.t)} />
          <Stat label="Win %" value={stats.pct == null ? "—" : `${Math.round(stats.pct * 100)}%`} />
          <Link to="/stubs/venues"><Stat label="Stadiums" value={String(stats.venues.length)} link /></Link>
          <Stat label="Teams" value={String(stats.teams)} />
        </div>
        {(stats.streak || last) && (
          <div className="mt-3 flex items-center gap-2 border-t border-border/70 pt-3 text-[11px] text-muted-foreground">
            {stats.streak && <span className="rounded-md bg-primary/12 px-1.5 py-0.5 font-bold text-primary">Streak {stats.streak}</span>}
            {last && <span className="min-w-0 truncate">Last: {last.away_code || last.away_team} @ {last.home_code || last.home_team}{last.home_score != null ? ` · ${last.away_score}-${last.home_score}` : ""}</span>}
          </div>
        )}
        {stats.games > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {stats.bySport.map(([k, n]) => <span key={k} className="rounded-full border border-border bg-surface-2 px-2 py-0.5 text-[10px] font-semibold">{sportLabel(k)} <span className="text-primary">{n}</span></span>)}
            {stats.byYear.slice(0, 6).map(([y, n]) => <span key={y} className="rounded-full border border-border/60 px-2 py-0.5 text-[10px] text-muted-foreground">{y} · {n}</span>)}
          </div>
        )}
      </section>

      <div className="mt-3 grid grid-cols-2 gap-2">
        <Button asChild className="h-11"><Link to="/stubs/new" search={{ here: undefined }}><Plus className="mr-1.5 h-4 w-4" />Log a game</Link></Button>
        <Button asChild variant="outline" className="h-11 border-primary/40 text-primary"><Link to="/stubs/new" search={{ here: "1" }}><Radio className="mr-1.5 h-4 w-4" />I'm here now</Link></Button>
      </div>

      {live.length > 0 && (
        <Link to="/stubs/$id" params={{ id: live[0]!.id }} className="mt-3 flex items-center gap-2 rounded-xl border border-destructive/40 bg-destructive/10 px-3 py-2.5">
          <span className="h-2 w-2 animate-pulse rounded-full bg-destructive" />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">You're at {live[0]!.away_code || live[0]!.away_team} @ {live[0]!.home_code || live[0]!.home_team}</span>
          <ChevronRight className="h-4 w-4 text-muted-foreground" />
        </Link>
      )}

      {memories.length > 0 && (
        <section className="mt-4">
          <h2 className="mb-2 flex items-center gap-1.5 px-1 text-[10px] font-bold uppercase tracking-[0.2em] text-primary">
            <CalendarHeart className="h-3.5 w-3.5" /> On this day
          </h2>
          <div className="space-y-2">
            {memories.slice(0, 3).map(({ stub, yearsAgo }) => (
              <StubCard key={stub.id} stub={stub} fact={`${yearsAgo} ${yearsAgo === 1 ? "year" : "years"} ago today`} />
            ))}
          </div>
        </section>
      )}

      {stubs.length > 0 ? (
        <>
          <StubHighlights stubs={stubs} />
          {passport.length > 0 && (
            <section className="mt-4 rounded-2xl border border-border bg-surface-1 p-3">
              <h2 className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                <Stamp className="h-3.5 w-3.5 text-primary" /> Stadium passport
              </h2>
              <div className="space-y-2.5">
                {passport.map((p) => (
                  <div key={p.sport}>
                    <div className="flex items-baseline justify-between text-[12px]">
                      <span className="font-semibold">{p.label} {p.place}</span>
                      <span className="tabular-nums text-muted-foreground"><span className="font-bold text-foreground">{p.visited}</span>/{p.total}</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2">
                      <div className="h-full rounded-full bg-primary" style={{ width: `${(p.visited / p.total) * 100}%` }} />
                    </div>
                    <p className="mt-1 truncate text-[10px] text-muted-foreground">{p.homes.join(" · ")}</p>
                  </div>
                ))}
              </div>
              <p className="mt-2 text-[10px] text-muted-foreground">Counts each team's home building once. See every game from your stadiums list.</p>
            </section>
          )}
          <StubBadgeProgress stubs={stubs} />
        </>
      ) : (
        <Button asChild variant="ghost" className="mt-2 h-10 w-full justify-between"><Link to="/badges" search={{ source: "stubs" }}><span className="flex items-center gap-2"><Medal className="h-4 w-4 text-primary" />Stubs badges</span><ChevronRight className="h-4 w-4" /></Link></Button>
      )}

      <h2 className="mb-2 mt-5 flex items-center justify-between px-1 text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
        <span>Recent stubs</span>
        {stats.venues.length > 0 && <Link to="/stubs/venues" className="flex items-center gap-0.5 text-primary"><MapPin className="h-3 w-3" />Stadiums<ChevronRight className="h-3 w-3" /></Link>}
      </h2>

      {isLoading ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <StubSkeleton key={i} />)}</div>
      ) : stubs.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-border bg-surface-1/60 p-8 text-center">
          <Ticket className="mx-auto h-10 w-10 -rotate-12 text-muted-foreground" />
          <h3 className="mt-3 font-display text-xl uppercase">No games yet</h3>
          <p className="mt-1 text-sm text-muted-foreground">Add any game you've been to, from years back to tonight.</p>
          <Button asChild className="mt-4 h-11 px-6"><Link to="/stubs/new" search={{ here: undefined }}>Log a game</Link></Button>
        </section>
      ) : (
        <div className="space-y-2">{stubs.map((s) => <StubCard key={s.id} stub={s} fact={factFor(s, stubs)} />)}</div>
      )}
    </StubsShell>
  );
}

function Stat({ label, value, link }: { label: string; value: string; link?: boolean }) {
  return (
    <div className={`rounded-lg border bg-surface-2/70 px-2 py-2 text-center ${link ? "border-primary/30" : "border-border/70"}`}>
      <p className="font-display text-lg leading-none tabular-nums [html[data-design=premium]_&]:text-[26px]">{value}</p>
      <p className="mt-1 text-[8px] font-bold uppercase tracking-wider text-muted-foreground">{label}</p>
    </div>
  );
}
