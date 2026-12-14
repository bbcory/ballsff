/**
 * One trade: both sides as real cards, the value meter, what it does to your Player
 * Cards, and the actions that fit (accept, decline, counter, withdraw, share).
 */
import { useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Clock, CornerUpLeft, Loader2, Undo2, X } from "lucide-react";
import { toast } from "sonner";

import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { LoadingLine } from "@/components/loading";
import { askConfirm } from "@/components/confirm-host";
import { ShareButton } from "@/components/chat/share-button";
import { binderQuery } from "@/lib/packs-queries";
import { myLockerQuery } from "@/lib/cards-queries";
import { tradeDetailQuery } from "@/lib/card-trades-queries";
import { answerCardTrade } from "@/lib/card-trades.functions";
import { TRADE_STATUS_LABEL, expiresIn, tierImpact } from "@/lib/card-trade";
import type { TradeView } from "@/lib/card-trades.server";
import type { ShareInput } from "@/lib/chat-share";
import { FairnessMeter, MiniCard, PersonChip, TierWarnings, cardLine, handleOf, openTradeBuilder, useDetailRequests } from "./trade-ui";

export function TradeDetailHost() {
  const [id, setId] = useDetailRequests();
  return (
    <Sheet open={Boolean(id)} onOpenChange={(o) => { if (!o) setId(null); }}>
      <SheetContent side="bottom" className="max-h-[94dvh] overflow-y-auto pb-[max(1.25rem,var(--safe-bottom))]">
        {id && <Detail id={id} onClose={() => setId(null)} />}
      </SheetContent>
    </Sheet>
  );
}

export function tradeShare(t: TradeView): ShareInput {
  const col = (title: string, cards: TradeView["give"]) => ({
    title,
    rows: cards.slice(0, 6).map((c) => ({ label: c.name, value: cardLine(c), sub: c.setName })),
  });
  return {
    kind: "trade",
    path: "/cards?view=trades",
    kicker: "Card trade",
    title: `${handleOf(t.from)} ⇄ ${handleOf(t.to)}`,
    subtitle: `${t.give.length} for ${t.get.length}`,
    badge: TRADE_STATUS_LABEL[t.status],
    columns: [col(`${handleOf(t.from)} gives`, t.give), col(`${handleOf(t.to)} gives`, t.get)],
  };
}

