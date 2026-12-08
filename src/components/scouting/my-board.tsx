/**
 * Scouting hub: My Board (Phase 6). Your own ranking of the rookie class, private to you:
 * drag to reorder, split it into tiers, keep a short note per player, mark players you won't
 * draft, and load the whole thing into your rookie draft queue once rookies are in the
 * player pool (after the NFL draft). Starred players are listed on top.
 */
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Ban, GripVertical, ListChecks, ListPlus, Search, SplitSquareVertical, Star, StickyNote, Trash2, UserRound } from "lucide-react";
import { toast } from "sonner";

import { askConfirm } from "@/components/confirm-host";
import { Headshot } from "@/components/draft-night/parts";
import { LoadingLine } from "@/components/loading";
import { GradeBadge, Problem } from "@/components/prospects/prospect-bits";
import { useActiveLeague } from "@/lib/active-league";
import { rookieFitQuery } from "@/lib/dynasty-queries";
import { loadBoardToQueue } from "@/lib/dynasty.functions";
import { BOARD_MAX, NOTE_MAX, boardTiers } from "@/lib/prospect-tools";
import type { BoardRow } from "@/lib/prospects";
import { myProspectsQuery, prospectBoardQuery, saveProspectBoard, saveProspectNote, saveProspectTiers, setProspectAvoid, setProspectWatch } from "@/lib/prospects.functions";
import { Top } from "./my-picks";

type Mine = { watch: string[]; board: string[]; notes: Record<string, string>; avoid: string[]; tiers: string[] };
const errText = (e: unknown) => (e instanceof Error ? e.message : "That did not work.");

function Row({ id, n, r, note, avoid, open, onToggle }: { id: string; n: number; r: BoardRow; note: string | undefined; avoid: boolean; open: boolean; onToggle: () => void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <div ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={`flex items-center gap-2 bg-card px-2 py-2 ${isDragging ? "relative z-10 ring-1 ring-primary/50" : ""} ${avoid ? "opacity-55" : ""}`}>
      <button type="button" className="touch-none px-0.5 text-muted-foreground" aria-label="Drag to reorder" {...attributes} {...listeners}><GripVertical className="h-4 w-4" /></button>
      <button type="button" onClick={onToggle} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
        <span className={`num flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-sm font-extrabold ${open ? "bg-primary text-primary-foreground" : n <= 3 ? "bg-primary/15 text-primary" : "bg-surface-2"}`}>{n}</span>
        <Headshot src={r.headshot} name={r.name} className="h-9 w-9 text-xs" />
        <span className="min-w-0 flex-1">
          <span className={`block truncate text-sm font-bold ${avoid ? "line-through" : ""}`}>{r.name}</span>
          <span className="block truncate text-[11px] text-muted-foreground">{[r.pos, r.school, r.grade ? `BB #${r.grade.rank}` : "", r.rank ? `board #${r.rank}` : ""].filter(Boolean).join(" · ")}</span>
          {note && <span className="block truncate text-[11px] text-foreground/80">{note}</span>}
        </span>
        {avoid ? <Ban className="h-4 w-4 shrink-0 text-destructive" /> : r.grade && <GradeBadge letter={r.grade.letter} className="h-8 w-8 text-base" />}
      </button>
    </div>
  );
}

