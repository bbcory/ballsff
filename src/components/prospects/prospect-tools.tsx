/**
 * Prospects, phase 4 screens: Stock tab, Mine tab (watchlist + your own board), the
 * side-by-side compare, and the Watch / My board / Compare buttons on a prospect's page.
 * Rules are pure in lib/prospect-tools.ts; a person's lists are his own (server reads the
 * id from the session).
 */
import { rememberHere } from "@/lib/growth";
import { rookieFitQuery } from "@/lib/dynasty-queries";
import { usualRange } from "@/lib/rookie-mock-sim";
import { useLeagueSims } from "@/components/scouting/use-mock";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowDown, ArrowLeft, ArrowUp, GitCompareArrows, GripVertical, ListPlus, Search, Star, X } from "lucide-react";
import { toast } from "sonner";

import { askConfirm } from "@/components/confirm-host";
import { Headshot } from "@/components/draft-night/parts";
import { LoadingLine } from "@/components/loading";
import { useAuth } from "@/lib/auth";
import { useActiveLeague } from "@/lib/active-league";
import { compareStats, leagueFit, lowerBest, myBoardRows, myLeaguePicks, seedBoard, BOARD_MAX, type StockMove, type StockWindow } from "@/lib/prospect-tools";
import { boardView, type BoardRow, type ProspectDetail, type ProspectSport } from "@/lib/prospects";
import { myProspectsQuery, prospectBoardQuery, prospectDetailQuery, prospectStockQuery, saveProspectBoard, setProspectWatch } from "@/lib/prospects.functions";
import { leagueRookieMockQuery, scoutingLeagueQuery } from "@/lib/scouting.functions";
import { cn } from "@/lib/utils";

import { GradeBadge, Problem, Section, Trend, when } from "./prospect-bits";

const errText = (e: unknown) => (e instanceof Error ? e.message : "That didn't save. Try again.");

/* ---------------- Watch + My board buttons ---------------- */

function useMine(sport: ProspectSport, year: number | undefined) {
  const { user } = useAuth();
  return useQuery({ ...myProspectsQuery(sport, year ?? 0), enabled: Boolean(user && year) });
}
function useWatch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; on: boolean }) => setProspectWatch({ data: v }),
    onSuccess: (res) => { qc.setQueriesData<{ watch: string[]; board: string[] }>({ queryKey: ["prospects", "mine"] }, (old) => (old ? { ...old, watch: res.watch } : old)); },
    onError: (e) => toast.error(errText(e)),
  });
}
function useSaveBoard(sport: ProspectSport, year: number) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) => saveProspectBoard({ data: { sport, year, ids } }),
    onSuccess: (res) => { qc.setQueryData(myProspectsQuery(sport, year).queryKey, (old) => (old ? { ...old, board: res.board } : old)); },
    onError: (e) => toast.error(errText(e)),
  });
}

