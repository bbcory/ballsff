/**
 * Dynasty HQ → Outlook: the five-year forecast (math and wording in lib/dynasty-forecast.ts).
 * One team at a time: where it ranks each season with a best-to-worst band,
 * then a season-by-season read: position rooms, who rises and falls, picks
 * arriving, and what to do about it. A value grid shows which assets carry
 * the team in which years.
 */
import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight, Sprout, Target } from "lucide-react";

import { dynastyForecastQuery } from "@/lib/dynasty-queries";
import { TIER_LABEL, type ForecastYear, type TeamForecast, type Tier } from "@/lib/dynasty-forecast";
import { LoadingLine } from "@/components/loading";

const ord = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;
const TIER_TONE: Record<Tier, string> = {
  favorite: "border-success/50 bg-success/15 text-success",
  contender: "border-success/40 bg-success/10 text-success",
  playoff: "border-primary/40 bg-primary/10 text-primary",
  bubble: "border-warning/40 bg-warning/10 text-warning",
  rebuilding: "border-destructive/40 bg-destructive/10 text-destructive",
};
const CONF: Record<ForecastYear["confidence"], string> = { now: "Today's rosters", good: "Solid read", fair: "Fair read", rough: "Rough guide" };

/** Rank tone: top third good, bottom third bad. */
function rankTone(rank: number, n: number) {
  if (rank <= Math.ceil(n / 3)) return "bg-success/20 text-success";
  if (rank >= n - Math.floor(n / 3) + 1) return "bg-destructive/20 text-destructive";
  return "bg-surface-2 text-foreground";
}

/** Projected rank each season, the best-to-worst band around it, and the rest of the league faint behind. */
function RankChart({ team, all, seasons, pick, onPick }: { team: TeamForecast; all: TeamForecast[]; seasons: number[]; pick: number; onPick: (i: number) => void }) {
  const n = all.length;
  const W = 340, H = 190, L = 26, R = 10, T = 14, B = 26;
  const x = (i: number) => L + (i * (W - L - R)) / Math.max(1, seasons.length - 1);
  const y = (rank: number) => T + ((rank - 1) * (H - T - B)) / Math.max(1, n - 1);
  const line = (t: TeamForecast) => t.years.map((yr, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(yr.rank).toFixed(1)}`).join(" ");
  const band = `${team.years.map((yr, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(yr.bestRank).toFixed(1)}`).join(" ")} ${[...team.years].reverse().map((yr, k) => `L${x(team.years.length - 1 - k).toFixed(1)},${y(yr.worstRank).toFixed(1)}`).join(" ")} Z`;
  const third = Math.ceil(n / 3);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${team.name}: projected league rank by season`}>
      {/* contender zone */}
      <rect x={L} y={T - 6} width={W - L - R} height={y(third) - T + 12} rx={6} className="fill-success/[0.07]" />
      <text x={W - R - 4} y={T + 4} textAnchor="end" className="fill-success text-[8px] font-bold uppercase">Top third</text>
      {[1, third, Math.ceil(n / 2), n].filter((v, i, a) => a.indexOf(v) === i).map((r) => (
        <g key={r}>
          <line x1={L} x2={W - R} y1={y(r)} y2={y(r)} className="stroke-border" strokeWidth={0.5} strokeDasharray="2 3" />
          <text x={L - 6} y={y(r) + 3} textAnchor="end" className="fill-muted-foreground text-[9px]">{r}</text>
        </g>
      ))}
      {all.filter((t) => t.teamId !== team.teamId).map((t) => <path key={t.teamId} d={line(t)} fill="none" className="stroke-muted-foreground/20" strokeWidth={1} />)}
      <path d={band} className="fill-primary/15" />
      <path d={line(team)} fill="none" className="stroke-primary" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      {team.years.map((yr, i) => (
        <g key={yr.season} onClick={() => onPick(i)} className="cursor-pointer">
          <rect x={x(i) - 22} y={0} width={44} height={H} fill="transparent" />
          {i === pick && <line x1={x(i)} x2={x(i)} y1={T - 6} y2={H - B + 4} className="stroke-primary/50" strokeWidth={1} />}
          <circle cx={x(i)} cy={y(yr.rank)} r={i === pick ? 6 : 4} className={i === pick ? "fill-primary stroke-background" : "fill-background stroke-primary"} strokeWidth={2} />
          {yr.season === team.peak.season && <text x={x(i)} y={y(yr.rank) - 10} textAnchor="middle" className="fill-primary text-[8px] font-bold uppercase">Peak</text>}
          <text x={x(i)} y={H - 8} textAnchor="middle" className={`text-[10px] ${i === pick ? "fill-primary font-bold" : "fill-muted-foreground"}`}>{`'${String(yr.season).slice(2)}`}</text>
        </g>
      ))}
    </svg>
  );
}

