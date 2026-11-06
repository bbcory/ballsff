import { useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUpRight, Copy, ListFilter, RefreshCw, X } from "lucide-react";
import { toast } from "sonner";
import type { LabPlayer } from "@/lib/lab";
import type { LabIntel } from "@/lib/lab-boards";
import { buildForecasts, CALL_LABEL, FORECAST_DEPTH_LABEL, forecastBoard, pickRating, pickTier, type EvidenceGroup, type Forecast, type ForecastCall, type ForecastDepth, RELEVANCE_FLOORS } from "@/lib/prediction-engine";
import { forecastWriteup } from "@/lib/forecast-narrative";
import { getCallTrackRecord } from "@/lib/lab.functions";
import { CALL_RULE } from "@/lib/call-grades";
import { PlayerPhoto } from "@/components/creator/player-photo";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

type Call = Exclude<ForecastCall, "hold">;
const CALLS: Call[] = ["breakout", "buy_low", "sell_high"];
const GROUPS: EvidenceGroup[] = ["Production", "Trend", "Usage", "Efficiency", "Advanced", "Context", "Game script", "Schedule"];

export function ForecastBoard({ players, intel, initialCall, dense = false, calls = CALLS, onDraft }: { players: LabPlayer[]; intel: LabIntel | null; initialCall?: Call; dense?: boolean; calls?: Call[]; onDraft?: ((forecast: Forecast, call: Call) => void) | undefined }) {
  const [call, setCall] = useState<Call>(initialCall ?? calls[0] ?? "breakout");
  const [pos, setPos] = useState("ALL");
  const [open, setOpen] = useState<string | null>(null);
  const [depth, setDepth] = useState<ForecastDepth>("starter");
  const all = useMemo(() => buildForecasts(players, intel), [players, intel]);
  const list = useMemo(() => forecastBoard(all, call, pos, dense ? 20 : 40, depth), [all, call, pos, dense, depth]);
  const selected = list.find((f) => f.id === open) ?? null;
  const floors = RELEVANCE_FLOORS[depth];
  if (!intel) return <p className="py-8 text-sm text-muted-foreground">Usage data is still loading.</p>;
  return <div className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3 border-y border-border py-3">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Prediction type">{calls.length > 1 && calls.map((c) => <Button key={c} size="sm" variant={call === c ? "default" : "outline"} aria-pressed={call === c} onClick={() => { setCall(c); setOpen(null); }}>{CALL_LABEL[c]}</Button>)}</div>
      <div className="flex w-full flex-wrap items-center gap-1 sm:w-auto" role="group" aria-label="Player depth"><ListFilter className="h-4 w-4 shrink-0 text-muted-foreground" /><span className="mr-1 text-xs text-muted-foreground">Pull depth</span>{(["starter", "deeper", "sleeper"] as const).map(d => <Button key={d} size="sm" variant={depth === d ? "secondary" : "ghost"} aria-pressed={depth === d} onClick={() => { setDepth(d); setOpen(null); }}>{FORECAST_DEPTH_LABEL[d]}</Button>)}</div>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex gap-1" role="group" aria-label="Position">{["ALL", "QB", "RB", "WR", "TE"].map(p => <Button key={p} size="sm" variant={pos === p ? "secondary" : "ghost"} aria-pressed={pos === p} onClick={() => { setPos(p); setOpen(null); }}>{p}</Button>)}</div><span className="text-xs tabular-nums text-muted-foreground">{list.length} ranked picks · W{intel.week}</span></div>
    <p className="text-xs text-muted-foreground">{depth === "starter" ? "Established weekly options" : depth === "deeper" ? "Borderline starters and depth options" : "Lower-projected players with evidence-backed upside"} · {depth === "sleeper" && call === "breakout" ? "Projection or expected PPR floor" : "Projected points/week"}: QB {floors["QB"]}+ · RB {floors["RB"]}+ · WR {floors["WR"]}+ · TE {floors["TE"]}+{depth !== "starter" ? " · Below the next depth tier" : ""}</p>
    <CallTrack call={call} />
    {!list.length ? <p className="border-y border-border py-8 text-sm text-muted-foreground">No {CALL_LABEL[call].toLowerCase()} calls qualify as {FORECAST_DEPTH_LABEL[depth].toLowerCase()} right now.{call === "sell_high" ? " Sell-high picks still require existing starter value." : ""}</p> :
      <ol className="forecast-pick-list divide-y divide-border border-y border-border">{list.map((f, i) => {
        const rating = pickRating(f, call), tier = pickTier(rating), previous = list[i - 1];
        const prev = previous ? pickTier(pickRating(previous, call)) : null;
        return <li key={f.id}>{tier !== prev && <p className={`flex items-center justify-between bg-surface px-3 py-2 text-[10px] font-bold uppercase ${tier === "Best of the best" ? "text-dynasty" : tier === "Strong" ? "text-lab" : "text-muted-foreground"}`}><span>{tier}</span><span>{list.filter(x => pickTier(pickRating(x, call)) === tier).length} picks</span></p>}
          <Button variant="ghost" onClick={() => setOpen(f.id)} aria-label={`View ${f.player.name} analysis`} className="forecast-pick-row h-auto w-full justify-start gap-3 whitespace-normal rounded-none px-3 py-3 text-left">
            <span className="w-6 shrink-0 font-mono text-sm tabular-nums text-muted-foreground">{String(i + 1).padStart(2, "0")}</span><PlayerPhoto player={f.player} className="h-12 w-12 shrink-0 rounded-full bg-surface-2" />
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{f.player.name}</span><span className="mt-0.5 block text-[11px] text-muted-foreground">{f.pos} · {f.player.team} · {f.player.perWeek.toFixed(1)} proj/wk</span><span className="mt-1 hidden truncate text-xs text-muted-foreground sm:block">{f.support[0]?.detail ?? `${f.metrics.games} games of evidence`}</span></span>
            <span className="shrink-0 text-right"><span className="block font-mono text-xl font-bold tabular-nums text-lab">{rating}</span><span className="block text-[9px] uppercase text-muted-foreground">Rating</span></span><ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" />
          </Button></li>;
      })}</ol>}
    <Dialog open={Boolean(selected)} onOpenChange={value => { if (!value) setOpen(null); }}>
      <DialogContent className="creator-hub max-h-[90dvh] w-[calc(100%-1rem)] max-w-3xl overflow-y-auto overscroll-contain p-0 sm:rounded-md [&>button]:hidden">
        <div className="sticky top-0 z-10 border-b border-border bg-background px-4 py-4 pr-14"><Button variant="ghost" size="icon" aria-label="Close player analysis" className="absolute right-2 top-2" onClick={() => setOpen(null)}><X /></Button><DialogTitle className="text-sm">{selected?.player.name} · {CALL_LABEL[call]}</DialogTitle><DialogDescription className="mt-1 text-xs">{FORECAST_DEPTH_LABEL[depth]} · W{intel.week} · Evidence & outlook</DialogDescription></div>
        {selected && <>{onDraft && <div className="border-b border-border px-4 py-3"><Button onClick={() => { onDraft(selected, call); setOpen(null); }}><ArrowUpRight className="h-4 w-4" />Create post with this pick</Button></div>}<ForecastDetail key={`${selected.id}:${call}`} f={selected} call={call} /></>}
      </DialogContent>
    </Dialog>
    <p className="text-[11px] leading-relaxed text-muted-foreground">Rating blends call score (70%) and evidence confidence (30%). Missing feeds are skipped. Historical production and expected points use PPR; projections retain the selected scoring. Pull depth reflects current projected value, not prediction confidence.</p>
  </div>;
}

