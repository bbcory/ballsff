import { useEffect, useMemo, useState } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDownRight, ArrowUpRight, Plus, X } from "lucide-react";

import { getLabDailyData, listMyDailyLeagues } from "@/lib/lab.functions";
import { readDeal } from "@/lib/trade-engine";
import { LAB_DAILY_SPORTS, gamesLeftThisWeek, leagueWeekEnd, weekScore, buySellBoard, depthRooms, dvpGroup, dvpGroups, scheduleStrength, isHurtOut, usageJump, usageLabel, isLabDailySport, startScore, streamScore, tradeScore, trendBoard, type LabDaily, type LabDailyPlayer, type LabDailySport } from "@/lib/lab-daily";
import { BigStat, Card, Chip, Empty, Loading, Note, Segmented, ToolPage, Verdict } from "@/components/lab/lab-ui";
import { Input } from "@/components/ui/input";
import { BasketballAnalytics } from "@/components/lab/basketball-analytics";

const TABS = ["rankings", "schedule", "matchups", "opportunity", "backups", "buy-sell", "analytics", "pickups", "trade", "start-sit", "trends", "leaders"] as const;
type Tab = (typeof TABS)[number];
const TAB_LABEL: Record<Tab, string> = { rankings: "Rankings", schedule: "Schedule", matchups: "Matchups", opportunity: "Opportunity", backups: "Backups", "buy-sell": "Buy / Sell", analytics: "Analytics", pickups: "Pickups", trade: "Trade", "start-sit": "Start/Sit", trends: "Trends", leaders: "Leaders" };
// Schedule, Matchups, Opportunity and Buy/Sell run for hockey and baseball too; the analytics charts are basketball's.
const NBA_ONLY: Tab[] = ["analytics"];
// College plays once a week, so a day-by-day schedule board adds nothing.
const NOT_COLLEGE: Tab[] = ["schedule"];
// Backup goalies (hockey) and next-in-line closers (baseball): football's handcuffs.
const BACKUP_SPORTS = ["nhl", "mlb"];

export const Route = createFileRoute("/lab/sport/$sport")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab; player?: string; give?: string; get?: string; ss?: string } => {
    // Trade and Start/Sit picks live in the link so they survive tab switches and Back.
    const ids = (v: unknown) => (typeof v === "string" ? v.split(",").map((x) => x.replace(/[^\w-]/g, "").slice(0, 24)).filter(Boolean).slice(0, 6).join(",") : "");
    const give = ids(s["give"]), get = ids(s["get"]), ss = ids(s["ss"]);
    return {
      ...(TABS.includes(s["tab"] as Tab) ? { tab: s["tab"] as Tab } : {}),
      ...(typeof s["player"] === "string" ? { player: s["player"].replace(/\D/g, "").slice(0, 16) } : {}),
      ...(give ? { give } : {}),
      ...(get ? { get } : {}),
      ...(ss ? { ss } : {}),
    };
  },
  beforeLoad: ({ params }) => {
    if (!isLabDailySport(params.sport)) throw notFound();
  },
  head: ({ params }) => {
    const label = LAB_DAILY_SPORTS.find((s) => s.key === params.sport)?.label ?? "Sport";
    return {
      meta: [
        { title: `${label} Lab — Rankings, trades, pickups | BB Sports` },
        { name: "description", content: `${label} fantasy rankings, trade checks, start/sit, pickups, trends and stat leaders. Basketball analytics include interactive graphs, position percentiles and recorded game trends.` },
        { property: "og:title", content: `${label} Lab | BB Sports` },
        { property: "og:description", content: `${label} fantasy tools with basketball graphs, position profiles and recorded game trends.` },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: SportLab,
});

function SportLab() {
  const { sport } = Route.useParams() as { sport: LabDailySport };
  const { tab = "rankings", player } = Route.useSearch();
  const navigate = Route.useNavigate();
  const fn = useServerFn(getLabDailyData);
  const leaguesFn = useServerFn(listMyDailyLeagues);
  const STORE = `bb-lab-${sport}-league`;
  const [leagueId, setLeagueId] = useState<string | null>(null);
  useEffect(() => { setLeagueId(localStorage.getItem(STORE)); }, [STORE]);
  const leagues = useQuery({ queryKey: ["lab", "daily-leagues", sport], queryFn: () => leaguesFn({ data: { sport } }), staleTime: 10 * 60_000 });
  const pickLeague = (id: string | null) => { setLeagueId(id); if (id) localStorage.setItem(STORE, id); else localStorage.removeItem(STORE); };
  const q = useQuery({ queryKey: ["lab", "daily", sport, leagueId], queryFn: () => fn({ data: { sport, leagueId } }), staleTime: 10 * 60_000 });
  const label = LAB_DAILY_SPORTS.find((s) => s.key === sport)?.label ?? "Sport";

  return (
    <ToolPage
      title={`${label} Lab`}
      blurb={`${q.data?.scoringFrom ? `${q.data.scoringFrom.name} scoring, slots and team count.` : "Default points scoring."} ${sport === "nba" ? "Projections blend ESPN's season projection, this season's averages and the last 10 games; positions are ESPN's fantasy eligibility." : "Values blend season averages with the last three weeks."}`}
      chips={
        <>
          <Link to="/lab" className="flex h-8 shrink-0 items-center rounded-full border border-border bg-surface-2 px-3 text-[11px] font-semibold text-muted-foreground">Football</Link>
          {LAB_DAILY_SPORTS.map((s) => (
            <Link key={s.key} to="/lab/sport/$sport" params={{ sport: s.key }} search={{ tab }} className={`flex h-8 shrink-0 items-center rounded-full border px-3 text-[11px] font-semibold ${s.key === sport ? "border-lab bg-lab text-background" : "border-border bg-surface-2 text-muted-foreground"}`}>{s.label}</Link>
          ))}
        </>
      }
    >
      {(leagues.data?.length ?? 0) > 0 && (
        <div className="-mx-3 mb-2 flex items-center gap-1.5 overflow-x-auto px-3">
          <span className="shrink-0 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">Scoring</span>
          <Chip active={!leagueId} onClick={() => pickLeague(null)}>Default</Chip>
          {leagues.data!.map((l) => <Chip key={l.id} active={leagueId === l.id} onClick={() => pickLeague(l.id)}>{l.name}</Chip>)}
        </div>
      )}
      <div className="-mx-3 mb-3 flex gap-1.5 overflow-x-auto px-3">
        {TABS.filter((t) => (!NBA_ONLY.includes(t) || sport === "nba") && !(sport === "ncaaf" && NOT_COLLEGE.includes(t)) && (t !== "backups" || BACKUP_SPORTS.includes(sport))).map((t) => (
          <Chip key={t} active={tab === t} onClick={() => void navigate({ search: (prev) => ({ ...prev, tab: t }) })}>{TAB_LABEL[t]}</Chip>
        ))}
      </div>
      {q.isLoading ? <Loading /> : q.error || !q.data ? <Empty>Couldn't load {label.toLowerCase()} players right now.</Empty> : (
        <>
          {q.data.players.length > 0 && !q.data.players.some((p) => p.next) && !(q.data.schedule ?? []).some((t) => t.games14 > 0) ? (
            <Note tone="info">No {label.toLowerCase()} games in the next two weeks. Rankings, trade values and buy/sell use last season until this one has games; the schedule, matchup and start/sit tools fill in once games are back.</Note>
          ) : null}
          {tab === "rankings" && <Rankings d={q.data} highlight={player} />}
          {tab === "schedule" && <Schedule d={q.data} />}
          {tab === "matchups" && <Matchups d={q.data} />}
          {tab === "opportunity" && <Opportunity d={q.data} />}
          {tab === "backups" && <Backups d={q.data} />}
          {tab === "buy-sell" && <BuySell d={q.data} />}
          {tab === "analytics" && (sport === "nba" ? <BasketballAnalytics data={q.data} /> : <Empty>Basketball analytics are available in the Basketball Lab.</Empty>)}
          {tab === "pickups" && <Pickups d={q.data} />}
          {tab === "trade" && <Trade d={q.data} />}
          {tab === "start-sit" && <StartSit d={q.data} />}
          {tab === "trends" && <Trends d={q.data} />}
          {tab === "leaders" && <Leaders d={q.data} />}
        </>
      )}
    </ToolPage>
  );
}

