import { useMemo } from "react";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ArrowLeftRight, ExternalLink, IdCard, Sparkles, Users } from "lucide-react";

import { useLab, useLabIntel } from "@/components/lab/lab-context";
import { GradeChip, InjuryTag, Loading } from "@/components/lab/lab-ui";
import { Delta, Desk, DeskHead, DeskTable, Num, PosTag, RangeBar, Spark, Stat, StatStrip } from "@/components/lab/desk";
import { useBallerOn } from "@/components/baller/use-baller-on";
import { useOpenPlayerCard } from "@/lib/player-sheet";
import { getLabPlayerLong } from "@/lib/lab.functions";
import { valueAt } from "@/lib/dynasty-forecast";
import { smartBack } from "@/lib/nav-history";
import * as B from "@/lib/lab-boards";
import type { UsageWeek } from "@/lib/lab-boards";

export const Route = createFileRoute("/lab/player/$id")({
  head: () => ({
    meta: [
      { title: "Player — Lab | BB Sports" },
      { name: "description", content: "Every number for one player: usage game by game, range, schedule, rest-of-season and dynasty value." },
    ],
  }),
  component: LabPlayerPage,
});

const share = (x: number | null | undefined) => (x == null || !Number.isFinite(x) ? null : Math.round(x <= 1.5 ? x * 100 : x));
const r1 = (n: number) => Math.round(n * 10) / 10;

/**
 * One player, every number (Nov 2026 Lab rework). Reads only what the Lab already loads
 * (pool + intel) plus one small server read for dynasty value, its history and news.
 */