/** Star and add-to-my-board as two small icon buttons, for a row in a list (Scouting hub Rookie Board). */
export function RowActions({ id, sport, year }: { id: string; sport: ProspectSport; year: number }) {
  const mine = useMine(sport, year);
  const watch = useWatch();
  const save = useSaveBoard(sport, year);
  const watching = mine.data?.watch.includes(id) ?? false;
  const board = mine.data?.board ?? [];
  const at = board.indexOf(id);
  const btn = "flex h-8 w-8 items-center justify-center rounded-lg border";
  return (
    <span className="flex shrink-0 items-center gap-1">
      <button type="button" aria-label={watching ? "Stop watching" : "Watch"} disabled={!mine.data || watch.isPending} onClick={() => watch.mutate({ id, on: !watching }, { onSuccess: () => toast.success(watching ? "Off your watchlist." : "Watching. You get an alert when he moves.") })} className={cn(btn, watching ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground")}>
        <Star className={cn("h-4 w-4", watching && "fill-current")} />
      </button>
      <button type="button" aria-label={at >= 0 ? `On your board at ${at + 1}` : "Add to my board"} disabled={!mine.data || save.isPending || at >= 0 || board.length >= BOARD_MAX} onClick={() => save.mutate([...board, id], { onSuccess: () => toast.success(`Added to your board at #${board.length + 1}.`) })} className={cn(btn, at >= 0 ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground")}>
        {at >= 0 ? <span className="num text-[11px] font-extrabold">{at + 1}</span> : <ListPlus className="h-4 w-4" />}
      </button>
    </span>
  );
}

/** Watch, My board and Compare, under a prospect's name. */
export function ProspectActions({ p, onCompare }: { p: ProspectDetail; onCompare: () => void }) {
  const mine = useMine(p.sport, p.year);
  const watch = useWatch();
  const save = useSaveBoard(p.sport, p.year);
  const watching = mine.data?.watch.includes(p.id) ?? false;
  const board = mine.data?.board ?? [];
  const at = board.indexOf(p.id);
  const btn = "inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-bold";
  const { user } = useAuth();
  // Signed out: the lists need an account, comparing doesn't.
  if (!user) return (
    <div className="mt-3 flex gap-2">
      <Link to="/login" onClick={rememberHere} className={cn(btn, "border-border text-foreground")}><Star className="h-4 w-4" />Sign in to watch</Link>
      <button type="button" onClick={onCompare} className={cn(btn, "border-border text-foreground")}><GitCompareArrows className="h-4 w-4" />Compare</button>
    </div>
  );
  return (
    <div className="mt-3 flex gap-2">
      <button type="button" disabled={!mine.data || watch.isPending} onClick={() => watch.mutate({ id: p.id, on: !watching }, { onSuccess: () => toast.success(watching ? "Off your watchlist." : "Watching. You get an alert when he moves.") })} className={cn(btn, watching ? "border-primary bg-primary/10 text-primary" : "border-border text-foreground")}>
        <Star className={cn("h-4 w-4", watching && "fill-current")} />{watching ? "Watching" : "Watch"}
      </button>
      <button type="button" disabled={!mine.data || save.isPending || at >= 0 || board.length >= BOARD_MAX} onClick={() => save.mutate([...board, p.id], { onSuccess: () => toast.success(`Added to your board at #${board.length + 1}.`) })} className={cn(btn, at >= 0 ? "border-primary bg-primary/10 text-primary" : "border-border text-foreground")}>
        <ListPlus className="h-4 w-4" />{at >= 0 ? `My board #${at + 1}` : "My board"}
      </button>
      <button type="button" onClick={onCompare} className={cn(btn, "border-border text-foreground")}><GitCompareArrows className="h-4 w-4" />Compare</button>
    </div>
  );
}

/* ---------------- Stock ---------------- */

function Moves({ title, list, up, unit, open }: { title: string; list: StockMove[]; up: boolean; unit: string; open: (id: string) => void }) {
  if (!list.length) return null;
  return (
    <Section title={title}>
      <div className="divide-y divide-border">
        {list.map((m) => (
          <button key={m.id} type="button" onClick={() => open(m.id)} className="flex w-full items-center gap-2 py-2 text-left">
            {up ? <ArrowUp className="h-4 w-4 shrink-0 text-success" /> : <ArrowDown className="h-4 w-4 shrink-0 text-destructive" />}
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-bold">{m.name} <span className="font-normal text-muted-foreground">{m.pos}</span></span>
              <span className="block truncate text-[11px] text-muted-foreground">{m.school}</span>
            </span>
            <span className="shrink-0 text-right">
              <span className={cn("num block text-sm font-extrabold", up ? "text-success" : "text-destructive")}>{up ? "+" : "−"}{Math.abs(m.change)}</span>
              <span className="num block text-[10px] text-muted-foreground">{unit} {m.from} → {m.to}</span>
            </span>
          </button>
        ))}
      </div>
    </Section>
  );
}
export function StockTab({ sport, open }: { sport: ProspectSport; open: (id: string) => void }) {
  const q = useQuery(prospectStockQuery(sport));
  const [span, setSpan] = useState<"week" | "month">("week");
  if (q.isLoading) return <LoadingLine>Loading the movers…</LoadingLine>;
  if (q.error) return <Problem error={q.error} />;
  const d = q.data!;
  const w: StockWindow = d[span];
  const any = w.risers.length + w.fallers.length + w.mockRisers.length + w.mockFallers.length > 0;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-border bg-surface-2 p-1">
        {(["week", "month"] as const).map((k) => <button key={k} type="button" onClick={() => setSpan(k)} className={cn("h-8 rounded-lg text-xs font-bold", span === k ? "bg-background text-foreground shadow-sm" : "text-muted-foreground")}>{k === "week" ? "Past week" : "Past month"}</button>)}
      </div>
      {!any && (
        <p className="panel p-4 text-[13px] leading-relaxed text-muted-foreground">
          {d.firstDay
            ? `Every prospect's board rank and mock pick is saved once a day. ${d.days} day${d.days === 1 ? "" : "s"} saved so far, starting ${when(d.firstDay)}. ${span === "week" ? "Week movers show after about five days." : "Month movers show after about three weeks."}`
            : "No ranks are saved for this class yet."}
        </p>
      )}
      <Moves title="Rising on the board" list={w.risers} up unit="#" open={open} />
      <Moves title="Falling on the board" list={w.fallers} up={false} unit="#" open={open} />
      <Moves title="Rising in the mock" list={w.mockRisers} up unit="pick" open={open} />
      <Moves title="Falling in the mock" list={w.mockFallers} up={false} unit="pick" open={open} />
      {any && <p className="px-1 text-[11px] text-muted-foreground">Board is the outside board's rank. Mock is our weekly mock draft. Tap a player for his full chart.</p>}
    </div>
  );
}

/* ---------------- Mine: watchlist + my board ---------------- */

function MyRow({ id, mine, r, vsBb, onOpen, onRemove }: { id: string; mine: number; r: BoardRow; vsBb: number | null; onOpen: () => void; onRemove: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={cn("flex items-center gap-2 bg-card px-2 py-2", isDragging && "relative z-10 ring-1 ring-primary/50")}>
      <button type="button" className="touch-none px-0.5 text-muted-foreground" aria-label="Drag to reorder" {...attributes} {...listeners}><GripVertical className="h-4 w-4" /></button>
      <span className="num w-6 shrink-0 text-center text-sm font-extrabold">{mine}</span>
      <button type="button" onClick={onOpen} className="min-w-0 flex-1 text-left">
        <span className="block truncate text-sm font-bold">{r.name}</span>
        <span className="block truncate text-[11px] text-muted-foreground">{[r.pos, r.school, r.grade ? `BB #${r.grade.rank}` : "", r.rank ? `board #${r.rank}` : ""].filter(Boolean).join(" · ")}</span>
      </button>
      {vsBb != null && vsBb !== 0 && <span className={cn("shrink-0 text-right text-[10px] font-bold leading-tight", vsBb > 0 ? "text-success" : "text-warning")}>{Math.abs(vsBb)} {vsBb > 0 ? "higher" : "lower"}<br /><span className="font-normal text-muted-foreground">than BB</span></span>}
      <button type="button" onClick={onRemove} aria-label={`Remove ${r.name}`} className="grid h-8 w-8 shrink-0 place-items-center text-muted-foreground"><X className="h-4 w-4" /></button>
    </li>
  );
}

export function MineTab({ sport, open }: { sport: ProspectSport; open: (id: string) => void }) {
  const { user } = useAuth();
  const board = useQuery(prospectBoardQuery(sport));
  const year = board.data?.year;
  const mine = useMine(sport, year);
  const watch = useWatch();
  const save = useSaveBoard(sport, year ?? 0);
  const [local, setLocal] = useState<string[] | null>(null);
  const [text, setText] = useState("");
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const rows = board.data?.rows ?? [];
  const order = local ?? mine.data?.board ?? [];
  const view = useMemo(() => myBoardRows(order, rows), [order, rows]);
  const found = useMemo(() => (text.trim().length < 2 ? [] : boardView(rows, { q: text, sort: { by: "bb" } }).filter((r) => !order.includes(r.id)).slice(0, 6)), [rows, text, order]);
  if (!user) return (
    <div className="panel space-y-2 p-4">
      <p className="text-sm font-bold">Your watchlist and your own board</p>
      <p className="text-[13px] leading-relaxed text-muted-foreground">Watch prospects and get an alert when they move on the board or in the mock. Rank the class your own way and see where you differ from the BB grade. Both are saved to your account.</p>
      <Link to="/login" onClick={rememberHere} className="inline-flex h-10 items-center rounded-lg bg-primary px-4 text-sm font-bold text-primary-foreground">Sign in</Link>
    </div>
  );
  if (board.isLoading || mine.isLoading) return <LoadingLine>Loading your lists…</LoadingLine>;
  if (board.error || mine.error) return <Problem error={board.error ?? mine.error} />;
  if (!rows.length || !year) return <p className="panel p-4 text-sm text-muted-foreground">No prospects are listed for this class yet.</p>;
  const set = (next: string[]) => { setLocal(next); save.mutate(next); };
  const by = new Map(rows.map((r) => [r.id, r]));
  const watched = (mine.data?.watch ?? []).flatMap((id) => (by.has(id) ? [by.get(id)!] : []));
  const onDragEnd = (e: DragEndEvent) => {
    const from = order.indexOf(String(e.active.id)), to = e.over ? order.indexOf(String(e.over.id)) : -1;
    if (from >= 0 && to >= 0 && from !== to) set(arrayMove(order, from, to));
  };
  return (
    <div className="space-y-3">
      <Section title={`Watchlist${watched.length ? ` · ${watched.length}` : ""}`}>
        {watched.length === 0 && <p className="text-[13px] leading-relaxed text-muted-foreground">Nobody yet. Tap Watch on a prospect's page and you get an alert when he moves on the board or in the mock.</p>}
        <div className="divide-y divide-border">
          {watched.map((r) => (
            <div key={r.id} className="flex items-center gap-2.5 py-2">
              <button type="button" onClick={() => open(r.id)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
                <Headshot src={r.headshot} name={r.name} className="h-9 w-9 text-xs" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5"><span className="truncate text-sm font-bold">{r.name}</span><Trend n={r.trend} /></span>
                  <span className="block truncate text-[11px] text-muted-foreground">{[r.pos, r.school, r.rank ? `board #${r.rank}` : "", r.mockPick ? `mocked #${r.mockPick}` : ""].filter(Boolean).join(" · ")}</span>
                </span>
                {r.grade && <GradeBadge letter={r.grade.letter} className="h-8 w-9 text-lg" />}
              </button>
              <button type="button" disabled={watch.isPending} onClick={() => watch.mutate({ id: r.id, on: false })} aria-label={`Stop watching ${r.name}`} className="grid h-8 w-8 shrink-0 place-items-center text-primary"><Star className="h-4 w-4 fill-current" /></button>
            </div>
          ))}
        </div>
      </Section>

      <Section title={`My board · ${year}${view.length ? ` · ${view.length}` : ""}`}>
        {view.length === 0 ? (
          <div className="space-y-2">
            <p className="text-[13px] leading-relaxed text-muted-foreground">Rank the class your way. Start from a list and drag players where you think they belong, or add them one at a time from their pages.</p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" disabled={save.isPending} onClick={() => set(seedBoard(rows, "bb"))} className="h-10 rounded-lg bg-primary px-2 text-xs font-bold text-primary-foreground">Start from BB top 50</button>
              <button type="button" disabled={save.isPending} onClick={() => set(seedBoard(rows, "outside"))} className="h-10 rounded-lg border border-border px-2 text-xs font-bold">Start from outside board</button>
            </div>
          </div>
        ) : (
          <>
            <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
              <SortableContext items={view.map((v) => v.row.id)} strategy={verticalListSortingStrategy}>
                <ul className="-mx-3 divide-y divide-border" data-no-pull>
                  {view.map((v) => <MyRow key={v.row.id} id={v.row.id} mine={v.mine} r={v.row} vsBb={v.vsBb} onOpen={() => open(v.row.id)} onRemove={() => set(order.filter((x) => x !== v.row.id))} />)}
                </ul>
              </SortableContext>
            </DndContext>
            <p className="mt-2 text-[11px] text-muted-foreground">Drag the handle to reorder. It saves as you go.</p>
          </>
        )}
        <label className="mt-3 flex h-10 items-center gap-2 rounded-lg border border-border bg-surface px-3">
          <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a player" className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground" />
        </label>
        {found.length > 0 && (
          <div className="mt-1 divide-y divide-border">
            {found.map((r) => (
              <button key={r.id} type="button" disabled={order.length >= BOARD_MAX} onClick={() => { set([...order, r.id]); setText(""); }} className="flex w-full items-center gap-2 py-2 text-left">
                <ListPlus className="h-4 w-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1 truncate text-sm"><span className="font-bold">{r.name}</span> <span className="text-muted-foreground">{[r.pos, r.school].filter(Boolean).join(" · ")}</span></span>
              </button>
            ))}
          </div>
        )}
        {view.length > 0 && (
          <button type="button" onClick={async () => { if (await askConfirm({ title: "Clear your board?", description: "Your order for this class is removed. Your watchlist stays.", confirmLabel: "Clear it" })) set([]); }} className="mt-3 text-[12px] font-bold text-muted-foreground">Clear my board</button>
        )}
      </Section>
    </div>
  );
}

/* ---------------- Compare ---------------- */

/** Pick who to compare him with: same position first, our order. */
export function ComparePicker({ p, onPick, onClose }: { p: ProspectDetail; onPick: (id: string) => void; onClose: () => void }) {
  const board = useQuery(prospectBoardQuery(p.sport, p.year));
  const [text, setText] = useState("");
  const rows = board.data?.rows ?? [];
  const list = useMemo(() => {
    const all = boardView(rows, { q: text, sort: { by: "bb" } }).filter((r) => r.id !== p.id);
    return (text.trim() ? all : all.filter((r) => r.pos === p.pos)).slice(0, 12);
  }, [rows, text, p.id, p.pos]);
  return (
    <section className="panel p-3">
      <div className="flex items-center justify-between"><p className="text-[10px] font-bold uppercase tracking-[0.08em] text-primary">Compare {p.name} with</p><button type="button" onClick={onClose} aria-label="Close" className="grid h-7 w-7 place-items-center text-muted-foreground"><X className="h-4 w-4" /></button></div>
      <label className="mt-2 flex h-10 items-center gap-2 rounded-lg border border-border bg-surface px-3">
        <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Any player or school" className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground" />
      </label>
      {board.isLoading && <LoadingLine>Loading the class…</LoadingLine>}
      <div className="mt-1 divide-y divide-border">
        {list.map((r) => (
          <button key={r.id} type="button" onClick={() => onPick(r.id)} className="flex w-full items-center gap-2.5 py-2 text-left">
            <Headshot src={r.headshot} name={r.name} className="h-8 w-8 text-[10px]" />
            <span className="min-w-0 flex-1"><span className="block truncate text-sm font-bold">{r.name}</span><span className="block truncate text-[11px] text-muted-foreground">{[r.pos, r.school, r.rank ? `board #${r.rank}` : ""].filter(Boolean).join(" · ")}</span></span>
            {r.grade && <GradeBadge letter={r.grade.letter} className="h-7 w-8 text-base" />}
          </button>
        ))}
        {!board.isLoading && list.length === 0 && <p className="py-2 text-[13px] text-muted-foreground">Nobody matches that.</p>}
      </div>
    </section>
  );
}

function Duel({ label, a, b, best }: { label: string; a: string; b: string; best: number | null }) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-1.5 text-[13px]">
      <span className={cn("num text-right", best === 0 ? "font-extrabold text-primary" : "font-semibold")}>{a || "–"}</span>
      <span className="w-24 text-center text-[10px] uppercase leading-tight text-muted-foreground">{label}</span>
      <span className={cn("num text-left", best === 1 ? "font-extrabold text-primary" : "font-semibold")}>{b || "–"}</span>
    </div>
  );
}
export function ComparePage({ id, vs, onBack, onChange, open }: { id: string; vs: string; onBack: () => void; onChange: () => void; open: (id: string) => void }) {
  const qa = useQuery(prospectDetailQuery(id)), qb = useQuery(prospectDetailQuery(vs));
  if (qa.isLoading || qb.isLoading) return <LoadingLine>Loading both players…</LoadingLine>;
  if (qa.error || qb.error) return <Problem error={qa.error ?? qb.error} />;
  const a = qa.data, b = qb.data;
  if (!a || !b) return <div className="panel space-y-2 p-4 text-sm"><p>One of those players isn't in the class anymore.</p><button type="button" onClick={onBack} className="font-bold text-primary">Back</button></div>;
  const n = (v: number | null | undefined) => (v ? `#${v}` : "");
  const standing: [string, string, string, number | null][] = [
    ["BB grade", a.grade ? `${a.grade.letter} · #${a.grade.rank}` : "", b.grade ? `${b.grade.letter} · #${b.grade.rank}` : "", lowerBest([a.grade?.rank ?? null, b.grade?.rank ?? null])],
    ["Outside board", n(a.rank), n(b.rank), lowerBest([a.rank, b.rank])],
    ["Position rank", a.posRank ? `${a.pos} #${a.posRank}` : "", b.posRank ? `${b.pos} #${b.posRank}` : "", a.pos === b.pos ? lowerBest([a.posRank, b.posRank]) : null],
    ["Mocked", a.mockPick ? `#${a.mockPick}${a.mockTeam ? ` ${a.mockTeam}` : ""}` : "", b.mockPick ? `#${b.mockPick}${b.mockTeam ? ` ${b.mockTeam}` : ""}` : "", lowerBest([a.mockPick, b.mockPick])],
    ["Week trend", a.trend ? `${a.trend > 0 ? "+" : "−"}${Math.abs(a.trend)}` : "", b.trend ? `${b.trend > 0 ? "+" : "−"}${Math.abs(b.trend)}` : "", null],
    ["Size", a.size, b.size, null], ["Age", a.age, b.age, null], ["Class", a.classYear, b.classYear, null],
  ];
  const parts = a.gradeParts && b.gradeParts ? ([["Outside view", "outlook"], ["Production", "production"], ["On the field", "onField"], ["Age", "age"]] as const) : [];
  const groups = compareStats([a.stat, b.stat]);
  const head = (p: ProspectDetail) => (
    <button type="button" onClick={() => open(p.id)} className="flex min-w-0 flex-col items-center gap-1 text-center">
      <Headshot src={p.headshot} name={p.name} className="h-14 w-14 text-base" />
      <span className="line-clamp-2 font-display text-lg uppercase leading-none">{p.name}</span>
      <span className="truncate text-[11px] text-muted-foreground">{[p.pos, p.school].filter(Boolean).join(" · ")}</span>
      {p.grade && <GradeBadge letter={p.grade.letter} className="h-8 w-10 text-xl" />}
    </button>
  );
  return (
    <div className="space-y-3">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-xs font-bold text-muted-foreground"><ArrowLeft className="h-4 w-4" /> {a.name}</button>
      <section className="panel p-4">
        <div className="grid grid-cols-2 gap-3">{head(a)}{head(b)}</div>
        <button type="button" onClick={onChange} className="mt-3 w-full text-center text-[12px] font-bold text-primary">Compare with someone else</button>
      </section>
      <Section title="Where they stand">
        <div className="divide-y divide-border">{standing.filter(([, x, y]) => x || y).map(([label, x, y, best]) => <Duel key={label} label={label} a={x} b={y} best={best} />)}</div>
      </Section>
      {parts.length > 0 && (
        <Section title="Inside the BB grade">
          <div className="space-y-2">
            {parts.map(([label, key]) => {
              const x = a.gradeParts![key], y = b.gradeParts![key];
              const bar = (v: number | null, flip: boolean) => <div className={cn("h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2", flip && "rotate-180")}><div className="h-full rounded-full bg-primary" style={{ width: `${v == null ? 0 : Math.max(4, Math.round(v))}%` }} /></div>;
              return <div key={key}><p className="mb-1 text-center text-[10px] uppercase text-muted-foreground">{label}</p><div className="flex items-center gap-2">{bar(x, true)}{bar(y, false)}</div></div>;
            })}
          </div>
          <p className="mt-2 text-[11px] text-muted-foreground">Each bar is against the class at his own position. Longer is better.</p>
        </Section>
      )}
      {groups.length > 0 ? groups.map((g) => (
        <Section key={g.title} title={`${g.title} · this season`}>
          <div className="divide-y divide-border">{g.rows.map((r) => <Duel key={r.label} label={r.label} a={r.values[0] ?? ""} b={r.values[1] ?? ""} best={r.best} />)}</div>
        </Section>
      )) : <p className="panel p-3 text-[13px] text-muted-foreground">{a.stat && b.stat ? "Their stat lines don't share a category to line up." : "Season stats aren't saved for both players yet."}</p>}
      {(a.comps?.summary || b.comps?.summary) && (
        <Section title="Players like them">
          {[a, b].map((p) => p.comps?.summary ? <p key={p.id} className="mb-2 text-[13px] leading-snug last:mb-0"><span className="font-bold">{p.name}.</span> {p.comps.summary} <span className="text-muted-foreground">Closest: {p.comps.rows[0]!.name} ({p.comps.rows[0]!.label.toLowerCase()}).</span></p> : null)}
        </Section>
      )}
      {(a.read?.headline || b.read?.headline) && (
        <Section title="The read">
          {[a, b].map((p) => p.read?.headline ? (
            <button key={p.id} type="button" onClick={() => open(p.id)} className="mb-3 block w-full text-left last:mb-0">
              <span className="text-[11px] font-bold text-primary">{p.name}{p.read.tierLabel ? ` · ${p.read.tierLabel}` : ""}</span>
              <span className="mt-0.5 block text-[13px] font-semibold leading-snug">{p.read.headline}</span>
              <span className="mt-0.5 line-clamp-3 block text-[12px] leading-relaxed text-muted-foreground">{p.read.summary}</span>
            </button>
          ) : null)}
        </Section>
      )}
    </div>
  );
}

/* ---------------- Your dynasty league ---------------- */

/** The signed-in person's dynasty league for this sport (the active one first), with its rookie mock. */
function useLeagueMock(sport: ProspectSport, year: number | undefined) {
  const { user } = useAuth();
  const { activeLeagueId, leagues } = useActiveLeague();
  const league = !user ? null : leagues.find((l) => l.id === activeLeagueId && l.isDynasty && l.sport === sport) ?? leagues.find((l) => l.isDynasty && l.sport === sport) ?? null;
  const mock = useQuery(leagueRookieMockQuery(league?.id ?? null));
  const side = useQuery({ ...scoutingLeagueQuery(league?.id ?? ""), enabled: Boolean(league) });
  const ok = Boolean(league && mock.data && year && mock.data.nextClass === year && mock.data.picks.some((p) => p.rookie));
  return { league, picks: ok ? mock.data!.picks : [], needs: side.data?.needs ?? [] };
}

/** On a prospect's page: where your league's rookie mock takes him and whether he reaches you. */
export function LeagueCard({ p }: { p: ProspectDetail }) {
  const { league, picks, needs } = useLeagueMock(p.sport, p.year);
  const fit = useMemo(() => leagueFit(picks, p.espnId, p.pos, needs), [picks, p.espnId, p.pos, needs]);
  // Scouting hub Phase 2: where he ranks for this league's rules and for your roster (lib/rookie-fit).
  const board = useQuery({ ...rookieFitQuery(league?.id ?? null), enabled: Boolean(league) && p.sport === "nfl" });
  const fr = board.data?.year === p.year ? board.data.rows.find((r) => r.id === p.id) ?? null : null;
  // Scouting hub Phase 4: where 200 runs of the league's mock take him, and your chances at each pick.
  const { sims } = useLeagueSims();
  const runs = useMemo(() => {
    if (!sims || !league || sims.leagueId !== league.id || !fr) return null;
    const u = usualRange(sims.sum, p.id);
    const label = (i: number) => sims.order[i]?.label ?? "";
    const range = u ? (u.from === u.to ? `Usually goes at pick ${label(u.from)} in your league's mock` : `Usually goes between ${label(u.from)} and ${label(u.to)} in your league's mock`) : "Usually goes undrafted in your league's mock";
    const mine = sims.order.map((o, i) => ({ o, i })).filter(({ o }) => o.mine).slice(0, 4).map(({ o, i }) => ({ label: o.label, pct: Math.round((sims.sum.there.get(p.id)?.[i] ?? 0) * 100) }));
    return { range, mine };
  }, [sims, league, fr, p.id]);
  if (!league || (!fit && !fr)) return null;
  return (
    <section className={cn("panel p-3", fit?.mine && "border-primary/60")}>
      <p className="mb-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-primary">In {league.name}</p>
      {fr && (
        <div className="mb-2 grid grid-cols-3 gap-1.5 text-center">
          {([["This league", fr.rank.league], ["My team", board.data?.hasTeam ? fr.rank.mine : null], ["Overall", fr.rank.overall]] as const).map(([label, n]) => (
            <div key={label} className="rounded-lg border border-border bg-surface-2 py-1.5">
              <p className="num font-display text-xl leading-none text-primary">{n != null ? `#${n}` : "–"}</p>
              <p className="mt-0.5 text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{label}</p>
            </div>
          ))}
        </div>
      )}
      {runs && (
        <ul className="mb-2 space-y-1 text-[13px] leading-snug">
          <li className="font-semibold">{runs.range}</li>
          {runs.mine.map((m) => <li key={m.label} className="text-muted-foreground">Still there at your {m.label} in <span className="font-bold text-foreground">{m.pct}%</span> of runs</li>)}
        </ul>
      )}
      <ul className="space-y-1 text-[13px] leading-snug">{(fit?.lines ?? []).map((l, i) => <li key={l} className={i === 0 ? "font-semibold" : "text-muted-foreground"}>{l}</li>)}</ul>
      <Link to={"/trades" as never} search={{ hub: "mock" } as never} className="mt-2 inline-block text-[12px] font-bold text-primary">Open your league's rookie mock</Link>
    </section>
  );
}

/** On Home: your rookie picks and who your league's mock gives you at each. */
export function LeagueHome({ sport, open }: { sport: ProspectSport; open: (id: string) => void }) {
  const board = useQuery(prospectBoardQuery(sport));
  const { league, picks } = useLeagueMock(sport, board.data?.year);
  const mine = useMemo(() => myLeaguePicks(picks), [picks]);
  const byEspn = useMemo(() => new Map((board.data?.rows ?? []).flatMap((r) => (r.espnId ? [[r.espnId, r] as const] : []))), [board.data]);
  if (!league || !picks.length) return null;
  return (
    <section className="panel p-3">
      <p className="text-[10px] font-bold uppercase tracking-[0.08em] text-primary">Your picks in {league.name}</p>
      {mine.length === 0 && <p className="mt-1 text-[13px] text-muted-foreground">You don't hold a pick in the {board.data?.year} rookie draft.</p>}
      <div className="mt-1 divide-y divide-border">
        {mine.map((m) => {
          const row = m.espnId ? byEspn.get(m.espnId) : undefined;
          return (
            <button key={m.label} type="button" disabled={!row} onClick={() => row && open(row.id)} className="flex w-full items-center gap-3 py-2 text-left">
              <span className="num w-10 shrink-0 text-sm font-extrabold">{m.label}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{m.name ?? "Past the mock"} {m.name && <span className="font-normal text-muted-foreground">{m.pos}</span>}</span>
                <span className="block truncate text-[11px] text-muted-foreground">{m.name ? (m.fillsNeed ? "Fills a need on your roster" : "Best player there in the mock") : "The mock doesn't reach this pick yet"}</span>
              </span>
              {row?.grade && <GradeBadge letter={row.grade.letter} className="h-8 w-9 text-lg" />}
            </button>
          );
        })}
      </div>
      <Link to={"/trades" as never} search={{ hub: "mock" } as never} className="mt-1 inline-block text-[12px] font-bold text-primary">Open the full rookie mock</Link>
    </section>
  );
}
