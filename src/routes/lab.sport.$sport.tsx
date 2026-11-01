import { useMemo, useState } from "react";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowDownRight, ArrowUpRight, Plus, X } from "lucide-react";

import { getLabDailyData } from "@/lib/lab.functions";
import { LAB_DAILY_SPORTS, isHurtOut, isLabDailySport, startScore, tradeScore, trendBoard, type LabDaily, type LabDailyPlayer, type LabDailySport } from "@/lib/lab-daily";
import { BigStat, Card, Chip, Empty, Loading, Note, Segmented, ToolPage, Verdict } from "@/components/lab/lab-ui";
import { Input } from "@/components/ui/input";
import { BasketballAnalytics } from "@/components/lab/basketball-analytics";

const TABS = ["rankings", "analytics", "pickups", "trade", "start-sit", "trends", "leaders"] as const;
type Tab = (typeof TABS)[number];
const TAB_LABEL: Record<Tab, string> = { rankings: "Rankings", analytics: "Analytics", pickups: "Pickups", trade: "Trade", "start-sit": "Start/Sit", trends: "Trends", leaders: "Leaders" };

export const Route = createFileRoute("/lab/sport/$sport")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab; player?: string } => ({
    ...(TABS.includes(s["tab"] as Tab) ? { tab: s["tab"] as Tab } : {}),
    ...(typeof s["player"] === "string" ? { player: s["player"].replace(/\D/g, "").slice(0, 16) } : {}),
  }),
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
  const q = useQuery({ queryKey: ["lab", "daily", sport], queryFn: () => fn({ data: { sport } }), staleTime: 10 * 60_000 });
  const label = LAB_DAILY_SPORTS.find((s) => s.key === sport)?.label ?? "Sport";

  return (
    <ToolPage
      title={`${label} Lab`}
      blurb="Default points scoring. Values blend season averages with the last three weeks."
      chips={
        <>
          <Link to="/lab" className="flex h-8 shrink-0 items-center rounded-full border border-border bg-surface-2 px-3 text-[11px] font-semibold text-muted-foreground">Football</Link>
          {LAB_DAILY_SPORTS.map((s) => (
            <Link key={s.key} to="/lab/sport/$sport" params={{ sport: s.key }} search={{ tab }} className={`flex h-8 shrink-0 items-center rounded-full border px-3 text-[11px] font-semibold ${s.key === sport ? "border-lab bg-lab text-background" : "border-border bg-surface-2 text-muted-foreground"}`}>{s.label}</Link>
          ))}
        </>
      }
    >
      <div className="-mx-3 mb-3 flex gap-1.5 overflow-x-auto px-3">
        {TABS.filter((t) => t !== "analytics" || sport === "nba").map((t) => (
          <Chip key={t} active={tab === t} onClick={() => void navigate({ search: { tab: t } })}>{TAB_LABEL[t]}</Chip>
        ))}
      </div>
      {q.isLoading ? <Loading /> : q.error || !q.data ? <Empty>Couldn't load {label.toLowerCase()} players right now.</Empty> : (
        <>
          {tab === "rankings" && <Rankings d={q.data} highlight={player} />}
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
      {p.headshot ? <img src={p.headshot} alt="" loading="lazy" className="h-9 w-9 shrink-0 rounded-full bg-surface-2 object-cover" /> : <span className="h-9 w-9 shrink-0 rounded-full bg-surface-2" />}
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
  return { chips, keep };
}

function Rankings({ d, highlight }: { d: LabDaily; highlight?: string | undefined }) {
  const { chips, keep } = usePos(d);
  const [n, setN] = useState(60);
  const list = d.players.filter(keep);
  const idx = highlight ? list.findIndex((p) => p.id === highlight) : -1;
  const shown = list.slice(0, Math.max(n, idx + 5));
  return (
    <>
      {chips}
      <Card title="Season value" right={<span className="text-[10px] text-muted-foreground">proj pts/g · rostered</span>}>
        <div className="-mx-3 divide-y divide-border/60">
          {shown.map((p, i) => (
            <Row key={p.id} p={p} sport={d.sport} highlight={p.id === highlight} sub={p.rostered != null ? `${p.rostered}% rostered` : undefined}
              right={<span className="flex items-center gap-3"><Num v={p.proj} label="proj/g" /><span className="w-7 text-right font-display text-lg text-muted-foreground">{i + 1}</span></span>} />
          ))}
        </div>
        {list.length > shown.length && <button type="button" onClick={() => setN(n + 60)} className="mt-2 w-full rounded-lg bg-surface-2 py-2 text-[12px] font-semibold">Show more</button>}
      </Card>
      <p className="mt-2 text-[10px] text-muted-foreground">Ranked by season value — per-game projection scaled by how often he actually plays, so a part-timer doesn't outrank an everyday starter.</p>
    </>
  );
}

function Pickups({ d }: { d: LabDaily }) {
  const { chips, keep } = usePos(d);
  const free = d.players.filter((p) => keep(p) && p.rostered != null && p.rostered < 50 && !isHurtOut(p.injury));
  const best = [...free].sort((a, b) => b.value - a.value).slice(0, 20);
  const rising = [...free].filter((p) => (p.change ?? 0) > 0).sort((a, b) => (b.change ?? 0) - (a.change ?? 0)).slice(0, 10);
  if (d.players.every((p) => p.rostered == null)) return <Note tone="info">ESPN roster percentages aren't available for this sport right now, so pickups can't be sorted by availability.</Note>;
  return (
    <>
      {chips}
      <Card title="Best usually-available" right={<span className="text-[10px] text-muted-foreground">under 50% rostered on ESPN</span>}>
        {best.length ? (
          <div className="-mx-3 divide-y divide-border/60">
            {best.map((p) => <Row key={p.id} p={p} sport={d.sport} sub={`${p.rostered}% rostered`} right={<Num v={p.proj} label="proj/g" />} />)}
          </div>
        ) : <Empty>No good adds at this position right now.</Empty>}
      </Card>
      {rising.length > 0 && (
        <Card title="Rising pickups" className="mt-3">
          <div className="-mx-3 divide-y divide-border/60">
            {rising.map((p) => <Row key={p.id} p={p} sport={d.sport} sub={`${p.rostered}% rostered`} right={<span className="flex items-center gap-0.5 text-[12px] font-bold text-success"><ArrowUpRight className="h-3.5 w-3.5" />{p.change}%</span>} />)}
          </div>
        </Card>
      )}
    </>
  );
}

function Picker({ d, onPick, exclude, label }: { d: LabDaily; onPick: (p: LabDailyPlayer) => void; exclude: Set<string>; label: string }) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const hits = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (s.length < 2) return [];
    return d.players.filter((p) => !exclude.has(p.id) && p.name.toLowerCase().includes(s)).slice(0, 8);
  }, [q, d.players, exclude]);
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

