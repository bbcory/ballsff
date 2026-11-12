/**
 * ESPN trade check (admin → ESPN League Sync). Pick a season, run the check:
 * every trade ESPN knows about is listed as In the app or Missing, with where
 * it was found. Missing ones add in one tap (or all at once); anything ESPN
 * never logged can be typed in by hand. Trades added here (or duplicates) can
 * be removed again.
 */
import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { ArrowRight, Check, Plus, Search, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { askConfirm } from "@/components/confirm-host";
import { addHistoryTrade, auditEspnTradeHistory, removeHistoryTrade, searchHistoryTradePlayers } from "@/lib/league-history.functions";

type Audit = Awaited<ReturnType<typeof auditEspnTradeHistory>>;
type Mv = { player: string; from: number; to: number; name: string; pos: string };
const SOURCE_LABEL: Record<string, string> = { activity: "activity log", transactions: "transaction log", rosters: "roster changes" };

export function TradeCheck({ leagueId, seasons }: { leagueId: string; seasons: number[] }) {
  const qc = useQueryClient();
  const audit = useServerFn(auditEspnTradeHistory);
  const add = useServerFn(addHistoryTrade);
  const remove = useServerFn(removeHistoryTrade);
  const [season, setSeason] = useState<number | null>(seasons[seasons.length - 1] ?? null);
  const [result, setResult] = useState<Audit | null>(null);
  const [busy, setBusy] = useState(false);
  const [manual, setManual] = useState(false);
  useEffect(() => { setSeason(seasons[seasons.length - 1] ?? null); setResult(null); }, [leagueId, seasons.join()]);

  const team = (id: number) => result?.teams.find((t) => t.id === id)?.name ?? `Team ${id}`;
  const missing = result?.rows.filter((r) => r.status === "missing") ?? [];

  async function run() {
    setBusy(true);
    try { setResult(await audit({ data: { leagueId, season } })); } catch (e) { toast.error(e instanceof Error ? e.message : "Check failed"); } finally { setBusy(false); }
  }
  async function addOne(week: number, moves: Mv[], origin: "espn" | "manual") {
    await add({ data: { leagueId, season: result?.season ?? season ?? 0, week, moves: moves.map(({ player, from, to }) => ({ player, from, to })), origin } });
  }
  async function done(msg: string) { toast.success(msg); await qc.invalidateQueries({ queryKey: ["lore", leagueId] }); await run(); }

  return <section className="mt-3 space-y-3 rounded-lg border border-border p-3">
    <div>
      <p className="font-semibold">Trade check</p>
      <p className="text-xs text-muted-foreground">Compares every trade ESPN logged (activity log, transaction log and week-to-week roster changes) with the trades in the app. {result && !result.cookie ? "Save your ESPN cookies above if the league is private — ESPN hides its logs without them." : ""}</p>
    </div>
    <div className="flex flex-wrap gap-1.5">{seasons.map((s) => <button key={s} type="button" aria-pressed={season === s} onClick={() => { setSeason(s); setResult(null); }} className={`h-8 rounded-full border px-3 text-xs font-semibold ${season === s ? "border-dynasty bg-dynasty/10 text-dynasty" : "border-border"}`}>{s}</button>)}</div>
    <div className="flex flex-wrap gap-2">
      <Button disabled={busy || !season} onClick={() => void run()}>{busy ? "Checking ESPN…" : `Check ${season ?? ""} trades`}</Button>
      {missing.length > 1 && <Button variant="secondary" disabled={busy} onClick={async () => { setBusy(true); let n = 0; const errs: string[] = []; for (const r of missing) { try { await addOne(r.week, r.moves, "espn"); n++; } catch (e) { errs.push(e instanceof Error ? e.message : "failed"); } } setBusy(false); if (errs.length) toast.error(errs[0]!); await done(`${n} trade${n === 1 ? "" : "s"} added`); }}>Add all {missing.length} missing</Button>}
      <Button variant="outline" disabled={!result} onClick={() => setManual(!manual)}><Plus className="h-4 w-4" />Add one by hand</Button>
    </div>
    {result && <>
      <ul className="space-y-0.5 text-xs text-muted-foreground">{result.notes.map((n) => <li key={n.source}>{n.source}: {n.error ? <span className="text-warning">couldn't read ({n.error})</span> : `${n.found} trade${n.found === 1 ? "" : "s"}`}</li>)}</ul>
      <p className="text-sm"><b>{result.rows.length}</b> trades on ESPN · <b className="text-success">{result.rows.length - missing.length}</b> in the app · <b className={missing.length ? "text-destructive" : ""}>{missing.length}</b> missing</p>
      {manual && <ManualTrade leagueId={leagueId} season={result.season} teams={result.teams} onClose={() => setManual(false)} onSave={async (week, moves) => { await addOne(week, moves, "manual"); setManual(false); await done("Trade added"); }} />}
      <ol className="space-y-2">{result.rows.map((r) => <li key={r.key} className={`rounded-md border p-2.5 ${r.status === "missing" ? "border-destructive/50 bg-destructive/5" : "border-border"}`}>
        <div className="flex items-center gap-2 text-xs"><b>Week {r.week || "?"}</b>{r.at && <span className="text-muted-foreground">{new Date(r.at).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</span>}<span className="text-muted-foreground">· found in {r.sources.map((s) => SOURCE_LABEL[s]).join(", ")}</span>
          <span className="ml-auto">{r.status === "missing" ? <span className="font-bold text-destructive">Missing</span> : <span className="inline-flex items-center gap-1 font-bold text-success"><Check className="h-3.5 w-3.5" />In the app</span>}</span></div>
        <Sides moves={r.moves} team={team} />
        {r.status === "missing" && <Button size="sm" className="mt-2" disabled={busy} onClick={async () => { setBusy(true); try { await addOne(r.week, r.moves, "espn"); await done("Trade added"); } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't add it"); } finally { setBusy(false); } }}><Plus className="h-4 w-4" />Add to the app</Button>}
      </li>)}</ol>
      {result.extra.length > 0 && <div><p className="mt-2 text-sm font-semibold">In the app but not on ESPN</p><p className="text-xs text-muted-foreground">Typed by hand, made in the app, or a duplicate. Remove duplicates here.</p>
        <ol className="mt-2 space-y-2">{result.extra.map((e) => <li key={e.id} className="rounded-md border border-border p-2.5">
          <div className="flex items-center gap-2 text-xs"><b>Week {e.week || "?"}</b><span className="text-muted-foreground">· {e.source === "manual" ? "added by hand" : e.source === "espn" ? "from ESPN" : e.source === "history" ? "imported history" : "made in the app"}</span>
            {(e.source !== "app") && <button type="button" className="ml-auto inline-flex items-center gap-1 text-destructive" disabled={busy} onClick={async () => { if (!(await askConfirm({ title: "Remove this trade?", description: "It comes out of trade history and league stats. You can add it back from the check.", confirmLabel: "Remove", destructive: true }))) return; setBusy(true); try { await remove({ data: { leagueId, season: result.season, id: e.id } }); await done("Trade removed"); } catch (err) { toast.error(err instanceof Error ? err.message : "Couldn't remove it"); } finally { setBusy(false); } }}><Trash2 className="h-3.5 w-3.5" />Remove</button>}</div>
          <Sides moves={e.moves} team={team} />
        </li>)}</ol></div>}
    </>}
  </section>;
}

function Sides({ moves, team }: { moves: Mv[]; team: (id: number) => string }) {
  const teams = [...new Set(moves.map((m) => m.to))];
  return <div className="mt-1.5 grid gap-2" style={{ gridTemplateColumns: `repeat(${Math.min(teams.length, 3)}, minmax(0, 1fr))` }}>{teams.map((t) => <div key={t} className="min-w-0"><p className="truncate text-sm font-semibold">{team(t)} gets</p>{moves.filter((m) => m.to === t).map((m) => <p key={m.player} className="truncate text-xs text-muted-foreground">+ {m.name} <span className="opacity-70">{m.pos}</span> <span className="opacity-60">from {team(m.from)}</span></p>)}</div>)}</div>;
}

function ManualTrade({ leagueId, season, teams, onClose, onSave }: { leagueId: string; season: number; teams: { id: number; name: string }[]; onClose: () => void; onSave: (week: number, moves: Mv[]) => Promise<void> }) {
  const search = useServerFn(searchHistoryTradePlayers);
  const [week, setWeek] = useState(1);
  const [a, setA] = useState<number | null>(null), [b, setB] = useState<number | null>(null);
  const [aGets, setAGets] = useState<{ id: string; name: string; pos: string }[]>([]), [bGets, setBGets] = useState<{ id: string; name: string; pos: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const moves = useMemo<Mv[]>(() => a && b ? [...aGets.map((p) => ({ player: p.id, from: b, to: a, name: p.name, pos: p.pos })), ...bGets.map((p) => ({ player: p.id, from: a, to: b, name: p.name, pos: p.pos }))] : [], [a, b, aGets, bGets]);
  const ok = a && b && a !== b && aGets.length && bGets.length;
  const sel = (v: number | null, set: (n: number | null) => void, label: string) => <select aria-label={label} className="h-9 w-full rounded-md border border-border bg-background px-2 text-sm" value={v ?? ""} onChange={(e) => set(e.target.value ? Number(e.target.value) : null)}><option value="">{label}</option>{teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</select>;
  return <div className="space-y-2 rounded-md border border-dynasty/40 bg-dynasty/5 p-3">
    <div className="flex items-center justify-between"><p className="text-sm font-semibold">Add a {season} trade by hand</p><button type="button" aria-label="Close" onClick={onClose}><X className="h-4 w-4" /></button></div>
    <label className="flex items-center gap-2 text-sm">Week it took effect <input type="number" min={1} max={18} value={week} onChange={(e) => setWeek(Math.max(1, Math.min(18, Number(e.target.value) || 1)))} className="h-9 w-20 rounded-md border border-border bg-background px-2" /></label>
    <div className="grid grid-cols-2 gap-2">
      <div className="space-y-1.5">{sel(a, setA, "Team A")}<p className="text-xs font-semibold">Team A gets</p><Picker leagueId={leagueId} season={season} search={search} picked={aGets} onChange={setAGets} /></div>
      <div className="space-y-1.5">{sel(b, setB, "Team B")}<p className="text-xs font-semibold">Team B gets</p><Picker leagueId={leagueId} season={season} search={search} picked={bGets} onChange={setBGets} /></div>
    </div>
    <Button disabled={!ok || saving} onClick={async () => { setSaving(true); try { await onSave(week, moves); } catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't save"); } finally { setSaving(false); } }}><ArrowRight className="h-4 w-4" />Save trade</Button>
  </div>;
}

function Picker({ leagueId, season, search, picked, onChange }: { leagueId: string; season: number; search: ReturnType<typeof useServerFn<typeof searchHistoryTradePlayers>>; picked: { id: string; name: string; pos: string }[]; onChange: (p: { id: string; name: string; pos: string }[]) => void }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<{ id: string; name: string; pos: string }[]>([]);
  useEffect(() => {
    if (q.trim().length < 2) { setHits([]); return; }
    const t = window.setTimeout(() => { void search({ data: { leagueId, season, q } }).then(setHits).catch(() => setHits([])); }, 250);
    return () => window.clearTimeout(t);
  }, [q, leagueId, season, search]);
  return <div>
    {picked.map((p) => <span key={p.id} className="mb-1 mr-1 inline-flex items-center gap-1 rounded-full bg-surface px-2 py-0.5 text-xs">{p.name}<button type="button" aria-label={`Remove ${p.name}`} onClick={() => onChange(picked.filter((x) => x.id !== p.id))}><X className="h-3 w-3" /></button></span>)}
    <div className="relative"><Search className="absolute left-2 top-2.5 h-3.5 w-3.5 text-muted-foreground" /><input aria-label="Find a player" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Player name" className="h-9 w-full rounded-md border border-border bg-background pl-7 pr-2 text-sm" /></div>
    {hits.length > 0 && <ul className="mt-1 max-h-40 overflow-y-auto rounded-md border border-border bg-background">{hits.filter((h) => !picked.some((p) => p.id === h.id)).map((h) => <li key={h.id}><button type="button" className="w-full px-2 py-1.5 text-left text-xs hover:bg-surface" onClick={() => { onChange([...picked, h]); setQ(""); setHits([]); }}>{h.name} <span className="text-muted-foreground">{h.pos}</span></button></li>)}</ul>}
  </div>;
}
