/**
 * Scouting hub: This Week (Phase 5). Coming college games with the prospects in them, each
 * prospect's last game line, then the board's risers and fallers. Starred players come first.
 * When no games are on the calendar it says so and leads with the board movement.
 */
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Star, Tv } from "lucide-react";

import { Headshot } from "@/components/draft-night/parts";
import { LoadingLine } from "@/components/loading";
import { GradeBadge } from "@/components/prospects/prospect-bits";
import { StockTab } from "@/components/prospects/prospect-tools";
import { myProspectsQuery, prospectWeekQuery } from "@/lib/prospects.functions";
import { weekView, type WeekProspect } from "@/lib/prospect-week";
import { Top } from "./my-picks";

const dayLabel = (iso: string) => { const t = Date.parse(iso); return Number.isFinite(t) ? new Date(t).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }) : ""; };
const timeLabel = (iso: string) => { const t = Date.parse(iso); return Number.isFinite(t) ? new Date(t).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }) : ""; };

export function ThisWeek({ onBack, open }: { onBack: () => void; open: (id: string) => void }) {
  const q = useQuery(prospectWeekQuery);
  const year = q.data?.year ?? 0;
  const mine = useQuery({ ...myProspectsQuery("nfl", year), enabled: year > 0 });
  const [onlyMine, setOnlyMine] = useState(false);
  const watch = useMemo(() => new Set(mine.data?.watch ?? []), [mine.data]);
  const view = useMemo(() => (q.data ? weekView({ prospects: q.data.prospects, logs: new Map(q.data.logs), games: q.data.games, now: Date.now(), watch }) : null), [q.data, watch]);
  const keep = (p: WeekProspect) => !onlyMine || watch.has(p.id);
  const upcoming = (view?.upcoming ?? []).map((g) => ({ ...g, players: g.players.filter(keep) })).filter((g) => g.players.length);
  const recent = (view?.recent ?? []).filter((r) => keep(r.player));
  const days = [...new Set(upcoming.map((g) => dayLabel(g.date)))];

  return (
    <div className="space-y-3">
      <Top title="This Week" sub="Games coming up, last game lines, and who moved" onBack={onBack} />
      {q.isLoading ? <LoadingLine>Checking the schedule…</LoadingLine> : (
        <>
          {watch.size > 0 && (
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-surface-2 p-1">
              {([[false, "Whole class"], [true, `Starred (${watch.size})`]] as const).map(([k, label]) => (
                <button key={String(k)} type="button" onClick={() => setOnlyMine(k)} className={`h-9 rounded-lg text-[11px] font-bold uppercase tracking-wide ${onlyMine === k ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>{label}</button>
              ))}
            </div>
          )}
          {view?.mode === "quiet" && <p className="panel p-3 text-[12px] leading-snug text-muted-foreground"><span className="font-bold text-foreground">No college games on the calendar right now.</span> Board movement is below. Bowl and playoff games show up here as soon as they are scheduled.</p>}
          {upcoming.length > 0 && (
            <section className="overflow-hidden rounded-2xl border border-border bg-card">
              <p className="border-b border-border bg-primary/5 px-3 py-2 text-[9px] font-black uppercase tracking-[0.16em] text-primary">Coming up</p>
              {days.map((day) => (
                <div key={day}>
                  <p className="border-b border-border bg-surface-2 px-3 py-1 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">{day}</p>
                  {upcoming.filter((g) => dayLabel(g.date) === day).map((g) => (
                    <div key={g.id} className="border-b border-border px-3 py-2.5 last:border-b-0">
                      <div className="flex items-baseline gap-2">
                        <p className="min-w-0 flex-1 truncate text-sm font-bold">{g.matchup}</p>
                        <p className="flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground">{timeLabel(g.date)}{g.tv && <><Tv className="h-3 w-3" />{g.tv}</>}</p>
                      </div>
                      {g.label && <p className="truncate text-[11px] font-semibold text-primary">{g.label}</p>}
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {g.players.slice(0, 8).map((p) => (
                          <button key={p.id} type="button" onClick={() => open(p.id)} className={`flex items-center gap-1.5 rounded-full border py-0.5 pl-0.5 pr-2 text-[11px] ${watch.has(p.id) ? "border-primary/60 bg-primary/10" : "border-border bg-surface-2"}`}>
                            <Headshot src={p.headshot} name={p.name} className="h-6 w-6 text-[9px]" />
                            <span className="font-bold">{p.name.split(" ").slice(-1)[0]}</span>
                            <span className="text-muted-foreground">{p.pos}{p.rank ? ` #${p.rank}` : ""}</span>
                            {watch.has(p.id) && <Star className="h-3 w-3 fill-current text-primary" />}
                          </button>
                        ))}
                        {g.players.length > 8 && <span className="self-center text-[11px] text-muted-foreground">+{g.players.length - 8} more</span>}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </section>
          )}
          {recent.length > 0 && (
            <section className="overflow-hidden rounded-2xl border border-border bg-card">
              <p className="border-b border-border bg-primary/5 px-3 py-2 text-[9px] font-black uppercase tracking-[0.16em] text-primary">Last game</p>
              <ul className="divide-y divide-border">
                {recent.slice(0, 30).map((r) => (
                  <li key={r.player.id}>
                    <Link to="/trades" search={{ hub: "player", p: r.player.id } as never} className="block px-3 py-2">
                      <span className="flex items-center gap-2.5">
                        <Headshot src={r.player.headshot} name={r.player.name} className="h-9 w-9 text-xs" />
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center gap-1.5"><span className="truncate text-sm font-bold">{r.player.name}</span>{watch.has(r.player.id) && <Star className="h-3 w-3 shrink-0 fill-current text-primary" />}</span>
                          <span className="block truncate text-[11px] text-muted-foreground">{r.player.pos} · {r.player.school} · {r.opponent}{r.result ? ` · ${r.result}` : ""}</span>
                        </span>
                        {r.player.letter && <GradeBadge letter={r.player.letter} className="h-7 w-8 text-base" />}
                      </span>
                      <span className="mt-1.5 grid grid-cols-4 gap-1">
                        {r.stats.map((s) => <span key={s.label} className="rounded-md border border-border bg-surface-2 py-1 text-center"><span className="num block text-[13px] font-extrabold">{s.value}</span><span className="block text-[8px] font-bold uppercase tracking-wide text-muted-foreground">{s.label}</span></span>)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {onlyMine && !upcoming.length && !recent.length && <p className="panel p-3 text-[12px] text-muted-foreground">None of your starred players has a game coming up or played in the last ten days.</p>}
          <p className="px-1 pt-1 text-[9px] font-black uppercase tracking-[0.16em] text-muted-foreground">Board movement</p>
          <StockTab sport="nfl" open={open} />
        </>
      )}
    </div>
  );
}
