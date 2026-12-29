/**
 * The trade builder: pick who, pick what you give and what you get, see the value
 * meter and what it does to your Player Cards, add a note, send. Also used for
 * counters (prefilled from the offer, sides swapped) and board listings.
 */
import { askToLeave, useAskBeforeLeaving } from "@/lib/leave-guard";
import { haptic } from "@/lib/haptics";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeftRight, ChevronLeft, Loader2, Search, Send, X } from "lucide-react";
import { toast } from "sonner";

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { LoadingLine } from "@/components/loading";
import { useAuth } from "@/lib/auth";
import { binderQuery } from "@/lib/packs-queries";
import { myLockerQuery } from "@/lib/cards-queries";
import { tradeBuilderQuery, tradeCenterQuery } from "@/lib/card-trades-queries";
import { searchTradePartners, sendCardTrade } from "@/lib/card-trades.functions";
import { cardsPerSide, offerProblem, offerProblemText, tierImpact } from "@/lib/card-trade";
import { CardPicker } from "./card-picker";
import { CardStrip, FairnessMeter, PersonChip, TierWarnings, handleOf, openTrade, useBuilderRequests, type BuilderOpen, type PersonLite } from "./trade-ui";

export function TradeBuilderHost() {
  const [req, setReq] = useBuilderRequests();
  const open = Boolean(req);
  return (
    <Sheet open={open} onOpenChange={(o) => { if (!o) setReq(null); }}>
      <SheetContent side="bottom" className="flex h-[96dvh] max-h-[96dvh] flex-col gap-0 overflow-hidden p-0 pb-[max(0px,var(--safe-bottom))]">
        {req && <Builder key={JSON.stringify(req)} req={req} onDone={() => setReq(null)} />}
      </SheetContent>
    </Sheet>
  );
}

function Builder({ req, onDone }: { req: BuilderOpen; onDone: () => void }) {
  const [partner, setPartner] = useState<PersonLite | null>(req.partner ?? null);
  return partner ? (
    <Deal req={req} partner={partner} onBack={req.partner ? null : () => setPartner(null)} onDone={onDone} />
  ) : (
    <PickPartner onPick={setPartner} />
  );
}

function useDebounced(v: string, ms = 300) {
  const [d, setD] = useState(v);
  useEffect(() => { const t = setTimeout(() => setD(v), ms); return () => clearTimeout(t); }, [v, ms]);
  return d;
}