export function MyBoard({ onBack, open }: { onBack: () => void; open: (id: string) => void }) {
  const { activeLeagueId, activeLeague } = useActiveLeague();
  const qc = useQueryClient();
  const board = useQuery(prospectBoardQuery("nfl"));
  const year = board.data?.year ?? 0;
  const mineQ = useQuery({ ...myProspectsQuery("nfl", year), enabled: year > 0 });
  const dynasty = Boolean(activeLeague?.isDynasty) && (activeLeague?.sport ?? "nfl") === "nfl";
  const fit = useQuery({ ...rookieFitQuery(activeLeagueId), enabled: Boolean(activeLeagueId) && dynasty });
  const mine = mineQ.data as Mine | undefined;
  const patch = (p: Partial<Mine>) => qc.setQueryData(myProspectsQuery("nfl", year).queryKey, (old) => (old ? ({ ...old, ...p } as typeof old) : old));
  const saveBoard = useMutation({ mutationFn: (ids: string[]) => saveProspectBoard({ data: { sport: "nfl", year, ids } }), onError: (e) => { toast.error(errText(e)); void mineQ.refetch(); } });
  const saveTiers = useMutation({ mutationFn: (ids: string[]) => saveProspectTiers({ data: { sport: "nfl", year, ids } }), onError: (e) => { toast.error(errText(e)); void mineQ.refetch(); } });
  const saveNote = useMutation({ mutationFn: (v: { id: string; text: string }) => saveProspectNote({ data: v }), onSuccess: (res) => patch({ notes: res.notes }), onError: (e) => toast.error(errText(e)) });
  const saveAvoid = useMutation({ mutationFn: (v: { id: string; on: boolean }) => setProspectAvoid({ data: v }), onSuccess: (res) => patch({ avoid: res.avoid }), onError: (e) => toast.error(errText(e)) });
  const watch = useMutation({ mutationFn: (v: { id: string; on: boolean }) => setProspectWatch({ data: v }), onSuccess: (res) => patch({ watch: res.watch }), onError: (e) => toast.error(errText(e)) });
  const toQueue = useServerFn(loadBoardToQueue);
  const [loading, setLoading] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState<string | null>(null);
  const [text, setText] = useState("");
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const rows = board.data?.rows ?? [];
  const by = useMemo(() => new Map(rows.map((r) => [r.id, r] as const)), [rows]);
  const order = (mine?.board ?? []).filter((id) => by.has(id));
  const tierOf = boardTiers(order, mine?.tiers ?? []);
  const starts = new Set(mine?.tiers ?? []);
  const avoid = new Set(mine?.avoid ?? []);
  const found = text.trim().length < 2 ? [] : rows.filter((r) => !order.includes(r.id) && r.name.toLowerCase().includes(text.trim().toLowerCase())).slice(0, 6);
  const starred = (mine?.watch ?? []).flatMap((id) => (by.has(id) ? [by.get(id)!] : []));

  const setOrder = (next: string[]) => { patch({ board: next, tiers: (mine?.tiers ?? []).filter((id) => next.includes(id) && next[0] !== id) }); saveBoard.mutate(next); };
  const setStarts = (next: string[]) => { patch({ tiers: next }); saveTiers.mutate(next); };
  const seed = (view: "mine" | "league") => { const ids = [...(fit.data?.rows ?? [])].sort((a, b) => a.rank[view] - b.rank[view]).slice(0, 48).map((r) => r.id); if (ids.length) setOrder(ids); };
  const onDragEnd = (e: DragEndEvent) => {
    const from = order.indexOf(String(e.active.id)), to = e.over ? order.indexOf(String(e.over.id)) : -1;
    if (from >= 0 && to >= 0 && from !== to) setOrder(arrayMove(order, from, to));
  };
  const load = async () => {
    if (!activeLeagueId) return;
    setLoading(true);
    try {
      const res = await toQueue({ data: { leagueId: activeLeagueId, year } });
      if (res.loaded > 0) toast.success(`${res.loaded} players loaded into your draft queue.`);
      else toast.message("Nothing to load yet", { description: "Rookies join the player pool after the NFL draft. Your board is saved and ready for then." });
    } catch (e) { toast.error(errText(e)); } finally { setLoading(false); }
  };

  return (
    <div className="space-y-3">
      <Top title="My Board" sub="Your own ranking. Only you can see it." onBack={onBack} />
      {board.isLoading || mineQ.isLoading ? <LoadingLine>Loading your board…</LoadingLine> : board.error || mineQ.error ? <Problem error={board.error ?? mineQ.error} /> : !rows.length ? (
        <p className="panel p-4 text-sm text-muted-foreground">No prospects are listed for this class yet.</p>
      ) : (
        <>
          {starred.length > 0 && (
            <section>
              <p className="mb-1.5 px-1 text-[9px] font-black uppercase tracking-[0.16em] text-primary">Starred · {starred.length}</p>
              <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
                {starred.map((r) => (
                  <button key={r.id} type="button" onClick={() => open(r.id)} className="flex shrink-0 items-center gap-1.5 rounded-full border border-primary/50 bg-primary/10 py-0.5 pl-0.5 pr-2.5 text-[11px]">
                    <Headshot src={r.headshot} name={r.name} className="h-6 w-6 text-[9px]" />
                    <span className="font-bold">{r.name.split(" ").slice(-1)[0]}</span><span className="text-muted-foreground">{r.pos}</span>
                  </button>
                ))}
              </div>
            </section>
          )}
          {order.length === 0 ? (
            <section className="panel space-y-2 p-3">
              <p className="text-[13px] leading-relaxed text-muted-foreground">Rank the class your way. Start from a list, then drag players where you think they belong.</p>
              <div className="grid grid-cols-2 gap-2">
                <button type="button" disabled={!fit.data?.rows.length || !fit.data.hasTeam} onClick={() => seed("mine")} className="h-10 rounded-lg bg-primary px-2 text-xs font-bold text-primary-foreground disabled:opacity-50">Start from My team</button>
                <button type="button" disabled={!fit.data?.rows.length} onClick={() => seed("league")} className="h-10 rounded-lg border border-border px-2 text-xs font-bold disabled:opacity-50">Start from This league</button>
              </div>
            </section>
          ) : (
            <section className="overflow-hidden rounded-2xl border border-border bg-card" data-no-pull>
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
                <SortableContext items={order} strategy={verticalListSortingStrategy}>
                  {order.map((id, i) => {
                    const r = by.get(id)!;
                    const isOpen = openId === id;
                    return (
                      <div key={id} className={i > 0 && !starts.has(id) ? "border-t border-border" : ""}>
                        {(i === 0 || starts.has(id)) && <div className={`flex items-center px-3 py-1 ${i > 0 ? "border-t-2 border-primary/60" : ""} bg-primary/5`}><span className="text-[9px] font-black uppercase tracking-[0.18em] text-primary">Tier {tierOf[i]}</span></div>}
                        <Row id={id} n={i + 1} r={r} note={mine?.notes[id]} avoid={avoid.has(id)} open={isOpen} onToggle={() => { setOpenId(isOpen ? null : id); setDraftNote(null); }} />
                        {isOpen && (
                          <div className="space-y-2 border-t border-border bg-surface-2/60 px-3 py-2.5">
                            {draftNote != null ? (
                              <div className="flex gap-1.5">
                                <input autoFocus value={draftNote} maxLength={NOTE_MAX} onChange={(e) => setDraftNote(e.target.value)} placeholder="Your note on him" className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-background px-2.5 text-[16px] outline-none" />
                                <button type="button" disabled={saveNote.isPending} onClick={() => saveNote.mutate({ id, text: draftNote }, { onSuccess: () => setDraftNote(null) })} className="h-9 rounded-lg bg-primary px-3 text-xs font-bold text-primary-foreground">Save</button>
                              </div>
                            ) : (
                              <div className="grid grid-cols-5 gap-1.5">
                                <Act icon={SplitSquareVertical} label={starts.has(id) ? "Join tier" : "New tier"} off={i === 0} on={starts.has(id)} onClick={() => setStarts(starts.has(id) ? [...starts].filter((x) => x !== id) : [...starts, id])} />
                                <Act icon={StickyNote} label="Note" on={Boolean(mine?.notes[id])} onClick={() => setDraftNote(mine?.notes[id] ?? "")} />
                                <Act icon={Ban} label={avoid.has(id) ? "Allow" : "Don't draft"} on={avoid.has(id)} danger onClick={() => saveAvoid.mutate({ id, on: !avoid.has(id) })} />
                                <Act icon={UserRound} label="His page" onClick={() => open(id)} />
                                <Act icon={Trash2} label="Remove" onClick={() => { setOpenId(null); setOrder(order.filter((x) => x !== id)); }} />
                              </div>
                            )}
                            <button type="button" onClick={() => watch.mutate({ id, on: !(mine?.watch ?? []).includes(id) })} className="flex items-center gap-1.5 text-[11px] font-bold text-muted-foreground"><Star className={`h-3.5 w-3.5 ${(mine?.watch ?? []).includes(id) ? "fill-current text-primary" : ""}`} />{(mine?.watch ?? []).includes(id) ? "Starred: you get an alert when he moves" : "Star him for alerts"}</button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </SortableContext>
              </DndContext>
            </section>
          )}
          {order.length > 0 && <p className="px-1 text-[11px] leading-snug text-muted-foreground">Drag the handle to reorder. Tap a player for tiers, a note, or to mark him "don't draft". It saves as you go.</p>}
          <label className="flex h-10 items-center gap-2 rounded-lg border border-border bg-card px-3">
            <Search className="h-4 w-4 shrink-0 text-muted-foreground" />
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a player" className="min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-muted-foreground" />
          </label>
          {found.length > 0 && (
            <div className="overflow-hidden rounded-xl border border-border bg-card">
              {found.map((r) => (
                <button key={r.id} type="button" disabled={order.length >= BOARD_MAX} onClick={() => { setOrder([...order, r.id]); setText(""); }} className="flex w-full items-center gap-2 border-b border-border px-3 py-2 text-left last:border-b-0">
                  <ListPlus className="h-4 w-4 shrink-0 text-primary" />
                  <span className="min-w-0 flex-1 truncate text-sm"><span className="font-bold">{r.name}</span> <span className="text-muted-foreground">{[r.pos, r.school].filter(Boolean).join(" · ")}</span></span>
                </button>
              ))}
            </div>
          )}
          {order.length > 0 && dynasty && (
            <section className="rounded-2xl border border-primary/50 bg-primary/5 p-3">
              <p className="font-display text-lg uppercase leading-none">Draft room</p>
              <p className="mt-1 text-[11px] leading-snug text-muted-foreground">Puts your board into your rookie draft queue for {activeLeague?.name ?? "this league"}, in your order, skipping anyone marked "don't draft"{avoid.size ? ` (${avoid.size} now)` : ""}. Works once rookies are in the player pool, after the NFL draft.</p>
              <button type="button" disabled={loading} onClick={() => void load()} className="mt-2 flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-primary text-xs font-bold uppercase tracking-wide text-primary-foreground disabled:opacity-60"><ListChecks className="h-4 w-4" />{loading ? "Loading…" : "Load into draft queue"}</button>
            </section>
          )}
          {order.length > 0 && (
            <button type="button" onClick={async () => { if (await askConfirm({ title: "Clear your board?", description: "Your order and tiers for this class are removed. Notes, stars and don't-draft marks stay.", confirmLabel: "Clear it" })) setOrder([]); }} className="mx-auto block text-[12px] font-bold text-muted-foreground">Clear my board</button>
          )}
        </>
      )}
    </div>
  );
}

function Act({ icon: Icon, label, onClick, on = false, off = false, danger = false }: { icon: typeof Ban; label: string; onClick: () => void; on?: boolean; off?: boolean; danger?: boolean }) {
  return (
    <button type="button" disabled={off} onClick={onClick} className={`flex flex-col items-center justify-center gap-1 rounded-lg border px-1 py-1.5 text-center disabled:opacity-35 ${on ? (danger ? "border-destructive/60 bg-destructive/10 text-destructive" : "border-primary/60 bg-primary/10 text-primary") : "border-border bg-card text-foreground/85"}`}>
      <Icon className="h-4 w-4" />
      <span className="text-[9px] font-bold leading-tight">{label}</span>
    </button>
  );
}