function Side({ d, title, list, set, exclude }: { d: LabDaily; title: string; list: LabDailyPlayer[]; set: (l: LabDailyPlayer[]) => void; exclude: Set<string> }) {
  return (
    <Card title={title}>
      <div className="space-y-1.5">
        {list.map((p) => (
          <div key={p.id} className="flex items-center gap-2 rounded-lg bg-surface-2 px-2 py-1.5">
            <span className="min-w-0 flex-1 truncate text-[12px] font-semibold">{p.name}</span>
            <span className="text-[11px] tabular-nums text-muted-foreground">{p.value}</span>
            <button type="button" aria-label={`Remove ${p.name}`} onClick={() => set(list.filter((x) => x.id !== p.id))}><X className="h-3.5 w-3.5 text-muted-foreground" /></button>
          </div>
        ))}
        <Picker d={d} label="Add player" exclude={exclude} onPick={(p) => set([...list, p])} />
      </div>
    </Card>
  );
}

function Trade({ d }: { d: LabDaily }) {
  const [give, setGive] = useState<LabDailyPlayer[]>([]);
  const [get, setGet] = useState<LabDailyPlayer[]>([]);
  const exclude = new Set([...give, ...get].map((p) => p.id));
  const a = tradeScore(give, get);
  const b = tradeScore(get, give);
  const diff = Math.round((b.adjusted - a.adjusted) * 10) / 10;
  const total = Math.max(1, a.adjusted + b.adjusted);
  const pct = Math.round((b.adjusted / total) * 100);
  const ready = give.length > 0 && get.length > 0;
  return (
    <>
      <div className="grid grid-cols-2 gap-2">
        <Side d={d} title="You give" list={give} set={setGive} exclude={exclude} />
        <Side d={d} title="You get" list={get} set={setGet} exclude={exclude} />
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

function StartSit({ d }: { d: LabDaily }) {
  const [list, setList] = useState<LabDailyPlayer[]>([]);
  const scored = list.map((p) => ({ p, s: startScore(p) })).sort((x, y) => y.s - x.s);
  const best = scored[0];
  return (
    <>
      {best && scored.length > 1 && (
        <Verdict tone={best.s > 0 ? "good" : "bad"} title={best.s > 0 ? `Start ${best.p.name}` : "Nobody here plays soon"}>
          {best.s > 0 ? `${best.s} projected pts next game${best.p.next ? ` ${best.p.next.home ? "vs" : "@"} ${best.p.next.opp}` : ""}.` : "None of these players has a game in the next two days."}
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
            <Num v={s || "—"} label="next game" />
            <button type="button" aria-label={`Remove ${p.name}`} onClick={() => setList(list.filter((x) => x.id !== p.id))}><X className="h-4 w-4 text-muted-foreground" /></button>
          </div>
        ))}
        {list.length < 4 && <Picker d={d} label={list.length ? "Add another player" : "Add players to compare"} exclude={new Set(list.map((p) => p.id))} onPick={(p) => setList([...list, p])} />}
      </div>
      <p className="mt-2 text-[10px] text-muted-foreground">Blends projection (60%) with the last 5 games (40%); questionable tags trim it, ruled-out or no game scores zero.</p>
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
