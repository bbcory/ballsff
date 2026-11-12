/**
 * Trade list import (admin → ESPN League Sync). Loads the saved 2026 list
 * (copied from ESPN Recent Activity, "Trade Processed" only) or a pasted one,
 * shows every trade oldest first matched to the league's teams and players,
 * and imports the confirmed ones in that order. Players the match wasn't sure
 * of must be picked before importing; trades the app already has are skipped.
 */
import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { AlertTriangle, Check, ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";
import { askConfirm } from "@/components/confirm-host";
import { importTradeListFn, previewTradeListFn } from "@/lib/league-history.functions";
import { TRADE_LIST_2026 } from "@/lib/trade-list-2026";

import type { PreviewRow, TradeListPreview, TradeListResult } from "@/lib/trade-import";

type Preview = TradeListPreview;
type Row = PreviewRow;

export function TradeListImport({ leagueId }: { leagueId: string }) {
  const qc = useQueryClient();
  const preview = useServerFn(previewTradeListFn);
  const save = useServerFn(importTradeListFn);
  const [text, setText] = useState(TRADE_LIST_2026.trim());
  const [showText, setShowText] = useState(false);
  const [p, setP] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  /** Admin's picks for unsure players: `${line}:${side}:${i}` → player id. */
  const [picks, setPicks] = useState<Record<string, string>>({});
  const [skip, setSkip] = useState<Record<number, boolean>>({});
  const [keepOld, setKeepOld] = useState<Record<string, boolean>>({});

  const team = (id: string | null) => p?.teams.find((t) => t.id === id)?.name ?? "No match";
  const playerOf = (r: Row, si: number, gi: number) => picks[`${r.line}:${si}:${gi}`] ?? r.sides[si]!.gets[gi]!.playerId;
  const ready = (r: Row) => r.sides.every((s, si) => s.teamId && s.fromId && s.gets.every((g, gi) => playerOf(r, si, gi) && (g.sure || picks[`${r.line}:${si}:${gi}`])));
  const todo = useMemo(() => (p?.rows ?? []).filter((r) => !r.inApp && !skip[r.line] && !r.wrongSeason), [p, skip]);
  const blocked = todo.filter((r) => !ready(r));

  async function run() {
    setBusy(true);
    try { setP((await preview({ data: { leagueId, text } })) as Preview); setPicks({}); setSkip({}); setKeepOld({}); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't read the list"); }
    finally { setBusy(false); }
  }

  async function doImport() {
    if (!p || !todo.length || blocked.length) return;
    const replacing = todo.flatMap((r) => r.overlaps.filter((o) => o.canReplace && !keepOld[o.id]));
    if (!(await askConfirm({ title: `Import ${todo.length} trade${todo.length === 1 ? "" : "s"}?`, description: `They go into trade history oldest first${replacing.length ? `, replacing ${replacing.length} partial trade${replacing.length === 1 ? "" : "s"} the roster sync recorded` : ""}. Rosters don't change.`, confirmLabel: "Import" }))) return;
    setBusy(true);
    try {
      const rows = todo.map((r) => ({
        at: r.at, week: r.week,
        moves: r.sides.flatMap((s, si) => s.gets.map((_, gi) => ({ player: playerOf(r, si, gi)!, from: s.fromId!, to: s.teamId! }))),
        replace: r.overlaps.filter((o) => o.canReplace && !keepOld[o.id]).map((o) => o.id),
      }));
      const res = (await save({ data: { leagueId, rows } })) as TradeListResult;
      toast.success(`${res.added} added${res.skipped ? `, ${res.skipped} already there` : ""}${res.replaced ? `, ${res.replaced} replaced` : ""}${res.graded ? ` · ${res.graded} graded` : ""}`);
      await Promise.all([qc.invalidateQueries({ queryKey: ["lore", leagueId] }), qc.invalidateQueries({ queryKey: ["engine", "trade-history", leagueId] }), qc.invalidateQueries({ queryKey: ["engine", "trade-news", leagueId] })]);
      await run();
    } catch (e) { toast.error(e instanceof Error ? e.message : "Import failed"); }
    finally { setBusy(false); }
  }

  return <section className="mt-3 space-y-3 rounded-lg border border-border p-3">
    <div>
      <p className="font-semibold">Import a trade list</p>
      <p className="text-xs text-muted-foreground">The 2026 list is already filled in from your screen recordings (24 trades, "Trade Processed" entries only — ESPN's matching "Trade Accepted" entries are the same deals). Check the matches, then import. They go in oldest first so chained deals keep their order. Every imported trade gets a grade card in Trade HQ → History → Grades (dated the day it happened, no league news post) and is graded at-the-trade vs now in Trade history. Rosters don't change.</p>
    </div>
    <div className="flex flex-wrap gap-2">
      <Button disabled={busy || !text.trim()} onClick={() => void run()}><ListChecks className="h-4 w-4" />{busy && !p ? "Matching…" : p ? "Check again" : "Check the list"}</Button>
      <Button variant="outline" onClick={() => setShowText(!showText)}>{showText ? "Hide list" : "Edit list"}</Button>
      {p && todo.length > 0 && <Button variant="secondary" disabled={busy || blocked.length > 0} onClick={() => void doImport()}>Import {todo.length}</Button>}
    </div>
    {showText && <textarea aria-label="Trade list" value={text} onChange={(e) => setText(e.target.value)} rows={10} className="w-full rounded-md border border-border bg-background p-2 font-mono text-[11px]" />}
    {p && <>
      {p.errors.length > 0 && <ul className="space-y-0.5 text-xs text-destructive">{p.errors.map((e) => <li key={e}>{e}</li>)}</ul>}
      <p className="text-sm"><b>{p.rows.length}</b> trades · <b className="text-success">{p.rows.filter((r) => r.inApp).length}</b> already in the app · <b>{todo.length}</b> to import{blocked.length ? <> · <b className="text-destructive">{blocked.length}</b> need a pick</> : null}</p>
      <ol className="space-y-2">{p.rows.map((r, n) => <li key={r.line} className={`rounded-md border p-2.5 ${r.inApp ? "border-border opacity-70" : !ready(r) && !skip[r.line] ? "border-destructive/50 bg-destructive/5" : "border-border"}`}>
        <div className="flex items-center gap-2 text-xs">
          <b>#{n + 1}</b>
          <span>{new Date(r.at).toLocaleString("en-US", { timeZone: "America/New_York", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span>
          <span className="text-muted-foreground">· counts from Week {r.week}</span>
          <span className="ml-auto">{r.inApp ? <span className="inline-flex items-center gap-1 font-bold text-success"><Check className="h-3.5 w-3.5" />In the app</span> : r.wrongSeason ? <span className="text-warning">Other season</span> : <label className="inline-flex items-center gap-1"><input type="checkbox" checked={!skip[r.line]} onChange={(e) => setSkip({ ...skip, [r.line]: !e.target.checked })} />Import</label>}</span>
        </div>
        <div className="mt-1.5 grid grid-cols-2 gap-2">{r.sides.map((s, si) => <div key={si} className="min-w-0">
          <p className={`truncate text-sm font-semibold ${s.teamId ? "" : "text-destructive"}`}>{s.teamId ? team(s.teamId) : `${s.listed} (no team match)`} gets</p>
          {s.gets.map((g, gi) => {
            const k = `${r.line}:${si}:${gi}`;
            const chosen = playerOf(r, si, gi);
            return <div key={gi} className="text-xs">
              {g.sure && !picks[k] ? <p className="truncate">+ {g.matched?.name} <span className="text-muted-foreground">{g.matched?.team} {g.matched?.pos}</span></p>
                : <select aria-label={`Pick ${g.listed.name}`} value={chosen && (g.sure || picks[k]) ? chosen : ""} onChange={(e) => setPicks({ ...picks, [k]: e.target.value })} className="mt-0.5 h-8 w-full rounded border border-destructive/50 bg-background px-1 text-xs">
                  <option value="">Pick {g.listed.name} ({g.listed.team} {g.listed.pos})</option>
                  {g.options.map((o) => <option key={o.id} value={o.id}>{o.name} · {o.team || "FA"} {o.pos}</option>)}
                </select>}
              {g.note && <p className="flex items-center gap-1 text-[10px] text-warning"><AlertTriangle className="h-3 w-3" />{g.note}</p>}
            </div>;
          })}
        </div>)}</div>
        {!r.inApp && r.overlaps.length > 0 && <div className="mt-2 space-y-1 rounded bg-surface-2 p-2 text-[11px]">{r.overlaps.map((o) => <p key={o.id}>Overlaps a Week {o.week || "?"} trade {o.source === "espn" ? "the roster sync recorded" : o.source === "manual" ? "added by hand" : "made in the app"}. {o.canReplace ? <label className="ml-1 inline-flex items-center gap-1"><input type="checkbox" checked={!keepOld[o.id]} onChange={(e) => setKeepOld({ ...keepOld, [o.id]: !e.target.checked })} />Replace it</label> : "It stays."}</p>)}</div>}
      </li>)}</ol>
    </>}
  </section>;
}