function LabPlayerPage() {
  const { id } = Route.useParams();
  const router = useRouter();
  const { pool, poolLoading, byId, league, teamRoster } = useLab();
  const intel = useLabIntel().data ?? null;
  const baller = useBallerOn();
  const openCard = useOpenPlayerCard();
  const p = byId.get(id) ?? null;
  const longFn = useServerFn(getLabPlayerLong);
  const long = useQuery({
    queryKey: ["lab", "player-long", id],
    queryFn: () => longFn({ data: { id, name: p?.name ?? "" } }),
    enabled: Boolean(p),
    staleTime: 30 * 60_000,
  });

  const view = useMemo(() => {
    if (!p || !pool) return null;
    const weeks = [...((intel?.usage?.[id] ?? []) as UsageWeek[])].sort((a, b) => a.w - b.w);
    const ranks = B.matchupRanks(intel);
    const oppOf = (w: number, team?: string) => {
      const t = team || p.team;
      const g = (intel?.games ?? []).find((x) => x.week === w && (x.home === t || x.away === t));
      return g ? (g.home === t ? g.away : `@${g.home}`) : "";
    };
    const log = [...weeks].reverse().map((w) => ({
      ...w,
      opp: oppOf(w.w, w.team),
      snap: B.snapPct(intel, id, w.w),
      rz: B.extraTouches(intel, id, "rz", w.w),
      proj: intel?.projByWeek?.[id]?.[String(w.w)] ?? null,
    }));
    const next = (intel?.games ?? [])
      .filter((g) => g.week >= pool.week && (g.home === p.team || g.away === p.team))
      .sort((a, b) => a.week - b.week)
      .slice(0, 5)
      .map((g) => {
        const opp = g.home === p.team ? g.away : g.home;
        return { week: g.week, opp: g.home === p.team ? opp : `@${opp}`, rank: ranks.get(`${opp}|${p.pos}`) ?? null };
      });
    const ros = B.rosRanks(pool.players);
    const rosRank = ros.find((r) => r.player.id === id)?.rank ?? null;
    const posRos = ros.filter((r) => r.player.pos === p.pos).findIndex((r) => r.player.id === id) + 1 || null;
    return {
      weeks, log, next,
      range: B.outcomeRange(p),
      usage: B.usageSummary(intel?.usage?.[id]),
      mRank: p.opp ? ranks.get(`${p.opp}|${p.pos}`) ?? null : null,
      boom: B.boomBustProfile(p, intel),
      td: intel?.scoring?.[id] ?? null,
      profile: intel?.profile?.[id] ?? null,
      rostered: intel?.rostered?.[id] ?? null,
      rosRank, posRos,
      rosPrev: intel?.rosPrev?.[id] ?? null,
      maxRange: Math.max(1, ...pool.players.filter((x) => x.pos === p.pos).slice(0, 40).map((x) => x.ceiling || x.week)),
    };
  }, [p, pool, intel, id]);

  if (poolLoading && !p) return <Loading />;
  if (!p || !view) {
    return (
      <div className="desk-panel p-4 text-sm">
        <p className="font-semibold">That player isn't on the Lab board.</p>
        <p className="mt-1 text-muted-foreground">Only fantasy-relevant football players have a Lab page.</p>
        <Link to="/lab/search" className="mt-3 inline-flex min-h-10 items-center font-semibold text-lab">Find another player</Link>
      </div>
    );
  }

  const mine = teamRoster.some((x) => x.id === p.id);
  const volume = p.pos === "RB" ? "carShare" : "tgtShare";
  const series = (f: (w: UsageWeek) => number | null | undefined) => view.weeks.slice(-8).map((w) => { const v = f(w); return v == null ? null : v; });
  const d = long.data?.dynasty ?? null;
  const hist = d?.history ?? [];
  const valueAgo = (days: number) => {
    if (!d || !hist.length) return null;
    const cut = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
    const row = [...hist].reverse().find((h) => h.day <= cut);
    return row ? d.value - row.value : null;
  };
  const askText = league ? `Trade or hold ${p.name}? Use my team.` : `What's your read on ${p.name} right now?`;

  return (
    <div className="space-y-4">
      <button type="button" onClick={() => smartBack(router)} className="-ml-1 flex min-h-10 items-center gap-1 font-mono text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      {/* Header */}
      <header className="flex items-center gap-3">
        {p.headshot ? <img loading="lazy" decoding="async" src={p.headshot} alt="" className="h-16 w-16 shrink-0 rounded-lg border border-border bg-surface-2 object-cover" /> : <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 font-mono text-xs font-bold">{p.pos}</span>}
        <div className="min-w-0 flex-1">
          <h1 className="desk-title truncate">{p.name}</h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[12px] text-muted-foreground">
            <PosTag pos={`${p.pos}${p.posRank ? p.posRank : ""}`} />
            <span className="font-mono font-bold text-foreground">{p.team || "FA"}</span>
            <span>{p.opp ? `vs ${p.opp}` : "Bye"}{view.mRank ? ` · matchup ${view.mRank}/32` : ""}</span>
            <InjuryTag injury={p.injury} />
            {mine ? <span className="rounded border border-lab/50 px-1 font-mono text-[9.5px] font-bold uppercase text-lab">Your team</span> : null}
          </div>
        </div>
        <div className="shrink-0 text-center">
          <GradeChip score={p.value} size="lg" />
          <p className="mt-1 font-mono text-[9px] uppercase tracking-wider text-muted-foreground">Value {p.value}</p>
        </div>
      </header>

      {/* Actions */}
      <div className="share-hide grid grid-cols-4 gap-1.5">
        {baller ? (
          <Link to="/baller" search={{ q: askText, go: "1" }} className="col-span-2 flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-lab/50 bg-lab/10 text-[13px] font-semibold">
            <Sparkles className="h-4 w-4 text-lab" /> Ask Big Baller
          </Link>
        ) : (
          <Link to="/lab/range" search={{ player: p.id }} className="col-span-2 flex min-h-11 items-center justify-center rounded-lg border border-border text-[13px] font-semibold">Range</Link>
        )}
        <Link to="/lab/trade" search={{ give: mine ? p.id : undefined, get: mine ? undefined : p.id }} aria-label="Trade" className="flex min-h-11 items-center justify-center gap-1 rounded-lg border border-border text-[12px] font-semibold"><ArrowLeftRight className="h-4 w-4" />Trade</Link>
        <Link to="/lab/compare" search={{ ids: p.id }} aria-label="Compare" className="flex min-h-11 items-center justify-center gap-1 rounded-lg border border-border text-[12px] font-semibold"><Users className="h-4 w-4" />Compare</Link>
      </div>

      {/* This week */}
      <section>
        <DeskHead label={`Week ${pool!.week}`} right={<button type="button" onClick={() => openCard(p.id)} className="share-hide flex min-h-8 items-center gap-1 font-mono text-[10.5px] font-bold uppercase tracking-wider text-muted-foreground"><IdCard className="h-3.5 w-3.5" />Card</button>} />
        <StatStrip cols={3}>
          <Stat label="Projection" value={<Num v={p.week} />} tone="lab" sub={p.projMove ? <>since open <Delta v={p.projMove} /></> : `${p.pos}${p.posRank ?? "—"} this week`} />
          <Stat label="Floor – ceiling" value={view.range.floor != null && view.range.ceiling != null ? `${view.range.floor}–${view.range.ceiling}` : "—"} sub="likely range" />
          <Stat label="Season avg" value={<Num v={p.ppg} />} sub={`${p.games} games`} />
        </StatStrip>
        <div className="mt-2.5 px-0.5"><RangeBar floor={view.range.floor} median={view.range.median} ceiling={view.range.ceiling} max={view.maxRange} /></div>
        {p.why?.length ? <p className="mt-2.5 text-[12.5px] leading-snug text-muted-foreground">{p.why.join(" · ")}</p> : null}
      </section>

      {/* Usage trend */}
      <section>
        <DeskHead label="Usage trend" right={<span className="font-mono text-[10px] text-muted-foreground">last {Math.min(8, view.weeks.length)}</span>} />
        <Desk flush>
          <div className="grid grid-cols-3 divide-x divide-border">
            <TrendCell label={p.pos === "RB" ? "Carry share" : "Target share"} now={view.usage[volume] != null ? `${view.usage[volume]}%` : "—"} values={series((w) => share(p.pos === "RB" ? w.carShare : w.tgtShare))} />
            <TrendCell label="Snap share" now={(() => { const s = view.log[0]?.snap; return s != null ? `${Math.round(s)}%` : "—"; })()} values={view.weeks.slice(-8).map((w) => B.snapPct(intel, id, w.w))} />
            <TrendCell label="PPR points" now={view.usage.last3Ppr != null ? `${view.usage.last3Ppr}` : "—"} sub="3-wk avg" values={series((w) => w.ppr)} bars />
          </div>
        </Desk>
      </section>

      {/* Game log */}
      <section>
        <DeskHead label="Game log" right={<span className="font-mono text-[10px] text-muted-foreground">newest first</span>} />
        <Desk flush className="px-2">
          <DeskTable
            rows={view.log}
            rowKey={(r) => String(r.w)}
            empty="No games recorded yet this season."
            cols={[
              { key: "w", label: "Wk", align: "left", cell: (r) => <span className="font-mono text-[11.5px]">{r.w}{intel?.partialWeeks?.includes(r.w) ? "*" : ""}</span> },
              { key: "opp", label: "Opp", align: "left", cell: (r) => <span className="font-mono text-[11.5px] text-muted-foreground">{r.opp || "—"}</span> },
              ...(p.pos === "QB"
                ? [
                    { key: "att", label: "Att", cell: (r: (typeof view.log)[number]) => <Num v={r.att ?? null} digits={0} /> },
                    { key: "car", label: "Car", cell: (r: (typeof view.log)[number]) => <Num v={r.car} digits={0} /> },
                    { key: "ry", label: "Ru yd", cell: (r: (typeof view.log)[number]) => <Num v={r.rushYd ?? null} digits={0} />, wide: true },
                  ]
                : [
                    { key: "tgt", label: "Tgt", cell: (r: (typeof view.log)[number]) => <span>{r.tgt ?? "—"}{share(r.tgtShare) != null ? <span className="desk-dim text-[10.5px]"> {share(r.tgtShare)}%</span> : null}</span> },
                    { key: "rec", label: "Rec-Yd", cell: (r: (typeof view.log)[number]) => (r.rec != null ? `${r.rec}-${r.recYd ?? 0}` : "—") },
                    { key: "car", label: "Car", cell: (r: (typeof view.log)[number]) => (r.car ? <span>{r.car}{share(r.carShare) != null ? <span className="desk-dim text-[10.5px]"> {share(r.carShare)}%</span> : null}</span> : <span className="desk-dim">—</span>), wide: p.pos !== "RB" },
                    { key: "ry", label: "Ru yd", cell: (r: (typeof view.log)[number]) => <Num v={r.rushYd ?? null} digits={0} />, wide: true },
                  ]),
              { key: "snap", label: "Snap", cell: (r) => (r.snap != null ? `${Math.round(r.snap)}%` : <span className="desk-dim">—</span>), wide: true },
              { key: "rz", label: "RZ", cell: (r) => <Num v={r.rz} digits={0} />, wide: true },
              { key: "ppr", label: "PPR", cell: (r) => <span className="font-bold">{r1(r.ppr).toFixed(1)}</span> },
              { key: "vs", label: "vs proj", cell: (r) => (r.proj != null ? <Delta v={r.ppr - r.proj} /> : <span className="desk-dim">—</span>), wide: true },
            ]}
          />
        </Desk>
        {intel?.partialWeeks?.some((w) => view.log.some((r) => r.w === w)) ? <p className="mt-1 font-mono text-[10px] text-muted-foreground">* from live box scores, official stats still coming</p> : null}
      </section>

      {/* Outcomes + TD luck */}
      <section className="grid gap-4 sm:grid-cols-2">
        <div>
          <DeskHead label="Consistency" to={`/lab/boom-bust`} more="Boom/Bust" />
          {view.boom ? (
            <StatStrip cols={3}>
              <Stat label="Useful starts" value={`${Math.round(view.boom.consistency)}%`} />
              <Stat label="Booms" value={view.boom.booms} tone="good" />
              <Stat label="Busts" value={view.boom.busts} tone="bad" />
            </StatStrip>
          ) : <p className="desk-empty">Not enough games yet.</p>}
          {view.boom?.driver ? <p className="mt-2 text-[12px] text-muted-foreground">{view.boom.driver}</p> : null}
        </div>
        <div>
          <DeskHead label="Touchdown luck" to="/lab/td-luck" more="TD luck" />
          {view.td && view.td.games > 0 ? (
            <StatStrip cols={3}>
              <Stat label="TDs" value={view.td.td} />
              <Stat label="Expected" value={<Num v={view.td.xTd} />} />
              <Stat label="Luck" value={<Delta v={view.td.td - view.td.xTd} />} sub={view.td.td - view.td.xTd > 1 ? "due to cool off" : view.td.td - view.td.xTd < -1 ? "due for more" : "about right"} />
            </StatStrip>
          ) : <p className="desk-empty">No scoring chances recorded yet.</p>}
          {view.td && view.td.games > 0 ? <p className="mt-2 font-mono text-[10.5px] text-muted-foreground">{view.td.rz} red-zone chances · {view.td.gl} goal-line carries</p> : null}
        </div>
      </section>

      {/* Schedule */}
      <section>
        <DeskHead label="Schedule" to="/lab/sos" more="Schedule" />
        <Desk flush>
          <div className="grid grid-cols-5 divide-x divide-border">
            {view.next.length ? view.next.map((g) => (
              <div key={g.week} className="px-1.5 py-2 text-center">
                <p className="font-mono text-[9.5px] font-bold uppercase text-muted-foreground">Wk {g.week}</p>
                <p className="mt-0.5 font-mono text-[12px] font-bold">{g.opp}</p>
                <p className={`font-mono text-[10.5px] ${g.rank == null ? "text-muted-foreground" : g.rank <= 10 ? "text-success" : g.rank >= 23 ? "text-destructive" : "text-muted-foreground"}`}>{g.rank != null ? `${g.rank}/32` : "—"}</p>
              </div>
            )) : <p className="desk-empty col-span-5 px-3">No games left on the schedule.</p>}
          </div>
        </Desk>
        <p className="mt-1 font-mono text-[10px] text-muted-foreground">Matchup rank for {p.pos}s: 1 = easiest. Playoff weeks: {p.playoff.map((c) => `W${c.week} ${c.opp ?? "bye"}`).join(" · ") || "—"} · ease {p.schedule}/100</p>
      </section>

      {/* Rest of season + dynasty */}
      <section>
        <DeskHead label="Value" to="/lab/ros" more="Rest of season" />
        <StatStrip cols={3}>
          <Stat label="ROS per week" value={<Num v={p.perWeek} />} sub={`${r1(p.ros)} total`} />
          <Stat label="ROS rank" value={view.posRos ? `${p.pos}${view.posRos}` : "—"} sub={view.rosRank ? `#${view.rosRank} overall` : undefined} />
          <Stat label="Rostered" value={view.rostered != null ? `${Math.round(view.rostered)}%` : "—"} sub="outside leagues" />
        </StatStrip>
        <div className="mt-2">
          {long.isLoading ? <p className="desk-empty">Loading dynasty value…</p> : d ? (
            <Desk>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="desk-stat-label">Dynasty trade value</p>
                  <p className="mt-1 flex items-baseline gap-2 font-mono text-[22px] font-bold leading-none">
                    {Math.round(d.value)}
                    <span className="text-[12px] font-semibold text-muted-foreground">{d.pos}{d.rank ?? "—"}{d.sf ? ` · SF ${Math.round(d.sf)}` : ""}</span>
                  </p>
                  <p className="mt-1.5 flex flex-wrap gap-x-3 font-mono text-[11px] text-muted-foreground">
                    <span>7d <Delta v={valueAgo(7)} digits={0} /></span>
                    <span>30d <Delta v={valueAgo(30)} digits={0} /></span>
                    {d.age ? <span>Age {d.age}</span> : null}
                    {view.profile?.exp != null ? <span>{view.profile.exp === 0 ? "Rookie" : `Year ${view.profile.exp + 1}`}</span> : null}
                  </p>
                </div>
                <Spark values={hist.slice(-60).map((h) => h.value)} w={96} h={34} label="Dynasty value, last 60 days" />
              </div>
              {d.pos ? (
                <div className="mt-3 grid grid-cols-3 gap-px overflow-hidden rounded-md border border-border bg-border">
                  {[1, 2, 3].map((y) => {
                    const v = valueAt(d.value, d.pos!, d.age, y);
                    const pct = Math.round((v / d.value) * 100);
                    return (
                      <div key={y} className="bg-background px-2 py-1.5 text-center">
                        <p className="font-mono text-[9.5px] font-bold uppercase text-muted-foreground">In {y} yr{y > 1 ? "s" : ""}</p>
                        <p className={`font-mono text-[13px] font-bold ${pct >= 100 ? "text-success" : pct < 85 ? "text-destructive" : ""}`}>{pct}%</p>
                      </div>
                    );
                  })}
                </div>
              ) : null}
              <p className="mt-1.5 text-[10.5px] text-muted-foreground">Share of today's value he keeps on the age curve for his position.</p>
            </Desk>
          ) : <p className="desk-empty">No dynasty value on file for him.</p>}
        </div>
      </section>

      {/* News */}
      {long.data?.news?.length ? (
        <section>
          <DeskHead label="Headlines" />
          <Desk flush>
            <ul className="divide-y divide-border">
              {long.data.news.map((n) => (
                <li key={n.link || n.headline}>
                  <a href={n.link} target="_blank" rel="noreferrer" className="flex min-h-12 items-start gap-2 px-3 py-2.5">
                    <span className="min-w-0 flex-1 text-[13px] font-semibold leading-snug">{n.headline}<span className="mt-0.5 block font-mono text-[10px] font-normal text-muted-foreground">{n.published?.slice(0, 10)}</span></span>
                    <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  </a>
                </li>
              ))}
            </ul>
          </Desk>
        </section>
      ) : null}

      {/* More tools for him */}
      <section className="share-hide">
        <DeskHead label="Go deeper" />
        <div className="flex flex-wrap gap-1.5">
          <Link to="/lab/trends" search={{ player: p.id, pos: undefined }} className="flex min-h-9 items-center rounded-md border border-border px-3 text-[12px] font-semibold">Usage trends</Link>
          {p.pos !== "QB" ? <Link to="/lab/qb-splits" search={{ player: p.id }} className="flex min-h-9 items-center rounded-md border border-border px-3 text-[12px] font-semibold">QB splits</Link> : null}
          <Link to="/lab/range" search={{ player: p.id }} className="flex min-h-9 items-center rounded-md border border-border px-3 text-[12px] font-semibold">Range</Link>
          <Link to="/lab/start-sit" search={{ ids: p.id }} className="flex min-h-9 items-center rounded-md border border-border px-3 text-[12px] font-semibold">Start/Sit</Link>
        </div>
      </section>
    </div>
  );
}

function TrendCell({ label, now, sub, values, bars }: { label: string; now: string; sub?: string | undefined; values: Array<number | null>; bars?: boolean | undefined }) {
  return (
    <div className="flex flex-col gap-1 p-2.5">
      <span className="desk-stat-label">{label}</span>
      <span className="flex items-end justify-between gap-1">
        <span className="font-mono text-[16px] font-bold leading-none">{now}</span>
        <Spark values={values} bars={bars} w={46} h={18} />
      </span>
      {sub ? <span className="desk-stat-sub">{sub}</span> : null}
    </div>
  );
}