function Movers({ year }: { year: ForecastYear }) {
  if (!year.risers.length && !year.fallers.length) return null;
  const row = (m: ForecastYear["risers"][number], up: boolean) => (
    <li key={m.id} className="flex items-center justify-between gap-2 text-xs">
      <span className="min-w-0 truncate"><b className="font-semibold">{m.name}</b> <span className="text-muted-foreground">{m.position}{m.age ? ` · ${m.age}` : ""}</span></span>
      <span className={`num inline-flex shrink-0 items-center gap-0.5 font-bold ${up ? "text-success" : "text-destructive"}`}>{up ? <ArrowUpRight className="h-3 w-3" /> : <ArrowDownRight className="h-3 w-3" />}{Math.abs(Math.round(m.pct * 100))}%</span>
    </li>
  );
  return (
    <div className="grid grid-cols-2 gap-2">
      <div className="rounded-lg border border-border bg-surface p-2.5">
        <p className="mb-1 text-[10px] font-bold uppercase text-success">Rising</p>
        {year.risers.length ? <ul className="space-y-1">{year.risers.map((m) => row(m, true))}</ul> : <p className="text-[11px] text-muted-foreground">Nobody gains value this year.</p>}
      </div>
      <div className="rounded-lg border border-border bg-surface p-2.5">
        <p className="mb-1 text-[10px] font-bold uppercase text-destructive">Falling</p>
        {year.fallers.length ? <ul className="space-y-1">{year.fallers.map((m) => row(m, false))}</ul> : <p className="text-[11px] text-muted-foreground">No big drops this year.</p>}
      </div>
    </div>
  );
}

/** Which assets carry the team in which years: darker = more of that asset's best value. */
function CoreGrid({ team, seasons, pick }: { team: TeamForecast; seasons: number[]; pick: number }) {
  const max = Math.max(1, ...team.core.flatMap((c) => c.values));
  return (
    <div className="panel p-3">
      <p className="text-[10px] font-bold uppercase text-muted-foreground">Who carries you, and when</p>
      <p className="mt-0.5 text-[11px] text-muted-foreground">Each box is that player's projected value that season. Brighter means more.</p>
      <div className="mt-2 space-y-1">
        <div className="grid items-center gap-1" style={{ gridTemplateColumns: `minmax(0,1fr) repeat(${seasons.length}, 1.75rem)` }}>
          <span />
          {seasons.map((s, i) => <span key={s} className={`text-center text-[9px] ${i === pick ? "font-bold text-primary" : "text-muted-foreground"}`}>{`'${String(s).slice(2)}`}</span>)}
        </div>
        {team.core.map((c) => (
          <div key={c.id} className="grid items-center gap-1" style={{ gridTemplateColumns: `minmax(0,1fr) repeat(${seasons.length}, 1.75rem)` }}>
            <span className="min-w-0 truncate text-xs">
              {c.pick ? <Sprout className="mr-1 inline h-3 w-3 text-success" /> : null}
              <b className="font-semibold">{c.name}</b> <span className="text-[10px] text-muted-foreground">{c.pick ? "" : `${c.position}${c.age ? ` · ${c.age}` : ""}`}</span>
            </span>
            {c.values.map((v, i) => (
              <span key={i} title={v ? v.toLocaleString() : "Not on the field"} className={`flex h-6 items-center justify-center rounded text-[8px] font-bold tabular-nums ${i === pick ? "ring-1 ring-primary/60" : ""} ${v ? (v / max >= 0.55 ? "text-primary-foreground" : "text-foreground") : "text-muted-foreground"}`} style={{ backgroundColor: v ? `color-mix(in oklch, var(--primary) ${Math.round(18 + 82 * (v / max))}%, transparent)` : undefined }}>
                {v ? (v >= 1000 ? `${(v / 1000).toFixed(1)}` : "·") : ""}
              </span>
            ))}
          </div>
        ))}
      </div>
      <p className="mt-2 text-[10px] text-muted-foreground">Numbers are dynasty value in thousands. <Sprout className="inline h-3 w-3 text-success" /> = a draft pick, counted from the year its class arrives.</p>
    </div>
  );
}

