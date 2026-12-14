import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Crosshair, Maximize2, X } from "lucide-react";
import { getBasketballAnalytics } from "@/lib/basketball-analytics.functions";
import { BASKETBALL_METRICS, basketballPercentile, basketballPoints, basketballValue, basketballWindow, metricCovered, type BasketballMetric, type BasketballHistory } from "@/lib/basketball-analytics";
import type { LabDaily } from "@/lib/lab-daily";
import { topGraphPoints } from "@/lib/lab-graphs";
import { AnalysisScatter } from "@/components/charts/analysis-scatter";
import { PercentileBar, TrendBars } from "@/components/charts/kit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { LoadingLine } from "@/components/loading";

const PRESETS: { label: string; x: BasketballMetric; y: BasketballMetric }[] = [
  { label: "Opportunity", x: "min", y: "fantasy" }, { label: "Scoring efficiency", x: "fga", y: "ts" },
  { label: "Playmaking", x: "ast", y: "to" }, { label: "Defensive production", x: "stl", y: "blk" },
];
const metric = (key: BasketballMetric) => BASKETBALL_METRICS.find((m) => m.key === key) ?? BASKETBALL_METRICS[0];
function Choice({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[] }) {
  return <label className="min-w-0 space-y-1 text-xs text-muted-foreground"><span>{label}</span><Select value={value} onValueChange={onChange}><SelectTrigger className="w-full text-xs"><SelectValue /></SelectTrigger><SelectContent>{options.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent></Select></label>;
}
export function BasketballAnalytics({ data }: { data: LabDaily }) {
  const fn = useServerFn(getBasketballAnalytics);
  const q = useQuery({ queryKey: ["lab", "basketball-analytics", "v1"], queryFn: () => fn(), staleTime: 15 * 60_000 });
  if (q.isPending) return <LoadingLine className="py-8 text-center text-sm text-muted-foreground">Loading recorded basketball games…</LoadingLine>;
  if (q.error || !q.data) return <div className="py-8 text-center"><p className="mb-3 text-sm text-muted-foreground">Couldn't load basketball game history.</p><Button variant="outline" onClick={() => void q.refetch()}>Try again</Button></div>;
  return <AnalyticsBoard data={data} history={q.data} />;
}
function AnalyticsBoard({ data, history }: { data: LabDaily; history: BasketballHistory }) {
  const [x, setX] = useState<BasketballMetric>("min"), [y, setY] = useState<BasketballMetric>("fantasy");
  const [weeks, setWeeks] = useState(0), [pos, setPos] = useState("ALL"), [minGames, setMinGames] = useState(3), [top, setTop] = useState(30);
  const [selected, setSelected] = useState<string | null>(null), [card, setCard] = useState<string | null>(null), [full, setFull] = useState(false), [search, setSearch] = useState("");
  const points = useMemo(() => basketballPoints(data.players, history, x, y, weeks, pos, minGames), [data, history, x, y, weeks, pos, minGames]);
  const shown = useMemo(() => topGraphPoints(points, top, selected), [points, top, selected]);
  const player = data.players.find((p) => p.id === selected);
  const detail = shown.find((p) => p.id === selected);
  const xm = metric(x), ym = metric(y);
  const selectedGames = basketballWindow(history.games[selected ?? ""] ?? [], history.through, weeks);
  const currentCard = data.players.find((p) => p.id === card);
  const cardGames = basketballWindow(history.games[card ?? ""] ?? [], history.through, weeks);
  const peers = data.players.filter((p) => currentCard && (pos === "ALL" ? p.pos.some((s) => currentCard.pos.includes(s)) : p.pos.includes(pos)));
  const windowLabel = weeks ? `Last ${weeks} weeks` : "Recorded season";
  const graph = <><p className="mb-1 text-xs text-muted-foreground">Vertical: {ym?.label} · {shown.length} players · {windowLabel}</p><AnalysisScatter points={shown} selectedId={selected} onSelect={setSelected} xLabel={xm?.label ?? x} yLabel={ym?.label ?? y} />{!shown.length && <p className="py-3 text-sm text-muted-foreground">No players meet this sample. Lower the minimum games or choose a wider window.</p>}</>;
  const playerLink = (id: string, name: string) => <Button variant="link" className="h-auto min-w-0 justify-start whitespace-normal p-0 text-left" onClick={() => setCard(id)}>{name}<ArrowUpRight /></Button>;
  return <div className="space-y-5">
    <section className="border-b border-border pb-4">
      <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase text-lab">Court intelligence</p><h2 className="mt-1 font-display text-2xl">Basketball, in context</h2></div><Crosshair className="h-6 w-6 shrink-0 text-chart-3" /></div>
      <div className="mt-3 flex flex-wrap gap-2">{PRESETS.map((p) => <Button key={p.label} size="sm" variant={x === p.x && y === p.y ? "default" : "outline"} onClick={() => { setX(p.x); setY(p.y); }}>{p.label}</Button>)}</div>
    </section>
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      <Choice label="Horizontal metric" value={x} onChange={(v) => setX(v as BasketballMetric)} options={BASKETBALL_METRICS.map((m) => ({ value: m.key, label: m.label }))} />
      <Choice label="Vertical metric" value={y} onChange={(v) => setY(v as BasketballMetric)} options={BASKETBALL_METRICS.map((m) => ({ value: m.key, label: m.label }))} />
      <Choice label="Sample window" value={String(weeks)} onChange={(v) => setWeeks(Number(v))} options={[{ value: "0", label: "Recorded season" }, { value: "3", label: "Last 3 weeks" }, { value: "5", label: "Last 5 weeks" }]} />
      <Choice label="Position" value={pos} onChange={(v) => { setPos(v); setSelected(null); }} options={["ALL", ...data.positions].map((v) => ({ value: v, label: v === "ALL" ? "All positions" : v }))} />
      <Choice label="Players shown" value={String(top)} onChange={(v) => setTop(Number(v))} options={[0, 12, 30, 50].map((v) => ({ value: String(v), label: v ? `Top ${v} by fantasy / game` : "All qualifying" }))} />
      <Choice label="Minimum paired games" value={String(minGames)} onChange={(v) => setMinGames(Number(v))} options={[1, 3, 5, 10].map((v) => ({ value: String(v), label: `${v} games` }))} />
    </div>
    <section><div className="mb-2 flex items-center justify-between gap-2"><h3 className="font-semibold">{xm?.label} × {ym?.label}</h3><Button variant="outline" size="icon" aria-label="Full screen basketball graph" title="Full screen" onClick={() => setFull(true)}><Maximize2 /></Button></div>{graph}
      {player && detail && <div className="mt-2 border-l-2 border-lab bg-surface-2 p-3"><div className="flex items-center gap-3">{player.headshot && <img loading="lazy" decoding="async" src={player.headshot} alt="" className="h-12 w-12 rounded-full object-cover" /> }<div className="min-w-0 flex-1">{playerLink(player.id, player.name)}<p className="text-xs text-muted-foreground">{player.pos.join("/")} · {player.team} · #{detail.rank} in this window</p></div><Button size="icon" variant="ghost" aria-label="Clear player spotlight" onClick={() => setSelected(null)}><X /></Button></div><p className="mt-2 text-sm">{xm?.label}: <b>{detail.x}</b> · {ym?.label}: <b>{detail.y}</b> · {detail.games} paired games</p>{top > 0 && (detail.rank ?? 0) > top && <p className="mt-1 text-xs text-muted-foreground">Pinned outside the top {top} for comparison.</p>}
      <h4 className="mt-4 text-xs font-semibold">Game-by-game · {ym?.label}</h4><TrendBars data={selectedGames.map((g) => ({ label: g.date.slice(5), value: basketballValue([g], y), tip: `${g.date} · ${g.opponent ?? "opponent unavailable"}` }))} average={detail.y} /></div>}
    </section>
    <section className="grid gap-3 border-y border-border py-4 sm:grid-cols-2">{[xm, ym].map((m, i) => <div key={i}><h3 className="text-sm font-semibold">{m?.label}</h3><p className="mt-1 text-xs leading-relaxed text-muted-foreground">{m?.definition}</p><p className="mt-2 text-xs leading-relaxed">{m?.read}</p></div>)}<p className="text-xs text-muted-foreground sm:col-span-2">Both axes use the exact same completed games. Top groups rank by default fantasy points per paired game in the selected window. Relationships are descriptive, not proof of cause.</p></section>
    <section><div className="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">Player explorer</h3><span className="text-xs text-muted-foreground">{points.length} qualifying</span></div><Input aria-label="Search basketball graph players" placeholder="Search a player or team" value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="mt-2 max-h-80 overflow-y-auto divide-y divide-border">{topGraphPoints(points, 0).filter((p) => `${p.name} ${p.team}`.toLowerCase().includes(search.toLowerCase())).map((p) => <div key={p.id} className={`flex items-center gap-3 py-3 ${p.id === selected ? "bg-lab/10" : ""}`}><span className="w-7 text-xs text-muted-foreground">{p.rank}</span><div className="min-w-0 flex-1">{playerLink(p.id, p.name)}<p className="text-xs text-muted-foreground">{p.team} · {p.games} games · {p.x} / {p.y}</p></div><Button variant="ghost" size="icon" aria-label={`Spotlight ${p.name}`} title={`Spotlight ${p.name}`} onClick={() => setSelected(p.id)}><Crosshair /></Button></div>)}</div>
    </section>
    <details className="border-t border-border pt-3 text-xs"><summary className="cursor-pointer font-semibold">Sources, sample coverage & unavailable metrics</summary><div className="mt-3 space-y-2 leading-relaxed text-muted-foreground"><p>ESPN completed box scores already recorded by BB Sports, {history.from}–{history.through}. Coverage varies by player; recorded season does not claim every game has been collected. No season-average fallback is mixed into these graphs.</p><p>Missing categories stay unavailable. Fantasy scoring is BB's default historical basketball scale, separate from league-specific rankings and projections.</p><p>Databallr DPM, RAPM, shot-quality ratings, true on/off and teammate with/without splits are not included: those require licensed models or reliable historical lineup and availability evidence. No missing teammate row is treated as proof they sat out.</p></div></details>
    <Sheet open={full} onOpenChange={setFull}><SheetContent side="bottom" className="h-[100dvh] overflow-y-auto px-4 pb-[max(env(safe-area-inset-bottom),24px)] pt-[max(env(safe-area-inset-top),32px)] [&>button]:top-[max(env(safe-area-inset-top),16px)] motion-reduce:transition-none"><div className="mx-auto max-w-4xl"><SheetTitle className="pr-8">{xm?.label} × {ym?.label}</SheetTitle><SheetDescription>{windowLabel} · {pos} · {shown.length} players</SheetDescription><div className="mt-5">{graph}</div>{detail && <p className="mt-4 text-sm font-semibold">{detail.name} · {detail.x} / {detail.y} · {detail.games} games</p>}<p className="mt-6 text-xs text-muted-foreground">BB Lab · Recorded NBA box scores · bbsports.app</p></div></SheetContent></Sheet>
    <Sheet open={Boolean(currentCard)} onOpenChange={(open) => { if (!open) setCard(null); }}><SheetContent side="bottom" className="max-h-[90dvh] overflow-y-auto pb-[max(env(safe-area-inset-bottom),24px)]"><SheetTitle className="pr-6">{currentCard?.name}</SheetTitle><SheetDescription>{currentCard?.team} · {currentCard?.pos.join("/")} · {windowLabel} · {cardGames.length} recorded games</SheetDescription>
      {currentCard && <><div className="mt-4 flex items-center gap-4">{currentCard.headshot && <img loading="lazy" decoding="async" src={currentCard.headshot} alt={currentCard.name} className="h-20 w-20 shrink-0 rounded-lg bg-surface-2 object-cover" />}<div><p className="text-xs text-muted-foreground">Historical fantasy / game</p><p className="font-display text-3xl">{basketballValue(cardGames.filter((g) => metricCovered(g, "fantasy")), "fantasy") ?? "—"}</p><p className="text-xs text-muted-foreground">{currentCard.injury || "No injury tag"}</p></div></div><h3 className="mb-3 mt-5 text-sm font-semibold">Position profile · {peers.length} possible peers</h3><div className="grid gap-3 sm:grid-cols-2">{BASKETBALL_METRICS.filter((m) => ["pts", "reb", "ast", "stl", "blk", "tpm", "ts", "to"].includes(m.key)).map((m) => {
        const sample = (id: string) => basketballWindow(history.games[id] ?? [], history.through, weeks).filter((g) => metricCovered(g, m.key));
        const val = (id: string) => { const gs = sample(id); return gs.length >= minGames ? basketballValue(gs, m.key) : null; };
        const value = val(currentCard.id);
        const values = peers.map((p) => val(p.id));
        return <PercentileBar key={m.key} label={m.label} pct={basketballPercentile(value, values, m.lower)} raw={value == null ? "Insufficient sample" : `${value}${m.key === "ts" ? "%" : ""} · ${values.filter((v) => v != null).length} peers`} barClass={m.key === "ts" ? "bg-chart-3" : "bg-lab"} />;
      })}</div><p className="mt-3 text-xs text-muted-foreground">Percentiles use qualified players sharing {pos === "ALL" ? currentCard.pos.join("/") : pos}, in this same window. Higher bars mean stronger production (fewer turnovers for TO), not overall player quality. Each metric needs {minGames} recorded games.</p><h3 className="mt-5 text-sm font-semibold">Recorded fantasy points by game</h3><TrendBars data={cardGames.map((g) => ({ label: g.date.slice(5), value: basketballValue([g], "fantasy"), tip: `${g.date} · ${g.opponent ?? "—"}` }))} /><Button asChild variant="outline" className="mt-4 w-full"><Link to="/live/player/$sport/$playerId" params={{ sport: "nba", playerId: currentCard.id }} search={{ date: undefined }}>Full player profile<ArrowUpRight /></Link></Button></>}
    </SheetContent></Sheet>
  </div>;
}