function Row({ p, sport, right, sub, highlight }: { p: LabDailyPlayer; sport: LabDailySport; right?: React.ReactNode; sub?: React.ReactNode; highlight?: boolean }) {
  return (
    <Link
      to="/live/player/$sport/$playerId"
      params={{ sport, playerId: p.id }}
      search={{ date: undefined }}
      className={`flex items-center gap-2.5 px-2.5 py-2 ${highlight ? "bg-lab/15" : ""}`}
    >
      {p.headshot ? <img decoding="async" src={p.headshot} alt="" loading="lazy" className="h-9 w-9 shrink-0 rounded-full bg-surface-2 object-cover" /> : <span className="h-9 w-9 shrink-0 rounded-full bg-surface-2" />}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-[13px] font-semibold">{p.name}</span>
          {p.injury && <span className={`shrink-0 rounded px-1 text-[9px] font-bold uppercase ${isHurtOut(p.injury) ? "bg-destructive/15 text-destructive" : "bg-warning/15 text-warning"}`}>{p.injury.slice(0, 12)}</span>}
        </span>
        <span className="block truncate text-[11px] text-muted-foreground">{[p.pos.join("/"), p.team, sub].filter(Boolean).join(" · ")}</span>
      </span>
      {right}
    </Link>
  );
}

const Num = ({ v, label }: { v: number | null | string; label: string }) => (
  <span className="shrink-0 text-right">
    <span className="block font-display text-base leading-none tabular-nums">{v ?? "—"}</span>
    <span className="block text-[9px] uppercase text-muted-foreground">{label}</span>
  </span>
);

function usePos(d: LabDaily) {
  const [pos, setPos] = useState("ALL");
  const chips = (
    <div className="-mx-3 mb-2 flex gap-1.5 overflow-x-auto px-3">
      {["ALL", ...d.positions].map((o) => <Chip key={o} active={pos === o} onClick={() => setPos(o)}>{o}</Chip>)}
    </div>
  );
  const keep = (p: LabDailyPlayer) => pos === "ALL" || p.pos.includes(pos);
  return { pos, chips, keep };
}

function Rankings({ d, highlight }: { d: LabDaily; highlight?: string | undefined }) {
  const { pos, chips, keep } = usePos(d);
  const [n, setN] = useState(60);
  const nba = d.sport === "nba";
  const list = d.players.filter(keep);
  const idx = highlight ? list.findIndex((p) => p.id === highlight) : -1;
  const shown = list.slice(0, Math.max(n, idx + 5));
  const owned = (p: LabDailyPlayer) => (nba ? p.market?.owned : p.rostered) ?? null;
  return (
    <>
      {chips}
      <Card title={pos === "ALL" ? "Season value" : `${pos} rankings`} right={<span className="text-[10px] text-muted-foreground">{nba ? "proj pts/g · ESPN rank" : "proj pts/g · rostered"}</span>}>
        <div className="-mx-3 divide-y divide-border/60">
          {shown.map((p, i) => (
            <Row key={p.id} p={p} sport={d.sport} highlight={p.id === highlight}
              sub={[owned(p) != null ? `${owned(p)}% rostered` : "", nba && p.market?.adp ? `ADP ${p.market.adp}` : "", nba && pos === "ALL" && p.posRanks ? Object.entries(p.posRanks).map(([k, v]) => `${k}${v}`).join(" · ") : ""].filter(Boolean).join(" · ") || undefined}
              right={<span className="flex items-center gap-3">
                {nba && p.market?.rank ? <Num v={`#${p.market.rank}`} label="ESPN" /> : null}
                <Num v={p.proj} label="proj/g" />
                <span className="w-7 text-right font-display text-lg text-muted-foreground">{pos === "ALL" ? i + 1 : p.posRanks?.[pos] ?? i + 1}</span>
              </span>} />
          ))}
        </div>
        {list.length > shown.length && <button type="button" onClick={() => setN(n + 60)} className="mt-2 w-full rounded-lg bg-surface-2 py-2 text-[12px] font-semibold">Show more</button>}
      </Card>
      <p className="mt-2 text-[10px] text-muted-foreground">{nba ? "Ranked by season value: per-game projection, with players listed Out kept at half value. A player ranks at every position he's eligible for (PF/C counts at both). ESPN = ESPN's player rater, for reference." : "Ranked by season value — per-game projection scaled by how often he actually plays, so a part-timer doesn't outrank an everyday starter."}</p>
    </>
  );
}