export function DynastyForecastTab({ leagueId }: { leagueId: string }) {
  const q = useQuery(dynastyForecastQuery(leagueId));
  const [teamId, setTeamId] = useState<string | null>(null);
  const [pick, setPick] = useState(0);
  const data = q.data ?? null;
  const team = useMemo(() => (data ? data.teams.find((t) => t.teamId === (teamId ?? data.myTeamId)) ?? data.teams[0] ?? null : null), [data, teamId]);
  useEffect(() => { setPick(0); }, [team?.teamId]);
  if (q.isLoading) return <LoadingLine className="panel px-6 py-8 text-center text-sm text-muted-foreground">Projecting every roster five years out…</LoadingLine>;
  if (!data || !team) return <div className="panel p-4 text-sm text-muted-foreground">The five-year outlook is for football dynasty leagues. It isn't available here yet.</div>;
  const n = data.teams.length;
  const idx = data.teams.findIndex((t) => t.teamId === team.teamId);
  const step = (d: number) => setTeamId(data.teams[(idx + d + n) % n]!.teamId);
  const year = team.years[Math.min(pick, team.years.length - 1)]!;
  const mine = team.teamId === data.myTeamId;

  return (
    <div className="space-y-3">
      {/* Team switcher */}
      <div className="panel flex items-center gap-2 p-2">
        <button type="button" aria-label="Previous team" onClick={() => step(-1)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface"><ChevronLeft className="h-4 w-4" /></button>
        <select aria-label="Team" value={team.teamId} onChange={(e) => setTeamId(e.target.value)} className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-surface px-2 text-sm font-bold">
          {data.teams.map((t) => <option key={t.teamId} value={t.teamId}>{t.name}{t.teamId === data.myTeamId ? " (you)" : ""}</option>)}
        </select>
        <button type="button" aria-label="Next team" onClick={() => step(1)} className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface"><ChevronRight className="h-4 w-4" /></button>
      </div>

      {/* The whole stretch */}
      <div className="panel p-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-primary">{data.seasons[0]} to {data.seasons[data.seasons.length - 1]}</p>
            <p className="font-display text-xl leading-tight">{mine ? "Your next five years" : `${team.name}: next five years`}</p>
          </div>
          <div className="shrink-0 text-right">
            <p className="text-[10px] font-bold uppercase text-muted-foreground">Peak</p>
            <p className="font-display text-xl leading-none">{team.peak.season}</p>
            <p className="text-[10px] text-muted-foreground">{ord(team.peak.rank)} of {n}</p>
          </div>
        </div>
        <div className="mt-2"><RankChart team={team} all={data.teams} seasons={data.seasons} pick={pick} onPick={setPick} /></div>
        <p className="text-[10px] text-muted-foreground">Gold line: projected league rank. Shaded band: best case (young players and picks hit) to worst case (veterans fall faster, picks miss). Grey lines: the rest of the league. Tap a season.</p>
        <p className="mt-2 text-[13px] leading-relaxed">{team.summary}</p>
        {team.weakPoints.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {team.weakPoints.map((w) => (
              <span key={w.room} className="rounded-full border border-destructive/40 bg-destructive/10 px-2 py-1 text-[10px] font-bold text-destructive">{w.room} weak {w.seasons} of {team.years.length} seasons, from {w.from}</span>
            ))}
          </div>
        )}
        {team.picksBySeason.length > 0 && (
          <p className="mt-2 text-[11px] text-muted-foreground">Picks owned: {team.picksBySeason.map((p) => `${p.season}: ${p.total} (${p.firsts} first${p.firsts === 1 ? "" : "s"})`).join(" · ")}</p>
        )}
      </div>

      {/* Season picker */}
      <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${team.years.length}, minmax(0,1fr))` }}>
        {team.years.map((y, i) => (
          <button key={y.season} type="button" aria-pressed={i === pick} onClick={() => setPick(i)} className={`rounded-lg border px-1 py-1.5 text-center ${i === pick ? "border-primary/60 bg-primary/15" : "border-border bg-surface"}`}>
            <span className={`block text-[10px] font-bold ${i === pick ? "text-primary" : "text-muted-foreground"}`}>{y.season}</span>
            <span className="num block font-display text-lg leading-none">{y.rank}</span>
            <span className={`mx-auto mt-1 block h-1 w-6 rounded-full ${rankTone(y.rank, n).split(" ")[0]}`} />
          </button>
        ))}
      </div>

      {/* One season in depth */}
      <div className="panel space-y-3 p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-display text-2xl leading-none">{year.season}</p>
            <p className="mt-1 text-[13px] font-semibold leading-snug">{year.headline}</p>
          </div>
          <div className="shrink-0 text-right">
            <span className={`inline-block rounded-full border px-2 py-1 text-[10px] font-bold uppercase ${TIER_TONE[year.tier]}`}>{TIER_LABEL[year.tier]}</span>
            <p className="mt-1 text-[10px] text-muted-foreground">{CONF[year.confidence]}</p>
          </div>
        </div>

        {/* Strength vs the league */}
        <div>
          <div className="flex items-center justify-between text-[10px] font-bold uppercase text-muted-foreground"><span>Roster strength vs league average</span><span className={`num ${year.index >= 100 ? "text-success" : "text-destructive"}`}>{year.index >= 100 ? "+" : ""}{year.index - 100}%</span></div>
          <div className="relative mt-1 h-2.5 overflow-hidden rounded-full bg-surface-2">
            <span className="absolute inset-y-0 left-1/2 w-px bg-foreground/40" />
            <span className={`absolute inset-y-0 ${year.index >= 100 ? "left-1/2 bg-success" : "right-1/2 bg-destructive"}`} style={{ width: `${Math.min(50, Math.abs(year.index - 100))}%` }} />
          </div>
        </div>

        {/* Position rooms */}
        <div className="grid grid-cols-4 gap-1.5">
          {year.rooms.map((r) => (
            <div key={r.room} className={`rounded-lg p-2 text-center ${rankTone(r.rank, n)}`}>
              <p className="text-[10px] font-bold uppercase opacity-80">{r.room}</p>
              <p className="num font-display text-xl leading-none">{ord(r.rank)}</p>
              <p className="mt-1 truncate text-[9px] leading-tight opacity-80">{r.starters.length ? r.starters.map((p) => p.name.split(" ").slice(-1)[0]).slice(0, 2).join(", ") : "Nobody"}</p>
            </div>
          ))}
        </div>

        <ul className="space-y-1.5">
          {year.notes.map((t, i) => <li key={i} className="flex gap-2 text-[13px] leading-snug"><span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-primary" /><span>{t}</span></li>)}
        </ul>

        <Movers year={year} />

        <div className="rounded-lg border border-primary/40 bg-primary/10 p-3">
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-primary"><Target className="h-3.5 w-3.5" /> What to do</p>
          <p className="mt-1 text-[13px] leading-relaxed">{year.action}</p>
        </div>

        {/* Projected lineup */}
        <details className="rounded-lg border border-border bg-surface">
          <summary className="cursor-pointer px-3 py-2 text-xs font-semibold">Projected {year.season} lineup{year.avgStarterAge ? ` · average age ${year.avgStarterAge.toFixed(1)}` : ""}</summary>
          <ul className="divide-y divide-border/60 px-3 pb-2">
            {year.starters.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 py-1.5 text-xs">
                <span className="min-w-0 truncate"><span className="mr-1.5 inline-block w-7 text-[10px] font-bold text-muted-foreground">{p.position}</span><b className="font-semibold">{p.name}</b>{p.pick ? <Sprout className="ml-1 inline h-3 w-3 text-success" /> : p.age ? <span className="text-muted-foreground"> · {p.age}</span> : null}</span>
                <span className="num shrink-0 text-muted-foreground">{p.value.toLocaleString()}</span>
              </li>
            ))}
          </ul>
        </details>
      </div>

      <CoreGrid team={team} seasons={data.seasons} pick={pick} />

      <p className="px-1 text-[10px] leading-relaxed text-muted-foreground">
        How this works: every player's dynasty value moves along his position's age curve, your picks turn into players the year their class arrives, the best lineup is rebuilt each season and ranked against every other team doing the same. It can't see trades, injuries or rookies nobody has drafted yet, so the later seasons are a guide, not a promise.
      </p>
    </div>
  );
}