function Detail({ id, onClose }: { id: string; onClose: () => void }) {
  const qc = useQueryClient();
  const q = useQuery(tradeDetailQuery(id));
  const binder = useQuery(binderQuery());
  const locker = useQuery(myLockerQuery());
  const t = q.data;

  // From the viewer's side: what leaves and what arrives.
  const mineGive = t ? (t.mine === "received" ? t.get : t.give) : [];
  const mineGet = t ? (t.mine === "received" ? t.give : t.get) : [];
  const shifts = useMemo(() => {
    if (!t || t.status !== "pending" || t.mine === "other") return [];
    const owned = binder.data?.cards ?? [];
    const players = (locker.data?.cards ?? []).map((c) => ({ sport: c.sport, athleteId: c.athleteId, name: c.name, gameXp: c.gameXp }));
    return owned.length && players.length ? tierImpact(players, owned, mineGive.map((c) => c.id), mineGet) : [];
  }, [t, binder.data, locker.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const act = useMutation({
    mutationFn: (action: "accept" | "decline" | "cancel") => answerCardTrade({ data: { tradeId: id, action } }),
    onSuccess: (r) => {
      toast.success(r.status === "accepted" ? "Trade done. The cards are in your binder." : r.status === "declined" ? "Declined." : "Offer withdrawn.");
      void qc.invalidateQueries({ queryKey: ["cards"] });
      if (r.status !== "accepted") onClose();
    },
    onError: (e: Error) => { toast.error(e.message); void qc.invalidateQueries({ queryKey: ["cards", "trades"] }); },
  });

  if (q.isLoading) return <LoadingLine className="py-10 text-center text-sm text-muted-foreground">Opening the trade…</LoadingLine>;
  if (!t) return <p className="py-10 text-center text-sm text-muted-foreground">This trade isn't available.</p>;

  const other = t.mine === "sent" ? t.to : t.from;
  const pending = t.status === "pending";
  const drops = shifts.filter((s) => s.xpAfter < s.xpBefore);

  const accept = async () => {
    if (drops.length) {
      const ok = await askConfirm({
        title: "Accept this trade?",
        description: `${drops.map((d) => d.name).join(", ")} will drop a tier on your Player Card${drops.length === 1 ? "" : "s"}.`,
        confirmLabel: "Accept",
      });
      if (!ok) return;
    }
    act.mutate("accept");
  };

  return (
    <div className="space-y-3">
      <SheetHeader>
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-primary">{t.mine === "received" ? "Offer for you" : t.mine === "sent" ? "Your offer" : "Card trade"}</p>
        <SheetTitle className="font-display text-2xl uppercase">{t.mine === "other" ? `${handleOf(t.from)} ⇄ ${handleOf(t.to)}` : `Trade with ${handleOf(other)}`}</SheetTitle>
      </SheetHeader>

      <div className="flex flex-wrap items-center gap-2 text-[12px]">
        <span className={`rounded-full px-2.5 py-1 font-bold uppercase ${pending ? "bg-primary/15 text-primary" : t.status === "accepted" ? "bg-success/15 text-success" : "bg-surface-2 text-muted-foreground"}`}>{TRADE_STATUS_LABEL[t.status]}</span>
        {pending && t.expiresAt && <span className="flex items-center gap-1 text-muted-foreground"><Clock className="h-3.5 w-3.5" /> Expires {expiresIn(t.expiresAt)}</span>}
        {t.parentId && <span className="text-muted-foreground">Counter offer</span>}
        <span className="text-muted-foreground">{new Date(t.createdAt).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
      </div>
      {t.stale && pending && <p className="rounded-xl bg-destructive/10 p-3 text-[13px] text-destructive">A card in this trade has changed hands, been locked or recycled since it was offered, so it can't go through.</p>}
      {t.note && <p className="rounded-xl bg-surface-2 p-3 text-[13px]"><span className="font-semibold">{handleOf(t.from)}:</span> {t.note}</p>}

      <Side title={t.mine === "other" ? `${handleOf(t.from)} gives` : t.mine === "sent" ? "You give" : `${handleOf(t.from)} gives you`} cards={t.give} />
      <Side title={t.mine === "other" ? `${handleOf(t.to)} gives` : t.mine === "sent" ? `${handleOf(t.to)} gives you` : "You give"} cards={t.get} />

      {t.mine !== "other" && <FairnessMeter give={mineGive} get={mineGet} />}
      <TierWarnings shifts={shifts} />

      <div className="grid grid-cols-2 gap-2">
        {pending && t.mine === "received" && !t.stale && (
          <>
            <Button type="button" className="col-span-2 h-12 text-base font-bold" disabled={act.isPending} onClick={() => void accept()}>
              {act.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />} Accept trade
            </Button>
            <Button type="button" variant="outline" className="h-11" disabled={act.isPending} onClick={() => { onClose(); openTradeBuilder({ partner: t.from, give: t.get.map((c) => c.id), get: t.give.map((c) => c.id), parentId: t.id }); }}>
              <CornerUpLeft className="h-4 w-4" /> Counter
            </Button>
            <Button type="button" variant="outline" className="h-11" disabled={act.isPending} onClick={() => act.mutate("decline")}>
              <X className="h-4 w-4" /> Decline
            </Button>
          </>
        )}
        {pending && t.mine === "received" && t.stale && (
          <Button type="button" variant="outline" className="col-span-2 h-11" disabled={act.isPending} onClick={() => act.mutate("decline")}><X className="h-4 w-4" /> Dismiss</Button>
        )}
        {pending && t.mine === "sent" && (
          <Button type="button" variant="outline" className="col-span-2 h-11" disabled={act.isPending} onClick={() => act.mutate("cancel")}><Undo2 className="h-4 w-4" /> Withdraw offer</Button>
        )}
        {!pending && t.mine !== "other" && (
          <Button type="button" variant="outline" className="col-span-2 h-11" onClick={() => { onClose(); openTradeBuilder({ partner: other }); }}>
            New trade with {handleOf(other)}
          </Button>
        )}
        <ShareButton label="Send to a chat" className="col-span-2 inline-flex h-10 items-center justify-center gap-2 rounded-md border border-border bg-surface-1 px-3 text-sm font-semibold text-foreground active:bg-surface-2" share={() => tradeShare(t)} />
      </div>
      <div className="flex items-center gap-2 pt-1">
        <div className="min-w-0 flex-1"><PersonChip p={t.from} sub="Sent the offer" /></div>
        <div className="min-w-0 flex-1"><PersonChip p={t.to} sub="Received it" /></div>
      </div>
    </div>
  );
}

function Side({ title, cards }: { title: string; cards: TradeView["give"] }) {
  return (
    <section>
      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{title} · {cards.length}</p>
      {cards.length === 0 ? (
        <p className="rounded-xl bg-surface-2 p-3 text-center text-[12px] text-muted-foreground">Nothing — a gift.</p>
      ) : (
        <div className="grid grid-cols-3 gap-2 desk:grid-cols-6">
          {cards.map((c) => <MiniCard key={c.id} c={c} width={130} />)}
        </div>
      )}
    </section>
  );
}
