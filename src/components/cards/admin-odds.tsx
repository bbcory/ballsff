/**
 * Site admin only: pack boosts. Pick yourself or anyone by username and juice
 * their packs: luck (every finish above Base is N× likelier), a floor for the best
 * card, insert chance, extra free packs a day, and how long it lasts (a number
 * of packs, days, or until removed). The server re-checks the admin role on every
 * call; nobody else can see or reach this.
 */
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Loader2, Search, Sparkles, Trash2, Wand2, X } from "lucide-react";
import { toast } from "sonner";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { getOddsBoosts, removeOddsBoost, saveOddsBoost, searchCardUsers } from "@/lib/packs.functions";
import { PACK_TYPES, PACK_TYPE_LABEL, type PackType } from "@/lib/pack-types";
import { FINISHES, FINISH_LABEL, FINISH_ODDS, FLOOR_STEPS, INSERT_STEPS, LUCK_STEPS, PACK_SET_CARDS, boostedOdds, finishRank, type Finish } from "@/lib/packs";

type Person = { userId: string; username: string; displayName: string };
type Draft = { luck: number; floor: Finish | null; inserts: number; freePerDay: number | null; length: string; note: string; packTypes?: PackType[] };

const LENGTHS: Array<{ key: string; label: string; packs: number | null; days: number | null }> = [
  { key: "p3", label: "Next 3 packs", packs: 3, days: null },
  { key: "p10", label: "10 packs", packs: 10, days: null },
  { key: "p25", label: "25 packs", packs: 25, days: null },
  { key: "p50", label: "50 packs", packs: 50, days: null },
  { key: "d3", label: "3 days", packs: null, days: 3 },
  { key: "d7", label: "7 days", packs: null, days: 7 },
  { key: "d30", label: "30 days", packs: null, days: 30 },
  { key: "on", label: "Until I remove it", packs: null, days: null },
];
const FREE_STEPS: Array<number | null> = [null, 2, 3, 5, 10, 999];

const PRESETS: Array<{ label: string; hint: string; d: Draft }> = [
  { label: "Early friend", hint: "3× luck · Holo+ every pack · 2 free a day · 10 packs", d: { luck: 3, floor: "holo", inserts: 2, freePerDay: 2, length: "p10", note: "Early friend" } },
  { label: "Big boost", hint: "10× luck · Gold Foil+ every pack · 5× inserts · 25 packs", d: { luck: 10, floor: "goldfoil", inserts: 5, freePerDay: 3, length: "p25", note: "Big boost" } },
  { label: "Jackpot", hint: "50× luck · Superfractor+ · 25× inserts · next 3 packs", d: { luck: 50, floor: "super", inserts: 25, freePerDay: null, length: "p3", note: "Jackpot" } },
];

const NORMAL: Draft = { luck: 1, floor: null, inserts: 1, freePerDay: null, length: "p10", note: "" };

function pct(n: number) {
  const v = n * 100;
  return v >= 10 ? `${v.toFixed(0)}%` : v >= 1 ? `${v.toFixed(1)}%` : `${v.toFixed(2)}%`;
}

/** Chance per pack that the best card is at least `f`, with this draft. */
function packChance(d: Draft, f: Finish): number {
  if (d.floor && finishRank(d.floor) >= finishRank(f)) return 1;
  const odds = boostedOdds(d.luck);
  const atLeast = FINISHES.filter((x) => finishRank(x) >= finishRank(f)).reduce((a, x) => a + odds[x], 0);
  return 1 - (1 - atLeast) ** PACK_SET_CARDS;
}
function normalChance(f: Finish): number {
  const atLeast = FINISHES.filter((x) => finishRank(x) >= finishRank(f)).reduce((a, x) => a + FINISH_ODDS[x], 0);
  return 1 - (1 - atLeast) ** PACK_SET_CARDS;
}

function summary(b: { luck: number; floor: Finish | null; inserts: number; freePerDay: number | null; packsLeft: number | null; expiresAt: string | null }) {
  const bits: string[] = [];
  if (b.luck > 1) bits.push(`${b.luck}× luck`);
  if (b.floor) bits.push(`${FINISH_LABEL[b.floor]}+`);
  if (b.inserts > 1) bits.push(`${b.inserts}× inserts`);
  if (b.freePerDay != null) bits.push(b.freePerDay >= 999 ? "unlimited free" : `${b.freePerDay} free/day`);
  bits.push(b.packsLeft != null ? `${b.packsLeft} packs left` : b.expiresAt ? `until ${new Date(b.expiresAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}` : "no end");
  return bits.join(" · ");
}

function Chips<T>({ value, options, label, onChange }: { value: T; options: T[]; label: (v: T) => string; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button key={String(o)} type="button" onClick={() => onChange(o)} aria-pressed={o === value}
          className={`h-8 rounded-full border px-3 text-[12px] font-semibold ${o === value ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface-2 text-muted-foreground"}`}>
          {label(o)}
        </button>
      ))}
    </div>
  );
}

