/**
 * Dynasty HQ pieces built on dynasty-outlook: the Now vs Future rankings (with each team's
 * window, reason and age & value profile), the weekly report card, and the projected
 * rookie order for the Rookies tab.
 */
import { under100 } from "@/lib/percents";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownRight, ArrowUpRight, ChevronDown, ChevronRight, Crown, Hourglass, Rocket, TrendingUp } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { dynastyRankingsQuery, dynastyReportQuery } from "@/lib/dynasty-queries";
import { WINDOW_LABELS, WINDOW_TONES, type Window } from "@/lib/dynasty";
import { LoadingLine } from "@/components/loading";

const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
const k = (n: number) => (n >= 10000 ? `${Math.round(n / 1000)}k` : n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(Math.round(n)));
const AGE_COLORS = ["bg-success", "bg-primary", "bg-warning", "bg-destructive"];

export function DynastyRankingsTab({ leagueId }: { leagueId: string }) {
  const q = useQuery(dynastyRankingsQuery(leagueId));
  const [view, setView] = useState<"now" | "future">("now");
  const [open, setOpen] = useState<string | null>(null);
  if (q.isLoading) return <LoadingLine className="panel px-6 py-8 text-center text-sm text-muted-foreground">Ranking every roster…</LoadingLine>;
  if (!q.data) return <div className="panel p-4 text-sm text-muted-foreground">Rankings aren't available right now.</div>;
  const { teams, nextClass } = q.data;
  const rows = [...teams].sort((a, b) => (view === "now" ? a.nowRank - b.nowRank : a.futureRank - b.futureRank));
  const maxV = Math.max(1, ...teams.flatMap((t) => [t.outlook.nowValue, t.outlook.value2027, t.outlook.value2028]));
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-full border border-border bg-surface-2 p-0.5 text-[11px] font-bold uppercase tracking-wide">
          {(["now", "future"] as const).map((v) => (
            <button key={v} type="button" onClick={() => setView(v)} className={`rounded-full px-3 py-1.5 ${view === v ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
              {v === "now" ? "Now" : "Future"}
            </button>
          ))}
        </div>
        <p className="text-right text-[10px] leading-tight text-muted-foreground">{view === "now" ? "This season: best starting lineup" : `Next 3 seasons: roster value on age curves + picks`}</p>
      </div>
      <div className="panel divide-y divide-border/60 overflow-hidden">
        {rows.map((t) => {
          const rank = view === "now" ? t.nowRank : t.futureRank;
          const other = view === "now" ? t.futureRank : t.nowRank;
          const expanded = open === t.teamId;
          const w = t.window as Window;
          return (
            <div key={t.teamId} className={t.mine ? "bg-primary/[0.06]" : ""}>
              <button type="button" onClick={() => setOpen(expanded ? null : t.teamId)} className="flex w-full items-start gap-3 px-3 py-2.5 text-left">
                <span className="num w-6 shrink-0 pt-0.5 text-center font-display text-xl leading-none">{rank}</span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className={`truncate text-sm font-bold ${t.mine ? "text-primary" : ""}`}>{t.name}</span>
                    <span className={`shrink-0 rounded-full border border-border px-1.5 py-px text-[9px] font-bold uppercase ${WINDOW_TONES[w] ?? ""}`}>{WINDOW_LABELS[w] ?? t.window}</span>
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-muted-foreground">{t.reason}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-[10px] font-bold uppercase text-muted-foreground">{view === "now" ? "Future" : "Now"}</span>
                  <span className={`num inline-flex items-center gap-0.5 text-sm font-bold ${other < rank ? "text-success" : other > rank ? "text-destructive" : ""}`}>
                    {other < rank ? <ArrowUpRight className="h-3 w-3" /> : other > rank ? <ArrowDownRight className="h-3 w-3" /> : null}{ord(other)}
                  </span>
                </span>
                <ChevronDown className={`mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`} />
              </button>
              {expanded && <Profile t={t} maxV={maxV} nextClass={nextClass} />}
            </div>
          );
        })}
      </div>
      <p className="px-1 text-[10px] text-muted-foreground">Now = this season's best lineup (points per week). Future = lineup and depth value one and two seasons out on each position's age curve, plus picks valued by their projected spot.</p>
    </div>
  );
}

function Profile({ t, maxV, nextClass }: { t: { outlook: { nowValue: number; value2027: number; value2028: number; avgStarterAge: number | null; ageGroups: { label: string; pct: number }[]; youngest: { id: string; name: string; position: string; age: number | null }[]; aging: { id: string; name: string; position: string; age: number | null }[]; pickValue: number }; nowPerWeek: number | null; firsts: number }; maxV: number; nextClass: number }) {
  const o = t.outlook;
  const years = [
    { label: "Now", v: o.nowValue },
    { label: String(nextClass), v: o.value2027 },
    { label: String(nextClass + 1), v: o.value2028 },
  ];
  return (
    <div className="space-y-3 border-t border-border/60 bg-surface-2/40 px-3 py-3">
      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat label="Lineup / wk" value={t.nowPerWeek != null ? t.nowPerWeek.toFixed(1) : "—"} />
        <Stat label="Starter age" value={o.avgStarterAge != null ? o.avgStarterAge.toFixed(1) : "—"} />
        <Stat label="Pick value" value={`${k(o.pickValue)} · ${t.firsts} 1st${t.firsts === 1 ? "" : "s"}`} />
      </div>
      <div>
        <p className="mb-1 text-[10px] font-bold uppercase text-muted-foreground">Roster value by year</p>
        <div className="space-y-1">
          {years.map((y) => (
            <div key={y.label} className="flex items-center gap-2">
              <span className="w-10 text-[10px] font-semibold text-muted-foreground">{y.label}</span>
              <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-1"><div className="h-full rounded-full bg-dynasty" style={{ width: `${Math.max(3, (y.v / maxV) * 100)}%` }} /></div>
              <span className="num w-10 text-right text-[11px] font-bold">{k(y.v)}</span>
            </div>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-1 text-[10px] font-bold uppercase text-muted-foreground">Value by age</p>
        <div className="flex h-2.5 overflow-hidden rounded-full bg-surface-1">
          {o.ageGroups.map((g, i) => g.pct > 0 && <div key={g.label} className={AGE_COLORS[i]} style={{ width: `${g.pct}%` }} />)}
        </div>
        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[10px] text-muted-foreground">
          {o.ageGroups.map((g, i) => ({ ...g, pct: under100(o.ageGroups.map((x) => x.pct))[i]! })).map((g, i) => <span key={g.label} className="inline-flex items-center gap-1"><span className={`h-2 w-2 rounded-sm ${AGE_COLORS[i]}`} />{g.label} {g.pct}%</span>)}
        </div>
      </div>
      {(o.youngest.length > 0 || o.aging.length > 0) && (
        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <div><p className="mb-0.5 flex items-center gap-1 text-[10px] font-bold uppercase text-success"><Rocket className="h-3 w-3" /> Young core</p>{o.youngest.length ? o.youngest.map((p) => <p key={p.id} className="truncate">{p.name} <span className="text-muted-foreground">{p.position} · {p.age}</span></p>) : <p className="text-muted-foreground">None yet</p>}</div>
          <div><p className="mb-0.5 flex items-center gap-1 text-[10px] font-bold uppercase text-warning"><Hourglass className="h-3 w-3" /> Aging</p>{o.aging.length ? o.aging.map((p) => <p key={p.id} className="truncate">{p.name} <span className="text-muted-foreground">{p.position} · {p.age}</span></p>) : <p className="text-muted-foreground">No one at risk</p>}</div>
        </div>
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-surface-1 px-1 py-1.5">
      <p className="num truncate text-sm font-bold leading-tight">{value}</p>
      <p className="mt-0.5 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{label}</p>
    </div>
  );
}

/** "This week in your dynasty": value moves, aging core, taxi players worth promoting. */
export function DynastyReportCard({ leagueId }: { leagueId: string }) {
  const q = useQuery(dynastyReportQuery(leagueId));
  const r = q.data;
  if (!r?.teamId) return null;
  const empty = !r.risers.length && !r.fallers.length && !r.aging.length && !r.promote.length;
  return (
    <div className="panel p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-dynasty"><TrendingUp className="h-3.5 w-3.5" /> This week in your dynasty</p>
        {r.nowRank != null && r.futureRank != null && <p className="text-right text-[10px] text-muted-foreground">Now {ord(r.nowRank)} · Future {ord(r.futureRank)}{r.window ? ` · ${WINDOW_LABELS[r.window as Window] ?? r.window}` : ""}</p>}
      </div>
      {empty ? (
        <p className="mt-2 text-xs text-muted-foreground">{r.days ? "A quiet week: no big value swings on your roster." : "Value trends start once a week of values has been saved."}</p>
      ) : (
        <div className="mt-2 space-y-2.5 text-[12px]">
          {(r.risers.length > 0 || r.fallers.length > 0) && (
            <div className="grid grid-cols-2 gap-2">
              <Moves title="Rising" tone="text-success" list={r.risers} />
              <Moves title="Falling" tone="text-destructive" list={r.fallers} />
            </div>
          )}
          {r.aging.length > 0 && (
            <div>
              <p className="text-[10px] font-bold uppercase text-warning">Sell window</p>
              {r.aging.map((p) => <p key={p.id} className="truncate"><span className="font-semibold">{p.name}</span> <span className="text-muted-foreground">{p.position}, {p.age}: {p.note}</span></p>)}
            </div>
          )}
          {r.promote.length > 0 && (
            <div>
              <p className="text-[10px] font-bold uppercase text-primary">Taxi squad</p>
              {r.promote.map((p) => <p key={p.id} className="truncate"><span className="font-semibold">{p.name}</span> <span className="text-muted-foreground">{p.position}: {p.note}. Consider promoting him.</span></p>)}
            </div>
          )}
        </div>
      )}
      {r.days > 0 && <p className="mt-2 text-[10px] text-muted-foreground">Value change over the last {r.days} days.</p>}
    </div>
  );
}

function Moves({ title, tone, list }: { title: string; tone: string; list: { id: string; name: string; position: string; pct: number }[] }) {
  return (
    <div>
      <p className={`text-[10px] font-bold uppercase ${tone}`}>{title}</p>
      {list.length ? list.map((m) => <p key={m.id} className="truncate"><span className="font-semibold">{m.name}</span> <span className={`num ${tone}`}>{m.pct > 0 ? "+" : ""}{m.pct}%</span></p>) : <p className="text-muted-foreground">—</p>}
    </div>
  );
}

/** Rookies tab: the next class's projected order with who owns each pick and what it's worth. */
export function ProjectedRookieOrder({ picks, season, teamName, teamAbbr, myTeamId, teamCount }: {
  picks: { id: string; season: number; round: number; slot: number | null; projectedSlot?: number | null; originalTeamId: string; currentTeamId: string; used: boolean; value: number }[];
  season: number;
  teamName: (id: string | null) => string;
  teamAbbr: (id: string | null) => string;
  myTeamId: string | null;
  teamCount: number;
}) {
  const [round, setRound] = useState(1);
  const rounds = [...new Set(picks.filter((p) => p.season === season).map((p) => p.round))].sort((a, b) => a - b);
  const list = picks
    .filter((p) => p.season === season && p.round === round && !p.used)
    .map((p) => ({ ...p, at: p.slot ?? p.projectedSlot ?? null }))
    .sort((a, b) => (a.at ?? 99) - (b.at ?? 99));
  if (!list.length) return null;
  const third = (at: number | null) => (at == null ? "" : at <= Math.ceil(teamCount / 3) ? "Early" : at > Math.floor((teamCount * 2) / 3) ? "Late" : "Mid");
  const set = list.some((p) => p.slot);
  return (
    <div className="panel p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold uppercase text-muted-foreground">{season} rookie draft · {set ? "order" : "projected order"}</p>
          {!set && <p className="text-[10px] text-muted-foreground">From this season so far under your league's order rule; firms up every week.</p>}
        </div>
        {rounds.length > 1 && (
          <div className="flex gap-1">
            {rounds.map((r) => <button key={r} type="button" onClick={() => setRound(r)} className={`min-h-7 rounded-md border px-2 text-[11px] font-bold ${round === r ? "border-primary/60 bg-primary/15 text-primary" : "border-border text-muted-foreground"}`}>R{r}</button>)}
          </div>
        )}
      </div>
      <div className="divide-y divide-border/50">
        {list.map((p, i) => {
          const mine = p.currentTeamId === myTeamId;
          return (
            <div key={p.id} className={`flex items-center gap-2 py-1.5 ${mine ? "text-primary" : ""}`}>
              <span className="num w-10 shrink-0 text-[11px] font-bold text-muted-foreground">{round}.{String(p.at ?? i + 1).padStart(2, "0")}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold">{teamName(p.currentTeamId)}</span>
                {p.originalTeamId !== p.currentTeamId && <span className="block text-[10px] text-muted-foreground">via {teamAbbr(p.originalTeamId)}</span>}
              </span>
              <span className="shrink-0 text-right">
                <span className="num block text-[12px] font-bold">{k(p.value)}</span>
                {!p.slot && <span className="block text-[9px] uppercase text-muted-foreground">{third(p.at)} {round === 1 ? "1st" : round === 2 ? "2nd" : round === 3 ? "3rd" : `${round}th`}</span>}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** League home (dynasty leagues): your Now / Future rank, window, the report's headline, one tap into Dynasty HQ. */
export function DynastyHomeCard({ leagueId }: { leagueId: string | null }) {
  const ranks = useQuery(dynastyRankingsQuery(leagueId));
  const report = useQuery(dynastyReportQuery(leagueId));
  const me = ranks.data?.teams.find((t) => t.mine);
  if (!leagueId || !me) return null;
  const r = report.data;
  const headline = r?.risers[0]
    ? `${r.risers[0].name} up ${r.risers[0].pct}% this week`
    : r?.fallers[0]
      ? `${r.fallers[0].name} down ${Math.abs(r.fallers[0].pct)}% this week`
      : r?.aging[0]
        ? `${r.aging[0].name} is in his sell window`
        : r?.promote[0]
          ? `Taxi: ${r.promote[0].name} is ready to promote`
          : null;
  const n = ranks.data!.teams.length;
  const w = me.window as Window;
  return (
    <Link to="/dynasty" search={{ tab: "rankings" } as never} className="panel mb-3 block p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-dynasty"><Crown className="h-3.5 w-3.5" /> Dynasty HQ</p>
        <span className={`rounded-full border border-border px-2 py-0.5 text-[10px] font-bold uppercase ${WINDOW_TONES[w] ?? ""}`}>{WINDOW_LABELS[w] ?? me.window}</span>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <div className="rounded-xl bg-surface-2/70 px-3 py-2">
          <p className="text-[10px] font-bold uppercase text-muted-foreground">Now</p>
          <p className="font-display text-2xl leading-none">{ord(me.nowRank)}<span className="ml-1 text-xs font-sans text-muted-foreground">of {n}</span></p>
        </div>
        <div className="rounded-xl bg-surface-2/70 px-3 py-2">
          <p className="text-[10px] font-bold uppercase text-muted-foreground">Future</p>
          <p className="font-display text-2xl leading-none">{ord(me.futureRank)}<span className="ml-1 text-xs font-sans text-muted-foreground">of {n}</span></p>
        </div>
      </div>
      <p className="mt-2 text-[12px] leading-snug text-muted-foreground">{me.reason}</p>
      {headline && <p className="mt-1.5 flex items-center gap-1.5 text-[12px] font-semibold"><TrendingUp className="h-3.5 w-3.5 text-dynasty" />{headline}</p>}
      <p className="mt-2 flex items-center gap-1 text-[11px] font-semibold text-primary">Rankings, picks, rookies and your report <ChevronRight className="h-3.5 w-3.5" /></p>
    </Link>
  );
}