function PickPartner({ onPick }: { onPick: (p: PersonLite) => void }) {
  const [term, setTerm] = useState("");
  const q = useDebounced(term.trim());
  const search = useQuery({ queryKey: ["cards", "trades", "partners", q], queryFn: () => searchTradePartners({ data: { q } }), enabled: q.length >= 1, staleTime: 60_000 });
  const center = useQuery(tradeCenterQuery());
  const suggested = center.data?.partners ?? [];
  const recentPeople = useMemo(() => {
    const seen = new Map<string, PersonLite>();
    for (const t of [...(center.data?.trades.history ?? []), ...(center.data?.trades.received ?? [])]) {
      const other = t.mine === "sent" ? t.to : t.from;
      if (!seen.has(other.userId)) seen.set(other.userId, other);
    }
    return [...seen.values()].slice(0, 6);
  }, [center.data]);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <SheetHeader className="border-b border-border px-4 pb-3 pt-4">
        <SheetTitle className="font-display text-2xl uppercase">Start a trade</SheetTitle>
        <p className="text-[12px] text-muted-foreground">Who do you want to trade with?</p>
      </SheetHeader>
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-3">
        <label className="flex h-11 items-center gap-2 rounded-xl border border-border bg-surface-2 px-3 text-muted-foreground">
          <Search className="h-4 w-4" />
          <input autoFocus value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Search by username or name" className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground" />
          {term && <button type="button" onClick={() => setTerm("")} aria-label="Clear"><X className="h-4 w-4" /></button>}
        </label>
        {q && (
          <ul className="divide-y divide-border rounded-xl border border-border">
            {search.isLoading && <li className="flex items-center gap-2 p-3 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Searching…</li>}
            {search.data?.length === 0 && <li className="p-3 text-sm text-muted-foreground">Nobody matches "{q}".</li>}
            {(search.data ?? []).map((p) => (
              <li key={p.userId}><button type="button" className="w-full p-3 text-left active:bg-surface-2" onClick={() => onPick(p)}><PersonChip p={p} sub={p.name !== p.username ? p.name : undefined} /></button></li>
            ))}
          </ul>
        )}
        {recentPeople.length > 0 && (
          <section>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Traded with before</p>
            <div className="flex flex-wrap gap-1.5">
              {recentPeople.map((p) => <button key={p.userId} type="button" onClick={() => onPick(p)} className="rounded-full border border-border bg-surface-2 px-3 py-1.5 text-[12px] font-semibold">{handleOf(p)}</button>)}
            </div>
          </section>
        )}
        {suggested.length > 0 && (
          <section>
            <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Top binders</p>
            <ul className="divide-y divide-border rounded-xl border border-border">
              {suggested.map((p) => (
                <li key={p.userId}>
                  <button type="button" className="w-full p-3 text-left active:bg-surface-2" onClick={() => onPick(p)}>
                    <PersonChip p={p} sub={`${p.cards.toLocaleString()} cards · Binder Value ${p.value.toLocaleString()}`} right={<span className="font-display text-lg text-muted-foreground">#{p.rank}</span>} />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </div>
  );
}

function Deal({ req, partner, onBack, onDone }: { req: BuilderOpen; partner: PersonLite; onBack: (() => void) | null; onDone: () => void }) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const data = useQuery(tradeBuilderQuery(partner.userId));
  const binder = useQuery(binderQuery());
  const locker = useQuery(myLockerQuery());
  const [give, setGive] = useState<Set<string>>(() => new Set(req.give ?? []));
  const [get, setGet] = useState<Set<string>>(() => new Set(req.get ?? []));
  const [tab, setTab] = useState<"get" | "give">((req.get?.length ?? 0) > 0 && !(req.give?.length) ? "give" : "get");
  const [note, setNote] = useState(req.note ?? "");
  const differs = (now: Set<string>, was: readonly string[] | undefined) => now.size !== (was?.length ?? 0) || (was ?? []).some((id) => !now.has(id));
  const made = differs(give, req.give) || differs(get, req.get) || note !== (req.note ?? "");
  const unsent = "The offer you built hasn't been sent.";
  useAskBeforeLeaving(made, unsent);

  const settings = data.data?.settings;
  const max = settings ? cardsPerSide(settings) : 20;
  const mine = data.data?.mine ?? [];
  const theirs = data.data?.theirs ?? [];
  const giveCards = useMemo(() => mine.filter((c) => give.has(c.id)), [mine, give]);
  const getCards = useMemo(() => theirs.filter((c) => get.has(c.id)), [theirs, get]);

  const shifts = useMemo(() => {
    const owned = binder.data?.cards ?? [];
    const players = (locker.data?.cards ?? []).map((c) => ({ sport: c.sport, athleteId: c.athleteId, name: c.name, gameXp: c.gameXp }));
    if (!owned.length || !players.length) return [];
    return tierImpact(players, owned, [...give], getCards);
  }, [binder.data, locker.data, give, getCards]);

  const problem = settings && user ? offerProblem(settings, { fromUser: user.id, toUser: partner.userId, give: give.size, get: get.size, fromLevel: 99, toLevel: 99, fromAccountDays: 9999, toAccountDays: 9999, sentToday: 0 }) : null;

  const send = useMutation({
    mutationFn: () => sendCardTrade({ data: { toUser: partner.userId, give: [...give], get: [...get], note, parentId: req.parentId ?? null, listingId: req.listingId ?? null } }),
    onSuccess: (r) => {
      haptic("success");
      toast.success(req.parentId ? "Counter sent." : `Offer sent to ${handleOf(partner)}.`);
      void qc.invalidateQueries({ queryKey: ["cards", "trades"] });
      onDone();
      openTrade(r.id);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggle = (set: Set<string>, setter: (s: Set<string>) => void) => (id: string) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id); else next.add(id);
    setter(next);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-back-asks={made ? "Leave this trade?" : undefined}>
      <div className="flex items-center gap-2 border-b border-border px-3 py-2.5">
        {onBack && <button type="button" onClick={() => { if (!made) return onBack(); void askToLeave("Start over with someone else?", unsent).then((ok) => { if (ok) onBack(); }); }} aria-label="Pick someone else" className="rounded-full p-1.5 active:bg-surface-2"><ChevronLeft className="h-5 w-5" /></button>}
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">{req.parentId ? "Counter offer" : req.listingId ? "Offer on a listing" : "New trade"}</p>
          <PersonChip p={partner} sub={data.data?.partnerPrivate ? "Private binder · only their trade block shows" : `${theirs.length.toLocaleString()} cards you can ask for`} />
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-4 pt-3">
        {data.isLoading ? (
          <LoadingLine className="py-10 text-center text-sm text-muted-foreground">Opening both binders…</LoadingLine>
        ) : data.isError ? (
          <p className="py-10 text-center text-sm text-destructive">{(data.error as Error).message}</p>
        ) : (
          <div className="space-y-3">
            {/* The deal so far */}
            <section className="grid grid-cols-[1fr_auto_1fr] items-start gap-2 rounded-2xl border border-border bg-gradient-to-br from-primary/10 via-card to-card p-3">
              <div className="min-w-0">
                <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">You give · {give.size}</p>
                <CardStrip cards={giveCards} width={52} empty="Tap “You give”" />
              </div>
              <ArrowLeftRight className="mt-7 h-5 w-5 text-primary" />
              <div className="min-w-0">
                <p className="mb-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">You get · {get.size}</p>
                <CardStrip cards={getCards} width={52} empty="Tap “You get”" />
              </div>
            </section>
            {(give.size > 0 || get.size > 0) && <FairnessMeter give={giveCards} get={getCards} />}
            <TierWarnings shifts={shifts} />

            <div className="sticky top-0 z-10 -mx-3 bg-background/95 px-3 py-1.5 backdrop-blur">
              <div className="grid grid-cols-2 gap-1 rounded-full bg-surface-2 p-1">
                {(["get", "give"] as const).map((t) => (
                  <button key={t} type="button" onClick={() => setTab(t)} className={`h-9 rounded-full text-[12px] font-bold uppercase tracking-wide ${tab === t ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                    {t === "get" ? `You get · ${get.size}` : `You give · ${give.size}`}
                  </button>
                ))}
              </div>
            </div>

            {settings && tab === "get" && (
              <CardPicker
                cards={theirs}
                selected={get}
                onToggle={toggle(get, setGet)}
                max={max}
                settings={settings}
                wants={data.data?.myWants ?? []}
                wantsLabel="On your list"
                toggles={["all", "block", "wanted", "spares"]}
                empty={data.data?.partnerPrivate ? `${handleOf(partner)} keeps their binder private and has nothing on the trade block.` : `${handleOf(partner)} has no cards to trade yet.`}
              />
            )}
            {settings && tab === "give" && (
              <CardPicker
                cards={mine}
                selected={give}
                onToggle={toggle(give, setGive)}
                max={max}
                settings={settings}
                wants={data.data?.theirWants ?? []}
                wantsLabel="They want"
                toggles={["all", "spares", "wanted", "block"]}
                empty="You don't have any tradeable cards yet. Open a pack to start."
              />
            )}
          </div>
        )}
      </div>

      <div className="space-y-2 border-t border-border bg-background px-3 pb-[max(0.75rem,var(--safe-bottom))] pt-2.5">
        <input value={note} onChange={(e) => setNote(e.target.value.slice(0, 280))} placeholder="Add a note (optional)" aria-label="Note" className="h-10 w-full rounded-xl border border-border bg-surface-2 px-3 text-sm outline-none" />
        {problem && (give.size > 0 || get.size > 0) && settings && <p className="text-[12px] text-destructive">{offerProblemText(problem, settings)}</p>}
        <Button type="button" className="h-12 w-full text-base font-bold" disabled={!!problem || send.isPending || data.isLoading} onClick={() => send.mutate()}>
          {send.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          {req.parentId ? "Send counter" : "Send offer"}{give.size + get.size > 0 ? ` · ${give.size} for ${get.size}` : ""}
        </Button>
      </div>
    </div>
  );
}