/** Season hit rate for this call type, graded against what actually happened. */
function CallTrack({ call }: { call: Call }) {
  const fn = useServerFn(getCallTrackRecord);
  const q = useQuery({ queryKey: ["lab", "call-track"], queryFn: () => fn(), staleTime: 30 * 60_000, retry: false });
  const s = q.data?.summary[call];
  if (!s) return null;
  if (!s.graded) return <p className="text-xs text-muted-foreground">Track record: {CALL_LABEL[call]} calls are saved every Tuesday and graded once players log games{s.pending ? ` · ${s.pending} waiting on games` : ""}.</p>;
  return <p className="text-xs text-muted-foreground"><span className="font-semibold text-foreground">{CALL_LABEL[call]} track record: {s.hitRate}%</span> · {s.hits} of {s.graded} hit this season{s.pending ? ` · ${s.pending} waiting on games` : ""}. {CALL_RULE[call]}</p>;
}

export function ForecastDetail({ f, call }: { f: Forecast; call: Call }) {
  const [variant, setVariant] = useState(0);
  const used = useRef<string[]>([]);
  const w = useMemo(() => forecastWriteup(f, { call, variant, previous: used.current }), [f, call, variant]);
  const m = f.metrics;
  const stats: [string, string][] = ([
    ["Last 3 PPR", m.recent], ["Season PPR", m.season], ["Expected PPR", m.expected], [f.pos === "RB" ? "Opp share" : "Tgt share", m.shareNow === null ? null : `${m.shareNow}%`], ["Snaps", m.snapNow === null ? null : `${m.snapNow}%`], ["WOPR", m.wopr], ["aDOT", m.adot], ["EPA/play", m.epa], ["RZ touches", m.rz], ["TD % of pts", m.tdShare === null ? null : `${m.tdShare}%`],
  ] as [string, unknown][]).filter(([, v]) => v !== null && v !== undefined).map(([k, v]) => [k, String(v)]);
  async function copy() { try { await navigator.clipboard.writeText(w.full); toast.success("Summary copied"); } catch { toast.error("Couldn’t copy"); } }
  return <article className="min-w-0 space-y-5 p-4 sm:p-6">
    <header className="flex items-center gap-3"><PlayerPhoto player={f.player} className="h-14 w-14 shrink-0 rounded-full bg-surface-2" /><div className="min-w-0 flex-1"><p className="text-[11px] font-bold uppercase text-dynasty">{CALL_LABEL[call]} · {f.scores[call]}/100</p><h3 className="truncate text-xl font-semibold">{f.player.name}</h3><p className="text-xs text-muted-foreground">{f.pos} · {f.player.team} · {f.confidence}% confidence · {m.games} games sampled</p></div></header>
    <div className="grid grid-cols-3 gap-2">{CALLS.map((c) => <div key={c}><div className="flex justify-between text-[10px] uppercase text-muted-foreground"><span>{CALL_LABEL[c]}</span><span>{f.scores[c]}</span></div><div className="mt-1 h-1.5 rounded bg-surface-2"><div className={`h-1.5 rounded ${c === call ? "bg-lab" : "bg-muted-foreground"}`} style={{ width: `${f.scores[c]}%` }} /></div></div>)}</div>
    <section><div className="mb-2 flex items-center justify-between"><h4 className="text-xs font-bold uppercase text-lab">Summary</h4><div className="flex gap-1"><Button size="sm" variant="ghost" onClick={() => { used.current = [...used.current, w.full].slice(-30); setVariant((v) => v + 1); }}><RefreshCw className="h-3.5 w-3.5" />New take</Button><Button size="sm" variant="ghost" onClick={() => void copy()}><Copy className="h-3.5 w-3.5" />Copy</Button></div></div>
      <p className="text-sm font-semibold">{w.thesis}</p>{w.evidence.map((s, i) => <p key={i} className="mt-2 border-l-2 border-lab pl-3 text-sm">{s}</p>)}{w.counter && <p className="mt-2 border-l-2 border-warning pl-3 text-sm">{w.counter}</p>}{w.script && <p className="mt-2 text-sm text-muted-foreground">{w.script}</p>}<p className="mt-2 text-sm font-semibold text-dynasty">{w.action}</p></section>
    <section><h4 className="mb-2 text-xs font-bold uppercase text-lab">Key numbers</h4><div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{stats.map(([k, v]) => <div key={k} className="rounded bg-surface-2 p-2"><p className="font-display text-lg tabular-nums">{v}</p><p className="text-[10px] uppercase text-muted-foreground">{k}</p></div>)}</div></section>
    <section><h4 className="mb-2 text-xs font-bold uppercase text-lab">All evidence</h4><div className="space-y-2">{GROUPS.map((g) => { const items = f.evidence.filter((e) => e.group === g); if (!items.length) return null; return <div key={g}><p className="text-[10px] font-bold uppercase text-muted-foreground">{g}</p>{items.map((e) => { const pro = f.support.includes(e), con = f.against.includes(e); return <div key={`${e.key}:${e.label}`} className="flex items-start gap-2 py-1 text-xs"><span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${pro ? "bg-success" : con ? "bg-destructive" : "bg-muted-foreground"}`} /><span className="min-w-0 flex-1"><span className="font-semibold">{e.label}: {e.value}</span> <span className="text-muted-foreground">· {e.scale === "context" ? `${e.score}/100 context signal` : `${e.score}th pct.`} {e.detail}</span></span></div>; })}</div>; })}</div></section>
    {f.script.length > 0 && <section><h4 className="mb-2 text-xs font-bold uppercase text-lab">Next {f.script.length} weeks</h4><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{f.script.map((s) => <div key={s.week} className="rounded bg-surface-2 p-2 text-xs"><p className="font-semibold">W{s.week} {s.home ? "vs" : "@"} {s.opp}</p><p className="text-muted-foreground">{s.ease === null ? "Matchup —" : `${s.ease >= 0 ? "+" : ""}${s.ease}% pts allowed`}</p>{s.script && <p className="text-muted-foreground">{s.script === "shootout" ? "Shootout" : s.script === "leading" ? "Favored" : s.script === "trailing" ? "Underdog" : "Even"}{s.implied !== null ? ` · ${s.implied} implied` : ""}</p>}</div>)}</div></section>}
    {f.risks.length > 0 && <section><h4 className="mb-1 text-xs font-bold uppercase text-warning">Risks</h4>{f.risks.map((r) => <p key={r} className="text-xs text-muted-foreground">• {r}</p>)}</section>}
  </article>;
}
