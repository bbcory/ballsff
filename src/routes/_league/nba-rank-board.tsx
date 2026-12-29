import { useAskBeforeLeaving } from "@/lib/leave-guard";
import { askConfirm } from "@/components/confirm-host";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, RotateCcw, Save, Search, Shield, Wand2, X } from "lucide-react";
import { toast } from "sonner";

import { useAuth } from "@/lib/auth";
import { PageHeader } from "@/components/league/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getNbaRankBoard, resetNbaRankBoard, saveNbaRankBoard, type NbaBoardRow } from "@/lib/nba-rankings.functions";
import { cn } from "@/lib/utils";
import { positionFilters, sportNoun } from "@/lib/fantasy-sports";
import { z } from "zod";
import { LoadingLine } from "@/components/loading";

export const Route = createFileRoute("/_league/nba-rank-board")({
  head: () => ({
    meta: [
      { title: "Fantasy Ranking Board — BB Sports" },
      { name: "description", content: "The site owner's basketball, hockey and baseball player rankings, with engine and dynasty reference ranks." },
      { property: "og:title", content: "Fantasy Ranking Board — BB Sports" },
      { property: "og:description", content: "Player rankings used by every basketball, hockey and baseball draft room." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (s) => z.object({ sport: z.enum(["nba", "nhl", "mlb", "ncaaf"]).optional() }).parse(s),
  component: NbaRankBoardPage,
});

const DEPTH = 60;

function NbaRankBoardPage() {
  const { isSiteAdmin } = useAuth();
  if (!isSiteAdmin) {
    return (
      <div className="mx-auto max-w-sm pt-10">
        <div className="panel p-6">
          <Shield className="h-5 w-5 text-primary" />
          <h1 className="mt-4 text-xl font-extrabold">Site admin only</h1>
          <p className="mt-1 text-sm text-muted-foreground">This ranking board belongs to the platform owner.</p>
        </div>
      </div>
    );
  }
  return <Editor />;
}

function Editor() {
  const qc = useQueryClient();
  const sport = Route.useSearch().sport ?? "nba";
  const navigate = Route.useNavigate();
  const POS = positionFilters(sport);
  const noun = sportNoun(sport);
  const label = noun.charAt(0).toUpperCase() + noun.slice(1);
  const load = useServerFn(getNbaRankBoard);
  const save = useServerFn(saveNbaRankBoard);
  const reset = useServerFn(resetNbaRankBoard);
  const q = useQuery({ queryKey: ["nba-rank-board", sport], queryFn: () => load({ data: { sport } }) });
  const [order, setOrder] = useState<string[]>([]);
  const [dirty, setDirty] = useState(false);
  useAskBeforeLeaving(dirty);
  const [pos, setPos] = useState<string>("ALL");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);

  const byId = useMemo(() => new Map((q.data?.rows ?? []).map((r) => [r.id, r])), [q.data]);
  const engineOrder = useMemo(() => [...(q.data?.rows ?? [])].sort((a, b) => a.engineRank - b.engineRank).map((r) => r.id), [q.data]);

  useEffect(() => {
    if (!q.data) return;
    const board = q.data.rows.filter((r) => r.boardRank != null).sort((a, b) => a.boardRank! - b.boardRank!).map((r) => r.id);
    setOrder(board.length ? board : engineOrder.slice(0, 200));
    setDirty(false);
  }, [q.data, engineOrder]);

  const move = (id: string, dir: -1 | 1) => {
    const list = pos === "ALL" ? order : order.filter((x) => byId.get(x)?.positions.includes(pos));
    const i = list.indexOf(id), j = i + dir;
    if (j < 0 || j >= list.length) return;
    const a = order.indexOf(id), b = order.indexOf(list[j]!);
    const next = [...order];
    [next[a], next[b]] = [next[b]!, next[a]!];
    setOrder(next); setDirty(true);
  };
  const remove = (id: string) => { setOrder(order.filter((x) => x !== id)); setDirty(true); };
  const add = (id: string) => { if (!order.includes(id)) { setOrder([...order, id]); setDirty(true); } };

  const autoFull = () => { setOrder(engineOrder.slice(0, Math.max(200, order.length))); setDirty(true); toast.success("Re-ranked by the engine. Press Save to publish."); };
  const autoDepth = () => {
    const top = order.slice(0, DEPTH);
    const rest = engineOrder.filter((id) => !top.includes(id)).slice(0, Math.max(140, order.length - DEPTH));
    setOrder([...top, ...rest]); setDirty(true);
    toast.success(`Kept your top ${DEPTH}; the rest sorted by the engine.`);
  };
  const doSave = async () => {
    setBusy(true);
    try { await save({ data: { ids: order, sport } }); toast.success(`${label} rankings published`); await qc.invalidateQueries({ queryKey: ["nba-rank-board"] }); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't save"); }
    finally { setBusy(false); }
  };
  const doReset = async () => {
    if (!(await askConfirm({ title: `Clear the ${noun} board?`, description: "Draft rooms will fall back to the engine.", confirmLabel: "Clear", destructive: true }))) return;
    await reset({ data: { sport } }); await qc.invalidateQueries({ queryKey: ["nba-rank-board"] }); toast.success("Board cleared");
  };

  const visible = order.filter((id) => pos === "ALL" || byId.get(id)?.positions.includes(pos));
  const matches = search.length >= 2 ? (q.data?.rows ?? []).filter((r) => !order.includes(r.id) && r.name.toLowerCase().includes(search.toLowerCase())).slice(0, 8) : [];

  return (
    <div className="space-y-3 pb-24">
      <PageHeader title={`${label} Ranking Board`} description={`Only you can edit. Every ${noun} draft room lists players in this order.`} />
      <div className="flex gap-1.5">
        {(["nba", "nhl", "mlb", "ncaaf"] as const).map((s) => (
          <button key={s} type="button" onClick={() => void navigate({ search: { sport: s } })} className={cn("h-8 rounded-full px-3 text-xs font-semibold", s === sport ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground")}>{s === "nba" ? "Basketball" : s === "nhl" ? "Hockey" : "Baseball"}</button>
        ))}
      </div>
      <div className="panel space-y-2 p-3">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-muted-foreground"><Wand2 className="h-3.5 w-3.5" /> Auto-rank</div>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" size="sm" onClick={autoDepth}>Depth only</Button>
          <Button variant="secondary" size="sm" onClick={autoFull}>Re-rank completely</Button>
        </div>
        <p className="text-[11px] text-muted-foreground">Engine = season averages blended with the last three weeks, injuries pushed down. Depth only keeps your top {DEPTH} exactly as they are.</p>
      </div>
      <div className="relative">
        <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input className="pl-8" placeholder="Add a player" value={search} onChange={(e) => setSearch(e.target.value)} />
        {matches.length > 0 && (
          <div className="absolute z-10 mt-1 w-full rounded-xl border border-border bg-card p-1 shadow-lg">
            {matches.map((r) => (
              <button key={r.id} onClick={() => { add(r.id); setSearch(""); }} className="flex w-full items-center gap-2 rounded-lg p-2 text-left text-sm hover:bg-surface-2">
                <span className="flex-1 truncate">{r.name}</span><span className="text-xs text-muted-foreground">{r.positions.join("/")} · Engine #{r.engineRank}</span>
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="flex gap-1 overflow-x-auto no-scrollbar">
        {POS.map((p) => (
          <button key={p} onClick={() => setPos(p)} className={cn("h-7 shrink-0 rounded-full px-3 text-[11px] font-semibold", pos === p ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground")}>{p}</button>
        ))}
      </div>
      {q.isLoading ? <LoadingLine className="py-10 text-center text-sm text-muted-foreground">Loading…</LoadingLine> : (
        <div className="divide-y divide-border rounded-xl border border-border bg-card">
          {visible.map((id, i) => {
            const r = byId.get(id);
            if (!r) return null;
            return <Row key={id} r={r} n={i + 1} overall={order.indexOf(id) + 1} showOverall={pos !== "ALL"} onUp={() => move(id, -1)} onDown={() => move(id, 1)} onRemove={() => remove(id)} />;
          })}
          {visible.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">No players here yet.</p>}
        </div>
      )}
      <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+64px)] z-20 mx-auto flex max-w-md gap-2 px-4">
        <Button variant="outline" className="bg-card" onClick={doReset}><RotateCcw className="h-4 w-4" /></Button>
        <Button className="flex-1" disabled={!dirty || busy} onClick={doSave}><Save className="mr-1 h-4 w-4" />{busy ? "Saving…" : dirty ? "Save & publish" : "Saved"}</Button>
      </div>
    </div>
  );
}

function Row({ r, n, overall, showOverall, onUp, onDown, onRemove }: { r: NbaBoardRow; n: number; overall: number; showOverall: boolean; onUp: () => void; onDown: () => void; onRemove: () => void }) {
  const inj = r.injury && !/active/i.test(r.injury) ? r.injury : null;
  return (
    <div className="flex items-center gap-2 px-2 py-1.5">
      <span className="w-7 text-center text-sm font-bold tabular-nums">{n}</span>
      <div className="h-8 w-8 shrink-0 overflow-hidden rounded-full bg-surface-2">{r.headshot && <img decoding="async" src={r.headshot} alt="" className="h-full w-full object-cover" loading="lazy" />}</div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5 truncate text-sm font-semibold">{r.name}{inj && <span className="rounded bg-destructive/15 px-1 text-[10px] font-bold text-destructive">{/out/i.test(inj) ? "O" : /quest/i.test(inj) ? "Q" : /doubt/i.test(inj) ? "D" : "DTD"}</span>}</div>
        <div className="truncate text-[11px] text-muted-foreground">
          {r.positions.join("/")} · {r.team ?? "FA"}{showOverall ? ` · #${overall} overall` : ""} · Engine #{r.engineRank} · Dyn {r.dynastyRank ? `#${r.dynastyRank}` : "—"} · {r.proj.toFixed(1)} fp/g
        </div>
      </div>
      <button aria-label="Move up" onClick={onUp} className="p-1 text-muted-foreground"><ChevronUp className="h-4 w-4" /></button>
      <button aria-label="Move down" onClick={onDown} className="p-1 text-muted-foreground"><ChevronDown className="h-4 w-4" /></button>
      <button aria-label="Remove" onClick={onRemove} className="p-1 text-muted-foreground"><X className="h-3.5 w-3.5" /></button>
    </div>
  );
}