export function AdminOddsSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["cards", "odds-boosts"], queryFn: () => getOddsBoosts(), enabled: open, staleTime: 10_000 });
  const [who, setWho] = useState<Person | null>(null);
  const [term, setTerm] = useState("");
  const [d, setD] = useState<Draft>(NORMAL);
  const search = useQuery({ queryKey: ["cards", "odds-user-search", term], queryFn: () => searchCardUsers({ data: { q: term } }), enabled: open && term.trim().length >= 2, staleTime: 30_000 });

  const save = useMutation({
    mutationFn: () => {
      const len = LENGTHS.find((l) => l.key === d.length) ?? LENGTHS[1]!;
      return saveOddsBoost({ data: { userId: who!.userId, luck: d.luck, floor: d.floor as never, inserts: d.inserts, freePerDay: d.freePerDay, packsLeft: len.packs, days: len.days, note: d.note, packTypes: d.packTypes ?? [] } });
    },
    onSuccess: () => { toast.success(`Boost saved for ${who?.username ? `@${who.username}` : "them"}`); void qc.invalidateQueries({ queryKey: ["cards"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: (userId: string) => removeOddsBoost({ data: { userId } }),
    onSuccess: () => { toast.success("Boost removed"); void qc.invalidateQueries({ queryKey: ["cards"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const me = q.data?.me;
  const boosts = q.data?.boosts ?? [];
  const pick = (p: Person) => {
    setWho(p); setTerm("");
    const b = boosts.find((x) => x.userId === p.userId && x.active);
    setD(b ? { luck: b.luck, floor: b.floor, inserts: b.inserts, freePerDay: b.freePerDay, length: b.packsLeft != null ? (LENGTHS.find((l) => l.packs === b.packsLeft)?.key ?? "p10") : b.expiresAt ? "d7" : "on", note: b.note, packTypes: b.packTypes ?? [] } : NORMAL);
  };
  const preview = useMemo(() => (["holo", "ice", "goldfoil", "molten", "super", "black"] as Finish[]).map((f) => ({ f, now: packChance(d, f), normal: normalChance(f) })), [d]);
  const name = (p: Person) => (p.username ? `@${p.username}` : p.displayName || "Someone");

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="max-h-[94dvh] overflow-y-auto pb-[max(1.25rem,var(--safe-bottom))]">
        <SheetHeader><SheetTitle className="flex items-center gap-2 font-display text-2xl uppercase"><Wand2 className="h-5 w-5 text-primary" /> Pack boosts</SheetTitle></SheetHeader>
        <p className="mt-1 text-[12px] text-muted-foreground">Only you can see this. Boosts change the odds on that person's packs only, and they never see that a boost exists.</p>
        {q.data && !q.data.ready && <p className="mt-2 rounded-lg bg-destructive/10 p-2 text-[12px] text-destructive">Ask Lovable to "apply pending database migrations" to turn boosts on.</p>}

        {/* Who */}
        <section className="mt-3 space-y-2">
          <h3 className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Who</h3>
          {who ? (
            <div className="flex items-center justify-between rounded-xl border border-primary/50 bg-primary/5 px-3 py-2">
              <span className="font-semibold">{name(who)}{who.userId === me?.userId ? " (you)" : ""}</span>
              <button type="button" onClick={() => setWho(null)} className="text-muted-foreground" aria-label="Pick someone else"><X className="h-4 w-4" /></button>
            </div>
          ) : (
            <>
              {me && <Button type="button" variant="outline" className="w-full justify-start" onClick={() => pick(me)}><Sparkles className="h-4 w-4" /> Me{me.username ? ` (@${me.username})` : ""}</Button>}
              <label className="flex items-center gap-2 rounded-xl border border-border bg-surface-2 px-3">
                <Search className="h-4 w-4 text-muted-foreground" />
                <input value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search a username" className="h-10 flex-1 bg-transparent text-sm outline-none" />
                {search.isFetching && <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />}
              </label>
              {(search.data ?? []).length > 0 && (
                <ul className="divide-y divide-border rounded-xl border border-border">
                  {search.data!.map((p) => (
                    <li key={p.userId}><button type="button" onClick={() => pick(p)} className="flex w-full items-center justify-between px-3 py-2 text-left text-sm"><span className="font-semibold">{name(p)}</span><span className="truncate pl-2 text-[12px] text-muted-foreground">{p.displayName}</span></button></li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>

        {/* Editor */}
        {who && (
          <section className="mt-4 space-y-4">
            <div className="grid gap-1.5">
              {PRESETS.map((p) => (
                <button key={p.label} type="button" onClick={() => setD(p.d)} className="rounded-xl border border-border bg-surface-2 px-3 py-2 text-left">
                  <span className="block text-[13px] font-bold">{p.label}</span>
                  <span className="block text-[11px] text-muted-foreground">{p.hint}</span>
                </button>
              ))}
            </div>
            <div className="space-y-1.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Luck · every finish above Base</h3>
              <Chips value={d.luck} options={[...LUCK_STEPS]} label={(v) => (v === 1 ? "Normal" : `${v}×`)} onChange={(luck) => setD({ ...d, luck })} />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Best card in every pack is at least</h3>
              <Chips value={d.floor} options={FLOOR_STEPS} label={(v) => (v ? FINISH_LABEL[v] : "No floor")} onChange={(floor) => setD({ ...d, floor })} />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Inserts</h3>
              <Chips value={d.inserts} options={[...INSERT_STEPS]} label={(v) => (v === 1 ? "Normal" : `${v}×`)} onChange={(inserts) => setD({ ...d, inserts })} />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Free packs a day</h3>
              <Chips value={d.freePerDay} options={FREE_STEPS} label={(v) => (v == null ? "Normal" : v >= 999 ? "Unlimited" : String(v))} onChange={(freePerDay) => setD({ ...d, freePerDay })} />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Works on</h3>
              <div className="flex flex-wrap gap-1.5">
                {PACK_TYPES.map((t) => {
                  const list = d.packTypes ?? [];
                  const on = list.length === 0 || list.includes(t);
                  return (
                    <button key={t} type="button" onClick={() => {
                      const cur = list.length === 0 ? [...PACK_TYPES] : list;
                      const next = on ? cur.filter((x) => x !== t) : [...cur, t];
                      if (!next.length) return;
                      setD({ ...d, packTypes: next.length === PACK_TYPES.length ? [] : next });
                    }} className={`h-8 rounded-full px-3 text-[12px] font-bold ${on ? "bg-primary text-primary-foreground" : "bg-surface-2 text-muted-foreground"}`}>{PACK_TYPE_LABEL[t]} packs</button>
                  );
                })}
              </div>
              <p className="text-[10px] text-muted-foreground">A Team or Player pack's own luck stacks with this. Packs a boost doesn't cover don't use up its pack count.</p>
            </div>
            <div className="space-y-1.5">
              <h3 className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">How long</h3>
              <Chips value={d.length} options={LENGTHS.map((l) => l.key)} label={(k) => LENGTHS.find((l) => l.key === k)!.label} onChange={(length) => setD({ ...d, length })} />
            </div>
            <input value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} maxLength={120} placeholder="Note (only you see it)" className="h-10 w-full rounded-xl border border-border bg-surface-2 px-3 text-sm outline-none" />

            <div className="rounded-xl bg-surface-2 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Chance per pack (best card)</p>
              <table className="mt-1 w-full text-[12px]">
                <tbody>
                  {preview.map((r) => (
                    <tr key={r.f} className="border-t border-border/60 first:border-0">
                      <td className="py-1 font-semibold">{FINISH_LABEL[r.f]} or better</td>
                      <td className="py-1 text-right text-muted-foreground tabular-nums">{pct(r.normal)}</td>
                      <td className="py-1 text-right font-bold tabular-nums text-primary">{pct(r.now)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-1 text-[10px] text-muted-foreground">Normal → with this boost. Numbered cards still run out: a sold-out finish drops to the next one down.</p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <Button type="button" variant="outline" disabled={remove.isPending || !boosts.some((b) => b.userId === who.userId)} onClick={() => remove.mutate(who.userId)}><Trash2 className="h-4 w-4" /> Remove</Button>
              <Button type="button" disabled={save.isPending || !q.data?.ready} onClick={() => save.mutate()}>{save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Save boost"}</Button>
            </div>
          </section>
        )}

        {/* Running boosts */}
        <section className="mt-5 space-y-1.5">
          <h3 className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Boosts</h3>
          {q.isLoading && <p className="text-[12px] text-muted-foreground">Loading…</p>}
          {!q.isLoading && boosts.length === 0 && <p className="text-[12px] text-muted-foreground">No boosts yet.</p>}
          {boosts.map((b) => (
            <div key={b.userId} className={`flex items-center gap-2 rounded-xl border border-border px-3 py-2 ${b.active ? "" : "opacity-50"}`}>
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => pick({ userId: b.userId, username: b.username, displayName: b.displayName })}>
                <span className="block truncate text-[13px] font-bold">{b.username ? `@${b.username}` : b.displayName || "Someone"}{b.userId === me?.userId ? " (you)" : ""}{b.active ? "" : " · used up"}</span>
                <span className="block truncate text-[11px] text-muted-foreground">{summary(b)} · {b.packsUsed} opened{b.note ? ` · ${b.note}` : ""}</span>
              </button>
              <button type="button" onClick={() => remove.mutate(b.userId)} className="text-muted-foreground" aria-label="Remove boost"><Trash2 className="h-4 w-4" /></button>
            </div>
          ))}
        </section>
      </SheetContent>
    </Sheet>
  );
}
