import { useMemo, useRef, useState } from "react";
import { Copy, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import type { LabPlayer } from "@/lib/lab";
import type { LabIntel } from "@/lib/lab-boards";
import { buildForecasts, CALL_LABEL, forecastBoard, pickRating, pickTier, type EvidenceGroup, type Forecast, type ForecastCall } from "@/lib/prediction-engine";
import { forecastWriteup } from "@/lib/forecast-narrative";
import { PlayerPhoto } from "@/components/creator/player-photo";
import { Button } from "@/components/ui/button";

type Call = Exclude<ForecastCall, "hold">;
const CALLS: Call[] = ["breakout", "buy_low", "sell_high"];
const GROUPS: EvidenceGroup[] = ["Production", "Trend", "Usage", "Efficiency", "Advanced", "Context", "Game script", "Schedule"];

export function ForecastBoard({ players, intel, initialCall, dense = false, calls = CALLS }: { players: LabPlayer[]; intel: LabIntel | null; initialCall?: Call; dense?: boolean; calls?: Call[] }) {
  const [call, setCall] = useState<Call>(initialCall ?? calls[0]!), [pos, setPos] = useState("ALL"), [open, setOpen] = useState<string | null>(null);
  const all = useMemo(() => buildForecasts(players, intel), [players, intel]);
  const list = useMemo(() => forecastBoard(all, call, pos, dense ? 20 : 40), [all, call, pos, dense]);
  const selected = list.find((f) => f.id === open) ?? list[0] ?? null;
  if (!intel) return <p className="py-8 text-sm text-muted-foreground">Usage data is still loading.</p>;
  return <div className="space-y-3">
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Prediction type">{calls.length > 1 && calls.map((c) => <Button key={c} size="sm" variant={call === c ? "default" : "outline"} aria-pressed={call === c} onClick={() => { setCall(c); setOpen(null); }}>{CALL_LABEL[c]}</Button>)}<span className="mx-1 w-px bg-border" />{["ALL", "QB", "RB", "WR", "TE"].map((p) => <Button key={p} size="sm" variant={pos === p ? "secondary" : "ghost"} aria-pressed={pos === p} onClick={() => { setPos(p); setOpen(null); }}>{p}</Button>)}</div>
    {!list.length ? <p className="py-8 text-sm text-muted-foreground">No {CALL_LABEL[call].toLowerCase()} calls clear the bar right now.</p> :
      <div className="grid gap-3 lg:grid-cols-[minmax(0,340px)_minmax(0,1fr)]">
        <ol className="max-h-[70vh] divide-y divide-border overflow-y-auto rounded-md border border-border">{list.map((f, i) => { const rating = pickRating(f, call), tier = pickTier(rating), prev = i ? pickTier(pickRating(list[i - 1]!, call)) : null; return <li key={f.id}>{tier !== prev && <p className={`sticky top-0 z-10 bg-surface px-2 py-1 text-[10px] font-bold uppercase ${tier === "Best of the best" ? "text-dynasty" : tier === "Strong" ? "text-lab" : "text-muted-foreground"}`}>{tier} · {list.filter((x) => pickTier(pickRating(x, call)) === tier).length}</p>}<button type="button" onClick={() => setOpen(f.id)} aria-current={selected?.id === f.id} className={`flex w-full items-center gap-2 px-2 py-2 text-left ${selected?.id === f.id ? "bg-surface-2" : ""}`}><span className="w-5 text-xs tabular-nums text-muted-foreground">{i + 1}</span><PlayerPhoto player={f.player} className="h-9 w-9 shrink-0 rounded-full bg-surface-2" /><span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{f.player.name}</span><span className="block truncate text-[11px] text-muted-foreground">{f.pos} · {f.player.team} · {f.confidence}% sure</span></span><span className="text-right"><span className="block font-display text-xl tabular-nums text-lab">{rating}</span><span className="block text-[9px] uppercase text-muted-foreground">rating</span></span></button></li>; })}</ol>
        {selected && <ForecastDetail key={`${selected.id}:${call}`} f={selected} call={call} />}
      </div>}
    <p className="text-[11px] text-muted-foreground">Scores blend recent production, usage and its trend, points vs expected, efficiency, role, upcoming game script and schedule — each compared within the position. Missing feeds are skipped, never guessed. Rating = call score (70%) plus confidence (30%), so the best-backed options rank first. Projections are unchanged.</p>
  </div>;
}

export function ForecastDetail({ f, call }: { f: Forecast; call: Call }) {
  const [variant, setVariant] = useState(0);
  const used = useRef<string[]>([]);
  const w = useMemo(() => forecastWriteup(f, { call, variant, previous: used.current }), [f, call, variant]);
  const m = f.metrics;
  const stats: [string, string][] = ([
    ["Last 3 avg", m.recent], ["Season PPG", m.season], ["Expected", m.expected], [f.pos === "RB" ? "Opp share" : "Tgt share", m.shareNow === null ? null : `${m.shareNow}%`], ["Snaps", m.snapNow === null ? null : `${m.snapNow}%`], ["WOPR", m.wopr], ["aDOT", m.adot], ["EPA/play", m.epa], ["RZ touches", m.rz], ["TD % of pts", m.tdShare === null ? null : `${m.tdShare}%`],
  ] as [string, unknown][]).filter(([, v]) => v !== null && v !== undefined).map(([k, v]) => [k, String(v)]);
  async function copy() { try { await navigator.clipboard.writeText(w.full); toast.success("Summary copied"); } catch { toast.error("Couldn’t copy"); } }
  return <article className="min-w-0 space-y-4 rounded-md border border-border p-4">
    <header className="flex items-center gap-3"><PlayerPhoto player={f.player} className="h-14 w-14 shrink-0 rounded-full bg-surface-2" /><div className="min-w-0 flex-1"><p className="text-[11px] font-bold uppercase text-dynasty">{CALL_LABEL[call]} · {f.scores[call]}/100</p><h3 className="truncate text-xl font-semibold">{f.player.name}</h3><p className="text-xs text-muted-foreground">{f.pos} · {f.player.team} · {f.confidence}% confidence · {m.games} games sampled</p></div></header>
    <div className="grid grid-cols-3 gap-2">{CALLS.map((c) => <div key={c}><div className="flex justify-between text-[10px] uppercase text-muted-foreground"><span>{CALL_LABEL[c]}</span><span>{f.scores[c]}</span></div><div className="mt-1 h-1.5 rounded bg-surface-2"><div className={`h-1.5 rounded ${c === call ? "bg-lab" : "bg-muted-foreground"}`} style={{ width: `${f.scores[c]}%` }} /></div></div>)}</div>
    <section><div className="mb-2 flex items-center justify-between"><h4 className="text-xs font-bold uppercase text-lab">Summary</h4><div className="flex gap-1"><Button size="sm" variant="ghost" onClick={() => { used.current = [...used.current, w.full].slice(-30); setVariant((v) => v + 1); }}><RefreshCw className="h-3.5 w-3.5" />New take</Button><Button size="sm" variant="ghost" onClick={() => void copy()}><Copy className="h-3.5 w-3.5" />Copy</Button></div></div>
      <p className="text-sm font-semibold">{w.thesis}</p>{w.evidence.map((s, i) => <p key={i} className="mt-2 border-l-2 border-lab pl-3 text-sm">{s}</p>)}{w.counter && <p className="mt-2 border-l-2 border-warning pl-3 text-sm">{w.counter}</p>}{w.script && <p className="mt-2 text-sm text-muted-foreground">{w.script}</p>}<p className="mt-2 text-sm font-semibold text-dynasty">{w.action}</p></section>
    <section><h4 className="mb-2 text-xs font-bold uppercase text-lab">Key numbers</h4><div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{stats.map(([k, v]) => <div key={k} className="rounded bg-surface-2 p-2"><p className="font-display text-lg tabular-nums">{v}</p><p className="text-[10px] uppercase text-muted-foreground">{k}</p></div>)}</div></section>
    <section><h4 className="mb-2 text-xs font-bold uppercase text-lab">All evidence</h4><div className="space-y-2">{GROUPS.map((g) => { const items = f.evidence.filter((e) => e.group === g); if (!items.length) return null; return <div key={g}><p className="text-[10px] font-bold uppercase text-muted-foreground">{g}</p>{items.map((e) => { const pro = f.support.includes(e), con = f.against.includes(e); return <div key={e.key} className="flex items-start gap-2 py-1 text-xs"><span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${pro ? "bg-success" : con ? "bg-destructive" : "bg-muted-foreground"}`} /><span className="min-w-0 flex-1"><span className="font-semibold">{e.label}: {e.value}</span> <span className="text-muted-foreground">· {e.score}th pct. {e.detail}</span></span></div>; })}</div>; })}</div></section>
    {f.script.length > 0 && <section><h4 className="mb-2 text-xs font-bold uppercase text-lab">Next {f.script.length} weeks</h4><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{f.script.map((s) => <div key={s.week} className="rounded bg-surface-2 p-2 text-xs"><p className="font-semibold">W{s.week} {s.home ? "vs" : "@"} {s.opp}</p><p className="text-muted-foreground">{s.ease === null ? "Matchup —" : `${s.ease >= 0 ? "+" : ""}${s.ease}% pts allowed`}</p>{s.script && <p className="text-muted-foreground">{s.script === "shootout" ? "Shootout" : s.script === "leading" ? "Favored" : s.script === "trailing" ? "Underdog" : "Even"}{s.implied !== null ? ` · ${s.implied} implied` : ""}</p>}</div>)}</div></section>}
    {f.risks.length > 0 && <section><h4 className="mb-1 text-xs font-bold uppercase text-warning">Risks</h4>{f.risks.map((r) => <p key={r} className="text-xs text-muted-foreground">• {r}</p>)}</section>}
  </article>;
}