function Schedule({ d }: { d: LabDaily }) {
  const { chips, keep } = usePos(d);
  const [win, setWin] = useState<"7" | "14" | "po">("7");
  const sched = d.schedule ?? [];
  if (!sched.length) return <Empty>Schedule not loaded yet.</Empty>;
  if (win === "po") return <PlayoffSchedule d={d} setWin={setWin} />;
  const games = (p: LabDailyPlayer) => (win === "7" ? p.games7 : p.games14) ?? 0;
  const streamers = d.players.filter((p) => keep(p) && (p.market?.owned ?? p.rostered ?? 100) < 60).map((p) => ({ p, s: streamScore(p, games(p)) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 25);
  const dayList = win === "7" ? 7 : 14;
  const days = Array.from({ length: dayList }, (_, i) => { const dt = new Date(`${d.today ?? new Date().toISOString().slice(0, 10)}T12:00:00Z`); dt.setUTCDate(dt.getUTCDate() + i); return dt.toISOString().slice(0, 10); });
  return (
    <>
      <Segmented value={win} onChange={setWin} options={[{ value: "7", label: "Next 7 days" }, { value: "14", label: "Next 14 days" }, { value: "po", label: "Playoffs" }]} />
      <Card className="mt-3" title="Games by team" right={<span className="text-[10px] text-muted-foreground">most games first</span>}>
        <div className="-mx-1 overflow-x-auto">
          <table className="w-full text-[11px] tabular-nums">
            <thead><tr className="text-[9px] uppercase text-muted-foreground"><th className="px-1 text-left">Team</th><th className="px-1 text-right">G</th>{days.map((day) => <th key={day} className="px-0.5 text-center font-normal">{new Date(`${day}T12:00:00Z`).toLocaleDateString(undefined, { weekday: "narrow", timeZone: "UTC" })}</th>)}</tr></thead>
            <tbody>
              {[...sched].sort((a, b) => (win === "7" ? b.games7 - a.games7 : b.games14 - a.games14) || a.team.localeCompare(b.team)).map((t) => (
                <tr key={t.team} className="border-t border-border/50">
                  <td className="px-1 py-1 font-semibold">{t.team}</td>
                  <td className="px-1 text-right font-display text-sm">{win === "7" ? t.games7 : t.games14}</td>
                  {days.map((day) => { const g = t.days.find((x) => x.day === day); return <td key={day} className="px-0.5 text-center"><span className={`inline-block h-5 min-w-5 rounded px-0.5 text-[9px] leading-5 ${g ? (g.home ? "bg-lab/25 text-foreground" : "bg-surface-2 text-foreground") : "text-muted-foreground/40"}`}>{g ? g.opp.slice(0, 3) : "·"}</span></td>; })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-1 text-[10px] text-muted-foreground">Shaded = home game.</p>
      </Card>
      <StrengthOfSchedule d={d} days={win === "7" ? 7 : 14} />
      {chips}
      <Card title={`Best streamers · next ${win} days`} right={<span className="text-[10px] text-muted-foreground">under 60% rostered · proj × games</span>}>
        {streamers.length ? (
          <div className="-mx-3 divide-y divide-border/60">
            {streamers.map(({ p, s }) => <Row key={p.id} p={p} sport={d.sport} sub={`${games(p)} game${games(p) === 1 ? "" : "s"} · ${p.proj}/g${p.market?.owned != null ? ` · ${p.market.owned}% rostered` : ""}`} right={<Num v={s} label="total" />} />)}
          </div>
        ) : <Empty>No streamers at this position in the window.</Empty>}
      </Card>
    </>
  );
}

/** Strength of schedule: what each team's upcoming opponents give up to one position group. */
function StrengthOfSchedule({ d, days }: { d: LabDaily; days: number }) {
  const groups = dvpGroups(d.sport);
  const [picked, setPicked] = useState(groups[0]!.key);
  const group = groups.some((g) => g.key === picked) ? picked : groups[0]!.key;
  if (!(d.dvp ?? []).length) return null;
  const rows = scheduleStrength(d.schedule ?? [], d.dvp ?? [], group, days, d.today ?? new Date().toISOString().slice(0, 10)).filter((r) => r.games > 0);
  if (!rows.length) return null;
  const pct = (e: number | null) => (e == null ? "—" : `${e >= 1 ? "+" : ""}${Math.round((e - 1) * 100)}%`);
  return (
    <Card className="mt-3" title={`Strength of schedule · next ${days} days`} right={<span className="text-[10px] text-muted-foreground">easiest first</span>}>
      <div className="-mx-1 mb-2 flex gap-1.5 overflow-x-auto px-1">
        {groups.map((g) => <Chip key={g.key} active={group === g.key} onClick={() => setPicked(g.key)}>{g.label}</Chip>)}
      </div>
      <div className="space-y-1">
        {rows.slice(0, 32).map((r) => (
          <div key={r.team} className="flex items-center justify-between gap-2 rounded-lg bg-surface-2 px-2.5 py-1.5 text-[12px]">
            <span className="min-w-0"><span className="font-semibold">{r.team}</span><span className="ml-1.5 truncate text-[10px] text-muted-foreground">{r.opps.slice(0, 5).join(" ")}{r.opps.length > 5 ? " …" : ""}</span></span>
            <span className="shrink-0 tabular-nums"><span className="text-muted-foreground">{r.games}g · </span><span className={r.ease != null && r.ease >= 1.04 ? "font-semibold text-success" : r.ease != null && r.ease <= 0.96 ? "font-semibold text-destructive" : ""}>{pct(r.ease)}</span></span>
          </div>
        ))}
      </div>
      <p className="mt-1 text-[10px] text-muted-foreground">How much more (or less) the opponents give up to {groups.find((g) => g.key === group)?.plural} than an average team, over the last 30 days. Combine with games played: more games against soft opponents wins weeks.</p>
    </Card>
  );
}

/** Backup goalies and next-in-line closers. */
function Backups({ d }: { d: LabDaily }) {
  const rooms = depthRooms(d.players, d.sport);
  const own = (p: LabDailyPlayer) => p.market?.owned ?? p.rostered;
  if (!rooms.length) return <Empty>{d.sport === "nhl" ? "Goalie depth fills in once teams have played a few games." : "Bullpen roles fill in once relievers have saves and holds."}</Empty>;
  return (
    <>
      <p className="mb-2 text-[11px] text-muted-foreground">{d.sport === "nhl" ? "Each team's goalies, starter first, with their share of the team's goalie games. When the starter is hurt, the backup gets the starts — teams with an opening are listed first." : "Each bullpen's closer and who's next in line (most saves, then holds). A next-in-line reliever is the cheapest way to get saves when a closer struggles or gets hurt."}</p>
      <div className="space-y-2">
        {rooms.map((r) => (
          <Card key={r.team} title={r.team} right={r.opening ? <span className="rounded bg-success/15 px-1.5 text-[10px] font-bold uppercase text-success">Opening</span> : undefined}>
            <div className="-mx-3 divide-y divide-border/60">
              {r.players.map(({ p, role, share }) => (
                <Row key={p.id} p={p} sport={d.sport} sub={[role, share != null ? `${share}% of starts` : "", d.sport === "mlb" ? `${(p.stats["sv"] ?? 0).toFixed(2)} SV · ${(p.stats["hld"] ?? 0).toFixed(2)} HLD per game` : "", own(p) != null ? `${own(p)}% rostered` : ""].filter(Boolean).join(" · ")} right={<Num v={p.proj} label="proj/g" />} />
              ))}
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}

function PlayoffSchedule({ d, setWin }: { d: LabDaily; setWin: (v: "7" | "14" | "po") => void }) {
  const { chips, keep } = usePos(d);
  const po = d.playoffs;
  const teams = Object.entries(po?.byTeam ?? {}).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const best = d.players.filter((p) => keep(p) && !isHurtOut(p.injury) && (p.playoffGames ?? 0) > 0).map((p) => ({ p, total: Math.round(p.proj * (p.playoffGames ?? 0)) })).sort((a, b) => b.total - a.total).slice(0, 40);
  return (
    <>
      <Segmented<"7" | "14" | "po"> value="po" onChange={setWin} options={[{ value: "7", label: "Next 7 days" }, { value: "14", label: "Next 14 days" }, { value: "po", label: "Playoffs" }]} />
      {!po?.from || !teams.length ? <Empty>The full season schedule isn't loaded yet — it fills in on the next nightly refresh.</Empty> : (
        <>
          <Card className="mt-3" title={po.label} right={<span className="text-[10px] text-muted-foreground">{po.from} → {po.to}</span>}>
            <div className="grid grid-cols-3 gap-1.5 text-[12px] tabular-nums sm:grid-cols-5">
              {teams.map(([team, n]) => (
                <div key={team} className={`flex items-center justify-between rounded-lg px-2 py-1 ${n >= (teams[0]?.[1] ?? 0) ? "bg-success/15" : n <= (teams[teams.length - 1]?.[1] ?? 0) ? "bg-destructive/10" : "bg-surface-2"}`}>
                  <span className="font-semibold">{team}</span><span className="font-display">{n}</span>
                </div>
              ))}
            </div>
            <p className="mt-1 text-[10px] text-muted-foreground">Games each team plays in the window. {d.scoringFrom ? "" : "Pick your league under Scoring to use your exact playoff weeks."}</p>
          </Card>
          {chips}
          <Card title="Best playoff schedules" right={<span className="text-[10px] text-muted-foreground">proj × playoff games</span>}>
            <div className="-mx-3 divide-y divide-border/60">
              {best.map(({ p, total }) => <Row key={p.id} p={p} sport={d.sport} sub={`${p.playoffGames} games · ${p.proj}/g`} right={<Num v={total} label="total" />} />)}
            </div>
          </Card>
        </>
      )}
    </>
  );
}

function Matchups({ d }: { d: LabDaily }) {
  const dvp = d.dvp ?? [];
  const groups = dvpGroups(d.sport);
  const [picked, setGroup] = useState<string>(groups[0]!.key);
  const group = groups.some((g) => g.key === picked) ? picked : groups[0]!.key;
  const meta = groups.find((g) => g.key === group)!;
  if (!dvp.length) return <Empty>Points allowed needs a few weeks of box scores.</Empty>;
  const rows = [...dvp].filter((t) => t.allowed[group]).sort((a, b) => (b.allowed[group]?.perGame ?? 0) - (a.allowed[group]?.perGame ?? 0));
  const byTeam = new Map(dvp.map((t) => [t.team, t]));
  const today = d.today ?? "";
  const playing = d.players.filter((p) => p.next && p.next.date.slice(0, 10) === today && !isHurtOut(p.injury)).map((p) => {
    const g = dvpGroup(p.pos, d.sport);
    const a = byTeam.get(p.next!.opp)?.allowed[g];
    return { p, g, a };
  }).filter((x) => x.a && x.a.games >= 4);
  const best = [...playing].sort((a, b) => a.a!.rank - b.a!.rank).slice(0, 12);
  const worst = [...playing].sort((a, b) => b.a!.rank - a.a!.rank).slice(0, 12);
  return (
    <>
      <div className="-mx-3 mb-2 flex gap-1.5 overflow-x-auto px-3">
        {groups.map((g) => <Chip key={g.key} active={group === g.key} onClick={() => setGroup(g.key)}>{g.label}</Chip>)}
      </div>
      <Card title={`Fantasy points allowed to ${meta.plural}`} right={<span className="text-[10px] text-muted-foreground">last 30 days · per game</span>}>
        <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-[12px] tabular-nums">
          {rows.map((t) => (
            <div key={t.team} className="flex items-center justify-between border-b border-border/40 py-1">
              <span><span className="mr-1.5 text-[10px] text-muted-foreground">{t.allowed[group]!.rank}</span><span className="font-semibold">{t.team}</span></span>
              <span className={t.allowed[group]!.rank <= 8 ? "text-success" : t.allowed[group]!.rank > rows.length - 8 ? "text-destructive" : ""}>{t.allowed[group]!.perGame}</span>
            </div>
          ))}
        </div>
        <p className="mt-1 text-[10px] text-muted-foreground">1 = gives up the most (best matchup). {meta.hint}</p>
      </Card>
      {best.length > 0 && (
        <Card className="mt-3" title="Best matchups today">
          <div className="-mx-3 divide-y divide-border/60">
            {best.map(({ p, a }) => <Row key={p.id} p={p} sport={d.sport} sub={`${p.next!.home ? "vs" : "@"} ${p.next!.opp} · allows #${a!.rank} to ${dvpGroup(p.pos, d.sport)}`} right={<Num v={p.proj} label="proj/g" />} />)}
          </div>
        </Card>
      )}
      {worst.length > 0 && (
        <Card className="mt-3" title="Toughest matchups today">
          <div className="-mx-3 divide-y divide-border/60">
            {worst.map(({ p, a }) => <Row key={p.id} p={p} sport={d.sport} sub={`${p.next!.home ? "vs" : "@"} ${p.next!.opp} · allows #${a!.rank} to ${dvpGroup(p.pos, d.sport)}`} right={<Num v={p.proj} label="proj/g" />} />)}
          </div>
        </Card>
      )}
    </>
  );
}

function Opportunity({ d }: { d: LabDaily }) {
  const outs = d.outByTeam ?? [];
  const jump = usageJump(d.sport);
  const minutesUp = d.players.filter((p) => p.use && p.use.before != null && p.use.now - p.use.before >= jump && !isHurtOut(p.injury)).map((p) => ({ p, delta: Math.round((p.use!.now - p.use!.before!) * 10) / 10 })).sort((a, b) => b.delta - a.delta).slice(0, 20);
  const floor = d.sport === "nba" ? 10 : 1.5;
  const beneficiaries = outs.flatMap((t) => d.players.filter((p) => p.team === t.team && !isHurtOut(p.injury) && (p.market?.owned ?? p.rostered ?? 100) < 70 && p.proj >= floor).sort((a, b) => b.proj - a.proj).slice(0, 2).map((p) => ({ p, t }))).slice(0, 20);
  const unit = (p: LabDailyPlayer) => (d.sport === "mlb" ? (usageLabel("mlb", p) === "innings" ? "IP" : "PA") : d.sport === "nhl" ? "min TOI" : "min");
  return (
    <>
      <Card title={d.sport === "nba" ? "Teams missing rotation players" : "Teams missing regulars"} right={<span className="text-[10px] text-muted-foreground">{d.sport === "mlb" ? "most regulars out first" : "most minutes out first"}</span>}>
        {outs.length ? (
          <div className="space-y-1.5">
            {outs.slice(0, 16).map((t) => (
              <div key={t.team} className="rounded-lg bg-surface-2 px-2.5 py-1.5 text-[12px]">
                <span className="flex items-center justify-between"><span className="font-semibold">{t.team}</span><span className="text-[10px] text-muted-foreground">{d.sport === "mlb" ? `${t.out.length} out` : `${t.minutesOut} min/g out`}</span></span>
                <span className="block truncate text-[11px] text-muted-foreground">{t.out.map((o) => `${o.name} (${o.proj})`).join(", ")}</span>
              </div>
            ))}
          </div>
        ) : <Empty>{d.sport === "mlb" ? "No regulars on the IL right now." : "No regulars listed Out right now."}</Empty>}
      </Card>
      {beneficiaries.length > 0 && (
        <Card className="mt-3" title="Available players on those teams" right={<span className="text-[10px] text-muted-foreground">under 70% rostered</span>}>
          <div className="-mx-3 divide-y divide-border/60">
            {beneficiaries.map(({ p, t }) => <Row key={p.id} p={p} sport={d.sport} sub={`${t.team} missing ${t.out.map((o) => o.name.split(" ").slice(-1)[0]).slice(0, 2).join(", ")}`} right={<Num v={p.proj} label="proj/g" />} />)}
          </div>
        </Card>
      )}
      <Card className="mt-3" title={d.sport === "mlb" ? "Playing time going up" : d.sport === "nhl" ? "Ice time going up" : "Minutes going up"} right={<span className="text-[10px] text-muted-foreground">last 5 vs before</span>}>
        {minutesUp.length ? (
          <div className="-mx-3 divide-y divide-border/60">
            {minutesUp.map(({ p, delta }) => <Row key={p.id} p={p} sport={d.sport} sub={`${p.use!.before} → ${p.use!.now} ${unit(p)}${(p.market?.owned ?? p.rostered) != null ? ` · ${p.market?.owned ?? p.rostered}% rostered` : ""}`} right={<span className="flex items-center gap-0.5 text-[13px] font-bold text-success"><ArrowUpRight className="h-3.5 w-3.5" />{delta}</span>} />)}
          </div>
        ) : <Empty>No big playing-time changes in the last five games.</Empty>}
      </Card>
    </>
  );
}

function Pickups({ d }: { d: LabDaily }) {
  const { chips, keep } = usePos(d);
  if (d.taken) return <LeaguePickups d={d} chips={chips} keep={keep} />;
  const own = (p: LabDailyPlayer) => p.market?.owned ?? p.rostered;
  const free = d.players.filter((p) => keep(p) && own(p) != null && own(p)! < 50 && !isHurtOut(p.injury));
  const best = [...free].sort((a, b) => b.value - a.value).slice(0, 20);
  const rising = [...free].filter((p) => (p.change ?? 0) > 0).sort((a, b) => (b.change ?? 0) - (a.change ?? 0)).slice(0, 10);
  if (d.players.every((p) => own(p) == null)) return <Note tone="info">ESPN roster percentages aren't available for this sport right now, so pickups can't be sorted by availability.</Note>;
  return (
    <>
      {chips}
      <Card title="Best usually-available" right={<span className="text-[10px] text-muted-foreground">under 50% rostered on ESPN</span>}>
        {best.length ? (
          <div className="-mx-3 divide-y divide-border/60">
            {best.map((p) => <Row key={p.id} p={p} sport={d.sport} sub={`${own(p)}% rostered`} right={<Num v={p.proj} label="proj/g" />} />)}
          </div>
        ) : <Empty>No good adds at this position right now.</Empty>}
      </Card>
      {rising.length > 0 && (
        <Card title="Rising pickups" className="mt-3">
          <div className="-mx-3 divide-y divide-border/60">
            {rising.map((p) => <Row key={p.id} p={p} sport={d.sport} sub={`${own(p)}% rostered`} right={<span className="flex items-center gap-0.5 text-[12px] font-bold text-success"><ArrowUpRight className="h-3.5 w-3.5" />{p.change}%</span>} />)}
          </div>
        </Card>
      )}
    </>
  );
}

/** With a league picked: its actual free agents, best first, plus games left this week. */
function LeaguePickups({ d, chips, keep }: { d: LabDaily; chips: React.ReactNode; keep: (p: LabDailyPlayer) => boolean }) {
  const taken = new Set(d.taken ?? []);
  const today = d.today ?? new Date().toISOString().slice(0, 10);
  const end = d.weekEnd ?? leagueWeekEnd(null, today);
  const games = (p: LabDailyPlayer) => gamesLeftThisWeek(d.schedule?.find((t) => t.team === p.team)?.days, today, end);
  const free = d.players.filter((p) => keep(p) && !taken.has(p.id) && !isHurtOut(p.injury));
  const best = [...free].sort((a, b) => b.value - a.value).slice(0, 20);
  const thisWeek = [...free].map((p) => ({ p, w: weekScore(p, games(p)) })).filter((x) => x.w > 0).sort((a, b) => b.w - a.w).slice(0, 10);
  return (
    <>
      {chips}
      <Card title={`Free agents in ${d.scoringFrom?.name ?? "your league"}`} right={<span className="text-[10px] text-muted-foreground">not on any team</span>}>
        {best.length ? (
          <div className="-mx-3 divide-y divide-border/60">
            {best.map((p) => <Row key={p.id} p={p} sport={d.sport} sub={`${games(p)} game${games(p) === 1 ? "" : "s"} left this week`} right={<Num v={p.proj} label="proj/g" />} />)}
          </div>
        ) : <Empty>No free agents at this position worth a spot.</Empty>}
      </Card>
      {thisWeek.length > 0 && (
        <Card title="Best streams for the rest of this week" className="mt-3" right={<span className="text-[10px] text-muted-foreground">through {end.slice(5).replace("-", "/")}</span>}>
          <div className="-mx-3 divide-y divide-border/60">
            {thisWeek.map(({ p, w }) => <Row key={p.id} p={p} sport={d.sport} sub={`${games(p)} game${games(p) === 1 ? "" : "s"} left`} right={<Num v={w} label="pts left" />} />)}
          </div>
        </Card>
      )}
    </>
  );
}

function Picker({ d, onPick, exclude, label, from }: { d: LabDaily; onPick: (p: LabDailyPlayer) => void; exclude: Set<string>; label: string; from?: LabDailyPlayer[] | undefined }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const list = from ?? d.players;
  const hits = useMemo(() => {
    const s = q.trim().toLowerCase();
    // From a short list (your roster): show it all before typing.
    if (s.length < 2) return from ? list.filter((p) => !exclude.has(p.id)).slice(0, 20) : [];
    return list.filter((p) => !exclude.has(p.id) && p.name.toLowerCase().includes(s)).slice(0, 8);
  }, [q, list, exclude, from]);
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center justify-center gap-1 rounded-lg border border-dashed border-border py-2 text-[12px] font-semibold text-muted-foreground"><Plus className="h-3.5 w-3.5" />{label}</button>;
  return (
    <div className="rounded-lg border border-border bg-surface-1 p-2">
      <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search a player" className="h-9" />
      {hits.map((p) => (
        <button key={p.id} type="button" onClick={() => { onPick(p); setQ(""); setOpen(false); }} className="flex w-full items-center justify-between px-1 py-1.5 text-left text-[13px]">
          <span className="truncate">{p.name} <span className="text-muted-foreground">{p.pos.join("/")} · {p.team}</span></span>
          <span className="text-[11px] text-muted-foreground">#{p.rank}</span>
        </button>
      ))}
    </div>
  );
}

function Side({ d, title, list, set, exclude, nba = false, from }: { d: LabDaily; title: string; list: LabDailyPlayer[]; set: (l: LabDailyPlayer[]) => void; exclude: Set<string>; nba?: boolean; from?: LabDailyPlayer[] | undefined }) {
  return (
    <Card title={title}>
      <div className="space-y-1.5">
        {list.map((p) => (
          <div key={p.id} className="flex items-center gap-2 rounded-lg bg-surface-2 px-2 py-1.5">
            <span className="min-w-0 flex-1 truncate text-[12px] font-semibold">{p.name}</span>
            <span className="text-[11px] tabular-nums text-muted-foreground">{nba ? p.trade ?? 0 : p.value}</span>
            <button type="button" aria-label={`Remove ${p.name}`} onClick={() => set(list.filter((x) => x.id !== p.id))}><X className="h-3.5 w-3.5 text-muted-foreground" /></button>
          </div>
        ))}
        <Picker d={d} label={from ? "Add from my roster" : "Add player"} from={from} exclude={exclude} onPick={(p) => set([...list, p])} />
      </div>
    </Card>
  );
}

/** Players for ids kept in the link (unknown ids drop out). */
function useLinkedPlayers(d: LabDaily, key: "give" | "get" | "ss") {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const byId = useMemo(() => new Map(d.players.map((p) => [p.id, p])), [d.players]);
  const list = (search[key] ?? "").split(",").filter(Boolean).map((id) => byId.get(id)).filter((p): p is LabDailyPlayer => Boolean(p));
  const set = (next: LabDailyPlayer[]) => {
    const v = next.map((p) => p.id).join(",");
    void navigate({
      search: (prev) => {
        const out = { ...prev };
        if (v) out[key] = v;
        else delete out[key];
        return out;
      },
      replace: true,
    });
  };
  return [list, set] as const;
}

function Trade({ d }: { d: LabDaily }) {
  const [give, setGive] = useLinkedPlayers(d, "give");
  const [get, setGet] = useLinkedPlayers(d, "get");
  const exclude = new Set([...give, ...get].map((p) => p.id));
  const mineIds = new Set(d.mine ?? []);
  const myRoster = d.mine?.length ? d.players.filter((p) => mineIds.has(p.id)) : undefined;
  const theirs = d.mine?.length ? d.players.filter((p) => !mineIds.has(p.id)) : undefined;
  const ready = give.length > 0 && get.length > 0;
  // Every sport now carries trade value above the waiver line; older cached boards fall back to the simple score.
  const lined = d.players.some((p) => (p.trade ?? 0) > 0);
  if (lined) {
    // Same package math and verdict as the league Trade Calculator (trade-engine.readDeal), on per-week value above the waiver line.
    const deal = readDeal(give.map((p) => p.trade ?? 0), get.map((p) => p.trade ?? 0));
    const diff = Math.round((deal.sentB - deal.sentA) * 10) / 10;
    const tone = deal.verdict === "Fair" ? "ok" : deal.favors === "a" ? "good" : "bad";
    return (
      <>
        <div className="grid grid-cols-2 gap-2">
          <Side d={d} title="You give" list={give} set={setGive} exclude={exclude} nba={lined} from={myRoster} />
          <Side d={d} title="You get" list={get} set={setGet} exclude={exclude} nba={lined} from={theirs} />
        </div>
        {ready && (
          <div className="mt-3 space-y-3">
            <div className="h-2.5 overflow-hidden rounded-full bg-destructive/40"><div className="h-full bg-success" style={{ width: `${deal.share.a}%` }} /></div>
            <div className="grid grid-cols-3 gap-2">
              <BigStat label="Give value" value={deal.sentA} />
              <BigStat label="Get value" value={deal.sentB} />
              <BigStat label="Net / week" value={diff > 0 ? `+${diff}` : diff} tone={diff > 0 ? "good" : diff < 0 ? "bad" : undefined} />
            </div>
            <Verdict tone={tone} title={deal.verdict === "Fair" ? "Fair deal" : deal.favors === "a" ? `${deal.verdict} — you win this trade` : `${deal.verdict} — you give up more`}>
              Value = points per week above the best free player at his position{d.scoringFrom ? ` in ${d.scoringFrom.name}` : ""}; the best piece counts fully and extra pieces count in part, since lineup spots are limited. Players listed Out keep half their value.{d.sport === "mlb" ? " Starting pitchers count by their turns in the rotation." : d.sport === "nhl" ? " Goalies count by their share of starts." : ""}
            </Verdict>
          </div>
        )}
      </>
    );
  }
  const a = tradeScore(give, get);
  const b = tradeScore(get, give);
  const diff = Math.round((b.adjusted - a.adjusted) * 10) / 10;
  const total = Math.max(1, a.adjusted + b.adjusted);
  const pct = Math.round((b.adjusted / total) * 100);
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <Side d={d} title="You give" list={give} set={setGive} exclude={exclude} from={myRoster} />
        <Side d={d} title="You get" list={get} set={setGet} exclude={exclude} from={theirs} />
      </div>
      {ready && (
        <div className="mt-3 space-y-3">
          <div className="h-2.5 overflow-hidden rounded-full bg-destructive/40"><div className="h-full bg-success" style={{ width: `${pct}%` }} /></div>
          <div className="grid grid-cols-3 gap-2">
            <BigStat label="Give value" value={a.adjusted} />
            <BigStat label="Get value" value={b.adjusted} />
            <BigStat label="Net" value={diff > 0 ? `+${diff}` : diff} tone={diff > 0 ? "good" : diff < 0 ? "bad" : undefined} />
          </div>
          <Verdict tone={Math.abs(diff) < 1.5 ? "ok" : diff > 0 ? "good" : "bad"} title={Math.abs(diff) < 1.5 ? "Fair deal" : diff > 0 ? "You win this trade" : "You give up more"}>
            Two lesser players are worth less than one better one, since lineup spots are limited.
          </Verdict>
        </div>
      )}
    </>
  );
}

function BuySell({ d }: { d: LabDaily }) {
  const [kind, setKind] = useState<"buy" | "sell">("buy");
  const rows = buySellBoard(d.players, kind, d.sport);
  return (
    <>
      <Segmented value={kind} onChange={setKind} options={[{ value: "buy", label: "Buy low" }, { value: "sell", label: "Sell high" }]} />
      <Card className="mt-3" title={kind === "buy" ? "Under their projection lately" : "Running hot on a short sample"} right={<span className="text-[10px] text-muted-foreground">last 10 vs projection · schedule</span>}>
        {rows.length ? (
          <div className="-mx-3 divide-y divide-border/60">
            {rows.map(({ p, why }) => <Row key={p.id} p={p} sport={d.sport} sub={why} right={<span className="flex items-center gap-3"><Num v={p.trade ?? 0} label="trade/wk" />{p.market?.owned != null ? <Num v={`${p.market.owned}%`} label="rostered" /> : null}</span>} />)}
          </div>
        ) : <Empty>Nothing stands out right now.</Empty>}
      </Card>
      <p className="mt-2 text-[10px] text-muted-foreground">{kind === "buy" ? `Healthy players whose last 10 games sit 10%+ under their projection, ranked by the gap and games over the next two weeks. ${d.sport === "nba" ? "The projection already blends ESPN's season number with this season, so a gap here is a slump, not a role change." : "The projection blends the season with the last three weeks, so a gap here is a slump, not a role change."}` : `Players 12%+ over their projection on their last 10, ranked by the gap and a light upcoming schedule. Hot streaks fade; a role change shows up in ${d.sport === "mlb" ? "playing time" : d.sport === "nhl" ? "ice time" : "minutes"} (see Opportunity).`}</p>
    </>
  );
}

function StartSit({ d }: { d: LabDaily }) {
  const [list, setList] = useLinkedPlayers(d, "ss");
  // Weekly points leagues care about every game left this week; daily lineups care about the next one.
  const weekly = d.sport !== "ncaaf";
  const [mode, setMode] = useState<"week" | "next">(weekly ? "week" : "next");
  const today = d.today ?? new Date().toISOString().slice(0, 10);
  const end = d.weekEnd ?? leagueWeekEnd(null, today);
  const games = (p: LabDailyPlayer) => gamesLeftThisWeek(d.schedule?.find((t) => t.team === p.team)?.days, today, end);
  const scoreOf = (p: LabDailyPlayer) => (mode === "week" ? weekScore(p, games(p)) : startScore(p));
  const scored = list.map((p) => ({ p, s: scoreOf(p) })).sort((x, y) => y.s - x.s);
  const best = scored[0];
  const mineIds = new Set(d.mine ?? []);
  const myRoster = d.mine?.length ? d.players.filter((p) => mineIds.has(p.id)) : null;
  return (
    <>
      {weekly && d.schedule?.length ? <Segmented value={mode} onChange={setMode} options={[{ value: "week", label: `Rest of week (to ${end.slice(5).replace("-", "/")})` }, { value: "next", label: "Next game" }]} /> : null}
      {best && scored.length > 1 && (
        <Verdict tone={best.s > 0 ? "good" : "bad"} title={best.s > 0 ? `Start ${best.p.name}` : mode === "week" ? "Nobody here plays again this week" : "Nobody here plays soon"}>
          {best.s > 0
            ? mode === "week"
              ? `${best.s} projected pts over ${games(best.p)} game${games(best.p) === 1 ? "" : "s"} left this week${scored[1] ? ` vs ${scored[1].s} for ${scored[1].p.name} (${games(scored[1].p)} game${games(scored[1].p) === 1 ? "" : "s"})` : ""}.`
              : `${best.s} projected pts next game${best.p.next ? ` ${best.p.next.home ? "vs" : "@"} ${best.p.next.opp}` : ""}.`
            : mode === "week" ? "None of these players has a game left this fantasy week." : "None of these players has a game in the next two days."}
        </Verdict>
      )}
      <div className="mt-3 space-y-2">
        {scored.map(({ p, s }) => (
          <div key={p.id} className="flex items-center gap-2 rounded-xl border border-border bg-surface-1 px-2.5 py-2">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold">{p.name}</span>
              <span className="block truncate text-[11px] text-muted-foreground">
                {p.next ? `${p.next.home ? "vs" : "@"} ${p.next.opp} · ${new Date(p.next.date).toLocaleDateString(undefined, { weekday: "short", hour: "numeric", minute: "2-digit" })}` : "No game scheduled"}
                {p.injury ? ` · ${p.injury}` : ""}
              </span>
            </span>
            <Num v={s || "—"} label={mode === "week" ? `${games(p)} gm left` : "next game"} />
            <button type="button" aria-label={`Remove ${p.name}`} onClick={() => setList(list.filter((x) => x.id !== p.id))}><X className="h-4 w-4 text-muted-foreground" /></button>
          </div>
        ))}
        {list.length < 4 && <Picker d={d} label={list.length ? "Add another player" : "Add players to compare"} exclude={new Set(list.map((p) => p.id))} onPick={(p) => setList([...list, p])} />}
        {list.length < 4 && myRoster && <Picker d={d} label="Add from my roster" from={myRoster} exclude={new Set(list.map((p) => p.id))} onPick={(p) => setList([...list, p])} />}
      </div>
      <p className="mt-2 text-[10px] text-muted-foreground">Per game: projection (60%) blended with the last 5 games (40%); questionable tags trim it, ruled out scores zero. {mode === "week" ? `Rest of week multiplies that by games left through ${end.slice(5).replace("-", "/")}${d.weekEnd ? ` (${d.scoringFrom?.name ?? "your league"}'s week)` : " (Monday–Sunday)"}.` : "Next game counts only a game in the next two days."}</p>
    </>
  );
}

function Trends({ d }: { d: LabDaily }) {
  const [dir, setDir] = useState<"up" | "down">("up");
  const rows = trendBoard(d.players, dir);
  return (
    <>
      <Segmented value={dir} onChange={setDir} options={[{ value: "up", label: "Risers" }, { value: "down", label: "Fallers" }]} />
      <Card className="mt-3" title={dir === "up" ? "Last 5 games above season average" : "Last 5 games below season average"}>
        {rows.length ? (
          <div className="-mx-3 divide-y divide-border/60">
            {rows.map(({ p, diff }) => (
              <Row key={p.id} p={p} sport={d.sport} sub={`${p.season} season → ${p.last5} last 5`}
                right={<span className={`flex items-center gap-0.5 text-[13px] font-bold ${diff > 0 ? "text-success" : "text-destructive"}`}>{diff > 0 ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}{Math.abs(diff)}</span>} />
            ))}
          </div>
        ) : <Empty>Not enough recent games yet.</Empty>}
      </Card>
      <p className="mt-2 text-[10px] text-muted-foreground">Needs 3+ recent games. Injured players are left off fallers — a dip while hurt doesn't mean he lost his role.</p>
    </>
  );
}

function Leaders({ d }: { d: LabDaily }) {
  const keys = Object.keys(d.statLabels);
  const [stat, setStat] = useState(keys[0] ?? "");
  const lowerWins = stat === "to" || stat === "ga";
  const rows = d.players.filter((p) => p.gp >= 3 && typeof p.stats[stat] === "number").sort((a, b) => (lowerWins ? -1 : 1) * ((b.stats[stat] ?? 0) - (a.stats[stat] ?? 0))).slice(0, 30);
  return (
    <>
      <div className="-mx-3 mb-2 flex gap-1.5 overflow-x-auto px-3">
        {keys.map((k) => <Chip key={k} active={stat === k} onClick={() => setStat(k)}>{d.statLabels[k]}</Chip>)}
      </div>
      <Card title={`${d.statLabels[stat]} per game`}>
        <div className="-mx-3 divide-y divide-border/60">
          {rows.map((p) => <Row key={p.id} p={p} sport={d.sport} sub={`${p.gp} games`} right={<Num v={Math.round((p.stats[stat] ?? 0) * 100) / 100} label="per game" />} />)}
        </div>
      </Card>
    </>
  );
}
